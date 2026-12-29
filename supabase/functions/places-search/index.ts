// Supabase Edge Function: places-search
// Deploy with: supabase functions deploy places-search
// Required secrets (Supabase Dashboard / CLI; NEVER in VITE_* client env):
//   SUPABASE_URL
//   SUPABASE_ANON_KEY
//   SUPABASE_SERVICE_ROLE_KEY
// Optional secrets:
//   PLACES_PROVIDER = 'osm' | 'google' | 'mapbox' (default 'osm')
//   PLACES_USER_AGENT = 'ThirdPlaceKenya/1.0 (https://thirdplacecoffee.online; thirdplacecoffeeke@gmail.com)'
//   PLACES_REFERER = 'https://thirdplacecoffee.online'
//   GOOGLE_PLACES_API_KEY
//   MAPBOX_ACCESS_TOKEN
//   ADMIN_ALLOWED_ORIGIN

declare const Deno: {
  env: {
    get: (key: string) => string | undefined;
  };
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};

type PlaceSource = 'osm' | 'google' | 'mapbox';
type PlaceCategory =
  | 'Cafes & Chai'
  | 'Parks & Trails'
  | 'Markets & Music'
  | 'Lakeside & Coast'
  | 'Culture & Heritage';

interface PlaceResult {
  id: string;
  source: PlaceSource;
  name: string;
  category: PlaceCategory;
  address: string;
  city: string;
  area: string;
  coords: { lat: number; lng: number };
  distanceKm?: number;
  website?: string;
  phone?: string;
  openingHours?: string;
  attribution: string;
}

const KENYA_BBOX = {
  minLat: -4.9,
  maxLat: 5.5,
  minLng: 33.8,
  maxLng: 42.1,
} as const;

const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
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
]);

const EXCLUDED_LODGING_ONLY = new Set([
  'hotel',
  'motel',
  'hostel',
  'guest_house',
  'apartment',
  'chalet',
]);

