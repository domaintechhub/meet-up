import type { Coordinates, OpenTable, PlaceCategory } from '../../types';
import { getPlaceCoords, haversineKm } from '../geo';
import { sanitizeHttpUrl } from '../validation';
import type { PlaceResult } from './types';

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

export const KENYA_BOUNDS = {
  minLat: -4.9,
  maxLat: 5.5,
  minLng: 33.8,
  maxLng: 42.1,
} as const;

export const MAX_QUERY_LENGTH = 80;
export const MIN_RADIUS_KM = 1;
export const MAX_RADIUS_KM = 50;
export const DEFAULT_RADIUS_KM = 10;
export const MIN_LIMIT = 1;
export const MAX_LIMIT = 20;
export const DEFAULT_LIMIT = 12;
export const DUPLICATE_DISTANCE_KM = 0.15; // 150 meters

const VALID_CATEGORIES = new Set<PlaceCategory>([
  'Cafes & Chai',
  'Parks & Trails',
  'Markets & Music',
  'Lakeside & Coast',
  'Culture & Heritage',
]);

const EXCLUDED_PRIMARY_VALUES = new Set([
  'fuel',
  'gas_station',
  'atm',
  'bank',
  'bureau_de_change',
  'clinic',
  'hospital',
  'doctors',
  'dentist',
  'pharmacy',
  'veterinary',
  'nightclub',
  'bar',
  'pub',
  'casino',
  'brothel',
  'stripclub',
  'swingerclub',
  'love_hotel',
  'adult_gaming_centre',
]);

const EXCLUDED_LODGING_ONLY = new Set([
  'hotel',
  'motel',
  'hostel',
  'guest_house',
  'apartment',
  'chalet',
]);

export function sanitizePlaceText(raw: unknown, maxLen = 160): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function clampPlacesQuery(raw?: string): string {
  return sanitizePlaceText(raw || '', MAX_QUERY_LENGTH);
}

export function roundCoordsTo3Decimals(coords: Coordinates): Coordinates {
  return {
    lat: Math.round(coords.lat * 1000) / 1000,
    lng: Math.round(coords.lng * 1000) / 1000,
  };
}

export function isWithinKenyaBounds(coords: Coordinates | undefined | null): boolean {
  if (!coords) return false;
  return (
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= KENYA_BOUNDS.minLat &&
    coords.lat <= KENYA_BOUNDS.maxLat &&
    coords.lng >= KENYA_BOUNDS.minLng &&
    coords.lng <= KENYA_BOUNDS.maxLng
  );
}

export function clampSearchOptions(input: {
  query?: string;
  near?: Coordinates;
  radiusKm?: number;
  categories?: PlaceCategory[];
  limit?: number;
}): {
  query?: string;
  near?: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  limit: number;
} {
  const query = clampPlacesQuery(input.query) || undefined;
  const near = input.near ? roundCoordsTo3Decimals(input.near) : undefined;
  const radiusKm = Math.min(
    MAX_RADIUS_KM,
    Math.max(
      MIN_RADIUS_KM,
      Number.isFinite(input.radiusKm) ? Number(input.radiusKm) : DEFAULT_RADIUS_KM,
    ),
  );
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(
      MIN_LIMIT,
      Math.round(Number.isFinite(input.limit) ? Number(input.limit) : DEFAULT_LIMIT),
    ),
  );
  const categories = Array.isArray(input.categories)
    ? input.categories.filter((c) => VALID_CATEGORIES.has(c))
    : [];

  return { query, near, radiusKm, categories, limit };
}

export function mapTagsToPlaceCategory(
  tags: Record<string, string | undefined>,
): PlaceCategory | null {
  const amenity = (tags.amenity || '').toLowerCase().trim();
  const leisure = (tags.leisure || '').toLowerCase().trim();
  const tourism = (tags.tourism || '').toLowerCase().trim();
  const natural = (tags.natural || '').toLowerCase().trim();
  const shop = (tags.shop || '').toLowerCase().trim();
  const boundary = (tags.boundary || '').toLowerCase().trim();
  const route = (tags.route || '').toLowerCase().trim();
  const waterway = (tags.waterway || '').toLowerCase().trim();
  const historic = (tags.historic || '').toLowerCase().trim();
  const cuisine = (tags.cuisine || '').toLowerCase().trim();

  if (
    EXCLUDED_PRIMARY_VALUES.has(amenity) ||
    EXCLUDED_PRIMARY_VALUES.has(tourism) ||
    EXCLUDED_PRIMARY_VALUES.has(leisure)
  ) {
    return null;
  }

  // Cafes & Chai
  if (
    amenity === 'cafe' ||
    (amenity === 'restaurant' &&
      (cuisine.includes('coffee') || cuisine.includes('tea') || cuisine.includes('chai'))) ||
    shop === 'coffee' ||
    shop === 'tea'
  ) {
    return 'Cafes & Chai';
  }

  // Lakeside & Coast
  if (
    natural === 'beach' ||
    leisure === 'beach_resort' ||
    (natural === 'water' && Boolean(tourism || leisure)) ||
    (waterway === 'riverbank' && Boolean(leisure))
  ) {
    return 'Lakeside & Coast';
  }

  // Parks & Trails
  if (
    leisure === 'park' ||
    leisure === 'garden' ||
    leisure === 'nature_reserve' ||
    natural === 'wood' ||
    boundary === 'national_park' ||
    route === 'hiking' ||
    tourism === 'picnic_site'
  ) {
    return 'Parks & Trails';
  }

  // Markets & Music
  if (
    amenity === 'marketplace' ||
    amenity === 'community_centre' ||
    amenity === 'arts_centre' ||
    amenity === 'music_venue'
  ) {
    return 'Markets & Music';
  }

  // Culture & Heritage
  if (
    tourism === 'museum' ||
    tourism === 'gallery' ||
    Boolean(historic && historic !== 'no') ||
    amenity === 'library' ||
    (amenity === 'place_of_worship' && Boolean(tourism || historic || tags.heritage))
  ) {
    return 'Culture & Heritage';
  }

  // Lodging-only dropped when not explicitly tagged for cafe/culture/beach
  if (EXCLUDED_LODGING_ONLY.has(tourism)) {
    return null;
  }

  return null;
}

