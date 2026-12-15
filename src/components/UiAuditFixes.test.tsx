// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import { BrowseMeetups } from './BrowseMeetups';
import { Footer } from './Footer';
import { Header } from './Header';
import { HeroShowcaseCarousel } from './HeroShowcaseCarousel';
import { HomePage } from './HomePage';
import { MobileHomeView } from './MobileHomeView';
import { OpenTablesPage } from './OpenTablesPage';
import { ProtectedRoute, grantPreviewAuthSession } from './ProtectedRoute';
import { SafeImage } from './SafeImage';
import { RhythmFanSection } from './home/RhythmFanSection';
import { SplitDeckSection } from './home/SplitDeckSection';

vi.mock('./OpenTablesMap', () => ({
  OpenTablesMap: () => <div data-testid="mock-open-tables-map" />,
}));

function mockMatchMedia(options: {
  desktop?: boolean;
  reducedMotion?: boolean;
  canHover?: boolean;
} = {}) {
  const { desktop = false, reducedMotion = false, canHover = true } = options;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => {
      let matches = false;
      if (query.includes('min-width: 768px')) {
        matches = desktop;
      } else if (query.includes('prefers-reduced-motion: reduce')) {
        matches = reducedMotion;
      } else if (query.includes('hover: hover')) {
        matches = canHover;
      }
      return {
        matches,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });
}

function renderWithProviders(ui: React.ReactElement, initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppPreferencesProvider>
        <AuthProvider>{ui}</AuthProvider>
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  mockMatchMedia();
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
});

