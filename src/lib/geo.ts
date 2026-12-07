import { Coordinates } from '../types';
import { STORAGE_KEYS } from './storageKeys';

export const NEIGHBORHOOD_COORDS: Record<string, Coordinates> = {
  Kilimani: { lat: -1.2921, lng: 36.783 },
  Westlands: { lat: -1.2673, lng: 36.8035 },
  Karen: { lat: -1.3192, lng: 36.7115 },
  Lavington: { lat: -1.2797, lng: 36.7689 },
  Kileleshwa: { lat: -1.2835, lng: 36.7794 },
  Parklands: { lat: -1.2611, lng: 36.8172 },
  Gigiri: { lat: -1.2329, lng: 36.8058 },
  Runda: { lat: -1.2194, lng: 36.8179 },
  Langata: { lat: -1.3489, lng: 36.7478 },
  CBD: { lat: -1.2864, lng: 36.8172 },
  Nairobi: { lat: -1.2864, lng: 36.8172 },
  'Nyali, Mombasa': { lat: -4.0315, lng: 39.7082 },
  Mombasa: { lat: -4.0435, lng: 39.6682 },
  'Milimani, Kisumu': { lat: -0.1066, lng: 34.7568 },
  Kisumu: { lat: -0.0917, lng: 34.768 },
  Nakuru: { lat: -0.2833, lng: 36.0667 },
  Eldoret: { lat: 0.5143, lng: 35.2698 },
  Diani: { lat: -4.3167, lng: 39.5667 },
  Kwale: { lat: -4.1737, lng: 39.4521 },
  Kilifi: { lat: -3.6305, lng: 39.8499 },
  Watamu: { lat: -3.3526, lng: 40.0191 },
  Malindi: { lat: -3.2192, lng: 40.1169 },
  Lamu: { lat: -2.2717, lng: 40.902 },
  Naivasha: { lat: -0.7172, lng: 36.431 },
  Narok: { lat: -1.0783, lng: 35.8601 },
  Kajiado: { lat: -1.8524, lng: 36.7768 },
  Nyeri: { lat: -0.4201, lng: 36.9476 },
  Nanyuki: { lat: 0.0167, lng: 37.0667 },
  Nyahururu: { lat: 0.0381, lng: 36.3634 },
  Kericho: { lat: -0.3677, lng: 35.2831 },
  Machakos: { lat: -1.5177, lng: 37.2634 },
  Kiambu: { lat: -1.1714, lng: 36.8356 },
  Kakamega: { lat: 0.2827, lng: 34.7519 },
  Kitale: { lat: 1.0157, lng: 35.0062 },
  Kisii: { lat: -0.6817, lng: 34.7667 },
  Meru: { lat: 0.047, lng: 37.6498 },
  Embu: { lat: -0.5311, lng: 37.4506 },
  Voi: { lat: -3.396, lng: 38.5561 },
};

export const AREA_FALLBACK_STORAGE_KEY = STORAGE_KEYS.preferredArea;
export const MAX_EXACT_DISTANCE_KM = 100;

export const RADIUS_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: 2, label: 'Within 2 km' },
  { value: 5, label: 'Within 5 km' },
  { value: 10, label: 'Within 10 km' },
  { value: 25, label: 'Within 25 km' },
  { value: 50, label: 'Within 50 km' },
  { value: null, label: 'Any distance' },
];

