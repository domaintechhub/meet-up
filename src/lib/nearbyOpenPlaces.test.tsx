// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PersonalizedFeedSection } from '../components/PersonalizedFeedSection';
import { OpenTablesPage } from '../components/OpenTablesPage';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { SEED_OPEN_TABLES } from '../data/neighbors';
import { useGeolocation } from '../hooks/useGeolocation';
import {
  isRecreatedNearbyTableId,
  mergeTablesWithNearbyRecreated,
  recreateNearbyOpenTables,
  recreateOpenPlaceFromPlaceResult,
} from './nearbyOpenPlaces';
import { OSM_ATTRIBUTION, PlaceResult } from './placesSearch';
import * as placesSearchModule from './placesSearch';
import { buildPersonalizedFeed } from './retentionService';

vi.mock('../components/OpenTablesMap', () => ({
  OpenTablesMap: () => <div data-testid="mock-open-tables-map" />,
}));

const KISUMU_CAFE: PlaceResult = {
  id: 'node/8801',
  source: 'osm',
  name: 'Victoria Breeze Coffee House',
  category: 'Cafes & Chai',
  address: 'Oginga Odinga St, Kisumu',
  city: 'Kisumu',
  area: 'Milimani',
  coords: { lat: -0.104, lng: 34.758 },
  distanceKm: 0.4,
  website: 'https://victoriabreeze.example.co.ke',
  openingHours: '07:00-20:00',
  attribution: OSM_ATTRIBUTION,
};

const KISUMU_PARK: PlaceResult = {
  id: 'way/8802',
  source: 'osm',
  name: 'Uhuru Waterfront Park',
  category: 'Parks & Trails',
  address: 'Lakefront Promenade, Kisumu',
  city: 'Kisumu',
  area: 'Kibuye',
  coords: { lat: -0.098, lng: 34.752 },
  distanceKm: 1.2,
  attribution: OSM_ATTRIBUTION,
};

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  cleanup();
});

