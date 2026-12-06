import { describe, expect, it } from 'vitest';
import type { OpenTable } from '../../types';
import {
  clampPlacesQuery,
  clampSearchOptions,
  dedupePlaceResults,
  filterAndRankPlaces,
  isPlaceOpenNow,
  isWithinKenyaBounds,
  mapTagsToPlaceCategory,
  OSM_ATTRIBUTION,
  roundCoordsTo3Decimals,
  sanitizePlaceText,
} from './relevance';
import type { PlaceResult } from './types';

function makePlace(overrides: Partial<PlaceResult> = {}): PlaceResult {
  return {
    id: 'node/1',
    source: 'osm',
    name: 'Kawa Specialty Coffee',
    category: 'Cafes & Chai',
    address: 'Ring Road Westlands, Nairobi',
    city: 'Nairobi',
    area: 'Westlands',
    coords: { lat: -1.265, lng: 36.805 },
    attribution: OSM_ATTRIBUTION,
    ...overrides,
  };
}

function makeTable(overrides: Partial<OpenTable> = {}): OpenTable {
  return {
    id: 'table-1',
    title: 'Morning Coffee Circle',
    placeName: 'Kawa Specialty Coffee',
    city: 'Nairobi',
    area: 'Westlands',
    address: 'Ring Road Westlands, Nairobi',
    coords: { lat: -1.265, lng: 36.805 },
    category: 'Cafes & Chai',
    locationAndTime: 'Westlands · Sat 10:00 AM',
    schedule: 'Sat, 10:00 AM',
    goingCount: '4 going',
    goingNum: 4,
    capacity: 10,
    description: 'Relaxed coffee and conversation.',
    whyVisit: 'Great Ethiopian and Kenyan pour-overs.',
    highlights: ['Coffee', 'Quiet patio'],
    bestTime: 'Morning',
    entryInfo: 'Free entry',
    hostName: 'Amina Wanjiku',
    createdAtIso: '2026-07-01T08:00:00.000Z',
    status: 'open',
    isOwnTable: false,
    ...overrides,
  };
}

describe('mapTagsToPlaceCategory', () => {
  it('drops excluded venues such as petrol stations, banks, clinics, lodging-only, and nightclubs', () => {
    expect(mapTagsToPlaceCategory({ amenity: 'fuel', name: 'Total Westlands' })).toBeNull();
    expect(mapTagsToPlaceCategory({ amenity: 'atm', name: 'KCB ATM' })).toBeNull();
    expect(mapTagsToPlaceCategory({ amenity: 'bank', name: 'Equity Bank' })).toBeNull();
    expect(mapTagsToPlaceCategory({ amenity: 'clinic', name: 'Aga Khan Clinic' })).toBeNull();
    expect(mapTagsToPlaceCategory({ amenity: 'nightclub', name: 'Club Neon' })).toBeNull();
    expect(mapTagsToPlaceCategory({ amenity: 'bar', name: 'Sports Bar' })).toBeNull();
    expect(mapTagsToPlaceCategory({ tourism: 'hotel', name: 'Transit Hotel' })).toBeNull();
  });

  it('keeps and categorizes relevant places across all 5 ThirdPlace categories', () => {
    expect(mapTagsToPlaceCategory({ amenity: 'cafe' })).toBe('Cafes & Chai');
    expect(
      mapTagsToPlaceCategory({ amenity: 'restaurant', cuisine: 'coffee_shop;tea' }),
    ).toBe('Cafes & Chai');
    expect(mapTagsToPlaceCategory({ shop: 'tea' })).toBe('Cafes & Chai');

    expect(mapTagsToPlaceCategory({ leisure: 'park' })).toBe('Parks & Trails');
    expect(mapTagsToPlaceCategory({ route: 'hiking' })).toBe('Parks & Trails');
    expect(mapTagsToPlaceCategory({ boundary: 'national_park' })).toBe('Parks & Trails');

    expect(mapTagsToPlaceCategory({ amenity: 'marketplace' })).toBe('Markets & Music');
    expect(mapTagsToPlaceCategory({ amenity: 'arts_centre' })).toBe('Markets & Music');

    expect(mapTagsToPlaceCategory({ natural: 'beach' })).toBe('Lakeside & Coast');
    expect(
      mapTagsToPlaceCategory({ natural: 'water', tourism: 'viewpoint' }),
    ).toBe('Lakeside & Coast');

    expect(mapTagsToPlaceCategory({ tourism: 'museum' })).toBe('Culture & Heritage');
    expect(mapTagsToPlaceCategory({ historic: 'monument' })).toBe('Culture & Heritage');
    expect(mapTagsToPlaceCategory({ amenity: 'library' })).toBe('Culture & Heritage');
  });

  it('only includes places of worship when tagged with heritage or tourism', () => {
    expect(mapTagsToPlaceCategory({ amenity: 'place_of_worship' })).toBeNull();
    expect(
      mapTagsToPlaceCategory({ amenity: 'place_of_worship', tourism: 'attraction' }),
    ).toBe('Culture & Heritage');
    expect(
      mapTagsToPlaceCategory({ amenity: 'place_of_worship', historic: 'church' }),
    ).toBe('Culture & Heritage');
  });
});

