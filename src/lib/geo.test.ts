// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import {
  AREA_FALLBACK_STORAGE_KEY,
  computeDistanceFromReferenceKm,
  extractCityLabel,
  formatDistanceKm,
  formatNeighborLocationLabel,
  getNeighborhoodCoords,
  getStoredPreferredArea,
  NEIGHBORHOOD_COORDS,
  resolveReferenceCoords,
  roundCoordsTo001,
  setStoredPreferredArea,
} from './geo';

describe('geo distance, privacy rounding, and city fallback', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('rounds user coordinates to 0.001 degrees (~100m) without keeping high-precision decimals', () => {
    const rounded = roundCoordsTo001({ lat: -1.2921478, lng: 36.7834912 });
    expect(rounded).toEqual({ lat: -1.292, lng: 36.783 });
  });

  it('does not assume Kilimani when neither user coords nor fallback area is set', () => {
    const ref = resolveReferenceCoords(null, null);
    expect(ref).toBeNull();
    expect(computeDistanceFromReferenceKm('Kilimani', NEIGHBORHOOD_COORDS.Kilimani, ref)).toBeNull();
    expect(formatNeighborLocationLabel('Nyali, Mombasa', null)).toBe('Nyali, Mombasa · approx. area');
  });

  it('computes accurate Nairobi vs Mombasa vs Kisumu distances and hides >100 km exact km', () => {
    const nairobiOrigin = NEIGHBORHOOD_COORDS.Kilimani;

    const westlandsKm = computeDistanceFromReferenceKm(
      'Westlands',
      getNeighborhoodCoords('Westlands'),
      nairobiOrigin,
    );
    expect(westlandsKm).not.toBeNull();
    expect(westlandsKm!).toBeLessThan(10);
    expect(formatDistanceKm(westlandsKm!, 'Westlands')).toMatch(/km away/);

    const mombasaKm = computeDistanceFromReferenceKm(
      'Nyali, Mombasa',
      getNeighborhoodCoords('Nyali, Mombasa'),
      nairobiOrigin,
    );
    expect(mombasaKm).not.toBeNull();
    expect(mombasaKm!).toBeGreaterThan(400);
    // Must hide >100 km exact distance and show city/town instead
    expect(formatDistanceKm(mombasaKm!, 'Nyali, Mombasa')).toBe('Mombasa');
    expect(formatNeighborLocationLabel('Nyali, Mombasa', mombasaKm)).toBe(
      'Nyali, Mombasa · approx. area',
    );
    expect(formatNeighborLocationLabel('Kilimani', 450)).toBe('Kilimani, Nairobi · approx. area');

    const kisumuKm = computeDistanceFromReferenceKm(
      'Milimani, Kisumu',
      getNeighborhoodCoords('Milimani, Kisumu'),
      nairobiOrigin,
    );
    expect(kisumuKm).not.toBeNull();
    expect(kisumuKm!).toBeGreaterThan(250);
    expect(formatDistanceKm(kisumuKm!, 'Milimani, Kisumu')).toBe('Kisumu');
    expect(extractCityLabel('Kilimani')).toBe('Nairobi');
  });

  it('persists only the city/area label (never coordinates) in localStorage', () => {
    setStoredPreferredArea('Mombasa');
    const rawStored = window.localStorage.getItem(AREA_FALLBACK_STORAGE_KEY);
    expect(rawStored).toBe('Mombasa');
    expect(rawStored).not.toContain('lat');
    expect(rawStored).not.toContain('lng');
    expect(getStoredPreferredArea()).toBe('Mombasa');

    const resolved = resolveReferenceCoords(null, getStoredPreferredArea());
    expect(resolved).toEqual(NEIGHBORHOOD_COORDS.Mombasa);

    setStoredPreferredArea(null);
    expect(getStoredPreferredArea()).toBeNull();
  });

  it('supports radius filtering (2, 5, 10, 25, 50 km, Any) around a chosen city', () => {
    const nairobiRef = resolveReferenceCoords(null, 'Kilimani');
    const candidates = ['Kilimani', 'Westlands', 'Karen', 'Nakuru', 'Mombasa'];

    const withDist = candidates.map((hood) => ({
      hood,
      km: computeDistanceFromReferenceKm(hood, getNeighborhoodCoords(hood), nairobiRef)!,
    }));

    const within5 = withDist.filter((c) => c.km <= 5).map((c) => c.hood);
    expect(within5).toContain('Kilimani');
    expect(within5).toContain('Westlands');
    expect(within5).not.toContain('Karen');

    const within10 = withDist.filter((c) => c.km <= 10).map((c) => c.hood);
    expect(within10).toContain('Karen');
    expect(within10).not.toContain('Nakuru');

    expect(withDist.filter((c) => c.km <= 50).map((c) => c.hood)).not.toContain('Mombasa');
  });
});