describe('Automatic nearest recommendations & recreated open places', () => {
  it('recreates a full OpenTable record from a discovered nearby place', () => {
    const recreated = recreateOpenPlaceFromPlaceResult(KISUMU_CAFE);

    expect(isRecreatedNearbyTableId(recreated.id)).toBe(true);
    expect(recreated.placeName).toBe('Victoria Breeze Coffee House');
    expect(recreated.city).toBe('Kisumu');
    expect(recreated.area).toBe('Milimani');
    expect(recreated.isSample).toBe(false);
    expect(recreated.status).toBe('open');
    expect(recreated.imageUrl).toBeTruthy();
    expect(recreated.highlights.length).toBeGreaterThanOrEqual(3);
    expect(recreated.placeSource).toBe('osm');
    expect(recreated.placeSourceId).toBe('node/8801');
    expect(recreated.capacity).toBeUndefined();
  });

  it('deduplicates places within 150m of existing tables and sorts recreated open places nearest-first', () => {
    const duplicateOfFirst = {
      ...KISUMU_CAFE,
      id: 'node/8899',
      name: 'Close Duplicate Spot',
      coords: { lat: -0.1041, lng: 34.7581 },
    };
    const existingSeed = SEED_OPEN_TABLES.slice(0, 2);
    const reference = { lat: -0.099, lng: 34.753 }; // closer to KISUMU_PARK

    const created = recreateNearbyOpenTables(
      [KISUMU_CAFE, duplicateOfFirst, KISUMU_PARK],
      existingSeed,
      reference,
    );

    expect(created).toHaveLength(2);
    expect(created[0].placeName).toBe('Uhuru Waterfront Park');
    expect(created[1].placeName).toBe('Victoria Breeze Coffee House');

    const merged = mergeTablesWithNearbyRecreated(existingSeed, created);
    expect(merged.length).toBe(existingSeed.length + 2);
  });

  it('automatically triggers nearby search on OpenTablesPage when user coords are present and renders recreated OpenTableCard items', async () => {
    const kisumuCoords = { lat: -0.105, lng: 34.759 };
    const searchSpy = vi.spyOn(placesSearchModule, 'searchPlaces').mockResolvedValue({
      results: [KISUMU_CAFE, KISUMU_PARK],
      totalBeforeFilter: 2,
      provider: 'osm',
      attribution: OSM_ATTRIBUTION,
      cached: false,
    });
    const registerSpy = vi.fn();

    render(
      <AppPreferencesProvider>
        <MemoryRouter initialEntries={['/tables']}>
          <OpenTablesPage
            tables={SEED_OPEN_TABLES}
            joinedTableIds={[]}
            waitlistTableIds={[]}
            favoriteTableIds={[]}
            userCoords={kisumuCoords}
            geoStatus="granted"
            onToggleJoinTable={() => true}
            onToggleWaitlistTable={() => true}
            onToggleFavoriteTable={() => true}
            onAddTable={() => true}
            onRegisterRecreatedTables={registerSpy}
          />
        </MemoryRouter>
      </AppPreferencesProvider>,
    );

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalled();
    });

    expect(
      await screen.findByRole('heading', { name: 'Victoria Breeze Coffee House' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Uhuru Waterfront Park' })).toBeInTheDocument();
    expect(screen.getAllByText(/km away/i).length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ placeName: 'Victoria Breeze Coffee House' }),
          expect.objectContaining({ placeName: 'Uhuru Waterfront Park' }),
        ]),
      );
    });

    expect(screen.queryByRole('button', { name: /Host a table here/i })).not.toBeInTheDocument();
  });

  it('does not trigger automatic outside-Kenya map errors when user coords are outside Kenya', async () => {
    const londonCoords = { lat: 51.5074, lng: -0.1278 };
    const searchSpy = vi.spyOn(placesSearchModule, 'searchPlaces');

    render(
      <AppPreferencesProvider>
        <MemoryRouter initialEntries={['/tables']}>
          <OpenTablesPage
            tables={SEED_OPEN_TABLES}
            joinedTableIds={[]}
            waitlistTableIds={[]}
            favoriteTableIds={[]}
            userCoords={londonCoords}
            geoStatus="granted"
            onToggleJoinTable={() => true}
            onToggleWaitlistTable={() => true}
            onToggleFavoriteTable={() => true}
            onAddTable={() => true}
          />
        </MemoryRouter>
      </AppPreferencesProvider>,
    );

    expect(await screen.findByText(/Showing the closest recommended places below/i)).toBeInTheDocument();
    expect(searchSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('prioritizes nearest hosted open tables and excludes OSM suggested places in PersonalizedFeedSection', async () => {
    const mombasaCoords = { lat: -4.0435, lng: 39.6682 };
    const feed = buildPersonalizedFeed({
      neighbors: [],
      openTables: SEED_OPEN_TABLES,
      follows: [],
      userCoords: mombasaCoords,
      maxTables: 3,
    });

    expect(feed.usingLocation).toBe(true);
    expect(feed.matchedTables[0]?.city).toBe('Mombasa');

    const kisumuCoords = { lat: -0.105, lng: 34.759 };
    const futureStartIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const hostedKisumuTable = {
      ...SEED_OPEN_TABLES[0],
      id: 'hosted-kisumu-upcoming',
      placeName: 'Kisumu Sunday Book Table',
      city: 'Kisumu' as const,
      area: 'Milimani',
      coords: { lat: -0.104, lng: 34.758 },
      placeSource: undefined,
      hostName: 'Amani O.',
      status: 'open' as const,
      startsAtIso: futureStartIso,
    };

    vi.spyOn(placesSearchModule, 'searchPlaces').mockResolvedValue({
      results: [KISUMU_CAFE],
      totalBeforeFilter: 1,
      provider: 'osm',
      attribution: OSM_ATTRIBUTION,
      cached: false,
    });

    render(
      <AppPreferencesProvider>
        <MemoryRouter>
          <PersonalizedFeedSection
            neighbors={[]}
            openTables={[...SEED_OPEN_TABLES, hostedKisumuTable]}
            userCoords={kisumuCoords}
            geoStatus="granted"
            onSelectNeighbor={vi.fn()}
          />
        </MemoryRouter>
      </AppPreferencesProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Kisumu Sunday Book Table' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Victoria Breeze Coffee House' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Closest to your current location/i)).toBeInTheDocument();
  });

  it('auto-resolves coordinates in useGeolocation when browser permission is already granted', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: -1.267, longitude: 36.803 } as GeolocationCoordinates,
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });
    const watchPosition = vi.fn(() => 42);
    const clearWatch = vi.fn();
    const query = vi.fn().mockResolvedValue({
      state: 'granted',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition, watchPosition, clearWatch },
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query },
    });

    const { result, unmount } = renderHook(() => useGeolocation());

    await waitFor(() => {
      expect(result.current.status).toBe('granted');
    });

    expect(result.current.coords).toEqual({ lat: -1.267, lng: 36.803 });
    expect(watchPosition).toHaveBeenCalled();

    unmount();
    expect(clearWatch).toHaveBeenCalledWith(42);
  });
});
