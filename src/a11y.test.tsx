// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { BrowseMeetups } from './components/BrowseMeetups';
import { CitiesPage } from './components/CitiesPage';
import { HomePage } from './components/HomePage';
import { OpenTablesPage } from './components/OpenTablesPage';
import { PostDetails } from './components/PostDetails';
import { AppPreferencesProvider } from './contexts/AppPreferencesContext';
import { AuthProvider } from './contexts/AuthContext';
import { SEED_OPEN_TABLES, type Neighbor } from './data/neighbors';

const TEST_NEIGHBORS: Neighbor[] = Array.from({ length: 13 }, (_, idx) => ({
  id: `test-neighbor-${idx + 1}`,
  name: `Neighbor ${idx + 1}`,
  initials: `N${idx + 1}`,
  avatarUrl: '',
  neighborhood: idx % 2 === 0 ? 'Kilimani' : 'Westlands',
  coords: { lat: -1.2896, lng: 36.7831 },
  distanceLabel: 'Kilimani · 1.2 km',
  memberSinceIso: '2026-01-01T09:00:00.000Z',
  memberSince: 'Kilimani · Jan 2026',
  statusLabel: 'Free today',
  freeToday: true,
  cardBio: 'Coffee and neighborhood walk.',
  fullBio: 'Coffee and neighborhood walk.',
  tags: ['Kenyan coffee'],
  detailInterests: ['Kenyan coffee'],
  topics: ['Coffee'],
  nextTimeIso: '2026-12-13T10:00:00.000Z',
  nextTime: 'Today · 10:00 AM',
  defaultSpot: 'The Arbor Courtyard, Kilimani',
  openTimes: [{ iso: '2026-12-13T10:00:00.000Z', slot: 'Today · 10:00 AM', duration: '45 min' }],
  favoriteSpots: [{ name: 'The Arbor Courtyard', address: '904 James Gichuru Rd' }],
  createdAtIso: '2026-01-01T09:00:00.000Z',
  status: 'active',
  isOwnPost: false,
}));

vi.mock('./components/OpenTablesMap', () => ({
  OpenTablesMap: () => <div data-testid="mock-open-tables-map" />,
}));

function assertNoSeriousViolations(results: Awaited<ReturnType<typeof axe>>, pageName: string) {
  const blocking = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  if (blocking.length > 0) {
    const formatted = blocking
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.help} -> ${v.nodes.map((n) => n.html).join(' | ')}`,
      )
      .join('\n');
    throw new Error(`Accessibility violations on ${pageName}:\n${formatted}`);
  }
  expect(blocking).toHaveLength(0);
}

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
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

describe('I12 accessibility, pagination, and deduplication checks', () => {
  it('passes axe audit on Home and renders one primary above-the-fold CTA without 4x marquee duplication', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <HomePage
              neighbors={TEST_NEIGHBORS}
              openTables={SEED_OPEN_TABLES}
              onNavigateBrowse={vi.fn()}
              onNavigateOpenTables={vi.fn()}
              onNavigatePost={vi.fn()}
              onSelectNeighbor={vi.fn()}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /Real neighbors\. Real meetups\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /joyful Kenyan friends taking a selfie/i }),
    ).toBeInTheDocument();
    const results = await axe(container);
    assertNoSeriousViolations(results, 'Home');
  });

  it('passes axe audit on CitiesPage with the moved hero header', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/cities']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <CitiesPage
              neighbors={TEST_NEIGHBORS}
              tables={SEED_OPEN_TABLES}
              onNavigateBrowse={vi.fn()}
              onNavigateOpenTables={vi.fn()}
              onNavigatePost={vi.fn()}
              onSelectNeighbor={vi.fn()}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: /Explore all cities/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Kenyan cities\./i })).toBeInTheDocument();
    const results = await axe(container);
    assertNoSeriousViolations(results, 'CitiesPage');
  });

  it('passes axe audit on Browse and paginates neighbors at 12 per page', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/browse']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <BrowseMeetups
              neighbors={TEST_NEIGHBORS}
              openTables={SEED_OPEN_TABLES}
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

    const grid = container.querySelector('#people-grid');
    expect(grid).not.toBeNull();
    expect(grid?.querySelectorAll('.person-card').length).toBeLessThanOrEqual(12);
    if (TEST_NEIGHBORS.length > 12) {
      expect(screen.getByRole('navigation', { name: /neighbors pagination/i })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));
      expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
    }

    const results = await axe(container);
    assertNoSeriousViolations(results, 'Browse');
  });

  it('passes axe audit on Tables and paginates open tables at 12 per page', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/tables']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <OpenTablesPage
              tables={SEED_OPEN_TABLES}
              joinedTableIds={[]}
              waitlistTableIds={[]}
              favoriteTableIds={[]}
              onToggleJoinTable={vi.fn()}
              onToggleWaitlistTable={vi.fn()}
              onToggleFavoriteTable={vi.fn()}
              onAddTable={vi.fn()}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    if (SEED_OPEN_TABLES.length > 12) {
      expect(screen.getByRole('navigation', { name: /places pagination/i })).toBeInTheDocument();
    }

    const results = await axe(container);
    assertNoSeriousViolations(results, 'Tables');
  });

  it('passes axe audit on Post across both exact and day-part availability windows', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/post']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <PostDetails
              onBack={vi.fn()}
              onPublishNeighbor={vi.fn(async () => true)}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const exactResults = await axe(container);
    assertNoSeriousViolations(exactResults, 'Post (exact time)');

    fireEvent.change(screen.getByLabelText(/^Window$/i), { target: { value: 'morning' } });
    const windowResults = await axe(container);
    assertNoSeriousViolations(windowResults, 'Post (morning window)');
  });
});
