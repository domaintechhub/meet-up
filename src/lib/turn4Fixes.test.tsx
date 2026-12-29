// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutPage } from '../components/AboutPage';
import { BrowseRibbonHero } from '../components/BrowseRibbonHero';
import { CitiesPage } from '../components/CitiesPage';
import { ContactPage } from '../components/ContactPage';
import { FreeTodayPage } from '../components/FreeTodayPage';
import { OpenTablesJournalHero } from '../components/OpenTablesJournalHero';
import { PostDetails } from '../components/PostDetails';
import { ProfilePage } from '../components/ProfilePage';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { SafetyPage } from '../components/SafetyPage';
import { SettingsPage } from '../components/SettingsPage';
import { QuickPostModal } from '../components/browse/QuickPostModal';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import { getUpcomingDayOptions } from './dates';
import { translate } from './i18n';
import { STORAGE_KEYS } from './storageKeys';
import type { Neighbor, OpenTable } from '../types';

const mockSupabase = vi.hoisted(() => ({
  configured: true,
  user: { id: 'user-owner-1', email_confirmed_at: '2026-01-01T00:00:00Z' } as {
    id: string;
    email_confirmed_at?: string;
  } | null,
  delayAuth: null as null | (() => Promise<void>),
  openTablesRows: [] as Array<Record<string, unknown>>,
  upsertCalls: [] as Array<{ table: string; payload: Record<string, unknown>; options: unknown }>,
}));

vi.mock('../supabaseClient', () => ({
  get isSupabaseConfigured() {
    return mockSupabase.configured;
  },
  supabase: {
    auth: {
      getUser: async () => {
        if (mockSupabase.delayAuth) {
          await mockSupabase.delayAuth();
        }
        return { data: { user: mockSupabase.user }, error: null };
      },
      getSession: async () => ({
        data: { session: mockSupabase.user ? { user: mockSupabase.user } : null },
        error: null,
      }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: (table: string) => ({
      select: () => ({
        order: () => {
          const run = async () => {
            if (table === 'open_tables') {
              return { data: mockSupabase.openTablesRows, error: null };
            }
            return { data: [], error: null };
          };
          const promise = run();
          return Object.assign(promise, {
            abortSignal: () => promise,
            eq: () => ({
              order: () =>
                Object.assign(Promise.resolve({ data: [], error: null }), {
                  abortSignal: () => Promise.resolve({ data: [], error: null }),
                }),
            }),
          });
        },
        eq: () => {
          const promise = Promise.resolve({ data: [], error: null });
          return Object.assign(promise, {
            abortSignal: () => promise,
            order: () =>
              Object.assign(Promise.resolve({ data: [], error: null }), {
                abortSignal: () => Promise.resolve({ data: [], error: null }),
              }),
          });
        },
        or: () => ({
          order: () =>
            Object.assign(Promise.resolve({ data: [], error: null }), {
              abortSignal: () => Promise.resolve({ data: [], error: null }),
            }),
        }),
        abortSignal: () => Promise.resolve({ data: [], error: null }),
      }),
      upsert: async (payload: Record<string, unknown>, options: unknown) => {
        mockSupabase.upsertCalls.push({ table, payload, options });
        return { data: null, error: null };
      },
    }),
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: { ok: true }, error: null }),
    },
  },
}));

import * as dataService from './dataService';

function setupMatchMedia() {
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
}

function makeTableRow(id: string, placeName: string): Record<string, unknown> {
  const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id,
    user_id: 'host-other-1',
    title: `Coffee at ${placeName}`,
    place_name: placeName,
    city: 'Nairobi',
    area: 'Kilimani',
    address: 'Kilimani Rd',
    coords: { lat: -1.29, lng: 36.79 },
    category: 'Cafes & Chai',
    location_and_time: 'Sat, 10:00 AM',
    schedule: 'Sat, 10:00 AM',
    schedule_iso: futureIso,
    starts_at: futureIso,
    going_count: '2 going',
    going_num: 2,
    description: 'Casual Saturday coffee table.',
    why_visit: 'Bright courtyard seating.',
    highlights: ['Coffee'],
    best_time: 'Morning',
    entry_info: 'Free entry',
    host_name: 'Host',
    status: 'open',
    created_at: new Date().toISOString(),
  };
}

