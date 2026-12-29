// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import { OpenTablesJournalHero } from '../components/OpenTablesJournalHero';
import { NeighborsMarqueeAndBento } from '../components/home/NeighborsMarqueeAndBento';
import { QuickPostModal } from '../components/browse/QuickPostModal';
import type { OpenTable } from '../data/neighbors';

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
  class MockIntersectionObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  Object.defineProperty(window, 'IntersectionObserver', {
    writable: true,
    configurable: true,
    value: MockIntersectionObserver,
  });
});

afterEach(() => {
  cleanup();
});

const OSM_PHOTOLESS_PLACE: OpenTable = {
  id: 'osm-node-1',
  title: 'Suggested cafe',
  placeName: 'Corner Brew',
  address: 'Kilimani, Nairobi',
  locationAndTime: 'Kilimani, Nairobi · Daily',
  description: 'Quiet courtyard cafe.',
  area: 'Kilimani',
  city: 'Nairobi',
  schedule: 'Daily',
  hostName: 'OpenStreetMap',
  goingCount: 'Public place',
  goingNum: 0,
  imageUrl: '',
  category: 'Cafes & Chai',
  highlights: ['Coffee'],
  whyVisit: 'Quiet courtyard cafe.',
  entryInfo: 'Onsite pricing',
  bestTime: 'Morning',
  createdAtIso: '2026-12-20T09:00:00.000Z',
  status: 'open',
  isOwnTable: false,
};

describe('Turn 6 validation, fallback, and sizing fixes', () => {
  it('renders category fallback images on OpenTablesJournalHero fanned stacks for photo-less OSM places', () => {
    const places: OpenTable[] = [
      OSM_PHOTOLESS_PLACE,
      { ...OSM_PHOTOLESS_PLACE, id: 'osm-node-2', placeName: 'Garden Cup', category: 'Parks & Trails' },
      { ...OSM_PHOTOLESS_PLACE, id: 'osm-node-3', placeName: 'Coast Roasters', category: 'Lakeside & Coast' },
    ];

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <OpenTablesJournalHero
            tables={places}
            joinedTableIds={[]}
            onSelectPlace={vi.fn()}
            onToggleJoinTable={vi.fn()}
            onOpenHostModal={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const stackBtns = screen.getAllByRole('button', { name: /(Previous|Next) page:/i });
    expect(stackBtns.length).toBeGreaterThan(0);
    stackBtns.forEach((btn) => {
      const img = btn.querySelector('img');
      expect(img).toBeInTheDocument();
      expect(img?.getAttribute('src')).toBeTruthy();
    });
  });

  it('sizes the home story bento image to fill its container cleanly without oversized whitespace', () => {
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <NeighborsMarqueeAndBento
            openTables={[]}
            prefersReducedMotion={true}
            onNavigateOpenTables={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const heading = screen.getByText('Connect, Meet, Share');
    const card = heading.closest('div.md\\:col-span-6') as HTMLElement;
    const imgWrapper = card.querySelector('div.aspect-\\[16\\/10\\]');
    expect(imgWrapper).toBeInTheDocument();
    expect(imgWrapper?.className).toContain('w-full');
    const img = imgWrapper?.querySelector('img');
    expect(img).toHaveClass('w-full', 'h-full', 'object-cover');
  });

  it('enforces the 20-character bio minimum message in QuickPostModal', () => {
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <QuickPostModal
              isOpen={true}
              userCoords={null}
              onClose={vi.fn()}
              onAddNeighbor={vi.fn().mockResolvedValue(true)}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const bio = screen.getByLabelText(/What would you like to meet up for/i);
    fireEvent.change(bio, { target: { value: 'Too short bio' } });
    fireEvent.blur(bio);

    expect(screen.getByText(/Write at least 20 characters \(13\/20\)\./i)).toBeInTheDocument();
  });
});
