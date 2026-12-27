/// <reference types="google.maps" />
import type { Coordinates, PlaceCategory } from '../../types';
import { haversineKm } from '../geo';
import { sanitizeHttpUrl } from '../validation';
import { isWithinKenyaBounds, sanitizePlaceText } from './relevance';
import { PlacesProvider, PlacesSearchError, PlaceResult } from './types';

export const GOOGLE_MAPS_ATTRIBUTION = 'Google Maps';

let placesLibRef: google.maps.PlacesLibrary | null = null;
let placesLibWaiters: Array<{
  resolve: (lib: google.maps.PlacesLibrary) => void;
  reject: (err: Error) => void;
}> = [];

export function isGoogleMapsClientConfigured(): boolean {
  const key = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  return key.length > 0;
}

export function getGoogleMapsApiKey(): string {
  return String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

export function registerGooglePlacesLibrary(lib: google.maps.PlacesLibrary | null): void {
  placesLibRef = lib;
  if (lib && placesLibWaiters.length > 0) {
    const waiters = placesLibWaiters;
    placesLibWaiters = [];
    for (const waiter of waiters) {
      waiter.resolve(lib);
    }
  }
}

function waitForPlacesLibrary(timeoutMs = 8000, signal?: AbortSignal): Promise<google.maps.PlacesLibrary> {
  if (placesLibRef) return Promise.resolve(placesLibRef);
  if (signal?.aborted) {
    return Promise.reject(new PlacesSearchError('ABORTED', 'Search was cancelled.'));
  }

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      placesLibWaiters = placesLibWaiters.filter((w) => w.resolve !== wrappedResolve);
      reject(
        new PlacesSearchError(
          'PROVIDER_ERROR',
          'Google Maps Places library is still loading. Please try again in a moment.',
        ),
      );
    }, timeoutMs);

    const onAbort = () => {
      window.clearTimeout(timer);
      placesLibWaiters = placesLibWaiters.filter((w) => w.resolve !== wrappedResolve);
      reject(new PlacesSearchError('ABORTED', 'Search was cancelled.'));
    };

    const wrappedResolve = (lib: google.maps.PlacesLibrary) => {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      resolve(lib);
    };
    const wrappedReject = (err: Error) => {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      reject(err);
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    placesLibWaiters.push({ resolve: wrappedResolve, reject: wrappedReject });
  });
}

function dispatchQuotaExceeded(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err || '');
  return /OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|quota|429/i.test(text);
}

const INCLUDED_TYPES_BY_CATEGORY: Record<PlaceCategory, string[]> = {
  'Cafes & Chai': ['cafe', 'coffee_shop', 'tea_house', 'bakery'],
  'Parks & Trails': ['park', 'national_park', 'hiking_area', 'garden', 'botanical_garden'],
  'Markets & Music': ['market', 'community_center', 'performing_arts_theater', 'art_gallery'],
  'Lakeside & Coast': ['beach', 'marina', 'scenic_spot'],
  'Culture & Heritage': [
    'museum',
    'library',
    'historical_landmark',
    'cultural_landmark',
    'book_store',
  ],
};

function mapGoogleTypesToCategory(
  primaryType?: string | null,
  types?: string[] | null,
  fallbackCategory?: PlaceCategory,
): PlaceCategory | null {
  const list = [primaryType, ...(types ?? [])]
    .filter((t): t is string => Boolean(t))
    .map((t) => t.toLowerCase());

  if (
    list.some((t) =>
      ['cafe', 'coffee_shop', 'tea_house', 'bakery', 'coffee_roastery', 'dessert_shop'].includes(t),
    )
  ) {
    return 'Cafes & Chai';
  }
  if (
    list.some((t) =>
      ['beach', 'marina', 'scenic_spot', 'waterfront'].includes(t),
    )
  ) {
    return 'Lakeside & Coast';
  }
  if (
    list.some((t) =>
      ['park', 'national_park', 'hiking_area', 'garden', 'botanical_garden', 'picnic_ground', 'playground'].includes(t),
    )
  ) {
    return 'Parks & Trails';
  }
  if (
    list.some((t) =>
      ['market', 'farmers_market', 'community_center', 'performing_arts_theater', 'art_gallery', 'event_venue'].includes(t),
    )
  ) {
    return 'Markets & Music';
  }
  if (
    list.some((t) =>
      ['museum', 'library', 'historical_landmark', 'cultural_landmark', 'book_store', 'tourist_attraction'].includes(t),
    )
  ) {
    return 'Culture & Heritage';
  }
  if (list.some((t) => ['restaurant', 'food_court', 'meal_takeaway'].includes(t))) {
    return fallbackCategory ?? 'Cafes & Chai';
  }
  return fallbackCategory ?? null;
}

function extractCityAndArea(formattedAddress: string): { city: string; area: string } {
  const parts = formattedAddress
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && !/^kenya$/i.test(p));

  if (parts.length === 0) {
    return { city: 'Kenya', area: 'Kenya' };
  }
  if (parts.length === 1) {
    const clean = sanitizePlaceText(parts[0], 60) || 'Kenya';
    return { city: clean, area: clean };
  }
  const cityRaw = parts[parts.length - 1].replace(/\b\d{4,6}\b/g, '').trim();
  const areaRaw = parts[parts.length - 2].replace(/\b\d{4,6}\b/g, '').trim();
  const city = sanitizePlaceText(cityRaw, 60) || 'Kenya';
  const area = sanitizePlaceText(areaRaw, 80) || city;
  return { city, area };
}

function formatGoogleOpeningHours(
  openingHours?: google.maps.places.OpeningHours | null,
): string | undefined {
  const weekday = openingHours?.weekdayDescriptions;
  if (!weekday || weekday.length === 0) return undefined;
  return sanitizePlaceText(weekday.slice(0, 2).join('; '), 120) || undefined;
}

