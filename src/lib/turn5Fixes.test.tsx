// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import { BrowseMeetups } from '../components/BrowseMeetups';
import { Footer } from '../components/Footer';
import { buildMenuConfig } from '../components/header/menuConfig';
import { MegaMenuPanel } from '../components/header/MegaMenuPanel';
import { SignUpPage } from '../components/SignUpPage';
import { MobilePeopleView } from '../components/browse/MobilePeopleView';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('Turn 5 UI & navigation fixes', () => {
  it('assigns non-empty bundled preview images to every People, Tables, and Cities dropdown item', () => {
    const noop = vi.fn();
    const config = buildMenuConfig({
      onNavigateBrowse: noop,
      onNavigateActivityGuide: noop,
      onNavigateFreeToday: noop,
      onNavigateOpenTables: noop,
      onNavigateTableDetail: noop,
      onNavigateCities: noop,
      onNavigateCityDetail: noop,
      onNavigateMyDetails: noop,
    });

    (['people', 'tables', 'cities'] as const).forEach((key) => {
      const items = config[key].columns.flatMap((col) => col.items);
      expect(items.length).toBeGreaterThan(0);
      items.forEach((item) => {
        expect(item.imageUrl.trim().length).toBeGreaterThan(0);
      });
    });

    const firstPeopleItem = config.people.columns[0].items[0];
    render(
      <MegaMenuPanel
        activeDropdown="people"
        activeConfig={config.people}
        activePreviewItem={firstPeopleItem}
        panelLeft={0}
        panelWidth={640}
        prefersReducedMotion={true}
        dataSaver={false}
        onCancelClose={noop}
        onCloseImmediate={noop}
        onHoverItem={noop}
      />,
    );

    const previewImg = screen.getByRole('img', { name: /Coffee & chai/i });
    expect(previewImg).toHaveAttribute('src', firstPeopleItem.imageUrl);
    expect(previewImg).toHaveAttribute('loading', 'eager');
  });

  it('places Footer text layer above decorative jungle overlay and stays visible on mobile when hideOnMobile is omitted', () => {
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <Footer />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const footer = screen.getByRole('contentinfo');
    expect(footer).not.toHaveClass('hidden');
    expect(footer).toHaveClass('z-10');
    const contentDiv = footer.firstElementChild as HTMLElement;
    const overlay = screen.getByTestId('footer-jungle-overlay');
    expect(contentDiv.className).toContain('z-10');
    expect(overlay.className).toContain('z-0');
  });

  it('gives SignUpPage bottom clearance for the mobile bottom nav around the Create button', () => {
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <SignUpPage />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const main = screen.getByRole('main');
    expect(main.className).toContain('pb-[calc(6rem+env(safe-area-inset-bottom))]');
    expect(main.querySelector('section')?.className).toContain('pb-6');
  });

  it('does not show clear-filters copy when no filters are active and triggers refetch on Show all neighbors', () => {
    const onRetrySync = vi.fn();
    const onResetFilters = vi.fn();

    render(
      <MobilePeopleView
        neighbors={[]}
        allNeighborsCount={3}
        syncLoading={false}
        syncIssue={false}
        onRetrySync={onRetrySync}
        selectedNeighborhood="all"
        freeTodayOnly={false}
        favoritePersonIds={[]}
        onBack={vi.fn()}
        onSelectNeighbor={vi.fn()}
        onToggleFavorite={vi.fn()}
        onSayHello={vi.fn()}
        onChangeNeighborhood={vi.fn()}
        onToggleFreeToday={vi.fn()}
        onResetFilters={onResetFilters}
        hasFilters={false}
        onOpenPostModal={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Try clearing your neighborhood/i)).not.toBeInTheDocument();
    expect(screen.getByText(/No neighbors visible right now/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show all neighbors/i }));
    expect(onResetFilters).toHaveBeenCalledTimes(1);
    expect(onRetrySync).toHaveBeenCalledTimes(1);
  });

  it('shows honest empty state on desktop /browse without filters and filtered copy when filters are active', () => {
    const onRetrySync = vi.fn();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/browse']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <BrowseMeetups
              neighbors={[]}
              openTables={[]}
              syncIssue={false}
              syncLoading={false}
              onRetrySync={onRetrySync}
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
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText(/No neighbors match those filters/i)).not.toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/browse?topic=coffee']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <BrowseMeetups
              neighbors={[]}
              openTables={[]}
              syncIssue={false}
              syncLoading={false}
              onRetrySync={onRetrySync}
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
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/No neighbors match/i)).toBeInTheDocument();
  });
});
