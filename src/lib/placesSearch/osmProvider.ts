import { isSupabaseConfigured, supabase } from '../../supabaseClient';
import type { Coordinates, PlaceCategory } from '../../types';
import { haversineKm } from '../geo';
import { sanitizeHttpUrl } from '../validation';
import {
  isWithinKenyaBounds,
  mapTagsToPlaceCategory,
  OSM_ATTRIBUTION,
  roundCoordsTo3Decimals,
  sanitizePlaceText,
} from './relevance';
import {
  PlacesProvider,
  PlacesSearchError,
  PlacesSearchResponse,
  PlaceResult,
  PlaceSource,
} from './types';

function createAbortError(): PlacesSearchError {
  return new PlacesSearchError('ABORTED', 'Search was cancelled.');
}

async function fetchWithEdgeFunction(
  source: PlaceSource,
  params: {
    query?: string;
    near?: Coordinates;
    radiusKm: number;
    categories: PlaceCategory[];
    limit: number;
    signal?: AbortSignal;
  },
): Promise<PlacesSearchResponse> {
  if (!supabase || !isSupabaseConfigured) {
    throw new PlacesSearchError('PROVIDER_ERROR', 'Supabase backend is not configured.');
  }
  if (params.signal?.aborted) {
    throw createAbortError();
  }

  const roundedNear = params.near ? roundCoordsTo3Decimals(params.near) : undefined;
  const { data, error } = await supabase.functions.invoke('places-search', {
    body: {
      query: params.query,
      lat: roundedNear?.lat,
      lng: roundedNear?.lng,
      radiusKm: params.radiusKm,
      categories: params.categories,
      limit: params.limit,
    },
  });

  if (params.signal?.aborted) {
    throw createAbortError();
  }

  if (error) {
    const msg = error.message || 'Map search request failed.';
    if (msg.includes('429') || msg.toLowerCase().includes('rate limit')) {
      throw new PlacesSearchError('RATE_LIMITED', 'You have reached the hourly map search limit.');
    }
    throw new PlacesSearchError('PROVIDER_ERROR', msg);
  }

  const payload = (data || {}) as {
    results?: PlaceResult[];
    totalBeforeFilter?: number;
    cached?: boolean;
    provider?: PlaceSource;
    attribution?: string;
    code?: string;
    error?: string;
  };

  if (payload.code === 'RATE_LIMITED') {
    throw new PlacesSearchError('RATE_LIMITED', payload.error || 'Hourly map search limit reached.');
  }

  if (payload.error && !Array.isArray(payload.results)) {
    throw new PlacesSearchError('PROVIDER_ERROR', payload.error);
  }

  return {
    results: Array.isArray(payload.results) ? payload.results : [],
    totalBeforeFilter:
      typeof payload.totalBeforeFilter === 'number'
        ? payload.totalBeforeFilter
        : Array.isArray(payload.results)
          ? payload.results.length
          : 0,
    provider: payload.provider || source,
    attribution: payload.attribution || OSM_ATTRIBUTION,
    cached: Boolean(payload.cached),
  };
}

function buildDemoOverpassQuery(
  near: Coordinates,
  radiusKm: number,
  categories: PlaceCategory[],
): string {
  const radiusMeters = Math.round(Math.min(50, Math.max(1, radiusKm)) * 1000);
  const active =
    categories.length > 0
      ? categories
      : ([
          'Cafes & Chai',
          'Parks & Trails',
          'Markets & Music',
          'Lakeside & Coast',
          'Culture & Heritage',
        ] as PlaceCategory[]);
  const around = `(around:${radiusMeters},${near.lat.toFixed(3)},${near.lng.toFixed(3)})`;
  const clauses: string[] = [];

  if (active.includes('Cafes & Chai')) {
    clauses.push(`nwr["amenity"="cafe"]["name"]${around};`);
    clauses.push(`nwr["shop"~"^(coffee|tea)$"]["name"]${around};`);
  }
  if (active.includes('Parks & Trails')) {
    clauses.push(`nwr["leisure"~"^(park|garden|nature_reserve)$"]["name"]${around};`);
    clauses.push(`nwr["tourism"="picnic_site"]["name"]${around};`);
  }
  if (active.includes('Markets & Music')) {
    clauses.push(
      `nwr["amenity"~"^(marketplace|community_centre|arts_centre|music_venue)$"]["name"]${around};`,
    );
  }
  if (active.includes('Lakeside & Coast')) {
    clauses.push(`nwr["natural"="beach"]["name"]${around};`);
    clauses.push(`nwr["leisure"="beach_resort"]["name"]${around};`);
  }
  if (active.includes('Culture & Heritage')) {
    clauses.push(`nwr["tourism"~"^(museum|gallery)$"]["name"]${around};`);
    clauses.push(`nwr["amenity"="library"]["name"]${around};`);
    clauses.push(`nwr["historic"]["name"]${around};`);
  }

  return `[out:json][timeout:12];(${clauses.join('')});out center tags 35;`;
}