function isOriginAllowedForPlaces(requestOrigin: string): boolean {
  if (!requestOrigin) return false;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(requestOrigin);
  } catch {
    return false;
  }

  const explicitPlacesOrigins = (Deno.env.get('PLACES_ALLOWED_ORIGIN') || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (explicitPlacesOrigins.includes(requestOrigin)) return true;

  const adminAllowed = (Deno.env.get('ADMIN_ALLOWED_ORIGIN') || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (adminAllowed.includes(requestOrigin)) return true;

  const siteUrl = (Deno.env.get('SITE_URL') || '').replace(/\/+$/, '');
  if (siteUrl) {
    try {
      const siteOrigin = new URL(siteUrl);
      const reqHost = parsedOrigin.hostname.replace(/^www\./i, '');
      const siteHost = siteOrigin.hostname.replace(/^www\./i, '');
      if (parsedOrigin.protocol === siteOrigin.protocol && reqHost === siteHost) {
        return true;
      }
    } catch { /* invalid SITE_URL */ }
  }

  // Also allow the explicit production domain if SITE_url is set
  if (parsedOrigin.hostname === 'thirdplacecoffee.online') return true;

  // Allow localhost, private LAN dev IPs (mobile testing), Vercel previews, and AI Studio run.app previews
  if (
    /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(
      requestOrigin,
    )
  ) {
    return true;
  }
  if (
    parsedOrigin.protocol === 'https:' &&
    (parsedOrigin.hostname.endsWith('.vercel.app') || parsedOrigin.hostname.endsWith('.run.app'))
  ) {
    return true;
  }

  return false;
}

function buildCorsHeaders(req: Request): Record<string, string> {
  const requestOrigin = req.headers.get('origin') || '';
  const allowOrigin = isOriginAllowedForPlaces(requestOrigin) ? requestOrigin : '';

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-supabase-client-platform',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin;
  }
  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizeText(raw: unknown, maxLen = 160): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function isWithinKenya(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= KENYA_BBOX.minLat &&
    lat <= KENYA_BBOX.maxLat &&
    lng >= KENYA_BBOX.minLng &&
    lng <= KENYA_BBOX.maxLng
  );
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function mapOsmTagsToCategory(
  tags: Record<string, string | undefined>,
  allowBroadHangouts = false,
): PlaceCategory | null {
  const amenity = (tags.amenity || '').toLowerCase();
  const leisure = (tags.leisure || '').toLowerCase();
  const tourism = (tags.tourism || '').toLowerCase();
  const natural = (tags.natural || '').toLowerCase();
  const shop = (tags.shop || '').toLowerCase();
  const boundary = (tags.boundary || '').toLowerCase();
  const route = (tags.route || '').toLowerCase();
  const waterway = (tags.waterway || '').toLowerCase();
  const historic = (tags.historic || '').toLowerCase();
  const cuisine = (tags.cuisine || '').toLowerCase();

  if (
    EXCLUDED_PRIMARY_VALUES.has(amenity) ||
    EXCLUDED_PRIMARY_VALUES.has(tourism) ||
    EXCLUDED_PRIMARY_VALUES.has(leisure)
  ) {
    return null;
  }

  // Drop lodging-only venues unless they also explicitly carry a cafe/culture/beach tag
  const isLodging = EXCLUDED_LODGING_ONLY.has(tourism);

  if (
    amenity === 'cafe' ||
    (amenity === 'restaurant' && (cuisine.includes('coffee') || cuisine.includes('tea'))) ||
    shop === 'coffee' ||
    shop === 'tea'
  ) {
    return 'Cafes & Chai';
  }

  if (
    natural === 'beach' ||
    leisure === 'beach_resort' ||
    (natural === 'water' && Boolean(tourism || leisure)) ||
    (waterway === 'riverbank' && Boolean(leisure))
  ) {
    return 'Lakeside & Coast';
  }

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

  if (
    amenity === 'marketplace' ||
    amenity === 'community_centre' ||
    amenity === 'arts_centre' ||
    amenity === 'music_venue'
  ) {
    return 'Markets & Music';
  }

  if (
    tourism === 'museum' ||
    tourism === 'gallery' ||
    Boolean(historic && historic !== 'no') ||
    amenity === 'library' ||
    (amenity === 'place_of_worship' && Boolean(tourism || historic || tags.heritage))
  ) {
    return 'Culture & Heritage';
  }

  if (isLodging) {
    return null;
  }

  if (allowBroadHangouts) {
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
  }

  return null;
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

async function claimRateLimit(
  supabaseUrl: string,
  serviceRoleKey: string,
  bucketKey: string,
  limit: number,
): Promise<boolean> {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/check_and_increment_places_rate_limit`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_bucket_key: bucketKey,
      p_limit: limit,
      p_window_seconds: 3600,
    }),
  });
  if (!res.ok) return true; // Fail open on RPC infra hiccup to avoid false blocks
  const allowed = await res.json();
  return Boolean(allowed);
}

async function waitForProviderSlot(supabaseUrl: string, serviceRoleKey: string): Promise<void> {
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_places_provider_slot`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_min_interval_ms: 1050 }),
    });
    if (res.ok) {
      const waitMs = Number(await res.json());
      if (Number.isFinite(waitMs) && waitMs > 0) {
        await new Promise((r) => setTimeout(r, Math.min(waitMs, 3500)));
      }
    }
  } catch {
    // Non-blocking fallback
  }
}

function inferCityFromAddress(addressObj: Record<string, unknown> | undefined): string {
  if (!addressObj) return 'Kenya';
  const raw =
    addressObj.city ||
    addressObj.town ||
    addressObj.county ||
    addressObj.state_district ||
    addressObj.state;
  const cleaned = sanitizeText(raw, 60);
  if (!cleaned) return 'Kenya';
  return cleaned.replace(/\s+County$/i, '');
}

function inferAreaFromAddress(addressObj: Record<string, unknown> | undefined, city: string): string {
  if (!addressObj) return city;
  const raw =
    addressObj.suburb ||
    addressObj.neighbourhood ||
    addressObj.quarter ||
    addressObj.village ||
    addressObj.road;
  return sanitizeText(raw, 80) || city;
}

