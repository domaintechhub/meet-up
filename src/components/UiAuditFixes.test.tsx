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
import { MobileBottomNav } from './MobileBottomNav';
import { MobileHomeView } from './MobileHomeView';
import { OpenTablesJournalHero } from './OpenTablesJournalHero';
import { OpenTablesPage } from './OpenTablesPage';
import { ProtectedRoute, grantPreviewAuthSession } from './ProtectedRoute';
import { SafeImage } from './SafeImage';
import { SettingsPage } from './SettingsPage';
import { getSeedNeighbors } from '../data/neighbors';
import { RhythmFanSection } from './home/RhythmFanSection';
import { SplitDeckSection } from './home/SplitDeckSection';
import { CitiesPage } from './CitiesPage';
import { SignInPage } from './SignInPage';
import { AboutPage } from './AboutPage';
import { PrivacyPage } from './PrivacyPage';
import { TermsPage } from './TermsPage';
import { SafetyPage } from './SafetyPage';
import { ContactPage } from './ContactPage';
import { SitemapPage } from './SitemapPage';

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

  it('omits carousel tablist when there is 1 slide and uses warm brand gradient instead of blue/purple', () => {
    const { container, unmount } = renderWithProviders(
      <HeroShowcaseCarousel
        neighbors={[]}
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByTestId('hero-static-feature')).toBeInTheDocument();
    expect(screen.queryByTestId('hero-carousel-stage')).not.toBeInTheDocument();
    const heroSection = container.querySelector('section');
    expect(heroSection?.className).toContain('from-[#1B4D26]');
    expect(heroSection?.className).not.toContain('#2356D8');
    expect(heroSection?.className).not.toContain('#6D7AE6');
    expect(container.innerHTML).not.toContain('#CFA2E8');
    const imgs = container.querySelectorAll('img');
    expect(imgs.length).toBeGreaterThanOrEqual(1);
    expect(imgs[0].getAttribute('src')).toBeTruthy();
    unmount();

    renderWithProviders(
      <HeroShowcaseCarousel
        neighbors={[
          {
            id: 'single-n-1',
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
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByTestId('hero-static-feature')).toBeInTheDocument();
    expect(screen.queryByTestId('hero-carousel-stage')).not.toBeInTheDocument();
  });

  it('hides pagination controls in OpenTablesJournalHero when only one table exists', () => {
    renderWithProviders(
      <OpenTablesJournalHero
        tables={[
          {
            id: 't-1',
            placeName: 'The Arbor Courtyard',
            title: 'Saturday Morning Filter Coffee',
            area: 'Kilimani',
            city: 'Nairobi',
            category: 'Cafes & Chai',
            schedule: 'Sat · 9:30 AM',
            bestTime: '9:30 AM',
            entryInfo: 'Free entry',
            goingNum: 4,
            goingCount: '4 going',
            hostName: 'Amina W.',
            whyVisit: 'Sunny garden courtyard for calm conversations.',
            description: 'Sunny garden courtyard for calm conversations.',
            locationAndTime: '904 James Gichuru Rd · Sat 9:30 AM',
            highlights: ['Filter coffee', 'Quiet courtyard'],
            imageUrl: '/og-image.jpg',
            address: '904 James Gichuru Rd, Kilimani',
            createdAtIso: '2026-01-01T09:00:00.000Z',
            status: 'open',
            isOwnTable: false,
          },
        ]}
        joinedTableIds={[]}
        onSelectPlace={vi.fn()}
        onToggleJoinTable={vi.fn()}
        onOpenHostModal={vi.fn()}
      />,
    );
    expect(screen.queryByText(/Page 1 of 1/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Previous open table page/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Next open table page/i })).not.toBeInTheDocument();
    expect(screen.getByText('Nairobi')).toBeInTheDocument();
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

  it('seeds Kenyan example neighbors and hides Data saver toggle buttons across Settings, Footer, and Mobile menu', () => {
    const seeded = getSeedNeighbors();
    expect(seeded.length).toBeGreaterThanOrEqual(6);
    expect(seeded.every((n) => n.isSample && n.avatarUrl)).toBe(true);

    const { unmount } = renderWithProviders(<SettingsPage />);
    expect(screen.queryByRole('switch', { name: /Data saver/i })).not.toBeInTheDocument();
    unmount();

    const noop = vi.fn();
    const { unmount: unmountFooter } = renderWithProviders(<Footer onResetDemoData={noop} />);
    expect(screen.queryByRole('button', { name: /Data saver/i })).not.toBeInTheDocument();
    unmountFooter();

    renderWithProviders(
      <MobileBottomNav
        onOpenCart={noop}
        onOpenSearch={noop}
        onPostDetails={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Menu/i }));
    expect(screen.queryByRole('button', { name: /Data saver/i })).not.toBeInTheDocument();
  });

  it('keeps mobile footer menus stationary and unifies 1280px page container bounds', () => {
    const noop = vi.fn();

    const { container: footerContainer, unmount: unmountFooter } = renderWithProviders(
      <Footer onResetDemoData={noop} />,
    );
    const footerEl = footerContainer.querySelector('footer');
    expect(footerEl?.className).toContain('mt-auto');
    expect(footerEl?.className).toContain('pb-[calc(4.75rem+env(safe-area-inset-bottom))]');
    const footerInner = footerEl?.firstElementChild;
    expect(footerInner?.className).toContain('max-w-[1280px]');
    expect(footerInner?.className).toContain('px-4 md:px-page-margin');
    const footerNav = screen.getByRole('navigation', { name: /Footer navigation/i });
    expect(footerNav.className).toContain('grid-cols-2');
    expect(footerNav.className).toContain('sm:grid-cols-4');
    expect(footerNav.className).toContain('lg:grid-cols-7');
    unmountFooter();

    const { unmount: unmountNav } = renderWithProviders(
      <MobileBottomNav
        onOpenCart={noop}
        onOpenSearch={noop}
        onPostDetails={noop}
      />,
      ['/tables'],
    );
    const mobileNav = screen.getByRole('navigation', { name: /Mobile navigation/i });
    expect(mobileNav.className).toContain('fixed');
    expect(mobileNav.className).toContain('rounded-full');
    expect(mobileNav.className).toContain('bottom-[max(0.75rem,env(safe-area-inset-bottom))]');
    expect(mobileNav).toHaveAttribute('data-scrolled', 'false');
    expect(mobileNav.className).toContain('bg-white/68');

    Object.defineProperty(window, 'scrollY', { value: 64, writable: true, configurable: true });
    fireEvent.scroll(window);
    expect(mobileNav).toHaveAttribute('data-scrolled', 'true');
    expect(mobileNav.className).toContain('bg-white/46');
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });

    const tabBar = mobileNav.firstElementChild;
    expect(tabBar?.className).toContain('grid-cols-5');
    expect(tabBar?.className).toContain('max-w-[1280px]');
    const tabButtons = tabBar ? Array.from(tabBar.querySelectorAll('button')) : [];
    expect(tabButtons).toHaveLength(5);
    tabButtons.forEach((btn) => {
      expect(btn.className).toContain('min-w-0');
      expect(btn.className).toContain('w-full');
      expect(btn).toHaveAttribute('data-no-glass', 'true');
    });
    unmountNav();

    const pages: Array<{ name: string; element: React.ReactElement }> = [
      { name: 'CitiesPage', element: <CitiesPage neighbors={[]} tables={[]} /> },
      { name: 'SettingsPage', element: <SettingsPage /> },
      { name: 'SignInPage', element: <SignInPage /> },
      { name: 'AboutPage', element: <AboutPage /> },
      { name: 'PrivacyPage', element: <PrivacyPage /> },
      { name: 'TermsPage', element: <TermsPage /> },
      { name: 'SafetyPage', element: <SafetyPage /> },
      { name: 'ContactPage', element: <ContactPage /> },
      { name: 'SitemapPage', element: <SitemapPage /> },
    ];

    for (const page of pages) {
      const { container, unmount } = renderWithProviders(page.element);
      const mainEl = container.querySelector('main');
      expect(mainEl, `${page.name} should render <main>`).not.toBeNull();
      expect(mainEl?.className, `${page.name} should not use -mb-10`).not.toContain('-mb-10');
      expect(
        container.innerHTML,
        `${page.name} should align to shared max-w-[1280px] container`,
      ).toContain('max-w-[1280px]');
      expect(
        container.innerHTML,
        `${page.name} should share px-4 md:px-page-margin gutters`,
      ).toContain('px-4 md:px-page-margin');
      unmount();
    }
  });
});