async function fetchOsmDemoPhoton(params: {
  query: string;
  near?: Coordinates;
  limit: number;
  signal?: AbortSignal;
}): Promise<{ rawCount: number; results: PlaceResult[] }> {
  const url = new URL('https://photon.komoot.io/api/');
  url.searchParams.set('q', params.query);
  url.searchParams.set('bbox', '33.8,-4.9,42.1,5.5');
  url.searchParams.set('lang', 'en');
  url.searchParams.set('limit', String(Math.min(20, Math.max(params.limit * 2, 12))));
  if (params.near) {
    url.searchParams.set('lat', params.near.lat.toFixed(3));
    url.searchParams.set('lon', params.near.lng.toFixed(3));
  }

  const res = await fetch(url.toString(), { signal: params.signal });
  if (res.status === 429) {
    throw new PlacesSearchError('RATE_LIMITED', 'Map provider is busy right now. Try again shortly.');
  }
  if (!res.ok) {
    throw new PlacesSearchError('PROVIDER_ERROR', 'Map search service returned an error.');
  }

  const json = (await res.json()) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: Record<string, unknown>;
    }>;
  };
  const features = Array.isArray(json.features) ? json.features : [];
  const results: PlaceResult[] = [];

  for (const feat of features) {
    const coordsArr = feat.geometry?.coordinates;
    if (!Array.isArray(coordsArr) || coordsArr.length < 2) continue;
    const lng = Number(coordsArr[0]);
    const lat = Number(coordsArr[1]);
    if (!isWithinKenyaBounds({ lat, lng })) continue;

    const props = feat.properties || {};
    const countryCode = String(props.countrycode || '').toLowerCase();
    if (countryCode && countryCode !== 'ke') continue;

    const osmKey = sanitizeTextFallback(props.osm_key).toLowerCase();
    const osmValue = sanitizeTextFallback(props.osm_value).toLowerCase();
    const mappedCategory = mapTagsToPlaceCategory(
      osmKey && osmValue ? { [osmKey]: osmValue } : {},
    );
    if (!mappedCategory) continue;

    const name = sanitizePlaceText(props.name, 120);
    if (!name) continue;

    const city =
      sanitizePlaceText(props.city || props.county || props.state, 60) || 'Kenya';
    const area =
      sanitizePlaceText(props.district || props.locality || props.street, 80) || city;
    const addrParts = [
      sanitizePlaceText(props.street, 80),
      area !== city ? area : '',
      city,
    ].filter(Boolean);

    const osmId = String(props.osm_id || `${lat.toFixed(4)},${lng.toFixed(4)}`);
    const osmType = sanitizeTextFallback(props.osm_type) || 'N';

    results.push({
      id: `osm:${osmType}:${osmId}`,
      source: 'osm',
      name,
      category: mappedCategory,
      address: addrParts.join(', ') || `${area}, ${city}`,
      city,
      area,
      coords: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
      distanceKm: params.near ? Number(haversineKm(params.near, { lat, lng }).toFixed(2)) : undefined,
      website: sanitizeHttpUrl(
        typeof props.website === 'string' ? props.website : undefined,
      ) ?? undefined,
      attribution: OSM_ATTRIBUTION,
    });
  }

  return { rawCount: features.length, results };
}

