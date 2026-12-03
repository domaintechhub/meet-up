import { Coordinates } from '../types';

export const NEIGHBORHOOD_COORDS: Record<string, Coordinates> = {
  Kilimani: { lat: -1.2921, lng: 36.783 },
  Westlands: { lat: -1.2673, lng: 36.8035 },
  Karen: { lat: -1.3192, lng: 36.7115 },
  Lavington: { lat: -1.2797, lng: 36.7689 },
  'Nyali, Mombasa': { lat: -4.0315, lng: 39.7082 },
  'Milimani, Kisumu': { lat: -0.1066, lng: 34.7568 },
  Nakuru: { lat: -0.2833, lng: 36.0667 },
  Eldoret: { lat: 0.5143, lng: 35.2698 },
};

// Default reference point in central Kilimani, Nairobi when user location has not been shared
export const DEFAULT_REFERENCE_COORDS: Coordinates = NEIGHBORHOOD_COORDS.Kilimani;

export function getNeighborhoodCoords(neighborhood: string): Coordinates {
  return NEIGHBORHOOD_COORDS[neighborhood] || DEFAULT_REFERENCE_COORDS;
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

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.max(0.2, Number(km.toFixed(1)))} km away`;
  }
  if (km < 20) {
    return `${km.toFixed(1)} km away`;
  }
  return `${Math.round(km)} km away`;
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
