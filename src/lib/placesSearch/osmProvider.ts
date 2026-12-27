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

const FRIENDLY_PROVIDER_ERROR =
  'Map search is temporarily unavailable. Please try again in a moment.';

async function extractEdgeFunctionError(error: unknown): Promise<{
  status?: number;
  code?: string;
  message: string;
}> {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    message?: string;
    context?: unknown;
  };
  let status: number | undefined;
  let code: string | undefined;
  let message = typeof errObj.message === 'string' ? errObj.message : '';

  const ctx = errObj.context as
    | { status?: number; clone?: () => Response; json?: () => Promise<unknown> }
    | undefined;
  if (ctx && typeof ctx === 'object') {
    if (typeof ctx.status === 'number') {
      status = ctx.status;
    }
    try {
      const target = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
      if (typeof target.json === 'function') {
        const parsed = (await target.json()) as { error?: unknown; code?: unknown } | null;
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.code === 'string') code = parsed.code;
          if (typeof parsed.error === 'string' && parsed.error.trim()) {
            message = parsed.error.trim();
          }
        }
      }
    } catch {
      // Ignore non-JSON error body
    }
  }

  const normalized = message.toLowerCase();
  if (
    !message ||
    normalized.includes('failed to send a request to the edge function') ||
    normalized.includes('relay error invoking the edge function') ||
    normalized.includes('edge function returned a non-2xx status code')
  ) {
    message = FRIENDLY_PROVIDER_ERROR;
  }

  return { status, code, message };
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
    const parsed = await extractEdgeFunctionError(error);
    if (
      parsed.status === 429 ||
      parsed.code === 'RATE_LIMITED' ||
      parsed.message.toLowerCase().includes('rate limit')
    ) {
      throw new PlacesSearchError('RATE_LIMITED', 'You have reached the hourly map search limit.');
    }
    throw new PlacesSearchError('PROVIDER_ERROR', parsed.message);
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

const OVERPASS_TIMEOUT_MS = 5500;
const NOMINATIM_TIMEOUT_MS = 5000;
const PHOTON_TIMEOUT_MS = 7000;

function createTimeoutSignal(
  userSignal?: AbortSignal,
  timeoutMs = OVERPASS_TIMEOUT_MS,
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const onUserAbort = () => {
    controller.abort();
  };

  if (userSignal) {
    if (userSignal.aborted) {
      controller.abort();
    } else {
      userSignal.addEventListener('abort', onUserAbort, { once: true });
    }
  }

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut && !(userSignal?.aborted ?? false),
    cleanup: () => {
      globalThis.clearTimeout(timer);
      if (userSignal) {
        userSignal.removeEventListener('abort', onUserAbort);
      }
    },
  };
}

function mapBroadPlaceCategory(
  tags: Record<string, string | undefined>,
  allowBroadHangouts: boolean,
): PlaceCategory | null {
  const strict = mapTagsToPlaceCategory(tags);
  if (strict) return strict;
  if (!allowBroadHangouts) return null;

  const amenity = (tags.amenity || '').toLowerCase().trim();
  const shop = (tags.shop || '').toLowerCase().trim();
  const tourism = (tags.tourism || '').toLowerCase().trim();

  if (
    amenity === 'restaurant' ||
    amenity === 'bakery' ||
    amenity === 'ice_cream' ||
    amenity === 'food_court' ||
    shop === 'bakery' ||
    shop === 'pastry'
  ) {
    return 'Cafes & Chai';
  }
  if (tourism === 'attraction' || tourism === 'viewpoint') {
    return 'Culture & Heritage';
  }
  return null;
}

