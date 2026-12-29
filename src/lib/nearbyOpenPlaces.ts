import { IMAGES } from '../assets/images';
import { CITIES } from '../components/tables/OpenTablesFilterBar';
import type {
  Coordinates,
  KenyanCity,
  OpenTable,
  PriceTier,
} from '../types';
import { getPlaceCoords, haversineKm } from './geo';
import { formatOpeningHoursHuman, stripNominatimDisplayName } from './placeInfo';
import type { PlaceResult } from './placesSearch/types';
import { isNonVenuePlaceholder, sanitizeHttpUrl } from './validation';

const RECREATED_PREFIX = 'nearby-';
const DUPLICATE_PLACE_DISTANCE_KM = 0.15;

export function isRecreatedNearbyTableId(id: string): boolean {
  return id.startsWith(RECREATED_PREFIX);
}

function hashText(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const KNOWN_CITIES = new Set<string>(CITIES.filter((c) => c !== 'all'));

function normalizeKenyanCity(rawCity?: string): KenyanCity {
  const trimmed = (rawCity || '').trim();
  if (trimmed && KNOWN_CITIES.has(trimmed)) {
    return trimmed as KenyanCity;
  }
  const lower = trimmed.toLowerCase();
  for (const candidate of KNOWN_CITIES) {
    if (lower.includes(candidate.toLowerCase())) {
      return candidate as KenyanCity;
    }
  }
  return 'Kenya';
}

function pickCategoryScene(place: PlaceResult, seed: number): string {
  switch (place.category) {
    case 'Cafes & Chai': {
      const pool = [
        IMAGES.placeArborKilimani,
        IMAGES.kenyaChaiTable,
        IMAGES.kenyaBaoCoffeeTable,
        IMAGES.kenyaAcousticCowork,
        IMAGES.kenyaBookshopReading,
      ];
      return pool[seed % pool.length];
    }
    case 'Parks & Trails': {
      const pool = [
        IMAGES.placeArboretumNairobi,
        IMAGES.kenyaKaruraWalk,
        IMAGES.placeKaruraRiverCafe,
        IMAGES.kenyaHighlandsTea,
      ];
      return pool[seed % pool.length];
    }
    case 'Markets & Music': {
      const pool = [
        IMAGES.placeK1Courtyard,
        IMAGES.heroNairobiThirdplace,
        IMAGES.kenyaMuseumCourtyard,
      ];
      return pool[seed % pool.length];
    }
    case 'Lakeside & Coast': {
      const pool = [
        IMAGES.placeDungaKisumu,
        IMAGES.kenyaCoastDiani,
        IMAGES.placeOldtownMombasa,
      ];
      return pool[seed % pool.length];
    }
    case 'Culture & Heritage': {
      const pool = [
        IMAGES.kenyaMuseumCourtyard,
        IMAGES.kenyaHeritageFort,
        IMAGES.placeOldtownMombasa,
      ];
      return pool[seed % pool.length];
    }
  }
}

function buildCategoryCopy(place: PlaceResult, city: KenyanCity): {
  whyVisit: string;
  description: string;
  highlights: string[];
  entryInfo: string;
  priceTier: PriceTier;
} {
  const areaText = place.area && place.area !== city ? `${place.area}, ${city}` : city;
  const formattedHours = formatOpeningHoursHuman(place.openingHours);
  const hoursHighlight = formattedHours || 'Drop-in friendly';
  const shortAddress = stripNominatimDisplayName(place.address, place.name) || areaText;

  switch (place.category) {
    case 'Cafes & Chai':
      return {
        whyVisit: `Suggested public café spot at ${place.name} in ${areaText}. Not a hosted event. Check hours locally before meeting.`,
        description: `Suggested public meeting place at ${place.name} (${shortAddress}). Not affiliated with ThirdPlace Kenya and not a hosted event.`,
        highlights: ['Suggested public place', 'Tea, coffee & light bites', hoursHighlight],
        entryInfo: 'Confirm pricing & menu onsite',
        priceTier: 'Common',
      };
    case 'Parks & Trails':
      return {
        whyVisit: `Suggested public green space at ${place.name} in ${areaText}. Not a hosted event. Suitable for relaxed walks and open-air catch-ups.`,
        description: `Suggested public meeting place at ${place.name} (${shortAddress}). Confirm gate access and opening hours locally.`,
        highlights: ['Suggested public place', 'Open-air trails & shade', hoursHighlight],
        entryInfo: 'Public park access (check gate terms locally)',
        priceTier: 'Cheap',
      };
    case 'Markets & Music':
      return {
        whyVisit: `Suggested public gathering spot at ${place.name} in ${areaText}. Not a hosted event. Confirm schedule locally.`,
        description: `Suggested public place at ${place.name} (${shortAddress}) for neighbors exploring local stalls, music, and food.`,
        highlights: ['Suggested public place', 'Local stalls & atmosphere', hoursHighlight],
        entryInfo: 'Open public venue (confirm event schedule locally)',
        priceTier: 'Common',
      };
    case 'Lakeside & Coast':
      return {
        whyVisit: `Suggested waterfront spot at ${place.name} in ${areaText}. Not a hosted event. Ideal for a breeze walk and relaxed catch-up.`,
        description: `Suggested public meeting spot at ${place.name} (${shortAddress}). Confirm access locally.`,
        highlights: ['Suggested public place', 'Waterfront air', hoursHighlight],
        entryInfo: 'Open access / order refreshments locally',
        priceTier: 'Cheap',
      };
    case 'Culture & Heritage':
      return {
        whyVisit: `Suggested cultural landmark at ${place.name} in ${areaText}. Not a hosted event. Verify entry fees and hours locally.`,
        description: `Suggested public meeting place at ${place.name} (${shortAddress}). Confirm visitor desk details locally.`,
        highlights: ['Suggested public place', 'Local culture & heritage', hoursHighlight],
        entryInfo: 'Confirm visitor entry desk fee locally',
        priceTier: 'Cheap',
      };
  }
}

export function buildRecreatedOpenTableId(place: PlaceResult): string {
  const sanitized = `${place.source}-${place.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${RECREATED_PREFIX}${sanitized}`;
}

export function recreateOpenPlaceFromPlaceResult(place: PlaceResult): OpenTable {
  const seed = hashText(`${place.source}:${place.id}:${place.name}`);
  const city = normalizeKenyanCity(place.city);
  const area = (place.area || city).trim();
  const copy = buildCategoryCopy(place, city);
  const cleanWebsite = sanitizeHttpUrl(place.website);
  const cleanGoogleMapsUri = sanitizeHttpUrl(place.googleMapsUri);
  const contactMethod =
    cleanWebsite
      ? 'Website + Phone'
      : place.phone
        ? 'In-person / Phone (WhatsApp common)'
        : 'In-person / no official contact; verify';
  const formattedHours = formatOpeningHoursHuman(place.openingHours);
  const bestTime = formattedHours || 'Confirm opening hours locally';
  const shortAddress = stripNominatimDisplayName(place.address, place.name) || `${area}, ${city}`;
  const sourceLabel = place.source === 'google' ? 'Google Maps' : 'OpenStreetMap data';
  const ratingHighlight =
    typeof place.rating === 'number' && place.rating > 0
      ? `${place.rating.toFixed(1)}★ (${place.userRatingCount ?? 0} reviews)`
      : null;

  return {
    id: buildRecreatedOpenTableId(place),
    title: 'Suggested public place',
    placeName: place.name,
    city,
    area,
    address: shortAddress,
    coords: place.coords,
    category: place.category,
    locationAndTime: `${area}, ${city} · Suggested public place`,
    schedule: 'Suggested public place · not a hosted event',
    scheduleIso: undefined,
    goingCount: 'Not a hosted event',
    goingNum: 0,
    capacity: undefined,
    entryFeeKes: 0,
    imageUrl: pickCategoryScene(place, seed),
    description: copy.description,
    whyVisit: copy.whyVisit,
    highlights: ratingHighlight ? [...copy.highlights, ratingHighlight] : copy.highlights,
    bestTime,
    entryInfo: copy.entryInfo,
    hostName: 'Suggested public place',
    createdAtIso: new Date().toISOString(),
    status: 'open',
    isOwnTable: false,
    isSample: false,
    priceTier: copy.priceTier,
    contactMethod,
    contactDetail: cleanWebsite || place.phone || cleanGoogleMapsUri || '',
    contactVerifyNote: `Suggested from ${sourceLabel} (${place.attribution}). Not affiliated with ThirdPlace Kenya. Confirm hours and details locally before visiting.`,
    kidsAllowed: 'Likely, but unsupervised public; verify',
    familyFriendly: 'Likely',
    safeEnvironment: 'Verify; public space',
    kidsVerifyNote: 'Public neighborhood spot. Confirm seating and friendly or couples suitability on arrival.',
    placeSource: place.source,
    placeSourceId: place.id,
  };
}

function normalizedNameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function hasMatchingPlaceName(a: string, b: string): boolean {
  const keyA = normalizedNameKey(a);
  const keyB = normalizedNameKey(b);
  if (!keyA || !keyB) return false;
  if (keyA === keyB) return true;
  if (Math.min(keyA.length, keyB.length) < 6) return false;
  return keyA.includes(keyB) || keyB.includes(keyA);
}

function isSamePlaceAsTable(place: PlaceResult, table: OpenTable): boolean {
  if (table.placeSource === place.source && table.placeSourceId === place.id) {
    return true;
  }
  const tableCoords = getPlaceCoords(table.city, table.area, table.coords);
  const distKm = haversineKm(place.coords, tableCoords);
  if (distKm <= DUPLICATE_PLACE_DISTANCE_KM) {
    return true;
  }
  return distKm <= 2 && hasMatchingPlaceName(table.placeName, place.name);
}

export function recreateNearbyOpenTables(
  places: PlaceResult[],
  existingTables: OpenTable[],
  referenceCoords?: Coordinates | null,
): OpenTable[] {
  const created: OpenTable[] = [];
  const seenIds = new Set<string>();

  for (const place of places) {
    if (isNonVenuePlaceholder(place.name)) {
      continue;
    }
    if (existingTables.some((tbl) => isSamePlaceAsTable(place, tbl))) {
      continue;
    }
    const recreated = recreateOpenPlaceFromPlaceResult(place);
    if (seenIds.has(recreated.id)) continue;
    if (
      created.some((other) => {
        const distKm = other.coords ? haversineKm(other.coords, place.coords) : Infinity;
        if (distKm <= DUPLICATE_PLACE_DISTANCE_KM) return true;
        return distKm <= 2 && hasMatchingPlaceName(other.placeName, recreated.placeName);
      })
    ) {
      continue;
    }
    seenIds.add(recreated.id);
    created.push(recreated);
  }

  if (!referenceCoords) return created;
  return created.sort((a, b) => {
    const distA = haversineKm(referenceCoords, getPlaceCoords(a.city, a.area, a.coords));
    const distB = haversineKm(referenceCoords, getPlaceCoords(b.city, b.area, b.coords));
    return distA - distB;
  });
}

export function mergeTablesWithNearbyRecreated(
  baseTables: OpenTable[],
  recreatedTables: OpenTable[],
): OpenTable[] {
  const byId = new Map<string, OpenTable>();
  for (const table of baseTables) {
    if (table.status === 'cancelled') continue;
    byId.set(table.id, table);
  }

  for (const recreated of recreatedTables) {
    if (recreated.status === 'cancelled') continue;
    if (byId.has(recreated.id)) continue;

    const recreatedCoords = getPlaceCoords(recreated.city, recreated.area, recreated.coords);
    const alreadyExists = Array.from(byId.values()).some((existing) => {
      if (
        recreated.placeSource &&
        recreated.placeSourceId &&
        existing.placeSource === recreated.placeSource &&
        existing.placeSourceId === recreated.placeSourceId
      ) {
        return true;
      }
      const existingCoords = getPlaceCoords(existing.city, existing.area, existing.coords);
      const distKm = haversineKm(recreatedCoords, existingCoords);
      if (distKm <= DUPLICATE_PLACE_DISTANCE_KM) return true;
      return distKm <= 2 && hasMatchingPlaceName(existing.placeName, recreated.placeName);
    });

    if (!alreadyExists) {
      byId.set(recreated.id, recreated);
    }
  }

  return Array.from(byId.values());
}

export function getTableDistanceKm(
  table: OpenTable,
  referenceCoords?: Coordinates | null,
): number | null {
  if (!referenceCoords) return null;
  const target = getPlaceCoords(table.city, table.area, table.coords);
  return haversineKm(referenceCoords, target);
}
