// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import type { OpenTable } from '../data/neighbors';
import { translate } from '../lib/i18n';
import { STORAGE_KEYS } from '../lib/storageKeys';
import { BrowseMeetups } from './BrowseMeetups';
import { Header } from './Header';
import { OpenTablesJournalHero } from './OpenTablesJournalHero';
import { OpenTablesPage } from './OpenTablesPage';
import { PersonalizedFeedSection } from './PersonalizedFeedSection';
import { SignInPage } from './SignInPage';
import { TableDetailPage } from './TableDetailPage';
import { OpenTableCard } from './tables/OpenTableCard';

const mockPlacesSearchState = {
  state: 'idle' as
    | 'idle'
    | 'loading'
    | 'success'
    | 'empty'
    | 'filtered-out'
    | 'denied'
    | 'error'
    | 'rateLimited',
  searchMode: 'idle' as 'idle' | 'near' | 'text',
  results: [] as any[],
  totalBeforeFilter: 0,
  attribution: '© OpenStreetMap contributors',
  areaLabel: 'Kenya',
  searchedRadiusKm: null as number | null,
  errorKind: null as any,
  errorMessage: null as string | null,
  pendingPrivacyNotice: false,
  searchText: vi.fn(),
  searchNear: vi.fn(),
  confirmPrivacyAndSearch: vi.fn(),
  markPermissionDenied: vi.fn(),
  widenSearch: vi.fn(),
  searchAllKenya: vi.fn(),
  retry: vi.fn(),
  reset: vi.fn(),
};

vi.mock('../hooks/useIsMobile', () => ({
  useIsMobile: () => false,
}));

vi.mock('../hooks/usePlacesSearch', () => ({
  usePlacesSearch: () => mockPlacesSearchState,
}));

vi.mock('../supabaseClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../supabaseClient')>();
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signInWithPassword: vi.fn(),
        resetPasswordForEmail: vi.fn(),
        updateUser: vi.fn(),
        resend: vi.fn(),
        signOut: vi.fn(),
      },
    },
  };
});

vi.mock('./OpenTablesMap', () => ({
  OpenTablesMap: ({ tables }: { tables: OpenTable[] }) => (
    <div data-testid="mock-open-tables-map">Map spots: {tables.length}</div>
  ),
}));