export const KENYA_AREA_CENTERS: Array<{ id: string; label: string; coords: Coordinates }> = [
  { id: 'Kilimani', label: 'Kilimani, Nairobi', coords: NEIGHBORHOOD_COORDS.Kilimani },
  { id: 'Westlands', label: 'Westlands, Nairobi', coords: NEIGHBORHOOD_COORDS.Westlands },
  { id: 'Karen', label: 'Karen, Nairobi', coords: NEIGHBORHOOD_COORDS.Karen },
  { id: 'Lavington', label: 'Lavington, Nairobi', coords: NEIGHBORHOOD_COORDS.Lavington },
  { id: 'Kileleshwa', label: 'Kileleshwa, Nairobi', coords: NEIGHBORHOOD_COORDS.Kileleshwa },
  { id: 'Parklands', label: 'Parklands, Nairobi', coords: NEIGHBORHOOD_COORDS.Parklands },
  { id: 'Gigiri', label: 'Gigiri, Nairobi', coords: NEIGHBORHOOD_COORDS.Gigiri },
  { id: 'Langata', label: 'Langata, Nairobi', coords: NEIGHBORHOOD_COORDS.Langata },
  { id: 'Nairobi', label: 'Nairobi (CBD)', coords: NEIGHBORHOOD_COORDS.Nairobi },
  { id: 'Nyali, Mombasa', label: 'Nyali, Mombasa', coords: NEIGHBORHOOD_COORDS['Nyali, Mombasa'] },
  { id: 'Mombasa', label: 'Mombasa', coords: NEIGHBORHOOD_COORDS.Mombasa },
  { id: 'Milimani, Kisumu', label: 'Milimani, Kisumu', coords: NEIGHBORHOOD_COORDS['Milimani, Kisumu'] },
  { id: 'Kisumu', label: 'Kisumu', coords: NEIGHBORHOOD_COORDS.Kisumu },
  { id: 'Nakuru', label: 'Nakuru', coords: NEIGHBORHOOD_COORDS.Nakuru },
  { id: 'Eldoret', label: 'Eldoret', coords: NEIGHBORHOOD_COORDS.Eldoret },
  { id: 'Diani', label: 'Diani', coords: NEIGHBORHOOD_COORDS.Diani },
  { id: 'Kilifi', label: 'Kilifi', coords: NEIGHBORHOOD_COORDS.Kilifi },
  { id: 'Naivasha', label: 'Naivasha', coords: NEIGHBORHOOD_COORDS.Naivasha },
  { id: 'Nanyuki', label: 'Nanyuki', coords: NEIGHBORHOOD_COORDS.Nanyuki },
  { id: 'Nyeri', label: 'Nyeri', coords: NEIGHBORHOOD_COORDS.Nyeri },
  { id: 'Machakos', label: 'Machakos', coords: NEIGHBORHOOD_COORDS.Machakos },
  { id: 'Kakamega', label: 'Kakamega', coords: NEIGHBORHOOD_COORDS.Kakamega },
];

const NAIROBI_AREAS = new Set([
  'kilimani',
  'westlands',
  'karen',
  'lavington',
  'kileleshwa',
  'parklands',
  'gigiri',
  'runda',
  'langata',
  'cbd',
  'nairobi',
]);

// Fallback center when a neighborhood name cannot be matched in NEIGHBORHOOD_COORDS
export const DEFAULT_REFERENCE_COORDS: Coordinates = NEIGHBORHOOD_COORDS.Kilimani;

export function roundCoordsTo001(coords: Coordinates): Coordinates {
  return {
    lat: Math.round(coords.lat * 1000) / 1000,
    lng: Math.round(coords.lng * 1000) / 1000,
  };
}

export function getStoredPreferredArea(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AREA_FALLBACK_STORAGE_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    return trimmed && NEIGHBORHOOD_COORDS[trimmed] ? trimmed : null;
  } catch {
    return null;
  }
}

export function setStoredPreferredArea(area: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!area || !NEIGHBORHOOD_COORDS[area]) {
      window.localStorage.removeItem(AREA_FALLBACK_STORAGE_KEY);
      return;
    }
    // Persist only the selected city/neighborhood label — never coordinates.
    window.localStorage.setItem(AREA_FALLBACK_STORAGE_KEY, area);
  } catch {
    // Ignore storage access errors
  }
}

export function resolveReferenceCoords(
  userCoords?: Coordinates | null,
  preferredArea?: string | null,
): Coordinates | null {
  if (userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lng)) {
    return roundCoordsTo001(userCoords);
  }
  if (preferredArea && NEIGHBORHOOD_COORDS[preferredArea]) {
    return NEIGHBORHOOD_COORDS[preferredArea];
  }
  return null;
}

