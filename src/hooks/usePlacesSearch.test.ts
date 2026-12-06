// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPlacesMemoryCache,
  OSM_ATTRIBUTION,
  PlacesProvider,
  PlacesSearchError,
  PlaceResult,
} from '../lib/placesSearch';
import { usePlacesSearch } from './usePlacesSearch';

const SAMPLE_PLACE: PlaceResult = {
  id: 'node/55',
  source: 'osm',
  name: 'Barizi Roasters',
  category: 'Cafes & Chai',
  address: 'Kenyatta Ave, Nakuru',
  city: 'Nakuru',
  area: 'Milimani',
  coords: { lat: -0.283, lng: 36.066 },
  attribution: OSM_ATTRIBUTION,
};

beforeEach(() => {
  window.localStorage.clear();
  clearPlacesMemoryCache();
  vi.restoreAllMocks();
});

describe('usePlacesSearch', () => {
  it('transitions from idle -> loading -> success for matching Kenyan results', async () => {
    const provider: PlacesProvider = {
      source: 'osm',
      attribution: OSM_ATTRIBUTION,
      search: vi.fn().mockResolvedValue({
        results: [SAMPLE_PLACE],
        totalBeforeFilter: 1,
        provider: 'osm',
        attribution: OSM_ATTRIBUTION,
        cached: false,
      }),
    };

    const { result } = renderHook(() => usePlacesSearch({ providerOverride: provider }));
    expect(result.current.state).toBe('idle');

    await act(async () => {
      result.current.searchText('Barizi', { areaLabel: 'Nakuru' });
    });

    expect(result.current.state).toBe('success');
    expect(result.current.results).toHaveLength(1);
    expect(result.current.results[0].name).toBe('Barizi Roasters');
    expect(result.current.areaLabel).toBe('Nakuru');
  });

  it('transitions to filtered-out when raw results existed but were all dropped by relevance filters', async () => {
    const provider: PlacesProvider = {
      source: 'osm',
      attribution: OSM_ATTRIBUTION,
      search: vi.fn().mockResolvedValue({
        results: [],
        totalBeforeFilter: 4,
        provider: 'osm',
        attribution: OSM_ATTRIBUTION,
        cached: false,
      }),
    };

    const { result } = renderHook(() => usePlacesSearch({ providerOverride: provider }));

    await act(async () => {
      result.current.searchText('Total Station', { areaLabel: 'Nairobi' });
    });

    expect(result.current.state).toBe('filtered-out');
    expect(result.current.results).toHaveLength(0);
  });

  it('transitions to empty when provider finds zero results', async () => {
    const provider: PlacesProvider = {
      source: 'osm',
      attribution: OSM_ATTRIBUTION,
      search: vi.fn().mockResolvedValue({
        results: [],
        totalBeforeFilter: 0,
        provider: 'osm',
        attribution: OSM_ATTRIBUTION,
        cached: false,
      }),
    };

    const { result } = renderHook(() => usePlacesSearch({ providerOverride: provider }));

    await act(async () => {
      result.current.searchText('Nonexistent Spot', { areaLabel: 'Kisumu' });
    });

    expect(result.current.state).toBe('empty');
  });

  it('handles offline, rate-limited, and permission-denied states cleanly', async () => {
    const offlineProvider: PlacesProvider = {
      source: 'osm',
      attribution: OSM_ATTRIBUTION,
      search: vi
        .fn()
        .mockRejectedValueOnce(new PlacesSearchError('OFFLINE', 'Offline'))
        .mockRejectedValueOnce(new PlacesSearchError('RATE_LIMITED', 'Too many searches')),
    };

    const { result } = renderHook(() => usePlacesSearch({ providerOverride: offlineProvider }));

    await act(async () => {
      result.current.searchText('Java House');
    });
    expect(result.current.state).toBe('error');
    expect(result.current.errorKind).toBe('offline');

    await act(async () => {
      result.current.retry();
    });
    expect(result.current.state).toBe('rateLimited');
    expect(result.current.errorKind).toBe('rateLimited');

    act(() => {
      result.current.markPermissionDenied();
    });
    expect(result.current.state).toBe('denied');
  });

  it('gates first Near Me search behind the privacy notice and rounds coordinates to 3 decimals', async () => {
    const searchSpy = vi.fn().mockResolvedValue({
      results: [SAMPLE_PLACE],
      totalBeforeFilter: 1,
      provider: 'osm',
      attribution: OSM_ATTRIBUTION,
      cached: false,
    });
    const provider: PlacesProvider = {
      source: 'osm',
      attribution: OSM_ATTRIBUTION,
      search: searchSpy,
    };

    const { result } = renderHook(() => usePlacesSearch({ providerOverride: provider }));

    act(() => {
      result.current.searchNear(
        { lat: -0.283491, lng: 36.066789 },
        { requirePrivacyConsent: true, areaLabel: 'Nakuru' },
      );
    });

    expect(result.current.pendingPrivacyNotice).toBe(true);
    expect(searchSpy).not.toHaveBeenCalled();

    await act(async () => {
      result.current.confirmPrivacyAndSearch();
    });

    expect(result.current.pendingPrivacyNotice).toBe(false);
    expect(result.current.state).toBe('success');
    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        near: { lat: -0.283, lng: 36.067 },
      }),
    );
  });

  it('ignores stale out-of-order responses when a newer search is fired', async () => {
    let resolveFirst!: (val: {
      results: PlaceResult[];
      totalBeforeFilter: number;
      provider: 'osm';
      attribution: string;
      cached: boolean;
    }) => void;
    const firstPromise = new Promise<{
      results: PlaceResult[];
      totalBeforeFilter: number;
      provider: 'osm';
      attribution: string;
      cached: boolean;
    }>((resolve) => {
      resolveFirst = resolve;
    });

    const secondPlace: PlaceResult = {
      ...SAMPLE_PLACE,
      id: 'node/88',
      name: 'Newer Result Cafe',
    };

    const provider: PlacesProvider = {
      source: 'osm',
      attribution: OSM_ATTRIBUTION,
      search: vi
        .fn()
        .mockReturnValueOnce(firstPromise)
        .mockResolvedValueOnce({
          results: [secondPlace],
          totalBeforeFilter: 1,
          provider: 'osm',
          attribution: OSM_ATTRIBUTION,
          cached: false,
        }),
    };

    const { result } = renderHook(() => usePlacesSearch({ providerOverride: provider }));

    act(() => {
      result.current.searchText('Old Search');
    });

    await act(async () => {
      result.current.searchText('New Search');
    });

    expect(result.current.results[0]?.name).toBe('Newer Result Cafe');

    await act(async () => {
      resolveFirst({
        results: [SAMPLE_PLACE],
        totalBeforeFilter: 1,
        provider: 'osm',
        attribution: OSM_ATTRIBUTION,
        cached: false,
      });
    });

    // Must still display the newer search result, not the stale one
    expect(result.current.results[0]?.name).toBe('Newer Result Cafe');
  });
});
