import {
  buildPlacesCacheKey,
  getCachedPlacesResponse,
  setCachedPlacesResponse,
} from './cache';
import {
  googlePlacesProvider,
  isGoogleMapsClientConfigured,
} from './googlePlacesProvider';
import { createEdgeBackedProvider, osmPlacesProvider } from './osmProvider';
import {
  clampSearchOptions,
  filterAndRankPlaces,
  isWithinKenyaBounds,
  OSM_ATTRIBUTION,
} from './relevance';
import {
  PlacesProvider,
  PlacesSearchError,
  PlacesSearchParams,
  PlacesSearchResponse,
  PlaceSource,
} from './types';

export * from './types';
export * from './relevance';
export { clearPlacesMemoryCache } from './cache';
export { GOOGLE_MAPS_ATTRIBUTION, isGoogleMapsClientConfigured } from './googlePlacesProvider';

export function getConfiguredPlacesProviderName(): PlaceSource {
  const raw = String(import.meta.env.VITE_PLACES_PROVIDER || '').toLowerCase().trim();
  if (raw === 'google' || raw === 'mapbox' || raw === 'osm') return raw;
  if (isGoogleMapsClientConfigured()) return 'google';
  return 'osm';
}

export function getPlacesProvider(override?: PlaceSource): PlacesProvider {
  const chosen = override ?? getConfiguredPlacesProviderName();
  if (chosen === 'google') {
    return isGoogleMapsClientConfigured()
      ? googlePlacesProvider
      : createEdgeBackedProvider('google');
  }
  if (chosen === 'mapbox') return createEdgeBackedProvider('mapbox');
  return osmPlacesProvider;
}

export async function searchPlaces(
  rawParams: PlacesSearchParams,
  providerOverride?: PlacesProvider,
): Promise<PlacesSearchResponse> {
  if (rawParams.near && !isWithinKenyaBounds(rawParams.near)) {
    throw new PlacesSearchError(
      'OUTSIDE_KENYA',
      'Map search only covers places in Kenya. Choose a Kenyan city instead.',
    );
  }

  const clamped = clampSearchOptions(rawParams);
  if (!clamped.query && !clamped.near) {
    return {
      results: [],
      totalBeforeFilter: 0,
      provider: getConfiguredPlacesProviderName(),
      attribution: OSM_ATTRIBUTION,
      cached: false,
    };
  }

  const provider = providerOverride ?? getPlacesProvider();
  const cacheKey = buildPlacesCacheKey({
    provider: provider.source,
    query: clamped.query,
    near: clamped.near,
    radiusKm: clamped.radiusKm,
    categories: clamped.categories,
    limit: clamped.limit,
  });

  const cached = getCachedPlacesResponse(cacheKey);
  if (cached) {
    const rankedCached = filterAndRankPlaces(cached.results, {
      query: clamped.query,
      near: clamped.near,
      categories: clamped.categories,
      localTables: rawParams.localTables,
      allTables: rawParams.allTables,
    }).slice(0, clamped.limit);

    return {
      ...cached,
      results: rankedCached,
      cached: true,
    };
  }

  const response = await provider.search({
    query: clamped.query,
    near: clamped.near,
    radiusKm: clamped.radiusKm,
    categories: clamped.categories,
    limit: clamped.limit,
    explicitUserTrigger: rawParams.explicitUserTrigger,
    signal: rawParams.signal,
  });

  setCachedPlacesResponse(cacheKey, response);

  const ranked = filterAndRankPlaces(response.results, {
    query: clamped.query,
    near: clamped.near,
    categories: clamped.categories,
    localTables: rawParams.localTables,
    allTables: rawParams.allTables,
  }).slice(0, clamped.limit);

  return {
    ...response,
    results: ranked,
  };
}