async function fetchOsmDemoPhoton(params: {
  query: string;
  near?: Coordinates;
  limit: number;
  signal?: AbortSignal;
  allowBroadHangouts?: boolean;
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

  const reqTimeout = createTimeoutSignal(params.signal, PHOTON_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url.toString(), { signal: reqTimeout.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError' && !reqTimeout.didTimeout()) {
      throw createAbortError();
    }
    throw new PlacesSearchError('PROVIDER_ERROR', FRIENDLY_PROVIDER_ERROR);
  } finally {
    reqTimeout.cleanup();
  }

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
    const mappedCategory = mapBroadPlaceCategory(
      osmKey && osmValue ? { [osmKey]: osmValue } : {},
      Boolean(params.allowBroadHangouts),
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

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
] as const;

async function fetchOsmDemoOverpass(params: {
  near: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  signal?: AbortSignal;
}): Promise<{ rawCount: number; results: PlaceResult[] }> {
  const ql = buildDemoOverpassQuery(params.near, params.radiusKm, params.categories);
  const body = `data=${encodeURIComponent(ql)}`;

  let res: Response | null = null;
  let lastError: unknown = null;
  let sawRateLimit = false;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const reqTimeout = createTimeoutSignal(params.signal, OVERPASS_TIMEOUT_MS);
    try {
      const candidate = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body,
        signal: reqTimeout.signal,
      });
      if (candidate.ok) {
        res = candidate;
        break;
      }
      if (candidate.status === 429) {
        sawRateLimit = true;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError' && !reqTimeout.didTimeout()) {
        throw createAbortError();
      }
      lastError = err;
    } finally {
      reqTimeout.cleanup();
    }
  }

  if (!res) {
    if (sawRateLimit) {
      throw new PlacesSearchError('RATE_LIMITED', 'Map search limit reached. Please wait a moment.');
    }
    throw new PlacesSearchError(
      'PROVIDER_ERROR',
      lastError instanceof Error && lastError.message
        ? lastError.message
        : 'OpenStreetMap Overpass is temporarily unavailable.',
    );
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

function buildNominatimQueriesForCategories(
  categories: PlaceCategory[],
): { primary: string[]; broad: string[] } {
  if (categories.length === 0) {
    return {
      primary: ['cafe', 'park'],
      broad: ['restaurant', 'marketplace', 'museum'],
    };
  }
  const primary: string[] = [];
  const broad: string[] = [];
  if (categories.includes('Cafes & Chai')) {
    primary.push('cafe');
    broad.push('bakery', 'restaurant');
  }
  if (categories.includes('Parks & Trails')) {
    primary.push('park');
    broad.push('garden');
  }
  if (categories.includes('Markets & Music')) {
    primary.push('marketplace');
    broad.push('community centre');
  }
  if (categories.includes('Lakeside & Coast')) {
    primary.push('beach');
  }
  if (categories.includes('Culture & Heritage')) {
    primary.push('museum');
    broad.push('library', 'attraction');
  }
  return { primary, broad };
}

function inferCityFromNominatimAddr(address: Record<string, unknown> | undefined): string {
  if (!address) return 'Kenya';
  const raw =
    address.city || address.town || address.county || address.state_district || address.state;
  const cleaned = sanitizePlaceText(raw, 60);
  if (!cleaned) return 'Kenya';
  return cleaned.replace(/\s+County$/i, '');
}

function inferAreaFromNominatimAddr(
  address: Record<string, unknown> | undefined,
  city: string,
): string {
  if (!address) return city;
  const raw =
    address.suburb ||
    address.neighbourhood ||
    address.quarter ||
    address.village ||
    address.road;
  return sanitizePlaceText(raw, 80) || city;
}

async function queryNominatimViewbox(params: {
  term: string;
  near: Coordinates;
  radiusKm: number;
  limit: number;
  categories: PlaceCategory[];
  allowBroadHangouts: boolean;
  signal?: AbortSignal;
}): Promise<{ rawCount: number; results: PlaceResult[] }> {
  const deltaLat = params.radiusKm / 111;
  const deltaLng =
    params.radiusKm / (111 * Math.max(0.2, Math.cos((params.near.lat * Math.PI) / 180)));
  const viewbox = [
    (params.near.lng - deltaLng).toFixed(4),
    (params.near.lat + deltaLat).toFixed(4),
    (params.near.lng + deltaLng).toFixed(4),
    (params.near.lat - deltaLat).toFixed(4),
  ].join(',');

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', params.term);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('countrycodes', 'ke');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('extratags', '1');
  url.searchParams.set('accept-language', 'en');
  url.searchParams.set('viewbox', viewbox);
  url.searchParams.set('bounded', '1');
  url.searchParams.set('limit', String(Math.min(20, Math.max(params.limit, 12))));

  const reqTimeout = createTimeoutSignal(params.signal, NOMINATIM_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: reqTimeout.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError' && !reqTimeout.didTimeout()) {
      throw createAbortError();
    }
    throw new PlacesSearchError('PROVIDER_ERROR', FRIENDLY_PROVIDER_ERROR);
  } finally {
    reqTimeout.cleanup();
  }

  if (res.status === 429) {
    throw new PlacesSearchError('RATE_LIMITED', 'Map search limit reached. Please wait a moment.');
  }
  if (!res.ok) {
    throw new PlacesSearchError('PROVIDER_ERROR', FRIENDLY_PROVIDER_ERROR);
  }

  const rows = (await res.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(rows)) return { rawCount: 0, results: [] };

  const results: PlaceResult[] = [];
  for (const row of rows) {
    const lat = Number(row.lat);
    const lng = Number(row.lon);
    if (!isWithinKenyaBounds({ lat, lng })) continue;

    const distanceKm = Number(haversineKm(params.near, { lat, lng }).toFixed(2));
    if (distanceKm > params.radiusKm * 1.15) continue;

    const extratags =
      row.extratags && typeof row.extratags === 'object'
        ? (row.extratags as Record<string, string | undefined>)
        : {};
    const categoryKey = sanitizeTextFallback(row.category).toLowerCase();
    const typeVal = sanitizeTextFallback(row.type).toLowerCase();
    const mergedTags: Record<string, string | undefined> = {
      ...extratags,
      ...(categoryKey && typeVal ? { [categoryKey]: typeVal } : {}),
    };

    const mappedCategory = mapBroadPlaceCategory(mergedTags, params.allowBroadHangouts);
    if (!mappedCategory) continue;
    if (params.categories.length > 0 && !params.categories.includes(mappedCategory)) continue;

    const name = sanitizePlaceText(
      row.name || (row.display_name ? String(row.display_name).split(',')[0] : ''),
      120,
    );
    if (!name) continue;

    const addrObj =
      row.address && typeof row.address === 'object'
        ? (row.address as Record<string, unknown>)
        : undefined;
    const city = inferCityFromNominatimAddr(addrObj);
    const area = inferAreaFromNominatimAddr(addrObj, city);
    const displayAddr = sanitizePlaceText(row.display_name, 180) || `${area}, ${city}`;
    const osmType = sanitizePlaceText(row.osm_type, 20) || 'node';
    const osmId = sanitizePlaceText(String(row.osm_id ?? row.place_id ?? ''), 60);
    if (!osmId) continue;

    results.push({
      id: `osm:${osmType}:${osmId}`,
      source: 'osm',
      name,
      category: mappedCategory,
      address: displayAddr,
      city,
      area,
      coords: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
      distanceKm,
      website:
        sanitizeHttpUrl(extratags.website || extratags['contact:website'] || extratags.url) ??
        undefined,
      phone: sanitizePlaceText(extratags.phone || extratags['contact:phone'], 40) || undefined,
      openingHours: sanitizePlaceText(extratags.opening_hours, 120) || undefined,
      attribution: OSM_ATTRIBUTION,
    });
  }

  return { rawCount: rows.length, results };
}