beforeAll(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

beforeEach(() => {
  mockPlacesSearchState.state = 'idle';
  mockPlacesSearchState.searchMode = 'idle';
  mockPlacesSearchState.results = [];
  mockPlacesSearchState.totalBeforeFilter = 0;
  mockPlacesSearchState.errorKind = null;
  mockPlacesSearchState.errorMessage = null;
  mockPlacesSearchState.pendingPrivacyNotice = false;
  mockPlacesSearchState.retry = vi.fn();
  mockPlacesSearchState.markPermissionDenied = vi.fn();
  mockPlacesSearchState.searchNear = vi.fn();
  mockPlacesSearchState.searchText = vi.fn();
  mockPlacesSearchState.reset = vi.fn();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.lang = 'en';
});

const OSM_SPOT: OpenTable = {
  id: 'nearby-osm-java-kilimani',
  title: 'Neighborhood Chai & Coffee Table',
  placeName: 'Java House Kilimani',
  city: 'Nairobi',
  area: 'Kilimani',
  address: 'Argwings Kodhek Rd, Kilimani',
  coords: { lat: -1.2896, lng: 36.7831 },
  category: 'Cafes & Chai',
  locationAndTime: 'Kilimani, Nairobi · Daily · 10:00 AM',
  schedule: 'Daily · 10:00 AM',
  goingCount: '5 going',
  goingNum: 5,
  capacity: 10,
  imageUrl: '',
  description: 'An open community table hosted near you at Java House Kilimani.',
  whyVisit: 'An open community table hosted near you at Java House Kilimani with reliable seating.',
  highlights: ['Public seating', 'Wi-Fi', 'Chai'],
  bestTime: 'Mid-morning',
  entryInfo: 'Free entry · Mid-range',
  hostName: 'Local Open Table',
  createdAtIso: '2026-12-20T09:00:00.000Z',
  status: 'open',
  isOwnTable: false,
  placeSource: 'osm',
};

describe('Phase 2 desktop functionality & data integrity', () => {
  it('only flips Near me to on after geolocation is granted and shows denial message', () => {
    const onRequestLocation = vi.fn();
    const { rerender } = render(
      <MemoryRouter initialEntries={['/tables']}>
        <AppPreferencesProvider>
          <OpenTablesPage
            tables={[OSM_SPOT]}
            joinedTableIds={[]}
            waitlistTableIds={[]}
            favoriteTableIds={[]}
            geoStatus="idle"
            geoError={null}
            userCoords={null}
            onRequestLocation={onRequestLocation}
            onToggleJoinTable={vi.fn()}
            onToggleWaitlistTable={vi.fn()}
            onToggleFavoriteTable={vi.fn()}
            onAddTable={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const nearMeBtn = screen.getByRole('button', { name: /^Near me$/i });
    expect(nearMeBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(nearMeBtn);
    expect(onRequestLocation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Near me \(on\)/i })).not.toBeInTheDocument();

    rerender(
      <MemoryRouter initialEntries={['/tables']}>
        <AppPreferencesProvider>
          <OpenTablesPage
            tables={[OSM_SPOT]}
            joinedTableIds={[]}
            waitlistTableIds={[]}
            favoriteTableIds={[]}
            geoStatus="denied"
            geoError="Location permission was denied."
            userCoords={null}
            onRequestLocation={onRequestLocation}
            onToggleJoinTable={vi.fn()}
            onToggleWaitlistTable={vi.fn()}
            onToggleFavoriteTable={vi.fn()}
            onAddTable={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: /^Near me$/i })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/Location access is off/i)).toBeInTheDocument();
    expect(screen.getByText(/Location permission was denied/i)).toBeInTheDocument();

    rerender(
      <MemoryRouter initialEntries={['/tables']}>
        <AppPreferencesProvider>
          <OpenTablesPage
            tables={[OSM_SPOT]}
            joinedTableIds={[]}
            waitlistTableIds={[]}
            favoriteTableIds={[]}
            geoStatus="granted"
            geoError={null}
            userCoords={{ lat: -1.2896, lng: 36.7831 }}
            onRequestLocation={onRequestLocation}
            onToggleJoinTable={vi.fn()}
            onToggleWaitlistTable={vi.fn()}
            onToggleFavoriteTable={vi.fn()}
            onAddTable={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: /Near me \(on\)/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows clear loading, error with retry, and empty status banners on PersonalizedFeedSection', () => {
    mockPlacesSearchState.state = 'loading';
    const { rerender } = render(
      <MemoryRouter>
        <AuthProvider>
          <AppPreferencesProvider>
            <PersonalizedFeedSection
              neighbors={[]}
              openTables={[]}
              userCoords={{ lat: -1.2896, lng: 36.7831 }}
              geoStatus="granted"
              onSelectNeighbor={vi.fn()}
            />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByText(translate('en', 'places.loading', { area: 'your area' })),
    ).toBeInTheDocument();

    mockPlacesSearchState.state = 'error';
    mockPlacesSearchState.errorMessage = 'Nearby search temporarily unavailable.';
    rerender(
      <MemoryRouter>
        <AuthProvider>
          <AppPreferencesProvider>
            <PersonalizedFeedSection
              neighbors={[]}
              openTables={[]}
              userCoords={{ lat: -1.2896, lng: 36.7831 }}
              geoStatus="granted"
              onSelectNeighbor={vi.fn()}
            />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Nearby search temporarily unavailable/i);
    fireEvent.click(screen.getByRole('button', { name: translate('en', 'places.retry') }));
    expect(mockPlacesSearchState.retry).toHaveBeenCalledTimes(1);

    mockPlacesSearchState.state = 'empty';
    mockPlacesSearchState.errorMessage = null;
    rerender(
      <MemoryRouter>
        <AuthProvider>
          <AppPreferencesProvider>
            <PersonalizedFeedSection
              neighbors={[]}
              openTables={[]}
              userCoords={{ lat: -1.2896, lng: 36.7831 }}
              geoStatus="granted"
              onSelectNeighbor={vi.fn()}
            />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByText(translate('en', 'places.emptyMessage', { area: 'your area' })),
    ).toBeInTheDocument();
  });

  it('presents non-hosted OSM listings honestly across browse, card, hero, and detail views', () => {
    const { unmount: unmountBrowse } = render(
      <MemoryRouter initialEntries={['/browse']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <BrowseMeetups
              neighbors={[]}
              openTables={[OSM_SPOT]}
              userCoords={null}
              geoStatus="idle"
              geoError={null}
              favoritePersonIds={[]}
              onToggleFavoritePerson={vi.fn()}
              onRequestLocation={vi.fn()}
              onClearLocation={vi.fn()}
              isPostModalOpen={false}
              onOpenPostModal={vi.fn()}
              onClosePostModal={vi.fn()}
              onAddNeighbor={vi.fn()}
              onSelectNeighbor={vi.fn()}
              onSendRequest={vi.fn()}
            />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Suggested public place · not a hosted event/i)).toBeInTheDocument();
    expect(screen.queryByText(/5 going/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/spots left/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hosted by Local Open Table/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/hosted near you/i)).not.toBeInTheDocument();
    unmountBrowse();

    const { unmount: unmountCard } = render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <OpenTableCard
            place={OSM_SPOT}
            isJoined={false}
            isWaitlisted={false}
            isFavorite={false}
            onOpenPlace={vi.fn()}
            onToggleJoinTable={vi.fn()}
            onToggleWaitlistTable={vi.fn()}
            onToggleFavoriteTable={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getAllByText(/Suggested public place/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/5 going/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/spots left/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hosted by Local Open Table/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Free entry/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/hosted near you/i)).not.toBeInTheDocument();
    unmountCard();

    const { unmount: unmountHero } = render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <OpenTablesJournalHero
            tables={[OSM_SPOT]}
            joinedTableIds={[]}
            onSelectPlace={vi.fn()}
            onToggleJoinTable={vi.fn()}
            onOpenHostModal={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const heroNotes = screen.getAllByText(/Suggested public place · not a hosted event/i);
    expect(heroNotes.length).toBeGreaterThanOrEqual(1);
    expect(heroNotes[0].className).toContain('text-pretty');
    expect(heroNotes[0].className).not.toContain('truncate');
    expect(screen.queryByText(/5 going/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Free entry/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/hosted near you/i)).not.toBeInTheDocument();
    const imgs = screen.getAllByRole('img');
    expect(imgs.some((img) => Boolean(img.getAttribute('src')))).toBe(true);
    unmountHero();

    render(
      <MemoryRouter initialEntries={['/tables/nearby-osm-java-kilimani']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <Routes>
              <Route
                path="/tables/:id"
                element={
                  <TableDetailPage
                    tables={[OSM_SPOT]}
                    joinedTableIds={[]}
                    waitlistTableIds={[]}
                    favoriteTableIds={[]}
                    neighbors={[]}
                    onToggleJoinTable={vi.fn()}
                    onToggleWaitlistTable={vi.fn()}
                    onToggleFavoriteTable={vi.fn()}
                    onNotify={vi.fn()}
                  />
                }
              />
            </Routes>
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getAllByText(/Suggested public place · not a hosted event/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/5 going/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/spots left/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hosted by Local Open Table/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Local Open Table/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Free entry/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/open community table hosted near you/i)).not.toBeInTheDocument();
  });

  it('toggles language EN <-> SW, updates html lang, and persists locale in localStorage', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AppPreferencesProvider>
            <Header
              onOpenCart={vi.fn()}
              onOpenSearch={vi.fn()}
              onNavigateHome={vi.fn()}
              onNavigateBrowse={vi.fn()}
              onNavigateActivityGuide={vi.fn()}
              onNavigateFreeToday={vi.fn()}
              onNavigateOpenTables={vi.fn()}
              onNavigateTableDetail={vi.fn()}
              onNavigateCities={vi.fn()}
              onNavigateCityDetail={vi.fn()}
              onNavigateMyDetails={vi.fn()}
              onNavigateActivity={vi.fn()}
              onClickPostYourDetails={vi.fn()}
            />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.lang).toBe('en');
    const menuBtn = screen.getByRole('button', { name: /Open menu/i });
    fireEvent.click(menuBtn);

    const toggleBtn = screen.getByRole('button', { name: /Language/i });
    expect(within(toggleBtn).getByText('EN → SW')).toBeInTheDocument();
    fireEvent.click(toggleBtn);

    expect(document.documentElement.lang).toBe('sw');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.locale) || '""')).toBe('sw');
    expect(screen.getByRole('button', { name: /Lugha/i })).toBeInTheDocument();
    expect(screen.getByText('SW → EN')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Lugha/i }));
    expect(document.documentElement.lang).toBe('en');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.locale) || '""')).toBe('en');
  });

  it('shows only inline validation on /login empty submit without native required tooltips', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <SignInPage />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const emailInput = screen.getByLabelText(/E-mail/i) as HTMLInputElement;
    const passwordInput = document.getElementById('signin-password') as HTMLInputElement;

    expect(emailInput).not.toHaveAttribute('required');
    expect(passwordInput).not.toHaveAttribute('required');
    expect(emailInput).toHaveAttribute('aria-required', 'true');
    expect(passwordInput).toHaveAttribute('aria-required', 'true');
    expect(emailInput.validationMessage).toBe('');

    const submitBtn = screen.getByRole('button', { name: /^Sign in$/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/Please enter a valid email address\./i)).toBeInTheDocument();
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
  });
});
