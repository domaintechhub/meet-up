// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import type { OpenTable } from '../data/neighbors';
import { BrowseMeetups } from './BrowseMeetups';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileHomeView } from './MobileHomeView';
import { OpenTablesPage } from './OpenTablesPage';
import { ProtectedRoute } from './ProtectedRoute';

vi.mock('../hooks/useIsMobile', () => ({
  useIsMobile: () => true,
}));

vi.mock('./OpenTablesMap', () => ({
  OpenTablesMap: ({ tables }: { tables: OpenTable[] }) => (
    <div data-testid="mock-open-tables-map">Map spots: {tables.length}</div>
  ),
}));

afterEach(() => {
  cleanup();
});

beforeAll(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: true,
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

const SAMPLE_SPOT: OpenTable = {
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
  goingCount: 'Open spot',
  goingNum: 0,
  capacity: 10,
  imageUrl: 'https://example.com/java.jpg',
  description: 'A welcoming public cafe spot.',
  whyVisit: 'Reliable public seating and good masala chai.',
  highlights: ['Public seating', 'Wi-Fi', 'Chai'],
  bestTime: 'Mid-morning',
  entryInfo: 'Open to walk-ins',
  hostName: 'Suggested public place',
  createdAtIso: '2026-12-20T09:00:00.000Z',
  status: 'open',
  isOwnTable: false,
  placeSource: 'osm',
};

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div data-testid="location-probe">
      {location.pathname}
      {location.search}
    </div>
  );
};

const BrowseFixture: React.FC = () => (
  <BrowseMeetups
    neighbors={[]}
    openTables={[SAMPLE_SPOT]}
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
);