export function normalizePlaceNameForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSamePlaceLocation(
  a: { name: string; coords: Coordinates; source?: string; id?: string },
  b: { name: string; coords: Coordinates; source?: string; id?: string },
): boolean {
  if (a.source && b.source && a.id && b.id && a.source === b.source && a.id === b.id) {
    return true;
  }
  const normA = normalizePlaceNameForMatch(a.name);
  const normB = normalizePlaceNameForMatch(b.name);
  if (!normA || !normB) return false;
  const distKm = haversineKm(a.coords, b.coords);
  if (distKm > DUPLICATE_DISTANCE_KM) return false;
  return normA === normB || normA.includes(normB) || normB.includes(normA);
}

export function dedupePlaceResults(places: PlaceResult[]): PlaceResult[] {
  const result: PlaceResult[] = [];
  for (const place of places) {
    if (!place.name.trim() || !isWithinKenyaBounds(place.coords)) continue;

    const existingIdx = result.findIndex((item) =>
      isSamePlaceLocation(
        { name: item.name, coords: item.coords, source: item.source, id: item.id },
        { name: place.name, coords: place.coords, source: place.source, id: place.id },
      ),
    );

    if (existingIdx === -1) {
      result.push({
        ...place,
        name: sanitizePlaceText(place.name, 120),
        address: sanitizePlaceText(place.address, 180),
        city: sanitizePlaceText(place.city, 60) || 'Kenya',
        area: sanitizePlaceText(place.area, 80) || sanitizePlaceText(place.city, 60) || 'Kenya',
        website: sanitizeHttpUrl(place.website) ?? undefined,
        phone: place.phone ? sanitizePlaceText(place.phone, 40) : undefined,
        openingHours: place.openingHours ? sanitizePlaceText(place.openingHours, 120) : undefined,
        attribution: sanitizePlaceText(place.attribution, 80) || OSM_ATTRIBUTION,
      });
    } else {
      const current = result[existingIdx];
      result[existingIdx] = {
        ...current,
        website: current.website || sanitizeHttpUrl(place.website) || undefined,
        phone: current.phone || (place.phone ? sanitizePlaceText(place.phone, 40) : undefined),
        openingHours:
          current.openingHours ||
          (place.openingHours ? sanitizePlaceText(place.openingHours, 120) : undefined),
      };
    }
  }
  return result;
}