async function searchOsmNominatim(params: {
  query: string;
  near?: { lat: number; lng: number };
  radiusKm: number;
  limit: number;
  userAgent: string;
  referer: string;
  bounded?: boolean;
  allowBroadHangouts?: boolean;
}): Promise<{ rawCount: number; places: PlaceResult[] }> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', params.query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('countrycodes', 'ke');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('extratags', '1');
  url.searchParams.set('limit', String(Math.min(25, Math.max(params.limit * 2, 12))));
  url.searchParams.set('accept-language', 'en');

  if (params.near) {
    const deltaLat = params.radiusKm / 111;
    const deltaLng = params.radiusKm / (111 * Math.max(0.2, Math.cos((params.near.lat * Math.PI) / 180)));
    url.searchParams.set(
      'viewbox',
      `${(params.near.lng - deltaLng).toFixed(4)},${(params.near.lat + deltaLat).toFixed(4)},${(params.near.lng + deltaLng).toFixed(4)},${(params.near.lat - deltaLat).toFixed(4)}`,
    );
    if (params.bounded) {
      url.searchParams.set('bounded', '1');
    } else if (params.radiusKm <= 50) {
      url.searchParams.set('bounded', '0');
    }
  }

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': params.userAgent,
      Referer: params.referer,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(5500),
  });

  if (!res.ok) {
    throw new Error(`Nominatim responded with ${res.status}`);
  }

  const rows = (await res.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(rows)) return { rawCount: 0, places: [] };

  const places: PlaceResult[] = [];
  for (const row of rows) {
    const lat = Number(row.lat);
    const lng = Number(row.lon);
    if (!isWithinKenya(lat, lng)) continue;

    const distanceKm = params.near ? Number(haversineKm(params.near, { lat, lng }).toFixed(2)) : undefined;
    if (params.bounded && typeof distanceKm === 'number' && distanceKm > params.radiusKm * 1.15) {
      continue;
    }

    const extratags =
      row.extratags && typeof row.extratags === 'object'
        ? (row.extratags as Record<string, string | undefined>)
        : {};
    const categoryKey = sanitizeText(row.category, 40).toLowerCase();
    const typeVal = sanitizeText(row.type, 40).toLowerCase();
    const mergedTags: Record<string, string | undefined> = {
      ...extratags,
      ...(categoryKey && typeVal ? { [categoryKey]: typeVal } : {}),
    };

    const name = sanitizeText(row.name || (row.display_name ? String(row.display_name).split(',')[0] : ''), 120);
    if (!name) continue;

    const mappedCategory = mapOsmTagsToCategory(mergedTags, Boolean(params.allowBroadHangouts));
    if (!mappedCategory) continue;

    const addrObj =
      row.address && typeof row.address === 'object'
        ? (row.address as Record<string, unknown>)
        : undefined;
    const city = inferCityFromAddress(addrObj);
    const area = inferAreaFromAddress(addrObj, city);
    const displayAddr = sanitizeText(row.display_name, 180) || `${area}, ${city}`;
    const osmType = sanitizeText(row.osm_type, 20) || 'node';
    const osmId = sanitizeText(String(row.osm_id ?? row.place_id ?? ''), 60);
    if (!osmId) continue;

    places.push({
      id: `osm:${osmType}:${osmId}`,
      source: 'osm',
      name,
      category: mappedCategory,
      address: displayAddr,
      city,
      area,
      coords: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
      distanceKm,
      website: sanitizeHttpUrl(extratags.website || extratags['contact:website'] || extratags.url),
      phone: sanitizeText(extratags.phone || extratags['contact:phone'], 40) || undefined,
      openingHours: sanitizeText(extratags.opening_hours, 120) || undefined,
      attribution: OSM_ATTRIBUTION,
    });
  }

  return { rawCount: rows.length, places };
}

