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
  Thika: { lat: -1.0334, lng: 37.0693 },
  Kakamega: { lat: 0.2827, lng: 34.7519 },
  Kitale: { lat: 1.0157, lng: 35.0062 },
  Kisii: { lat: -0.6817, lng: 34.7667 },
  Meru: { lat: 0.047, lng: 37.6498 },
  Embu: { lat: -0.5311, lng: 37.4506 },
  Voi: { lat: -3.396, lng: 38.5561 },
  Bungoma: { lat: 0.5635, lng: 34.5606 },
  'Homa Bay': { lat: -0.5273, lng: 34.4571 },
  Migori: { lat: -1.0634, lng: 34.4731 },
  Siaya: { lat: 0.0612, lng: 34.2881 },
  Iten: { lat: 0.6703, lng: 35.5081 },
  Baringo: { lat: 0.4919, lng: 35.743 },
  Samburu: { lat: 1.2155, lng: 36.9457 },
  Isiolo: { lat: 0.3546, lng: 37.5822 },
  Marsabit: { lat: 2.3284, lng: 37.9899 },
  Lodwar: { lat: 3.1191, lng: 35.5973 },
  Garissa: { lat: -0.4536, lng: 39.6401 },
  Kitui: { lat: -1.3667, lng: 38.0167 },
  Makueni: { lat: -1.8041, lng: 37.6203 },
  Mandera: { lat: 3.9366, lng: 41.867 },
  'Tana River': { lat: -1.5, lng: 40.0333 },
  Nyali: { lat: -4.0315, lng: 39.7082 },
  Bamburi: { lat: -3.9985, lng: 39.7248 },
  'Mombasa Island': { lat: -4.0604, lng: 39.6682 },
  'Old Town': { lat: -4.058, lng: 39.6768 },
  'Elgon View': { lat: 0.497, lng: 35.2915 },
  Milimani: { lat: -0.1066, lng: 34.7568 },
  'Chania Falls': { lat: -1.0318, lng: 37.0672 },
  Ruiru: { lat: -1.1458, lng: 36.9605 },
  Kikuyu: { lat: -1.2465, lng: 36.6629 },
  Ngong: { lat: -1.3618, lng: 36.6566 },
  Syokimau: { lat: -1.3665, lng: 36.9403 },
  'Upper Hill': { lat: -1.2981, lng: 36.8152 },
  'South B': { lat: -1.3106, lng: 36.8342 },
  'South C': { lat: -1.3177, lng: 36.8266 },
  Kasarani: { lat: -1.221, lng: 36.897 },
  Embakasi: { lat: -1.315, lng: 36.917 },
  Dunga: { lat: -0.1436, lng: 34.7366 },
};