describe('UI audit regression suite', () => {
  it('renders root-relative Vite asset images in SafeImage', () => {
    renderWithProviders(
      <SafeImage
        src="/assets/hero_nairobi.webp"
        alt="Nairobi coffee courtyard"
        width={600}
        height={400}
      />,
    );
    const img = screen.getByRole('img', { name: 'Nairobi coffee courtyard' });
    expect(img).toHaveAttribute('src', '/assets/hero_nairobi.webp');
  });

  it('omits carousel tablist when there is 1 slide and renders real photography when data is empty', () => {
    const { container } = renderWithProviders(
      <HeroShowcaseCarousel
        neighbors={[]}
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.queryByRole('tablist', { name: /featured slides/i })).not.toBeInTheDocument();
    const imgs = container.querySelectorAll('img');
    expect(imgs.length).toBeGreaterThanOrEqual(1);
    expect(imgs[0].getAttribute('src')).toBeTruthy();
  });

  it('mounts only desktop or mobile view via matchMedia and shows desktop sections even with empty data', () => {
    mockMatchMedia({ desktop: true });
    const { container, unmount } = renderWithProviders(
      <HomePage
        neighbors={[]}
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );

    expect(screen.getByText('Ways to hang out')).toBeInTheDocument();
    expect(screen.getByText('Pick a neighborhood')).toBeInTheDocument();
    expect(screen.getByText('Share your free hours')).toBeInTheDocument();
    expect(screen.queryByText('Layer 01')).not.toBeInTheDocument();
    expect(container.querySelectorAll('img').length).toBeGreaterThanOrEqual(3);
    unmount();

    mockMatchMedia({ desktop: false });
    renderWithProviders(
      <HomePage
        neighbors={[]}
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.getByText(/Layer 01/i)).toBeInTheDocument();
    expect(screen.queryByText(/Connect, Meet, Share/i)).not.toBeInTheDocument();
  });

  it('uses static non-overlapping card layouts under reduced motion and removes stray Layer 02 dash', () => {
    mockMatchMedia({ desktop: false, reducedMotion: true });
    const { container: mobileContainer, unmount: unmountMobile } = renderWithProviders(
      <MobileHomeView
        neighbors={[]}
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.getByTestId('mobile-card-stack-static')).toBeInTheDocument();
    expect(screen.queryByText(/^\s*-\s*$/)).not.toBeInTheDocument();
    const mobileGather = screen.getByText('gather nearby.');
    expect(mobileGather.closest('.overflow-hidden')).toBeNull();
    expect(mobileContainer.querySelectorAll('img').length).toBeGreaterThanOrEqual(3);
    unmountMobile();

    mockMatchMedia({ desktop: true, reducedMotion: true });
    renderWithProviders(
      <SplitDeckSection
        neighbors={[
          {
            id: 'n-1',
            name: 'Amina W.',
            initials: 'AW',
            avatarUrl: '/og-image.jpg',
            neighborhood: 'Kilimani',
            coords: { lat: -1.2896, lng: 36.7831 },
            distanceLabel: 'Kilimani · 1.2 km',
            memberSinceIso: '2026-01-01T09:00:00.000Z',
            memberSince: 'Kilimani · Jan 2026',
            statusLabel: 'Free today',
            freeToday: true,
            cardBio: 'Chai and quiet reading.',
            fullBio: 'Chai and quiet reading.',
            tags: ['Kenyan coffee'],
            detailInterests: ['Kenyan coffee'],
            topics: ['Coffee'],
            nextTimeIso: '2026-12-13T10:00:00.000Z',
            nextTime: 'Today · 10:00 AM',
            defaultSpot: 'The Arbor Courtyard',
            openTimes: [{ iso: '2026-12-13T10:00:00.000Z', slot: 'Today · 10:00 AM', duration: '45 min' }],
            favoriteSpots: [{ name: 'The Arbor Courtyard', address: '904 James Gichuru Rd' }],
            createdAtIso: '2026-01-01T09:00:00.000Z',
            status: 'active',
            isOwnPost: false,
          },
        ]}
        prefersReducedMotion
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.getByTestId('split-deck-static-grid')).toBeInTheDocument();
    const desktopGather = screen.getByText('gather nearby.');
    expect(desktopGather.closest('.overflow-hidden')).toBeNull();

    renderWithProviders(
      <RhythmFanSection
        neighbors={[]}
        openTables={[]}
        prefersReducedMotion
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.getByTestId('rhythm-fan-static-grid')).toBeInTheDocument();
  });

  it('always renders an h1 on empty /tables and empty /browse pages', () => {
    const { unmount } = renderWithProviders(
      <OpenTablesPage
        tables={[]}
        joinedTableIds={[]}
        waitlistTableIds={[]}
        favoriteTableIds={[]}
        onToggleJoinTable={vi.fn()}
        onToggleWaitlistTable={vi.fn()}
        onToggleFavoriteTable={vi.fn()}
        onAddTable={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: /Open Tables/i })).toBeInTheDocument();
    unmount();

    mockMatchMedia({ desktop: true });
    renderWithProviders(
      <BrowseMeetups
        neighbors={[]}
        openTables={[]}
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
      />,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: /No real neighbors yet/i }),
    ).toBeInTheDocument();
  });

  it('redirects logged-out /post visitors to /login instead of / and unlocks after preview sign-in', () => {
    render(
      <MemoryRouter initialEntries={['/post']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<div>Home Route</div>} />
              <Route path="/login" element={<div>Login Route</div>} />
              <Route
                path="/post"
                element={
                  <ProtectedRoute>
                    <div>Post Form Route</div>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login Route')).toBeInTheDocument();
    expect(screen.queryByText('Home Route')).not.toBeInTheDocument();
    cleanup();

    grantPreviewAuthSession();
    render(
      <MemoryRouter initialEntries={['/post']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<div>Login Route</div>} />
              <Route
                path="/post"
                element={
                  <ProtectedRoute>
                    <div>Post Form Route</div>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Post Form Route')).toBeInTheDocument();
  });

  it('gates desktop mega menu hover behind (hover: hover) and keeps 44px footer targets', () => {
    mockMatchMedia({ desktop: true, canHover: false });
    const noop = vi.fn();
    renderWithProviders(
      <>
        <Header
          onOpenCart={noop}
          onOpenSearch={noop}
          onNavigateHome={noop}
          onNavigateBrowse={noop}
          onNavigateActivityGuide={noop}
          onNavigateFreeToday={noop}
          onNavigateOpenTables={noop}
          onNavigateTableDetail={noop}
          onNavigateCities={noop}
          onNavigateCityDetail={noop}
          onNavigateMyDetails={noop}
          onNavigateActivity={noop}
          onClickPostYourDetails={noop}
        />
        <Footer onResetDemoData={noop} />
      </>,
    );

    const peopleBtn = screen.getByRole('button', { name: /People/i });
    fireEvent.pointerEnter(peopleBtn);
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(peopleBtn);
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'true');

    expect(screen.getByRole('button', { name: /Open menu and preferences/i })).toBeInTheDocument();

    const footerLinks = screen
      .getByRole('navigation', { name: /Footer navigation/i })
      .querySelectorAll('a');
    expect(footerLinks.length).toBeGreaterThan(5);
    footerLinks.forEach((link) => {
      expect(link.className).toContain('min-h-[44px]');
    });
  });
});