describe('Kenya bounds, coordinate rounding, clamping, and sanitization', () => {
  it('accepts coordinates inside Kenya and drops coordinates outside Kenya', () => {
    expect(isWithinKenyaBounds({ lat: -1.286, lng: 36.817 })).toBe(true); // Nairobi
    expect(isWithinKenyaBounds({ lat: -4.043, lng: 39.668 })).toBe(true); // Mombasa
    expect(isWithinKenyaBounds({ lat: -0.091, lng: 34.768 })).toBe(true); // Kisumu
    expect(isWithinKenyaBounds({ lat: 51.507, lng: -0.127 })).toBe(false); // London
    expect(isWithinKenyaBounds({ lat: 0.347, lng: 32.582 })).toBe(false); // Kampala
  });

  it('rounds coordinates to 3 decimals (~100m privacy precision)', () => {
    expect(roundCoordsTo3Decimals({ lat: -1.286389, lng: 36.817223 })).toEqual({
      lat: -1.286,
      lng: 36.817,
    });
  });

  it('clamps query length to 80 chars, radiusKm to [1, 50], and limit to [1, 20]', () => {
    const longQuery = 'a'.repeat(120);
    expect(clampPlacesQuery(longQuery)).toHaveLength(80);

    const clamped = clampSearchOptions({
      query: '  chai   bar  <script> ',
      radiusKm: 250,
      limit: 100,
    });
    expect(clamped.radiusKm).toBe(50);
    expect(clamped.limit).toBe(20);
    expect(clamped.query).toBe('chai bar script');

    const minClamped = clampSearchOptions({ radiusKm: 0, limit: -4 });
    expect(minClamped.radiusKm).toBe(1);
    expect(minClamped.limit).toBe(1);
  });

  it('sanitizes control characters and strips unsafe URLs during deduplication', () => {
    const dirty = makePlace({
      id: 'node/99',
      name: 'Bomas\n<script>Cafe</script>',
      website: 'javascript:alert(1)',
    });
    const out = dedupePlaceResults([dirty]);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe('Bomas script Cafe /script');
    expect(out[0].website).toBeUndefined();
  });
});

describe('filterAndRankPlaces', () => {
  it('drops results outside Kenya and results without a name', () => {
    const outside = makePlace({
      id: 'node/outside',
      name: 'Kampala Roastery',
      coords: { lat: 0.347, lng: 32.582 },
    });
    const nameless = makePlace({ id: 'node/nameless', name: '   ' });
    const valid = makePlace({ id: 'node/valid', name: 'Karura Chai Banda' });

    const filtered = filterAndRankPlaces([outside, nameless, valid]);
    expect(filtered.map((p) => p.id)).toEqual(['node/valid']);
  });

  it('merges/removes duplicates of already-shown local tables within 150m', () => {
    const duplicateOfLocal = makePlace({
      id: 'node/10',
      name: 'Kawa Specialty Coffee',
      coords: { lat: -1.2655, lng: 36.8055 }, // ~78m away
    });
    const distinctCafe = makePlace({
      id: 'node/11',
      name: 'Tin Roof Cafe',
      coords: { lat: -1.321, lng: 36.706 },
      area: 'Karen',
    });

    const filtered = filterAndRankPlaces([duplicateOfLocal, distinctCafe], {
      localTables: [makeTable()],
      allTables: [makeTable()],
    });

    expect(filtered.map((p) => p.id)).toEqual(['node/11']);
  });

  it('annotates existingTablesCount when a map place already has tables in the full directory', () => {
    const matchingOtherFilter = makePlace({
      id: 'node/10',
      name: 'Kawa Specialty Coffee',
      coords: { lat: -1.265, lng: 36.805 },
    });

    const filtered = filterAndRankPlaces([matchingOtherFilter], {
      localTables: [], // e.g., user filtered by another date so it isn't in localTables
      allTables: [
        makeTable({ id: 't1', placeSource: 'osm', placeSourceId: 'node/10' }),
        makeTable({ id: 't2', placeSource: 'osm', placeSourceId: 'node/10' }),
      ],
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0].existingTablesCount).toBe(2);
    expect(filtered[0].existingTableIds).toEqual(['t1', 't2']);
  });

  it('ranks exact text match and closer places with hours/website higher', () => {
    const exactMatch = makePlace({
      id: 'node/exact',
      name: 'Karura Forest',
      category: 'Parks & Trails',
      coords: { lat: -1.241, lng: 36.832 },
      openingHours: 'Mo-Su 06:00-18:00',
      website: 'https://friendsofkarura.org',
    });
    const partialFar = makePlace({
      id: 'node/far',
      name: 'Old Karura Trail Post',
      category: 'Parks & Trails',
      coords: { lat: -1.12, lng: 36.95 },
    });

    const ranked = filterAndRankPlaces([partialFar, exactMatch], {
      query: 'Karura Forest',
      near: { lat: -1.265, lng: 36.815 },
      categories: ['Parks & Trails'],
    });

    expect(ranked[0].id).toBe('node/exact');
    expect(ranked[0].distanceKm).toBeTypeOf('number');
  });
});

describe('isPlaceOpenNow', () => {
  it('handles 24/7, open window, closed window, and unparseable values', () => {
    expect(isPlaceOpenNow('24/7')).toBe('open');
    expect(isPlaceOpenNow(undefined)).toBeNull();

    // Wednesday 10:30 local time
    const wedMorning = new Date(2026, 6, 8, 10, 30, 0);
    expect(isPlaceOpenNow('Mo-Fr 07:00-18:00', wedMorning)).toBe('open');
    expect(isPlaceOpenNow('Mo-Fr 12:00-18:00', wedMorning)).toBe('closed');
    expect(isPlaceOpenNow('Sa-Su 08:00-16:00', wedMorning)).toBeNull();
  });
});

describe('sanitizePlaceText', () => {
  it('removes angle brackets and collapses whitespace', () => {
    expect(sanitizePlaceText('  <b>Java</b>\tHouse  ')).toBe('b Java /b House');
  });
});