export const AREA_FALLBACK_STORAGE_KEY = STORAGE_KEYS.preferredArea;
export const MAX_EXACT_DISTANCE_KM = 100;
export const PROXIMITY_TIE_BAND_KM = 0.5;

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
  { id: 'Runda', label: 'Runda, Nairobi', coords: NEIGHBORHOOD_COORDS.Runda },
  { id: 'Langata', label: 'Langata, Nairobi', coords: NEIGHBORHOOD_COORDS.Langata },
  { id: 'Upper Hill', label: 'Upper Hill, Nairobi', coords: NEIGHBORHOOD_COORDS['Upper Hill'] },
  { id: 'South B', label: 'South B, Nairobi', coords: NEIGHBORHOOD_COORDS['South B'] },
  { id: 'South C', label: 'South C, Nairobi', coords: NEIGHBORHOOD_COORDS['South C'] },
  { id: 'Kasarani', label: 'Kasarani, Nairobi', coords: NEIGHBORHOOD_COORDS.Kasarani },
  { id: 'Embakasi', label: 'Embakasi, Nairobi', coords: NEIGHBORHOOD_COORDS.Embakasi },
  { id: 'Nairobi', label: 'Nairobi (CBD)', coords: NEIGHBORHOOD_COORDS.Nairobi },
  { id: 'Nyali, Mombasa', label: 'Nyali, Mombasa', coords: NEIGHBORHOOD_COORDS['Nyali, Mombasa'] },
  { id: 'Bamburi', label: 'Bamburi, Mombasa', coords: NEIGHBORHOOD_COORDS.Bamburi },
  { id: 'Old Town', label: 'Old Town, Mombasa', coords: NEIGHBORHOOD_COORDS['Old Town'] },
  { id: 'Mombasa', label: 'Mombasa', coords: NEIGHBORHOOD_COORDS.Mombasa },
  { id: 'Milimani, Kisumu', label: 'Milimani, Kisumu', coords: NEIGHBORHOOD_COORDS['Milimani, Kisumu'] },
  { id: 'Dunga', label: 'Dunga, Kisumu', coords: NEIGHBORHOOD_COORDS.Dunga },
  { id: 'Kisumu', label: 'Kisumu', coords: NEIGHBORHOOD_COORDS.Kisumu },
  { id: 'Nakuru', label: 'Nakuru', coords: NEIGHBORHOOD_COORDS.Nakuru },
  { id: 'Eldoret', label: 'Eldoret', coords: NEIGHBORHOOD_COORDS.Eldoret },
  { id: 'Elgon View', label: 'Elgon View, Eldoret', coords: NEIGHBORHOOD_COORDS['Elgon View'] },
  { id: 'Thika', label: 'Thika', coords: NEIGHBORHOOD_COORDS.Thika },
  { id: 'Chania Falls', label: 'Chania Falls, Thika', coords: NEIGHBORHOOD_COORDS['Chania Falls'] },
  { id: 'Kiambu', label: 'Kiambu', coords: NEIGHBORHOOD_COORDS.Kiambu },
  { id: 'Ruiru', label: 'Ruiru', coords: NEIGHBORHOOD_COORDS.Ruiru },
  { id: 'Kikuyu', label: 'Kikuyu', coords: NEIGHBORHOOD_COORDS.Kikuyu },
  { id: 'Ngong', label: 'Ngong', coords: NEIGHBORHOOD_COORDS.Ngong },
  { id: 'Syokimau', label: 'Syokimau', coords: NEIGHBORHOOD_COORDS.Syokimau },
  { id: 'Diani', label: 'Diani', coords: NEIGHBORHOOD_COORDS.Diani },
  { id: 'Kilifi', label: 'Kilifi', coords: NEIGHBORHOOD_COORDS.Kilifi },
  { id: 'Watamu', label: 'Watamu', coords: NEIGHBORHOOD_COORDS.Watamu },
  { id: 'Malindi', label: 'Malindi', coords: NEIGHBORHOOD_COORDS.Malindi },
  { id: 'Lamu', label: 'Lamu', coords: NEIGHBORHOOD_COORDS.Lamu },
  { id: 'Naivasha', label: 'Naivasha', coords: NEIGHBORHOOD_COORDS.Naivasha },
  { id: 'Nanyuki', label: 'Nanyuki', coords: NEIGHBORHOOD_COORDS.Nanyuki },
  { id: 'Nyeri', label: 'Nyeri', coords: NEIGHBORHOOD_COORDS.Nyeri },
  { id: 'Nyahururu', label: 'Nyahururu', coords: NEIGHBORHOOD_COORDS.Nyahururu },
  { id: 'Narok', label: 'Narok', coords: NEIGHBORHOOD_COORDS.Narok },
  { id: 'Kajiado', label: 'Kajiado', coords: NEIGHBORHOOD_COORDS.Kajiado },
  { id: 'Kericho', label: 'Kericho', coords: NEIGHBORHOOD_COORDS.Kericho },
  { id: 'Machakos', label: 'Machakos', coords: NEIGHBORHOOD_COORDS.Machakos },
  { id: 'Kakamega', label: 'Kakamega', coords: NEIGHBORHOOD_COORDS.Kakamega },
  { id: 'Kitale', label: 'Kitale', coords: NEIGHBORHOOD_COORDS.Kitale },
  { id: 'Kisii', label: 'Kisii', coords: NEIGHBORHOOD_COORDS.Kisii },
  { id: 'Bungoma', label: 'Bungoma', coords: NEIGHBORHOOD_COORDS.Bungoma },
  { id: 'Homa Bay', label: 'Homa Bay', coords: NEIGHBORHOOD_COORDS['Homa Bay'] },
  { id: 'Migori', label: 'Migori', coords: NEIGHBORHOOD_COORDS.Migori },
  { id: 'Siaya', label: 'Siaya', coords: NEIGHBORHOOD_COORDS.Siaya },
  { id: 'Meru', label: 'Meru', coords: NEIGHBORHOOD_COORDS.Meru },
  { id: 'Embu', label: 'Embu', coords: NEIGHBORHOOD_COORDS.Embu },
  { id: 'Voi', label: 'Voi', coords: NEIGHBORHOOD_COORDS.Voi },
  { id: 'Iten', label: 'Iten', coords: NEIGHBORHOOD_COORDS.Iten },
  { id: 'Baringo', label: 'Baringo', coords: NEIGHBORHOOD_COORDS.Baringo },
  { id: 'Samburu', label: 'Samburu', coords: NEIGHBORHOOD_COORDS.Samburu },
  { id: 'Isiolo', label: 'Isiolo', coords: NEIGHBORHOOD_COORDS.Isiolo },
  { id: 'Marsabit', label: 'Marsabit', coords: NEIGHBORHOOD_COORDS.Marsabit },
  { id: 'Lodwar', label: 'Lodwar', coords: NEIGHBORHOOD_COORDS.Lodwar },
  { id: 'Garissa', label: 'Garissa', coords: NEIGHBORHOOD_COORDS.Garissa },
  { id: 'Kitui', label: 'Kitui', coords: NEIGHBORHOOD_COORDS.Kitui },
  { id: 'Makueni', label: 'Makueni', coords: NEIGHBORHOOD_COORDS.Makueni },
  { id: 'Mandera', label: 'Mandera', coords: NEIGHBORHOOD_COORDS.Mandera },
  { id: 'Tana River', label: 'Tana River', coords: NEIGHBORHOOD_COORDS['Tana River'] },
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
    // Persist only the selected city/neighborhood label, never coordinates.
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
    return `${Math.max(0.1, Number(km.toFixed(1)))} km away`;
  }
  if (km < 20) {
    return `${km.toFixed(1)} km away`;
  }
  return `${Math.round(km)} km away`;
}