async function fetchOsmNominatimNearby(params: {
  near: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  limit: number;
  signal?: AbortSignal;
}): Promise<{ rawCount: number; results: PlaceResult[] }> {
  const { primary, broad } = buildNominatimQueriesForCategories(params.categories);
  const collected: PlaceResult[] = [];
  let rawTotal = 0;

  for (const term of primary) {
    const batch = await queryNominatimViewbox({
      term,
      near: params.near,
      radiusKm: params.radiusKm,
      limit: params.limit,
      categories: params.categories,
      allowBroadHangouts: false,
      signal: params.signal,
    });
    rawTotal += batch.rawCount;
    collected.push(...batch.results);
    if (collected.length >= params.limit) break;
  }

  if (collected.length < 3) {
    for (const term of broad) {
      const batch = await queryNominatimViewbox({
        term,
        near: params.near,
        radiusKm: params.radiusKm,
        limit: params.limit,
        categories: params.categories,
        allowBroadHangouts: true,
        signal: params.signal,
      });
      rawTotal += batch.rawCount;
      collected.push(...batch.results);
      if (collected.length >= params.limit) break;
    }
  }

  return { rawCount: rawTotal, results: collected };
}

async function fetchOsmPhotonAreaFallback(params: {
  near: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  limit: number;
  signal?: AbortSignal;
}): Promise<{ rawCount: number; results: PlaceResult[] }> {
  let areaHint = '';
  const revTimeout = createTimeoutSignal(params.signal, 3500);
  try {
    const revUrl = new URL('https://photon.komoot.io/reverse');
    revUrl.searchParams.set('lat', params.near.lat.toFixed(3));
    revUrl.searchParams.set('lon', params.near.lng.toFixed(3));
    const revRes = await fetch(revUrl.toString(), { signal: revTimeout.signal });
    if (revRes.ok) {
      const revJson = (await revRes.json()) as {
        features?: Array<{ properties?: Record<string, unknown> }>;
      };
      const props = revJson.features?.[0]?.properties;
      if (props) {
        areaHint = sanitizePlaceText(
          props.city || props.county || props.district || props.state,
          40,
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError' && !revTimeout.didTimeout()) {
      throw createAbortError();
    }
  } finally {
    revTimeout.cleanup();
  }

  const baseKeyword =
    params.categories.length === 1
      ? params.categories[0] === 'Parks & Trails'
        ? 'park'
        : params.categories[0] === 'Markets & Music'
          ? 'market'
          : params.categories[0] === 'Lakeside & Coast'
            ? 'beach'
            : params.categories[0] === 'Culture & Heritage'
              ? 'museum'
              : 'cafe'
      : 'cafe';

  const query = areaHint ? `${baseKeyword} ${areaHint}` : baseKeyword;
  const photonRes = await fetchOsmDemoPhoton({
    query,
    near: params.near,
    limit: Math.max(params.limit, 12),
    signal: params.signal,
    allowBroadHangouts: true,
  });

  const withinRadius = photonRes.results.filter(
    (p) => typeof p.distanceKm !== 'number' || p.distanceKm <= params.radiusKm * 1.15,
  );
  return { rawCount: photonRes.rawCount, results: withinRadius };
}

function buildPhotonQueryCandidates(
  rawQuery: string,
  categories: PlaceCategory[],
  near?: Coordinates,
): string[] {
  const candidates: string[] = [];
  const push = (val: string) => {
    const cleaned = val.replace(/\s+/g, ' ').trim();
    if (cleaned.length >= 2 && !candidates.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      candidates.push(cleaned);
    }
  };

  const trimmed = rawQuery.trim();
  const inMatch = trimmed.match(/^(.+?)\s+in\s+(.+)$/i);
  const categoryKeyword =
    categories.length === 1
      ? categories[0] === 'Parks & Trails'
        ? 'park'
        : categories[0] === 'Markets & Music'
          ? 'market'
          : categories[0] === 'Lakeside & Coast'
            ? 'beach'
            : categories[0] === 'Culture & Heritage'
              ? 'museum'
              : 'cafe'
      : 'cafe';

  if (inMatch) {
    const topicPart = inMatch[1].trim();
    const areaPart = inMatch[2].replace(/,\s*kenya$/i, '').trim();
    const firstTopic = topicPart.split(/\s+/)[0]?.toLowerCase() || categoryKeyword;
    const shortArea = areaPart.split(',')[0]?.trim() || areaPart;

    if (areaPart) {
      push(`${firstTopic === 'coffee' ? 'coffee' : categoryKeyword} ${shortArea}`);
      if (firstTopic !== categoryKeyword) {
        push(`${categoryKeyword} ${shortArea}`);
      }
      if (areaPart.toLowerCase() !== shortArea.toLowerCase()) {
        push(`${categoryKeyword} ${areaPart}`);
      }
    }
  } else {
    push(trimmed);
  }

  if (near) {
    push(categoryKeyword);
  }

  if (candidates.length === 0) {
    push(trimmed);
  }

  return candidates.slice(0, 4);
}

async function searchDirectOsm(params: {
  query?: string;
  near?: Coordinates;
  radiusKm: number;
  categories: PlaceCategory[];
  limit: number;
  signal?: AbortSignal;
}): Promise<PlacesSearchResponse> {
  try {
    if (params.query) {
      const candidates = buildPhotonQueryCandidates(params.query, params.categories, params.near);
      const seenIds = new Set<string>();
      const collected: PlaceResult[] = [];
      let rawTotal = 0;
      let lastQueryErr: unknown = null;

      for (const candidate of candidates) {
        try {
          const res = await fetchOsmDemoPhoton({
            query: candidate,
            near: params.near,
            limit: params.limit,
            signal: params.signal,
            allowBroadHangouts: true,
          });
          rawTotal += res.rawCount;
          for (const place of res.results) {
            if (seenIds.has(place.id)) continue;
            if (
              params.near &&
              candidate === candidates[candidates.length - 1] &&
              candidates.length > 1 &&
              typeof place.distanceKm === 'number' &&
              place.distanceKm > Math.max(params.radiusKm * 1.5, 18)
            ) {
              continue;
            }
            seenIds.add(place.id);
            collected.push(place);
          }
          if (collected.length >= params.limit) break;
          // If the first focused query already returned good results, avoid extra requests
          if (collected.length >= 4) break;
        } catch (err) {
          if (
            err instanceof PlacesSearchError &&
            (err.code === 'ABORTED' || err.code === 'RATE_LIMITED')
          ) {
            throw err;
          }
          lastQueryErr = err;
        }
      }

      if (collected.length > 0 || !params.near) {
        if (collected.length === 0 && lastQueryErr) {
          throw lastQueryErr;
        }
        return {
          results: collected,
          totalBeforeFilter: rawTotal,
          provider: 'osm',
          attribution: OSM_ATTRIBUTION,
          cached: false,
        };
      }
      // Fall through to nearby search pipeline when query returned nothing or errored and coords are available
    }

    if (params.near) {
      let lastNonAbortErr: unknown = null;

      // 1. Try Overpass with strict 5.5s timeout
      try {
        const overpassRes = await fetchOsmDemoOverpass({
          near: params.near,
          radiusKm: params.radiusKm,
          categories: params.categories,
          signal: params.signal,
        });
        if (overpassRes.results.length > 0) {
          return {
            results: overpassRes.results,
            totalBeforeFilter: overpassRes.rawCount,
            provider: 'osm',
            attribution: OSM_ATTRIBUTION,
            cached: false,
          };
        }
      } catch (overpassErr) {
        if (overpassErr instanceof PlacesSearchError && overpassErr.code === 'ABORTED') {
          throw overpassErr;
        }
        lastNonAbortErr = overpassErr;
      }

      // 2. Fast Nominatim bounded viewbox lookup (~250ms, full CORS support)
      try {
        const nominatimRes = await fetchOsmNominatimNearby({
          near: params.near,
          radiusKm: params.radiusKm,
          categories: params.categories,
          limit: params.limit,
          signal: params.signal,
        });
        if (nominatimRes.results.length > 0) {
          return {
            results: nominatimRes.results,
            totalBeforeFilter: nominatimRes.rawCount,
            provider: 'osm',
            attribution: OSM_ATTRIBUTION,
            cached: false,
          };
        }
      } catch (nomErr) {
        if (nomErr instanceof PlacesSearchError && nomErr.code === 'ABORTED') {
          throw nomErr;
        }
        lastNonAbortErr = nomErr;
      }

      // 3. Photon reverse-geocode + local area fallback
      try {
        const photonRes = await fetchOsmPhotonAreaFallback({
          near: params.near,
          radiusKm: params.radiusKm,
          categories: params.categories,
          limit: params.limit,
          signal: params.signal,
        });
        return {
          results: photonRes.results,
          totalBeforeFilter: photonRes.rawCount,
          provider: 'osm',
          attribution: OSM_ATTRIBUTION,
          cached: false,
        };
      } catch (photonErr) {
        if (photonErr instanceof PlacesSearchError && photonErr.code === 'ABORTED') {
          throw photonErr;
        }
        if (lastNonAbortErr instanceof PlacesSearchError) {
          throw lastNonAbortErr;
        }
        throw photonErr;
      }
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
    throw new PlacesSearchError('PROVIDER_ERROR', FRIENDLY_PROVIDER_ERROR);
  }
}

export const osmPlacesProvider: PlacesProvider = {
  source: 'osm',
  attribution: OSM_ATTRIBUTION,
  async search(params) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new PlacesSearchError('OFFLINE', 'You appear to be offline. Connect to search the map.');
    }

    if (isSupabaseConfigured && supabase) {
      try {
        return await fetchWithEdgeFunction('osm', params);
      } catch (err) {
        if (
          err instanceof PlacesSearchError &&
          err.code === 'PROVIDER_ERROR' &&
          params.explicitUserTrigger
        ) {
          if (import.meta.env.DEV) {
            console.warn(
              '[ThirdPlace] places-search Edge Function unavailable, falling back to direct OpenStreetMap search.',
            );
          }
          return searchDirectOsm(params);
        }
        throw err;
      }
    }

    // Demo mode (no Supabase): only hit OpenStreetMap when explicitly triggered by user
    if (!params.explicitUserTrigger) {
      throw new PlacesSearchError(
        'INVALID_INPUT',
        'Tap "Search the map" to look up places on OpenStreetMap.',
      );
    }

    return searchDirectOsm(params);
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
