import type { Coordinates, PlaceCategory } from '../../types';
import { clampPlacesQuery, roundCoordsTo3Decimals } from './relevance';
import type { PlacesSearchResponse, PlaceSource } from './types';

interface CacheEntry {
  response: PlacesSearchResponse;
  expiresAt: number;
}

const DEFAULT_CLIENT_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 60;
const memoryCache = new Map<string, CacheEntry>();

export function buildPlacesCacheKey(params: {
  provider: PlaceSource;
  query?: string;
  near?: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  limit: number;
}): string {
  const q = clampPlacesQuery(params.query).toLowerCase();
  const rounded = params.near ? roundCoordsTo3Decimals(params.near) : null;
  const nearPart = rounded ? `${rounded.lat},${rounded.lng}` : 'ke';
  const catsPart = [...params.categories].sort().join(',');
  return `${params.provider}|${q}|${nearPart}|${Math.round(params.radiusKm)}|${catsPart}|${params.limit}`;
}

export function getCachedPlacesResponse(key: string): PlacesSearchResponse | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.response;
}

export function setCachedPlacesResponse(
  key: string,
  response: PlacesSearchResponse,
  ttlMs = DEFAULT_CLIENT_TTL_MS,
): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, {
    response,
    expiresAt: Date.now() + ttlMs,
  });
}

export function clearPlacesMemoryCache(): void {
  memoryCache.clear();
}
