import type { OpenTable } from '../data/neighbors';

export type VenueSizeTier = 'small' | 'medium' | 'large';

export interface VenueSizeInfo {
  size: VenueSizeTier;
  maxCapacity: number;
  label: string;
  range: string;
  dotClass: string;
  badgeClass: string;
}

export interface NeighborhoodBucket {
  neighborhood: string;
  tables: OpenTable[];
}

export interface CityBucket {
  city: string;
  count: number;
  neighborhoods: NeighborhoodBucket[];
}

export interface CountyBucket {
  county: string;
  count: number;
  sizeCounts: Record<VenueSizeTier, number>;
  cities: CityBucket[];
}

export const VENUE_SIZE_ORDER: Record<VenueSizeTier, number> = {
  small: 0,
  medium: 1,
  large: 2,
};

export const VENUE_SIZE_META: Record<
  VenueSizeTier,
  { label: string; defaultRange: string; dotClass: string; badgeClass: string }
> = {
  small: {
    label: 'Small',
    defaultRange: '2 to 15',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  medium: {
    label: 'Medium',
    defaultRange: '16 to 49',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  large: {
    label: 'Large',
    defaultRange: '50+',
    dotClass: 'bg-rose-500',
    badgeClass: 'bg-rose-50 text-rose-900 border-rose-200',
  },
};

export const CITY_TO_COUNTY: Record<string, string> = {
  Nairobi: 'Nairobi County',
  Mombasa: 'Mombasa County',
  Kisumu: 'Kisumu County',
  Nakuru: 'Nakuru County',
  Naivasha: 'Nakuru County',
  Eldoret: 'Uasin Gishu County',
  Diani: 'Kwale County',
  Kwale: 'Kwale County',
  Kilifi: 'Kilifi County',
  Watamu: 'Kilifi County',
  Malindi: 'Kilifi County',
  Lamu: 'Lamu County',
  Narok: 'Narok County',
  Kajiado: 'Kajiado County',
  Nyeri: 'Nyeri County',
  Nanyuki: 'Laikipia County',
  Nyahururu: 'Laikipia County',
  Kericho: 'Kericho County',
  Baringo: 'Baringo County',
  Iten: 'Elgeyo-Marakwet County',
  Samburu: 'Samburu County',
  Machakos: 'Machakos County',
  Kiambu: 'Kiambu County',
  Thika: 'Kiambu County',
  Kakamega: 'Kakamega County',
  Kitale: 'Trans Nzoia County',
  Kisii: 'Kisii County',
  'Homa Bay': 'Homa Bay County',
  Migori: 'Migori County',
  Siaya: 'Siaya County',
  Bungoma: 'Bungoma County',
  Voi: 'Taita Taveta County',
  Meru: 'Meru County',
  Embu: 'Embu County',
  Isiolo: 'Isiolo County',
  Marsabit: 'Marsabit County',
  Lodwar: 'Turkana County',
  Garissa: 'Garissa County',
  Kitui: 'Kitui County',
  Makueni: 'Makueni County',
  Mandera: 'Mandera County',
  'Tana River': 'Tana River County',
  Kenya: 'Nationwide',
};

const LARGE_VENUE_PATTERN =
  /\b(national park|national reserve|conservancy|sanctuary|forest|arboretum|waterfront|beach|falls|crater|museum|island|hills|garden|gardens|camp|park|klubhouse|festival|carnival|rally|holiday|day|safari|lake|river|marine|bomas|market|markets|mall|ruins|fort)\b/i;

const SMALL_VENUE_PATTERN =
  /\b(kiosk|pop-up|roasters|point zero|cool beans|mugshot|jahazi|lakeside coffee|kijani|nook|petite|naivas caf|to go|tin roof)\b/i;

export function getCountyForCity(city: string, explicitCounty?: string): string {
  if (explicitCounty && explicitCounty.trim()) return explicitCounty.trim();
  return CITY_TO_COUNTY[city] ?? `${city} County`;
}

export function getVenueSizeInfo(place: OpenTable): VenueSizeInfo {
  const text = `${place.placeName} ${place.title} ${place.area}`.toLowerCase();

  let size: VenueSizeTier;
  let maxCapacity: number;

  if (place.venueSize) {
    size = place.venueSize;
    maxCapacity =
      typeof place.capacity === 'number' && place.capacity > 0
        ? place.capacity
        : size === 'small'
          ? 12
          : size === 'medium'
            ? 36
            : 120;
  } else if (LARGE_VENUE_PATTERN.test(text) || place.category === 'Parks & Trails' || place.category === 'Lakeside & Coast' || place.category === 'Culture & Heritage') {
    size = 'large';
    maxCapacity = typeof place.capacity === 'number' && place.capacity >= 50 ? place.capacity : 120;
  } else if (SMALL_VENUE_PATTERN.test(text)) {
    size = 'small';
    maxCapacity = typeof place.capacity === 'number' && place.capacity <= 15 ? place.capacity : 12;
  } else if (typeof place.capacity === 'number' && place.capacity > 0) {
    if (place.capacity <= 10) {
      size = 'small';
      maxCapacity = place.capacity;
    } else if (place.capacity <= 49) {
      size = 'medium';
      maxCapacity = place.capacity;
    } else {
      size = 'large';
      maxCapacity = place.capacity;
    }
  } else {
    size = 'medium';
    maxCapacity = 30;
  }

  const meta = VENUE_SIZE_META[size];
  const range =
    place.capacityRange?.trim() ||
    (size === 'small'
      ? `2 to ${Math.max(4, Math.min(15, maxCapacity))}`
      : size === 'medium'
        ? `16 to ${Math.max(20, Math.min(49, maxCapacity))}`
        : '50+');

  return {
    size,
    maxCapacity,
    label: meta.label,
    range,
    dotClass: meta.dotClass,
    badgeClass: meta.badgeClass,
  };
}

export function sortTablesByVenueSize(tables: OpenTable[]): OpenTable[] {
  return [...tables].sort((a, b) => {
    const sa = getVenueSizeInfo(a);
    const sb = getVenueSizeInfo(b);
    const tierDiff = VENUE_SIZE_ORDER[sa.size] - VENUE_SIZE_ORDER[sb.size];
    if (tierDiff !== 0) return tierDiff;
    const capDiff = sa.maxCapacity - sb.maxCapacity;
    if (capDiff !== 0) return capDiff;
    return a.placeName.localeCompare(b.placeName);
  });
}

export function groupTablesByHierarchy(tables: OpenTable[]): CountyBucket[] {
  const countyMap = new Map<string, Map<string, Map<string, OpenTable[]>>>();

  for (const table of tables) {
    const county = getCountyForCity(table.city, table.county);
    const city = table.city || 'Kenya';
    const hood = table.area?.trim() || city;

    let cityMap = countyMap.get(county);
    if (!cityMap) {
      cityMap = new Map();
      countyMap.set(county, cityMap);
    }

    let hoodMap = cityMap.get(city);
    if (!hoodMap) {
      hoodMap = new Map();
      cityMap.set(city, hoodMap);
    }

    let list = hoodMap.get(hood);
    if (!list) {
      list = [];
      hoodMap.set(hood, list);
    }
    list.push(table);
  }

  return Array.from(countyMap.entries())
    .sort(([a], [b]) => {
      if (a === 'Nationwide') return 1;
      if (b === 'Nationwide') return -1;
      return a.localeCompare(b);
    })
    .map(([county, cityMap]) => {
      const sizeCounts: Record<VenueSizeTier, number> = { small: 0, medium: 0, large: 0 };
      let count = 0;

      const cities: CityBucket[] = Array.from(cityMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([city, hoodMap]) => {
          let cityCount = 0;
          const neighborhoods: NeighborhoodBucket[] = Array.from(hoodMap.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([neighborhood, list]) => {
              const sorted = sortTablesByVenueSize(list);
              for (const item of sorted) {
                sizeCounts[getVenueSizeInfo(item).size] += 1;
                count += 1;
                cityCount += 1;
              }
              return { neighborhood, tables: sorted };
            });

          return { city, count: cityCount, neighborhoods };
        });

      return { county, count, sizeCounts, cities };
    });
}