describe('Phase 1 mobile fixes', () => {
  it('portals /browse filter bottom sheet above the fixed mobile nav and updates URL params', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/browse']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <BrowseFixture />
            <MobileBottomNav onOpenCart={vi.fn()} onOpenSearch={vi.fn()} onPostDetails={vi.fn()} />
            <LocationProbe />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const openFilterBtn = screen.getByRole('button', { name: /Browse all neighbors and filter/i });
    fireEvent.click(openFilterBtn);

    const sheet = screen.getByTestId('mobile-browse-filter-sheet');
    expect(sheet.parentElement).toBe(document.body);
    expect(container.contains(sheet)).toBe(false);
    expect(sheet.className).toContain('z-[70]');

    expect(within(sheet).queryByRole('button', { name: 'All areas' })).not.toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: 'Kilimani' })).not.toBeInTheDocument();

    const applyFiltersTrigger = within(sheet).getByTestId('open-apply-filters-btn');
    expect(applyFiltersTrigger).toHaveTextContent('Apply filters');
    fireEvent.click(applyFiltersTrigger);

    const filtersSheet = screen.getByTestId('mobile-apply-filters-sheet');
    expect(filtersSheet.parentElement).toBe(document.body);
    expect(filtersSheet.className).toContain('z-[80]');

    // Verify expected filter sections exist
    expect(within(filtersSheet).getByLabelText('Location')).toBeInTheDocument();
    expect(within(filtersSheet).getByLabelText('Max distance')).toBeInTheDocument();
    expect(within(filtersSheet).getByText('Age range')).toBeInTheDocument();
    expect(within(filtersSheet).getByRole('button', { name: /Free today only/i })).toBeInTheDocument();
    expect(within(filtersSheet).getByRole('button', { name: /Has bio/i })).toBeInTheDocument();
    expect(within(filtersSheet).getByRole('button', { name: /Education listed/i })).toBeInTheDocument();
    expect(within(filtersSheet).getByRole('button', { name: /Has pets/i })).toBeInTheDocument();

    // Pressing Escape closes the inner Apply filters sheet without closing the switcher sheet
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('mobile-apply-filters-sheet')).not.toBeInTheDocument();
    expect(screen.getByTestId('mobile-browse-filter-sheet')).toBeInTheDocument();

    // Reopen, apply filters, and verify URL params update
    fireEvent.click(within(sheet).getByTestId('open-apply-filters-btn'));
    const reopenedFilters = screen.getByTestId('mobile-apply-filters-sheet');
    fireEvent.change(within(reopenedFilters).getByLabelText('Location'), {
      target: { value: 'Kilimani' },
    });
    fireEvent.click(within(reopenedFilters).getByRole('button', { name: /Free today only/i }));
    fireEvent.click(within(reopenedFilters).getByRole('button', { name: /Has bio/i }));
    fireEvent.click(within(reopenedFilters).getByRole('button', { name: /^Apply filters$/i }));

    expect(screen.queryByTestId('mobile-apply-filters-sheet')).not.toBeInTheDocument();
    const probeSearch = screen.getByTestId('location-probe').textContent ?? '';
    expect(probeSearch.startsWith('/browse?')).toBe(true);
    const params = new URLSearchParams(probeSearch.slice('/browse?'.length));
    expect(params.get('neighborhood')).toBe('Kilimani');
    expect(params.get('free')).toBe('1');
    expect(params.get('bio')).toBe('1');
    expect(within(sheet).getByTestId('open-apply-filters-btn')).toHaveTextContent(
      'Apply filters (3)',
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('mobile-browse-filter-sheet')).not.toBeInTheDocument();
  });

  it('keeps /tables Map inside a mobile view with bottom-nav clearance and Explore back action', async () => {
    render(
      <MemoryRouter initialEntries={['/tables']}>
        <AppPreferencesProvider>
          <OpenTablesPage
            tables={[SAMPLE_SPOT]}
            joinedTableIds={[]}
            waitlistTableIds={[]}
            favoriteTableIds={[]}
            onToggleJoinTable={vi.fn()}
            onToggleWaitlistTable={vi.fn()}
            onToggleFavoriteTable={vi.fn()}
            onAddTable={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const mapBtn = screen.getByRole('button', { name: /Map/i });
    fireEvent.click(mapBtn);

    const mobileMapView = screen.getByTestId('mobile-tables-map-view');
    expect(mobileMapView).toBeInTheDocument();
    expect(mobileMapView.innerHTML).toContain('pb-[calc(6rem+env(safe-area-inset-bottom))]');
    expect(await screen.findByTestId('mock-open-tables-map')).toHaveTextContent('Map spots: 1');

    fireEvent.click(screen.getByRole('button', { name: /Back to Explore tables/i }));
    expect(screen.queryByTestId('mobile-tables-map-view')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Map/i })).toBeInTheDocument();
  });

  it('shows live community spots on mobile home instead of contradicting /tables', () => {
    const { rerender, container } = render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <MobileHomeView
            neighbors={[]}
            openTables={[SAMPLE_SPOT]}
            onNavigateBrowse={vi.fn()}
            onNavigateOpenTables={vi.fn()}
            onNavigatePost={vi.fn()}
            onSelectNeighbor={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(container.textContent).toContain('Java House Kilimani');
    expect(container.textContent).toContain('Suggested public place');
    expect(container.textContent).not.toContain('No upcoming hosted open tables yet');

    rerender(
      <MemoryRouter>
        <AppPreferencesProvider>
          <MobileHomeView
            neighbors={[]}
            openTables={[]}
            onNavigateBrowse={vi.fn()}
            onNavigateOpenTables={vi.fn()}
            onNavigatePost={vi.fn()}
            onSelectNeighbor={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(container.textContent).toContain('No upcoming hosted open tables yet');
  });

  it('routes every mobile bottom-nav tab and /messages to a real screen or login gate (never 404)', () => {
    const renderAt = (initialPath: string) =>
      render(
        <MemoryRouter initialEntries={[initialPath]}>
          <AuthProvider>
            <AppPreferencesProvider>
              <Routes>
                <Route path="/" element={<div data-testid="route-view">Home</div>} />
                <Route path="/browse" element={<div data-testid="route-view">Browse</div>} />
                <Route path="/tables" element={<div data-testid="route-view">Tables</div>} />
                <Route
                  path="/me"
                  element={
                    <ProtectedRoute>
                      <div data-testid="route-view">Messages</div>
                    </ProtectedRoute>
                  }
                />
                <Route path="/messages" element={<Navigate to="/me" replace />} />
                <Route path="/login" element={<div data-testid="route-view">Login gate</div>} />
                <Route path="*" element={<div data-testid="route-view">404 Not Found</div>} />
              </Routes>
              <MobileBottomNav onOpenCart={vi.fn()} onOpenSearch={vi.fn()} onPostDetails={vi.fn()} />
              <LocationProbe />
            </AppPreferencesProvider>
          </AuthProvider>
        </MemoryRouter>,
      );

    for (const path of ['/', '/browse', '/tables', '/me', '/messages']) {
      const { unmount } = renderAt(path);
      expect(screen.getByTestId('route-view').textContent).not.toBe('404 Not Found');
      if (path === '/me' || path === '/messages') {
        expect(screen.getByTestId('location-probe').textContent).toBe('/login');
        expect(screen.getByTestId('route-view').textContent).toBe('Login gate');
      }
      unmount();
    }
  });

  it('makes /browse mobile back arrow return to the previous page instead of always "/"', () => {
    render(
      <MemoryRouter initialEntries={['/tables']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <Routes>
              <Route path="/tables" element={<div data-testid="tables-screen">Tables screen</div>} />
              <Route path="/browse" element={<BrowseFixture />} />
            </Routes>
            <MobileBottomNav onOpenCart={vi.fn()} onOpenSearch={vi.fn()} onPostDetails={vi.fn()} />
            <LocationProbe />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('location-probe').textContent).toBe('/tables');
    fireEvent.click(screen.getByRole('button', { name: /People/i }));
    expect(screen.getByTestId('location-probe').textContent).toBe('/browse');

    fireEvent.click(screen.getByRole('button', { name: /Go back/i }));
    expect(screen.getByTestId('location-probe').textContent).toBe('/tables');
    expect(screen.getByTestId('tables-screen')).toBeInTheDocument();
  });
});
