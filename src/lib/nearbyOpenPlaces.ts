import { IMAGES } from '../assets/images';
import { CITIES } from '../components/tables/OpenTablesFilterBar';
import type {
  Coordinates,
  KenyanCity,
  OpenTable,
  PlaceCategory,
  PriceTier,
} from '../types';
import { formatRelativeSlot, relativeOffsetIso } from './dates';
import { getPlaceCoords, haversineKm } from './geo';
import type { PlaceResult } from './placesSearch/types';
import { sanitizeHttpUrl } from './validation';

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

const CATEGORY_OPEN_TABLE_TITLES: Record<PlaceCategory, readonly string[]> = {
  'Cafes & Chai': [
    'Neighborhood Chai & Coffee Table',
    'Casual Pour-Over & Catch-Up',
    'Reading & Kenyan Coffee Table',
  ],
  'Parks & Trails': [
    'Morning Walk & Shade Circle',
    'Stroll & Outdoors Catch-Up',
    'Fresh Air Trail Meetup',
  ],
  'Markets & Music': [
    'Local Crafts & Conversation Table',
    'Weekend Culture & Chai Circle',
    'Community Market Meetup',
  ],
  'Lakeside & Coast': [
    'Waterfront Walk & Sunset Chat',
    'Breeze & Coastal Catch-Up',
    'Lakeside Promenade Meetup',
  ],
  'Culture & Heritage': [
    'Gallery Walk & Tea Table',
    'Local History & Sketch Circle',
    'Cultural Visit & Conversation',
  ],
};

const UPCOMING_SLOTS: ReadonlyArray<{ daysOffset: number; hour: number; minute: number; bestTime: string }> = [
  { daysOffset: 0, hour: 16, minute: 30, bestTime: 'Late afternoon (4:00 PM - 6:30 PM)' },
  { daysOffset: 1, hour: 10, minute: 30, bestTime: 'Late morning (10:00 AM - 1:00 PM)' },
  { daysOffset: 2, hour: 15, minute: 0, bestTime: 'Mid-afternoon (2:30 PM - 5:30 PM)' },
  { daysOffset: 3, hour: 9, minute: 30, bestTime: 'Morning (9:00 AM - 12:00 PM)' },
];

function buildCategoryCopy(place: PlaceResult, city: KenyanCity): {
  whyVisit: string;
  description: string;
  highlights: string[];
  entryInfo: string;
  priceTier: PriceTier;
} {
  const areaText = place.area && place.area !== city ? `${place.area}, ${city}` : city;
  const hoursHighlight = place.openingHours ? `Hours: ${place.openingHours}` : 'Drop-in friendly';

  switch (place.category) {
    case 'Cafes & Chai':
      return {
        whyVisit: `Nearby cafe meetup spot at ${place.name} in ${areaText}. Pull up a chair for chai, Kenyan coffee, or an easy neighborhood conversation.`,
        description: `An open community table hosted near you at ${place.name} (${place.address}). Drop in solo or with a friend to meet neighbors nearby.`,
        highlights: ['Walk-in friendly', 'Tea, coffee & light bites', hoursHighlight, 'Nearby place'],
        entryInfo: 'Free entry · order your own cup at the counter',
        priceTier: 'Common',
      };
    case 'Parks & Trails':
      return {
        whyVisit: `Green space right near you at ${place.name} in ${areaText}. Great for relaxed walks, shaded breaks, and open-air catch-ups.`,
        description: `Meet neighbors at the main public entrance of ${place.name} (${place.address}) for an unhurried walk and conversation.`,
        highlights: ['Open-air trails & shade', 'Walking pace friendly', hoursHighlight, 'Nearby place'],
        entryInfo: 'Public park access (check gate terms locally)',
        priceTier: 'Cheap',
      };
    case 'Markets & Music':
      return {
        whyVisit: `Lively local gathering spot at ${place.name} in ${areaText}. Easy place to browse, listen, and meet neighbors nearby.`,
        description: `Casual community table meeting at ${place.name} (${place.address}) for neighbors exploring local stalls, music, and food together.`,
        highlights: ['Community space', 'Local stalls & atmosphere', hoursHighlight, 'Nearby place'],
        entryInfo: 'Open public venue (confirm event schedule locally)',
        priceTier: 'Common',
      };
    case 'Lakeside & Coast':
      return {
        whyVisit: `Scenic waterfront spot near you at ${place.name} in ${areaText}. Ideal for a breeze walk and relaxed neighbor conversation.`,
        description: `Meet fellow locals at ${place.name} (${place.address}) for a short walk along the water and a seated catch-up nearby.`,
        highlights: ['Waterfront air', 'Relaxed walk & talk', hoursHighlight, 'Nearby place'],
        entryInfo: 'Open access / order refreshments locally',
        priceTier: 'Cheap',
      };
    case 'Culture & Heritage':
      return {
        whyVisit: `Cultural landmark nearby at ${place.name} in ${areaText}. Welcoming setting to explore local stories and share a cup afterward.`,
        description: `Small-group neighborhood visit starting at ${place.name} (${place.address}) with unhurried pace for questions and tea nearby.`,
        highlights: ['Local culture & heritage', 'Small friendly pace', hoursHighlight, 'Nearby place'],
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
  const titles = CATEGORY_OPEN_TABLE_TITLES[place.category];
  const title = titles[seed % titles.length];
  const slotMeta = UPCOMING_SLOTS[seed % UPCOMING_SLOTS.length];
  const scheduleIso = relativeOffsetIso(slotMeta.daysOffset, slotMeta.hour, slotMeta.minute);
  const schedule = formatRelativeSlot(scheduleIso, 'This week');
  const capacity = seed % 2 === 0 ? 8 : 10;
  const goingNum = 2 + (seed % 4);
  const spotsLeft = Math.max(1, capacity - goingNum);
  const copy = buildCategoryCopy(place, city);
  const cleanWebsite = sanitizeHttpUrl(place.website);
  const contactMethod =
    cleanWebsite
      ? 'Website + Phone'
      : place.phone
        ? 'In-person / Phone (WhatsApp common)'
        : 'In-person / no official contact; verify';
  const bestTime = place.openingHours
    ? `${slotMeta.bestTime} (Hours: ${place.openingHours})`
    : slotMeta.bestTime;

  return {
    id: buildRecreatedOpenTableId(place),
    title,
    placeName: place.name,
    city,
    area,
    address: place.address || `${area}, ${city}`,
    coords: place.coords,
    category: place.category,
    locationAndTime: `${area}, ${city} · ${schedule}`,
    schedule,
    scheduleIso,
    goingCount: `${goingNum} going (${spotsLeft} spots left)`,
    goingNum,
    capacity,
    entryFeeKes: 0,
    imageUrl: pickCategoryScene(place, seed),
    description: copy.description,
    whyVisit: copy.whyVisit,
    highlights: copy.highlights,
    bestTime,
    entryInfo: copy.entryInfo,
    hostName: 'Local Open Table',
    createdAtIso: new Date().toISOString(),
    status: 'open',
    isOwnTable: false,
    isSample: false,
    priceTier: copy.priceTier,
    contactMethod,
    contactDetail: cleanWebsite || place.phone || '',
    contactVerifyNote: `Discovered from live map data (${place.attribution}). Confirm opening hours locally before heading out.`,
    kidsAllowed: 'Likely, but unsupervised public; verify',
    familyFriendly: 'Likely',
    safeEnvironment: 'Verify; public space',
    kidsVerifyNote: 'Public neighborhood spot. Confirm seating and family suitability on arrival.',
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