function mapGooglePlaceToResult(
  place: google.maps.places.Place,
  near?: Coordinates,
  fallbackCategory?: PlaceCategory,
): PlaceResult | null {
  const name = sanitizePlaceText(place.displayName ?? '', 120);
  const loc = place.location;
  if (!name || !loc) return null;

  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!isWithinKenyaBounds({ lat, lng })) return null;

  const status = String(place.businessStatus || '').toUpperCase();
  if (status === 'CLOSED_PERMANENTLY') return null;

  const category = mapGoogleTypesToCategory(place.primaryType, place.types, fallbackCategory);
  if (!category) return null;

  const formattedAddress = sanitizePlaceText(place.formattedAddress ?? '', 180);
  const { city, area } = extractCityAndArea(formattedAddress);
  const coords: Coordinates = {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };

  return {
    id: sanitizePlaceText(place.id || `${name}-${coords.lat}-${coords.lng}`, 120),
    source: 'google',
    name,
    category,
    address: formattedAddress || `${area}, ${city}`,
    city,
    area,
    coords,
    distanceKm: near ? Number(haversineKm(near, coords).toFixed(2)) : undefined,
    website: sanitizeHttpUrl(place.websiteURI ?? undefined) ?? undefined,
    phone: sanitizePlaceText(place.nationalPhoneNumber ?? '', 40) || undefined,
    openingHours: formatGoogleOpeningHours(place.regularOpeningHours),
    rating: typeof place.rating === 'number' && Number.isFinite(place.rating) ? place.rating : undefined,
    userRatingCount:
      typeof place.userRatingCount === 'number' && Number.isFinite(place.userRatingCount)
        ? place.userRatingCount
        : undefined,
    googleMapsUri: sanitizeHttpUrl(place.googleMapsURI ?? undefined) ?? undefined,
    attribution: GOOGLE_MAPS_ATTRIBUTION,
  };
}

const GOOGLE_PLACE_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'types',
  'businessStatus',
  'googleMapsURI',
  'rating',
  'userRatingCount',
  'websiteURI',
  'nationalPhoneNumber',
  'regularOpeningHours',
];

export const googlePlacesProvider: PlacesProvider = {
  source: 'google',
  attribution: GOOGLE_MAPS_ATTRIBUTION,
  async search({ query, near, radiusKm, categories, limit, signal }) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new PlacesSearchError('OFFLINE', 'You appear to be offline. Reconnect to search places.');
    }

    const placesLib = await waitForPlacesLibrary(12000, signal);
    const PlaceCtor = placesLib.Place;
    const maxResultCount = Math.min(20, Math.max(1, Math.round(limit)));
    const fallbackCategory = categories.length === 1 ? categories[0] : undefined;

    try {
      let rawPlaces: google.maps.places.Place[] = [];

      if (query && query.trim().length > 0) {
        const trimmed = query.trim();
        const textQuery = /\bkenya\b/i.test(trimmed) ? trimmed : `${trimmed}, Kenya`;
        const req: google.maps.places.SearchByTextRequest = {
          textQuery,
          fields: GOOGLE_PLACE_FIELDS,
          maxResultCount,
          language: 'en',
          region: 'ke',
        };
        if (near && isWithinKenyaBounds(near)) {
          req.locationBias = {
            center: { lat: near.lat, lng: near.lng },
            radius: Math.min(50000, Math.max(1000, Math.round(radiusKm * 1000))),
          };
        }
        const response = await PlaceCtor.searchByText(req);
        rawPlaces = Array.isArray(response?.places) ? response.places : [];
      } else if (near && isWithinKenyaBounds(near)) {
        const includedPrimaryTypes =
          categories.length > 0
            ? Array.from(new Set(categories.flatMap((cat) => INCLUDED_TYPES_BY_CATEGORY[cat] || []))).slice(0, 50)
            : [
                'cafe',
                'coffee_shop',
                'tea_house',
                'bakery',
                'park',
                'garden',
                'book_store',
                'library',
                'museum',
                'market',
              ];

        const req: google.maps.places.SearchNearbyRequest = {
          fields: GOOGLE_PLACE_FIELDS,
          locationRestriction: {
            center: { lat: near.lat, lng: near.lng },
            radius: Math.min(50000, Math.max(1000, Math.round(radiusKm * 1000))),
          },
          includedPrimaryTypes,
          maxResultCount,
          rankPreference: placesLib.SearchNearbyRankPreference.POPULARITY,
          language: 'en',
          region: 'ke',
        };
        const response = await PlaceCtor.searchNearby(req);
        rawPlaces = Array.isArray(response?.places) ? response.places : [];
      }

      if (signal?.aborted) {
        throw new PlacesSearchError('ABORTED', 'Search was cancelled.');
      }

      const results: PlaceResult[] = [];
      for (const item of rawPlaces) {
        const mapped = mapGooglePlaceToResult(item, near, fallbackCategory);
        if (mapped) {
          results.push(mapped);
        }
      }

      return {
        results,
        totalBeforeFilter: rawPlaces.length,
        provider: 'google',
        attribution: GOOGLE_MAPS_ATTRIBUTION,
        cached: false,
      };
    } catch (err) {
      if (err instanceof PlacesSearchError) {
        throw err;
      }
      if (isQuotaError(err)) {
        dispatchQuotaExceeded();
        throw new PlacesSearchError(
          'RATE_LIMITED',
          'Google Maps search limit reached for now. Please try again later.',
        );
      }
      throw new PlacesSearchError(
        'PROVIDER_ERROR',
        err instanceof Error && err.message
          ? err.message
          : 'Google Maps search is temporarily unavailable.',
      );
    }
  },
};