export function formatProximityLabel(km: number): string {
  if (km < 1) {
    return `${Math.max(0.1, Number(km.toFixed(1)))} km away`;
  }
  if (km < 20) {
    return `${km.toFixed(1)} km away`;
  }
  return `${Math.round(km)} km away`;
}

export function resolveManualLocationQuery(
  rawQuery: string,
): { id: string; label: string; coords: Coordinates } | null {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return null;

  const exactCenter = KENYA_AREA_CENTERS.find(
    (c) => c.id.toLowerCase() === q || c.label.toLowerCase() === q,
  );
  if (exactCenter) return exactCenter;

  const exactKey = Object.keys(NEIGHBORHOOD_COORDS).find((k) => k.toLowerCase() === q);
  if (exactKey) {
    return { id: exactKey, label: exactKey, coords: NEIGHBORHOOD_COORDS[exactKey] };
  }

  const prefixCenter = KENYA_AREA_CENTERS.find(
    (c) => c.id.toLowerCase().startsWith(q) || c.label.toLowerCase().startsWith(q),
  );
  if (prefixCenter) return prefixCenter;

  const partialCenter = KENYA_AREA_CENTERS.find(
    (c) =>
      c.id.toLowerCase().includes(q) ||
      c.label.toLowerCase().includes(q) ||
      q.includes(c.id.toLowerCase()),
  );
  if (partialCenter) return partialCenter;

  const partialKey = Object.keys(NEIGHBORHOOD_COORDS).find(
    (k) => k.toLowerCase().includes(q) || q.includes(k.toLowerCase()),
  );
  if (partialKey) {
    return { id: partialKey, label: partialKey, coords: NEIGHBORHOOD_COORDS[partialKey] };
  }

  return null;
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