beforeEach(() => {
  setupMatchMedia();
  window.localStorage.clear();
  window.sessionStorage.clear();
  mockSupabase.configured = true;
  mockSupabase.user = { id: 'user-owner-1', email_confirmed_at: '2026-01-01T00:00:00Z' };
  mockSupabase.delayAuth = null;
  mockSupabase.openTablesRows = [makeTableRow('t1', 'Arbor Courtyard'), makeTableRow('t2', 'Pallet Cafe')];
  mockSupabase.upsertCalls = [];
  dataService.clearSyncedNeighborsStore();
  dataService.clearSyncedOpenTablesStore();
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
  vi.restoreAllMocks();
});

describe('Turn 4 fixes', () => {
  it('Fix 1: PostDetails and QuickPostModal leave defaultSpot empty and favoriteSpots [] when blank', async () => {
    const onPublish = vi.fn().mockResolvedValue(true);
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <PostDetails onBack={vi.fn()} onPublishNeighbor={onPublish} />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Your name/i), { target: { value: 'Wanjiku M.' } });
    fireEvent.change(screen.getByLabelText(/Neighborhood/i), { target: { value: 'Kilimani' } });
    fireEvent.change(screen.getByLabelText(/What would you like to meet up for/i), {
      target: { value: 'Weekend coffee and walk around Karura.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Coffee & chai/i }));
    const upcoming = getUpcomingDayOptions(7);
    fireEvent.change(screen.getByLabelText(/^Day/i), { target: { value: upcoming[0].key } });
    fireEvent.change(screen.getByLabelText(/^Time slot/i), { target: { value: '10:30' } });
    fireEvent.change(screen.getByLabelText(/Email or Kenyan phone/i), {
      target: { value: '+254712345678' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Publish my details/i }));

    await waitFor(() => {
      expect(onPublish).toHaveBeenCalledTimes(1);
    });
    const published = onPublish.mock.calls[0][0] as Neighbor;
    expect(published.defaultSpot).toBe('');
    expect(published.favoriteSpots).toEqual([]);

    // Persisting via dataService sends default_spot: null and favorite_spots: []
    await dataService.createNeighbor(published);
    expect(mockSupabase.upsertCalls[0]).toMatchObject({
      table: 'neighbors',
      payload: expect.objectContaining({
        default_spot: null,
        favorite_spots: [],
      }),
    });

    cleanup();

    const onQuickAdd = vi.fn().mockResolvedValue(true);
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <QuickPostModal
              isOpen
              onClose={vi.fn()}
              onAddNeighbor={onQuickAdd}
              userCoords={null}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Your name/i), { target: { value: 'Kamau N.' } });
    fireEvent.change(screen.getByLabelText(/Neighborhood/i), { target: { value: 'Kilimani' } });
    fireEvent.change(screen.getByLabelText(/Email or Kenyan phone/i), {
      target: { value: '+254712345678' },
    });
    fireEvent.change(screen.getByLabelText(/What would you like to meet up for/i), {
      target: { value: 'Chai and board games this afternoon.' },
    });
    const quickUpcoming = getUpcomingDayOptions(7);
    fireEvent.change(screen.getByLabelText(/^Day/i), { target: { value: quickUpcoming[0].key } });
    fireEvent.change(screen.getByLabelText(/^Time/i), { target: { value: '10:30' } });
    fireEvent.click(screen.getByRole('button', { name: /Publish my card/i }));

    await waitFor(() => {
      expect(onQuickAdd).toHaveBeenCalledTimes(1);
    });
    const quickPublished = onQuickAdd.mock.calls[0][0] as Neighbor;
    expect(quickPublished.defaultSpot).toBe('');
    expect(quickPublished.favoriteSpots).toEqual([]);
  });

  it('Fix 2: open_tables commits to shared store before auth.getUser resolves', async () => {
    let releaseAuth!: () => void;
    mockSupabase.delayAuth = () =>
      new Promise((resolve) => {
        releaseAuth = resolve;
      });

    const emitted: OpenTable[][] = [];
    const unsubscribe = dataService.subscribeOpenTables((tables) => emitted.push(tables));

    const syncPromise = dataService.syncAllFromSupabase({ force: true });

    await waitFor(() => {
      expect(emitted.length).toBeGreaterThanOrEqual(1);
    });
    expect(emitted[0].map((t) => t.id)).toEqual(['t1', 't2']);
    expect(dataService.getOpenTables().map((t) => t.id)).toEqual(['t1', 't2']);

    releaseAuth();
    await syncPromise;
    unsubscribe();

    expect(dataService.getOpenTables().map((t) => t.id)).toEqual(['t1', 't2']);
  });

  it('Fix 3: /settings wrapped in ProtectedRoute redirects signed-out users to /login', async () => {
    mockSupabase.user = null;
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <Routes>
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<div>Login redirect target</div>} />
            </Routes>
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Login redirect target')).toBeInTheDocument();
    });
  });

  it('Fix 4: Swahili locale translates page H1s and main content', () => {
    window.localStorage.setItem(STORAGE_KEYS.locale, JSON.stringify('sw'));
    const wrap = (ui: React.ReactElement) => (
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>{ui}</AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>
    );

    const { unmount: u1 } = render(
      wrap(
        <FreeTodayPage
          neighbors={[]}
          tables={[]}
          userCoords={null}
          joinedTableIds={[]}
          waitlistTableIds={[]}
          favoritePersonIds={[]}
          favoriteTableIds={[]}
          onSelectNeighbor={vi.fn()}
          onSendRequest={vi.fn()}
          onToggleFavoritePerson={vi.fn()}
          onToggleJoinTable={vi.fn()}
          onToggleWaitlistTable={vi.fn()}
          onToggleFavoriteTable={vi.fn()}
        />,
      ),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'freeToday.title'));
    u1();

    const { unmount: u2 } = render(
      wrap(<PostDetails onBack={vi.fn()} onPublishNeighbor={vi.fn()} />),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'post.titleNew'));
    u2();

    const { unmount: u3 } = render(wrap(<AboutPage />));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'about.titleBefore'));
    u3();

    const { unmount: u4 } = render(wrap(<SafetyPage />));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'safety.title'));
    u4();

    const { unmount: u5 } = render(wrap(<ContactPage />));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'contact.titleLine1'));
    u5();

    const { unmount: u6 } = render(wrap(<ProfilePage neighbors={[]} onDeleteOwnPost={vi.fn()} />));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'profile.title'));
    u6();

    const { unmount: u7 } = render(wrap(<SettingsPage />));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'retention.settingsTitle'));
    u7();

    const { unmount: u8 } = render(
      wrap(
        <OpenTablesJournalHero
          tables={[]}
          joinedTableIds={[]}
          favoriteTableIds={[]}
          onSelectPlace={vi.fn()}
          onToggleJoinTable={vi.fn()}
          onToggleFavoriteTable={vi.fn()}
          onOpenHostModal={vi.fn()}
        />,
      ),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'tables.heroTitle'));
    u8();

    const { unmount: u9 } = render(
      wrap(
        <BrowseRibbonHero
          neighbors={[]}
          onSelectNeighbor={vi.fn()}
          onOpenPostModal={vi.fn()}
          onScrollToDirectory={vi.fn()}
          onQuickFilter={vi.fn()}
        />,
      ),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'browse.heroTitleStart'));
    u9();

    const { unmount: u10 } = render(wrap(<CitiesPage neighbors={[]} tables={[]} />));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(translate('sw', 'cities.heroTitleLine1'));
    u10();
  });
});