async function fetchOsmDemoOverpass(params: {
  near: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  signal?: AbortSignal;
}): Promise<{ rawCount: number; results: PlaceResult[] }> {
  const ql = buildDemoOverpassQuery(params.near, params.radiusKm, params.categories);
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(ql)}`,
    signal: params.signal,
  });

  if (res.status === 429) {
    throw new PlacesSearchError('RATE_LIMITED', 'Map search limit reached. Please wait a moment.');
  }
  if (!res.ok) {
    throw new PlacesSearchError('PROVIDER_ERROR', 'OpenStreetMap Overpass is temporarily unavailable.');
  }

  const data = (await res.json()) as { elements?: Array<Record<string, unknown>> };
  const elements = Array.isArray(data.elements) ? data.elements : [];
  const results: PlaceResult[] = [];

  for (const el of elements) {
    const tags =
      el.tags && typeof el.tags === 'object' ? (el.tags as Record<string, string | undefined>) : {};
    const name = sanitizePlaceText(tags.name, 120);
    if (!name) continue;

    const center =
      el.center && typeof el.center === 'object'
        ? (el.center as { lat?: unknown; lon?: unknown })
        : undefined;
    const lat = Number(el.lat ?? center?.lat);
    const lng = Number(el.lon ?? center?.lon);
    if (!isWithinKenyaBounds({ lat, lng })) continue;

    const category = mapTagsToPlaceCategory(tags);
    if (!category) continue;
    if (params.categories.length > 0 && !params.categories.includes(category)) continue;

    const city = sanitizePlaceText(tags['addr:city'] || tags['addr:county'], 60) || 'Kenya';
    const area =
      sanitizePlaceText(tags['addr:suburb'] || tags['addr:street'] || tags['addr:neighbourhood'], 80) ||
      city;
    const addressParts = [
      sanitizePlaceText(tags['addr:street'], 80),
      area !== city ? area : '',
      city,
    ].filter(Boolean);

    const elType = sanitizePlaceText(el.type, 20) || 'node';
    const elId = sanitizePlaceText(String(el.id ?? ''), 60);
    if (!elId) continue;

    results.push({
      id: `osm:${elType}:${elId}`,
      source: 'osm',
      name,
      category,
      address: addressParts.join(', ') || `${area}, ${city}`,
      city,
      area,
      coords: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
      distanceKm: Number(haversineKm(params.near, { lat, lng }).toFixed(2)),
      website:
        sanitizeHttpUrl(tags.website || tags['contact:website'] || tags.url) ?? undefined,
      phone: sanitizePlaceText(tags.phone || tags['contact:phone'], 40) || undefined,
      openingHours: sanitizePlaceText(tags.opening_hours, 120) || undefined,
      attribution: OSM_ATTRIBUTION,
    });
  }

  return { rawCount: elements.length, results };
}

function sanitizeTextFallback(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export const osmPlacesProvider: PlacesProvider = {
  source: 'osm',
  attribution: OSM_ATTRIBUTION,
  async search(params) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new PlacesSearchError('OFFLINE', 'You appear to be offline. Connect to search the map.');
    }

    if (isSupabaseConfigured && supabase) {
      return fetchWithEdgeFunction('osm', params);
    }

    // Demo mode (no Supabase): only hit OpenStreetMap when explicitly triggered by user
    if (!params.explicitUserTrigger) {
      throw new PlacesSearchError(
        'INVALID_INPUT',
        'Tap "Search the map" to look up places on OpenStreetMap.',
      );
    }

    try {
      if (params.query) {
        const res = await fetchOsmDemoPhoton({
          query: params.query,
          near: params.near,
          limit: params.limit,
          signal: params.signal,
        });
        return {
          results: res.results,
          totalBeforeFilter: res.rawCount,
          provider: 'osm',
          attribution: OSM_ATTRIBUTION,
          cached: false,
        };
      }

      if (params.near) {
        const res = await fetchOsmDemoOverpass({
          near: params.near,
          radiusKm: params.radiusKm,
          categories: params.categories,
          signal: params.signal,
        });
        return {
          results: res.results,
          totalBeforeFilter: res.rawCount,
          provider: 'osm',
          attribution: OSM_ATTRIBUTION,
          cached: false,
        };
      }

      return {
        results: [],
        totalBeforeFilter: 0,
        provider: 'osm',
        attribution: OSM_ATTRIBUTION,
        cached: false,
      };
    } catch (err) {
      if (err instanceof PlacesSearchError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw createAbortError();
      }
      throw new PlacesSearchError(
        'PROVIDER_ERROR',
        err instanceof Error ? err.message : 'Unable to reach OpenStreetMap right now.',
      );
    }
  },
};

export function createEdgeBackedProvider(source: 'google' | 'mapbox'): PlacesProvider {
  return {
    source,
    attribution: source === 'google' ? 'Google Places' : '© Mapbox',
    async search(params) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new PlacesSearchError('OFFLINE', 'You appear to be offline.');
      }
      return fetchWithEdgeFunction(source, params);
    },
  };
}
