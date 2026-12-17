// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../../contexts/AppPreferencesContext';
import { OPEN_TABLES } from '../../data/neighbors';
import { OSM_ATTRIBUTION, PlaceResult } from '../../lib/placesSearch';
import * as placesSearchModule from '../../lib/placesSearch';
import { OpenTablesPage } from '../OpenTablesPage';
import { PlaceResultList } from './PlaceResultList';

vi.mock('../OpenTablesMap', () => ({
  OpenTablesMap: () => <div data-testid="mock-open-tables-map" />,
}));

const SAMPLE_PLACE: PlaceResult = {
  id: 'node/301',
  source: 'osm',
  name: 'Tin Roof Cafe Langata',
  category: 'Cafes & Chai',
  address: 'Langata Road, Nairobi',
  city: 'Nairobi',
  area: 'Karen',
  coords: { lat: -1.321, lng: 36.706 },
  distanceKm: 2.4,
  website: 'https://tinroof.cafe',
  openingHours: '24/7',
  attribution: OSM_ATTRIBUTION,
};

function renderWithProviders(ui: React.ReactElement, initialRoute = '/tables') {
  return render(
    <AppPreferencesProvider>
      <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
    </AppPreferencesProvider>,
  );
}

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  window.localStorage.clear();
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

describe('Phase H real map search UI', () => {
  it('shows "Not on ThirdPlace yet? Search the map" when OpenTables search has no local matches and runs search on click', async () => {
    const searchSpy = vi.spyOn(placesSearchModule, 'searchPlaces').mockResolvedValue({
      results: [SAMPLE_PLACE],
      totalBeforeFilter: 1,
      provider: 'osm',
      attribution: OSM_ATTRIBUTION,
      cached: false,
    });

    renderWithProviders(
      <OpenTablesPage
        tables={OPEN_TABLES}
        joinedTableIds={[]}
        waitlistTableIds={[]}
        favoriteTableIds={[]}
        onToggleJoinTable={() => true}
        onToggleWaitlistTable={() => true}
        onToggleFavoriteTable={() => true}
        onAddTable={() => true}
      />,
      '/tables?q=Tin+Roof',
    );

    expect(
      await screen.findByText(/Not on ThirdPlace yet\? Search the map/i),
    ).toBeInTheDocument();

    const searchBtn = await screen.findByRole('button', {
      name: /Search the map for/i,
    });
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalled();
    });

    expect(await screen.findByText('Tin Roof Cafe Langata')).toBeInTheDocument();
    expect(screen.getAllByText(/© OpenStreetMap contributors/i).length).toBeGreaterThan(0);
  });

  it('renders CityFallbackPicker when location permission is denied and passes chosen city', () => {
    const onSelectCityFallback = vi.fn();

    renderWithProviders(
      <PlaceResultList
        state="denied"
        results={[]}
        areaLabel="your area"
        attribution={OSM_ATTRIBUTION}
        errorKind={null}
        savedPlaces={[]}
        onSelectCityFallback={onSelectCityFallback}
        onWidenArea={vi.fn()}
        onSearchAllKenya={vi.fn()}
        onHostCustomPlace={vi.fn()}
        onRetry={vi.fn()}
        onToggleSavePlace={vi.fn()}
        onHostAtPlace={vi.fn()}
        onReportPlace={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/Location is off\. Choose a city to search instead\./i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kisumu' }));
    expect(onSelectCityFallback).toHaveBeenCalledWith(
      'Kisumu',
      expect.objectContaining({ lat: expect.any(Number), lng: expect.any(Number) }),
    );
  });

  it('renders Retry button on rateLimited and error states and invokes onRetry', () => {
    const onRetry = vi.fn();

    renderWithProviders(
      <PlaceResultList
        state="rateLimited"
        results={[]}
        areaLabel="Nairobi"
        attribution={OSM_ATTRIBUTION}
        errorKind="rateLimited"
        savedPlaces={[]}
        onSelectCityFallback={vi.fn()}
        onWidenArea={vi.fn()}
        onSearchAllKenya={vi.fn()}
        onHostCustomPlace={vi.fn()}
        onRetry={onRetry}
        onToggleSavePlace={vi.fn()}
        onHostAtPlace={vi.fn()}
        onReportPlace={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Map search limit reached/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('opens HostTableModal prefilled with the selected map place when clicking "Host a table here"', async () => {
    vi.spyOn(placesSearchModule, 'searchPlaces').mockResolvedValue({
      results: [SAMPLE_PLACE],
      totalBeforeFilter: 1,
      provider: 'osm',
      attribution: OSM_ATTRIBUTION,
      cached: false,
    });
    const onAddTable = vi.fn().mockResolvedValue(true);

    renderWithProviders(
      <OpenTablesPage
        tables={OPEN_TABLES}
        joinedTableIds={[]}
        waitlistTableIds={[]}
        favoriteTableIds={[]}
        onToggleJoinTable={() => true}
        onToggleWaitlistTable={() => true}
        onToggleFavoriteTable={() => true}
        onAddTable={onAddTable}
      />,
      '/tables?q=Tin+Roof',
    );

    fireEvent.click(await screen.findByRole('button', { name: /Search the map for/i }));
    const hostBtn = await screen.findByRole('button', { name: /Host a table here/i });
    fireEvent.click(hostBtn);

    const dialog = await screen.findByRole('dialog');
    const modal = within(dialog);

    const placeInput = modal.getByLabelText(/Place name/i);
    expect(placeInput).toHaveValue('Tin Roof Cafe Langata');
    expect(modal.getByLabelText(/Estate or area/i)).toHaveValue('Karen');
    expect(modal.getByLabelText(/City/i)).toHaveValue('Nairobi');
    expect(modal.getByLabelText(/Category/i)).toHaveValue('Cafes & Chai');
    expect(modal.getByLabelText(/Official website/i)).toHaveValue('https://tinroof.cafe/');

    fireEvent.change(modal.getByLabelText(/Activity or table title/i), {
      target: { value: 'Saturday Garden Chai' },
    });
    fireEvent.change(modal.getByLabelText(/^When$/i), {
      target: { value: '2026-12-12T11:00' },
    });
    fireEvent.change(modal.getByLabelText(/Why visit & what to bring/i), {
      target: { value: 'Calm garden tables for book lovers and weekend tea.' },
    });

    fireEvent.click(modal.getByRole('button', { name: /Publish place/i }));

    await waitFor(() => {
      expect(onAddTable).toHaveBeenCalledWith(
        expect.objectContaining({
          placeName: 'Tin Roof Cafe Langata',
          city: 'Nairobi',
          area: 'Karen',
          category: 'Cafes & Chai',
          placeSource: 'osm',
          placeSourceId: 'node/301',
        }),
      );
    });
  });

  it('automatically expands the search radius when no places exist within 10 km and recreates cards from wider results', async () => {
    const eldoretPlace: PlaceResult = {
      id: 'osm:node:905',
      source: 'osm',
      name: 'Rift Valley Roasters',
      category: 'Cafes & Chai',
      address: 'Eldoret-Kisumu Road, Eldoret',
      city: 'Eldoret',
      area: 'Pioneer',
      coords: { lat: 0.414, lng: 35.27 },
      distanceKm: 11.1,
      openingHours: '07:30-20:00',
      attribution: OSM_ATTRIBUTION,
    };

    const searchSpy = vi
      .spyOn(placesSearchModule, 'searchPlaces')
      .mockImplementation(async (params) => {
        if ((params.radiusKm ?? 10) <= 10) {
          return {
            results: [],
            totalBeforeFilter: 0,
            provider: 'osm',
            attribution: OSM_ATTRIBUTION,
            cached: false,
          };
        }
        return {
          results: [eldoretPlace],
          totalBeforeFilter: 1,
          provider: 'osm',
          attribution: OSM_ATTRIBUTION,
          cached: false,
        };
      });

    const onRegisterRecreatedTables = vi.fn();

    renderWithProviders(
      <OpenTablesPage
        tables={OPEN_TABLES}
        joinedTableIds={[]}
        waitlistTableIds={[]}
        favoriteTableIds={[]}
        userCoords={{ lat: 0.514, lng: 35.27 }}
        geoStatus="granted"
        onToggleJoinTable={() => true}
        onToggleWaitlistTable={() => true}
        onToggleFavoriteTable={() => true}
        onAddTable={() => true}
        onRegisterRecreatedTables={onRegisterRecreatedTables}
      />,
      '/tables',
    );

    expect(
      await screen.findByText(/No places found within 10 km\. Expanded search radius automatically to 25 km\./i),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(searchSpy.mock.calls.map((c) => c[0].radiusKm)).toEqual([10, 25]);
    });
    expect(await screen.findByText('Rift Valley Roasters')).toBeInTheDocument();

    await waitFor(() => {
      expect(onRegisterRecreatedTables).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: expect.stringMatching(/^nearby-/),
            placeName: 'Rift Valley Roasters',
            city: 'Eldoret',
          }),
        ]),
      );
    });
  });
});