export function filterAndRankPlaces(
  places: PlaceResult[],
  options: {
    query?: string;
    near?: Coordinates;
    categories?: PlaceCategory[];
    localTables?: OpenTable[];
    allTables?: OpenTable[];
  } = {},
): PlaceResult[] {
  const queryLower = clampPlacesQuery(options.query).toLowerCase();
  const categories = options.categories ?? [];
  const shownTables = options.localTables ?? [];
  const allTables = options.allTables ?? shownTables;

  // 1. Keep only valid Kenyan places with sanitized fields and dedupe within result set
  let cleaned = dedupePlaceResults(places);

  // 2. Category filter (if specific categories requested)
  if (categories.length > 0) {
    cleaned = cleaned.filter((p) => categories.includes(p.category));
  }

  // 3. Remove duplicates already visible in `localTables` (same placeSourceId or same name within 150m)
  if (shownTables.length > 0) {
    cleaned = cleaned.filter((place) => {
      const isShownDuplicate = shownTables.some((table) => {
        if (
          table.placeSource &&
          table.placeSourceId &&
          table.placeSource === place.source &&
          table.placeSourceId === place.id
        ) {
          return true;
        }
        const tableCoords = getPlaceCoords(table.city, table.area, table.coords);
        return isSamePlaceLocation(
          { name: table.placeName, coords: tableCoords },
          { name: place.name, coords: place.coords },
        );
      });
      return !isShownDuplicate;
    });
  }

  // 4. Enrich with distance (if near provided) and counts of tables in full directory
  const enriched = cleaned.map((place) => {
    const distanceKm = options.near
      ? Number(haversineKm(options.near, place.coords).toFixed(2))
      : place.distanceKm;

    const matchingAllTables = allTables.filter((table) => {
      if (table.status === 'cancelled') return false;
      if (
        table.placeSource &&
        table.placeSourceId &&
        table.placeSource === place.source &&
        table.placeSourceId === place.id
      ) {
        return true;
      }
      const tableCoords = getPlaceCoords(table.city, table.area, table.coords);
      return isSamePlaceLocation(
        { name: table.placeName, coords: tableCoords },
        { name: place.name, coords: place.coords },
      );
    });

    return {
      ...place,
      distanceKm,
      existingTablesCount: matchingAllTables.length > 0 ? matchingAllTables.length : undefined,
      existingTableIds:
        matchingAllTables.length > 0 ? matchingAllTables.map((t) => t.id) : undefined,
    };
  });

  // 5. Rank: text match -> distance -> category match -> opening hours/website presence
  const scorePlace = (place: PlaceResult): number => {
    let score = 0;
    const nameLower = place.name.toLowerCase();
    const areaCityLower = `${place.area} ${place.city} ${place.address}`.toLowerCase();

    if (queryLower) {
      if (nameLower === queryLower) score += 1000;
      else if (nameLower.startsWith(queryLower)) score += 700;
      else if (nameLower.includes(queryLower)) score += 500;
      else if (areaCityLower.includes(queryLower)) score += 200;
      else {
        const tokens = queryLower.split(/\s+/).filter(Boolean);
        const tokenMatches = tokens.filter(
          (tok) => nameLower.includes(tok) || areaCityLower.includes(tok),
        ).length;
        score += tokenMatches * 100;
      }
    }

    if (typeof place.distanceKm === 'number' && Number.isFinite(place.distanceKm)) {
      score += Math.max(0, 150 - place.distanceKm * 3);
    }

    if (categories.length > 0 && categories.includes(place.category)) {
      score += 80;
    }

    if (place.openingHours) score += 30;
    if (place.website) score += 20;
    if (place.phone) score += 10;

    return score;
  };

  return [...enriched].sort((a, b) => scorePlace(b) - scorePlace(a));
}

const DAY_INDEX_BY_OSM: Record<string, number> = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};

function parseMinutes(hhmm: string): number | null {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 24 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function dayMatchesRange(dayIndex: number, expr: string): boolean {
  const parts = expr
    .toLowerCase()
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim().slice(0, 2));
      const start = DAY_INDEX_BY_OSM[startStr];
      const end = DAY_INDEX_BY_OSM[endStr];
      if (start === undefined || end === undefined) continue;
      if (start <= end) {
        if (dayIndex >= start && dayIndex <= end) return true;
      } else {
        if (dayIndex >= start || dayIndex <= end) return true;
      }
    } else {
      const idx = DAY_INDEX_BY_OSM[part.slice(0, 2)];
      if (idx !== undefined && idx === dayIndex) return true;
    }
  }
  return false;
}

/**
 * Best-effort parser for common OSM `opening_hours` strings (e.g. `24/7`,
 * `Mo-Su 07:00-20:00`, `Mo-Fr 08:00-18:00; Sa 09:00-15:00`). Returns `null` if unknown.
 */
export function isPlaceOpenNow(
  openingHours?: string,
  now: Date = new Date(),
): 'open' | 'closed' | null {
  if (!openingHours) return null;
  const raw = openingHours.trim();
  if (!raw) return null;
  if (raw.toLowerCase() === '24/7') return 'open';

  const day = now.getDay();
  const minutesNow = now.getHours() * 60 + now.getMinutes();

  const rules = raw.split(';').map((r) => r.trim()).filter(Boolean);
  let matchedAnyRule = false;

  for (const rule of rules) {
    const match = rule.match(/^(?:([a-z,\-\s]+)\s+)?(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/i);
    if (!match) continue;
    const [, dayExpr, openStr, closeStr] = match;
    if (dayExpr && !dayMatchesRange(day, dayExpr)) {
      continue;
    }
    const openMin = parseMinutes(openStr);
    const closeMin = parseMinutes(closeStr);
    if (openMin === null || closeMin === null) continue;
    matchedAnyRule = true;
    if (closeMin >= openMin) {
      if (minutesNow >= openMin && minutesNow <= closeMin) return 'open';
    } else {
      // Spans midnight
      if (minutesNow >= openMin || minutesNow <= closeMin) return 'open';
    }
  }

  return matchedAnyRule ? 'closed' : null;
}