function buildOverpassQuery(near: { lat: number; lng: number }, radiusMeters: number, categories: PlaceCategory[]): string {
  const active = categories.length > 0 ? categories : Array.from(VALID_CATEGORIES);
  const around = `(around:${radiusMeters},${near.lat.toFixed(3)},${near.lng.toFixed(3)})`;
  const clauses: string[] = [];

  if (active.includes('Cafes & Chai')) {
    clauses.push(`nwr["amenity"="cafe"]["name"]${around};`);
    clauses.push(`nwr["shop"~"^(coffee|tea)$"]["name"]${around};`);
  }
  if (active.includes('Parks & Trails')) {
    clauses.push(`nwr["leisure"~"^(park|garden|nature_reserve)$"]["name"]${around};`);
    clauses.push(`nwr["tourism"="picnic_site"]["name"]${around};`);
    clauses.push(`nwr["boundary"="national_park"]["name"]${around};`);
  }
  if (active.includes('Markets & Music')) {
    clauses.push(`nwr["amenity"~"^(marketplace|community_centre|arts_centre|music_venue)$"]["name"]${around};`);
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

  return `[out:json][timeout:12];(${clauses.join('')});out center tags 40;`;
}

async function searchOsmOverpass(params: {
  near: { lat: number; lng: number };
  radiusKm: number;
  categories: PlaceCategory[];
  limit: number;
  userAgent: string;
  referer: string;
}): Promise<{ rawCount: number; places: PlaceResult[] }> {
  const radiusMeters = Math.round(Math.min(50, Math.max(1, params.radiusKm)) * 1000);
  const overpassQl = buildOverpassQuery(params.near, radiusMeters, params.categories);

  const overpassMirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter',
  ];

  let res: Response | null = null;
  let lastStatus: number | null = null;
  let lastError: unknown = null;

  for (const endpoint of overpassMirrors) {
    try {
      const candidate = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'User-Agent': params.userAgent,
          Referer: params.referer,
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(overpassQl)}`,
        signal: AbortSignal.timeout(5000),
      });
      if (candidate.ok) {
        res = candidate;
        break;
      }
      lastStatus = candidate.status;
    } catch (err) {
      lastError = err;
    }
  }

  if (!res) {
    if (lastStatus !== null) {
      throw new Error(`Overpass responded with ${lastStatus}`);
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('All Overpass endpoints are temporarily unavailable.');
  }

  const data = (await res.json()) as { elements?: Array<Record<string, unknown>> };
  const elements = Array.isArray(data.elements) ? data.elements : [];

  const places: PlaceResult[] = [];
  for (const el of elements) {
    const tags =
      el.tags && typeof el.tags === 'object' ? (el.tags as Record<string, string | undefined>) : {};
    const name = sanitizeText(tags.name, 120);
    if (!name) continue;

    const center =
      el.center && typeof el.center === 'object' ? (el.center as { lat?: unknown; lon?: unknown }) : undefined;
    const lat = Number(el.lat ?? center?.lat);
    const lng = Number(el.lon ?? center?.lon);
    if (!isWithinKenya(lat, lng)) continue;

    const mappedCategory = mapOsmTagsToCategory(tags);
    if (!mappedCategory) continue;
    if (params.categories.length > 0 && !params.categories.includes(mappedCategory)) continue;

    const city = sanitizeText(tags['addr:city'] || tags['addr:county'], 60) || 'Kenya';
    const area = sanitizeText(tags['addr:suburb'] || tags['addr:street'] || tags['addr:neighbourhood'], 80) || city;
    const addressParts = [
      sanitizeText(tags['addr:housenumber'], 20),
      sanitizeText(tags['addr:street'], 80),
      area !== city ? area : '',
      city,
    ].filter(Boolean);

    const elType = sanitizeText(el.type, 20) || 'node';
    const elId = sanitizeText(String(el.id ?? ''), 60);
    if (!elId) continue;

    places.push({
      id: `osm:${elType}:${elId}`,
      source: 'osm',
      name,
      category: mappedCategory,
      address: addressParts.join(', ') || `${area}, ${city}`,
      city,
      area,
      coords: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
      distanceKm: Number(haversineKm(params.near, { lat, lng }).toFixed(2)),
      website: sanitizeHttpUrl(tags.website || tags['contact:website'] || tags.url),
      phone: sanitizeText(tags.phone || tags['contact:phone'], 40) || undefined,
      openingHours: sanitizeText(tags.opening_hours, 120) || undefined,
      attribution: OSM_ATTRIBUTION,
    });
  }

  return { rawCount: elements.length, places };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/+$/, '');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server configuration incomplete.' }, 500, corsHeaders);
  }

  // Parse & validate payload
  const contentLength = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > 16384) {
    return jsonResponse({ error: 'Request body too large.' }, 413, corsHeaders);
  }

  let body: Record<string, unknown>;
  try {
    const rawBody = await req.text();
    if (rawBody.length > 16384) return jsonResponse({ error: 'Request body too large.' }, 413, corsHeaders);
    body = JSON.parse(rawBody || '{}') as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  const query = sanitizeText(body.query, 80);
  const rawLat = typeof body.lat === 'number' ? body.lat : undefined;
  const rawLng = typeof body.lng === 'number' ? body.lng : undefined;
  const radiusKm = Math.min(50, Math.max(1, Number.isFinite(Number(body.radiusKm)) ? Number(body.radiusKm) : 10));
  const limit = Math.min(20, Math.max(1, Math.round(Number.isFinite(Number(body.limit)) ? Number(body.limit) : 12)));
  const rawCategories = Array.isArray(body.categories) ? body.categories : [];
  const categories = rawCategories
    .filter((c): c is PlaceCategory => typeof c === 'string' && VALID_CATEGORIES.has(c as PlaceCategory));

  let near: { lat: number; lng: number } | undefined;
  if (rawLat !== undefined && rawLng !== undefined) {
    if (!isWithinKenya(rawLat, rawLng)) {
      return jsonResponse(
        { error: 'Search area must be within Kenya.' },
        400,
        corsHeaders,
      );
    }
    near = { lat: round3(rawLat), lng: round3(rawLng) };
  }

  if (!query && !near) {
    return jsonResponse(
      { error: 'Provide a search query or coordinates in Kenya.' },
      400,
      corsHeaders,
    );
  }

  // Optional caller authentication for rate-limiting tier (30/hr auth, 10/hr anon)
  let callerId: string | null = null;
  const authHeader = req.headers.get('authorization') || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch) {
    const token = bearerMatch[1].trim();
    if (token && token !== supabaseAnonKey) {
      try {
        const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${token}`,
          },
        });
        if (userRes.ok) {
          const userData = (await userRes.json()) as { id?: string };
          if (typeof userData.id === 'string' && userData.id.length > 0) {
            callerId = userData.id;
          }
        }
      } catch {
        // Treat as anonymous if auth lookup fails
      }
    }
  }

  const clientIp =
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    req.headers.get('cf-connecting-ip') ||
    'unknown';
  const ipHash = await sha256Hex(`${clientIp}:${serviceRoleKey.slice(0, 12)}`);
  const bucketKey = callerId ? `user:${callerId}` : `ip:${ipHash}`;
  const hourlyLimit = callerId ? 30 : 10;

  const allowed = await claimRateLimit(supabaseUrl, serviceRoleKey, bucketKey, hourlyLimit);
  if (!allowed) {
    return jsonResponse(
      {
        error: 'Rate limit exceeded. Please wait before searching the map again.',
        code: 'RATE_LIMITED',
      },
      429,
      corsHeaders,
      { 'Retry-After': '3600' },
    );
  }

  const configuredProvider = (Deno.env.get('PLACES_PROVIDER') || 'osm').toLowerCase();
  const provider: PlaceSource =
    configuredProvider === 'google' || configuredProvider === 'mapbox' ? configuredProvider : 'osm';

  const normalizedQuery = query.toLowerCase();
  const catKey = [...categories].sort().join(',');
  const cacheKey = `${provider}|${normalizedQuery}|${near ? `${near.lat},${near.lng}` : 'ke'}|${Math.round(radiusKm)}|${catKey}|${limit}`;

  // 1. Check places_cache
  const serviceHeaders = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  try {
    const cacheRes = await fetch(
      `${supabaseUrl}/rest/v1/places_cache?cache_key=eq.${encodeURIComponent(cacheKey)}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=results,total_before_filter`,
      { headers: serviceHeaders },
    );
    if (cacheRes.ok) {
      const rows = (await cacheRes.json()) as Array<{
        results?: PlaceResult[];
        total_before_filter?: number;
      }>;
      if (Array.isArray(rows) && rows.length > 0 && Array.isArray(rows[0].results)) {
        return jsonResponse(
          {
            results: rows[0].results,
            totalBeforeFilter: rows[0].total_before_filter ?? rows[0].results.length,
            cached: true,
            provider,
            attribution: provider === 'osm' ? OSM_ATTRIBUTION : `${provider} Places`,
          },
          200,
          corsHeaders,
        );
      }
    }
  } catch {
    // Cache read failure should never block search
  }

  // 2. Enforce 1 req/sec outbound provider limit
  await waitForProviderSlot(supabaseUrl, serviceRoleKey);

  const userAgent =
    Deno.env.get('PLACES_USER_AGENT') ||
    'ThirdPlaceKenya/1.0 (https://thirdplacecoffee.online; thirdplacecoffeeke@gmail.com)';
  const referer = Deno.env.get('PLACES_REFERER') || 'https://thirdplacecoffee.online';

  try {
    let rawCount = 0;
    let places: PlaceResult[] = [];

    if (provider === 'osm') {
      if (query) {
        const res = await searchOsmNominatim({
          query,
          near,
          radiusKm,
          limit,
          userAgent,
          referer,
          allowBroadHangouts: true,
        });
        rawCount = res.rawCount;
        places = res.places;
      } else if (near) {
        try {
          const res = await searchOsmOverpass({
            near,
            radiusKm,
            categories,
            limit,
            userAgent,
            referer,
          });
          rawCount = res.rawCount;
          places = res.places;
        } catch {
          // Overpass can be slow or blocked; fall back to bounded Nominatim viewbox search
        }

        if (places.length === 0) {
          const fallbackTerms =
            categories.length === 0
              ? ['cafe', 'park', 'restaurant']
              : categories.includes('Parks & Trails')
                ? ['park', 'garden']
                : categories.includes('Markets & Music')
                  ? ['marketplace', 'community centre']
                  : categories.includes('Lakeside & Coast')
                    ? ['beach']
                    : categories.includes('Culture & Heritage')
                      ? ['museum', 'attraction']
                      : ['cafe', 'bakery', 'restaurant'];
          const seenIds = new Set<string>();
          let lastNomErr: unknown = null;
          for (const term of fallbackTerms) {
            try {
              const nomRes = await searchOsmNominatim({
                query: term,
                near,
                radiusKm,
                limit,
                userAgent,
                referer,
                bounded: true,
                allowBroadHangouts: true,
              });
              rawCount += nomRes.rawCount;
              for (const p of nomRes.places) {
                if (!seenIds.has(p.id)) {
                  seenIds.add(p.id);
                  places.push(p);
                }
              }
              if (places.length >= limit) break;
            } catch (nomErr) {
              lastNomErr = nomErr;
            }
          }
          if (places.length === 0 && lastNomErr) {
            throw lastNomErr;
          }
        }
      }
    } else {
      // Server-side placeholder guard if switched before configuring secret keys
      return jsonResponse(
        { error: `Provider ${provider} requires server-side API credentials.` },
        503,
        corsHeaders,
      );
    }

    // Filter by requested categories if any, sort by distance if known, and clamp to limit
    let filtered =
      categories.length > 0
        ? places.filter((p) => categories.includes(p.category))
        : places;

    if (near) {
      filtered = [...filtered].sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    const sliced = filtered.slice(0, limit);

    // 3. Persist in places_cache (7-day TTL)
    const expiresAt = new Date(Date.now() + CACHE_TTL_MS).toISOString();
    void fetch(`${supabaseUrl}/rest/v1/places_cache`, {
      method: 'POST',
      headers: {
        ...serviceHeaders,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        cache_key: cacheKey,
        provider,
        results: sliced,
        total_before_filter: rawCount,
        expires_at: expiresAt,
      }),
    }).catch(() => {
      // Cache write failure is non-fatal
    });

    return jsonResponse(
      {
        results: sliced,
        totalBeforeFilter: rawCount,
        cached: false,
        provider,
        attribution: OSM_ATTRIBUTION,
      },
      200,
      corsHeaders,
    );
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Map search provider is temporarily unavailable.',
        code: 'PROVIDER_ERROR',
      },
      502,
      corsHeaders,
    );
  }
});