export function extractCityLabel(neighborhoodOrPlace: string): string {
  const trimmed = neighborhoodOrPlace.trim();
  if (!trimmed) return 'Kenya';
  if (NAIROBI_AREAS.has(trimmed.toLowerCase())) {
    return 'Nairobi';
  }
  if (trimmed.includes(',')) {
    const parts = trimmed
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return trimmed;
}

export function getNeighborhoodCoords(neighborhood: string): Coordinates {
  if (NEIGHBORHOOD_COORDS[neighborhood]) {
    return NEIGHBORHOOD_COORDS[neighborhood];
  }
  const lower = neighborhood.toLowerCase();
  const matchedKey = Object.keys(NEIGHBORHOOD_COORDS).find((k) =>
    lower.includes(k.toLowerCase()),
  );
  return matchedKey ? NEIGHBORHOOD_COORDS[matchedKey] : DEFAULT_REFERENCE_COORDS;
}

export function getPlaceCoords(city: string, area?: string, coords?: Coordinates): Coordinates {
  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    return coords;
  }
  if (area && NEIGHBORHOOD_COORDS[area]) {
    return NEIGHBORHOOD_COORDS[area];
  }
  if (city && NEIGHBORHOOD_COORDS[city]) {
    return NEIGHBORHOOD_COORDS[city];
  }
  if (area) {
    const areaMatch = Object.keys(NEIGHBORHOOD_COORDS).find((k) =>
      area.toLowerCase().includes(k.toLowerCase()),
    );
    if (areaMatch) return NEIGHBORHOOD_COORDS[areaMatch];
  }
  return getNeighborhoodCoords(city);
}

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceKm(km: number, areaOrCity?: string): string {
  if (km > MAX_EXACT_DISTANCE_KM) {
    return areaOrCity ? extractCityLabel(areaOrCity) : 'Elsewhere in Kenya';
  }
  if (km < 1) {
    return `${Math.max(0.2, Number(km.toFixed(1)))} km away`;
  }
  if (km < 20) {
    return `${km.toFixed(1)} km away`;
  }
  return `${Math.round(km)} km away`;
}

export function formatNeighborLocationLabel(
  neighborhood: string,
  distanceKm: number | null,
): string {
  if (distanceKm === null) {
    return `${neighborhood} · approx. area`;
  }
  if (distanceKm > MAX_EXACT_DISTANCE_KM) {
    const city = extractCityLabel(neighborhood);
    const hasCityAlready = neighborhood.toLowerCase().includes(city.toLowerCase());
    const areaText = hasCityAlready ? neighborhood : `${neighborhood}, ${city}`;
    return `${areaText} · approx. area`;
  }
  return `${neighborhood} · ${formatDistanceKm(distanceKm)} · approx. area`;
}

export function roundToApproximateCoords(coords: Coordinates): Coordinates {
  // ~0.0045 degrees latitude/longitude is roughly 500 meters near the equator (Kenya).
  const step = 0.0045;
  const roundStep = (val: number) => Number((Math.round(val / step) * step).toFixed(4));
  return {
    lat: roundStep(coords.lat),
    lng: roundStep(coords.lng),
  };
}

export function computeDistanceFromReferenceKm(
  neighborhood: string,
  personCoords?: Coordinates,
  referenceCoords?: Coordinates | null,
): number | null {
  if (!referenceCoords) return null;
  const target = personCoords || getNeighborhoodCoords(neighborhood);
  return haversineKm(referenceCoords, target);
}

export function computeNeighborDistanceKm(
  neighborhood: string,
  personCoords?: Coordinates,
  referenceCoords?: Coordinates | null,
): number {
  const target = personCoords || getNeighborhoodCoords(neighborhood);
  const origin = referenceCoords || DEFAULT_REFERENCE_COORDS;
  return haversineKm(origin, target);
}
