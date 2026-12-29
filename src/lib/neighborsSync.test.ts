// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Neighbor } from '../types';
import { STORAGE_KEYS } from './storageKeys';

const mockSupabase = vi.hoisted(() => ({
  configured: true,
  user: { id: 'user-owner-1', email_confirmed_at: '2026-01-01T00:00:00Z' } as {
    id: string;
    email_confirmed_at?: string;
  } | null,
  neighborsRows: [] as Array<Record<string, unknown>>,
  openTablesShouldThrow: false,
  onNeighborsSelect: null as null | (() => Promise<{ data: unknown[]; error: unknown }>),
  upsertCalls: [] as Array<{ table: string; payload: unknown; options: unknown }>,
  rpcResult: { deleted: true, cancelled_pending_ids: [], revoked_accepted_ids: [] } as unknown,
  rpcError: null as { message: string; code?: string } | null,
}));

vi.mock('../supabaseClient', () => ({
  get isSupabaseConfigured() {
    return mockSupabase.configured;
  },
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: mockSupabase.user }, error: null }),
    },
    from: (table: string) => ({
      select: () => ({
        order: () => {
          const run = async () => {
            if (table === 'neighbors') {
              if (mockSupabase.onNeighborsSelect) {
                return mockSupabase.onNeighborsSelect();
              }
              return { data: mockSupabase.neighborsRows, error: null };
            }
            if (table === 'open_tables' && mockSupabase.openTablesShouldThrow) {
              throw new Error('open_tables transient failure');
            }
            return { data: [], error: null };
          };
          const promise = run();
          return Object.assign(promise, {
            abortSignal: () => promise,
            eq: () => ({
              order: () => Object.assign(Promise.resolve({ data: [], error: null }), { abortSignal: () => Promise.resolve({ data: [], error: null }) }),
            }),
          });
        },
        eq: () => {
          const promise = Promise.resolve({ data: [], error: null });
          return Object.assign(promise, {
            abortSignal: () => promise,
            order: () => Object.assign(Promise.resolve({ data: [], error: null }), { abortSignal: () => Promise.resolve({ data: [], error: null }) }),
          });
        },
        or: () => ({
          order: () => Object.assign(Promise.resolve({ data: [], error: null }), { abortSignal: () => Promise.resolve({ data: [], error: null }) }),
        }),
        abortSignal: () => Promise.resolve({ data: [], error: null }),
      }),
      upsert: async (payload: unknown, options: unknown) => {
        mockSupabase.upsertCalls.push({ table, payload, options });
        return { data: null, error: null };
      },
      delete: () => ({
        in: () => ({ eq: async () => ({ data: null, error: null }) }),
        eq: () => ({ eq: async () => ({ data: null, error: null }) }),
      }),
    }),
    rpc: async () => ({ data: mockSupabase.rpcResult, error: mockSupabase.rpcError }),
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: { ok: true }, error: null }),
    },
  },
}));

import * as dataService from './dataService';

function makeRow(id: string, userId: string, name: string): Record<string, unknown> {
  const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id,
    user_id: userId,
    name,
    initials: name.slice(0, 2).toUpperCase(),
    neighborhood: 'Kilimani',
    coords: { lat: -1.29, lng: 36.79 },
    distance_label: 'Kilimani · Nearby',
    member_since: 'Kilimani · Member since Dec 2026',
    member_since_iso: new Date().toISOString(),
    status: 'active',
    status_label: 'Available',
    free_today: false,
    card_bio: 'Grabbing coffee and chatting books at a local cafe.',
    full_bio: 'Grabbing coffee and chatting books at a local cafe.',
    tags: ['Coffee & chai'],
    detail_interests: ['Coffee & chai'],
    topics: ['Coffee'],
    next_time: 'Tue, 10:30 AM',
    next_time_iso: futureIso,
    default_spot: 'Pallet Cafe',
    open_times: [{ slot: 'Tue, 10:30 AM', iso: futureIso, duration: 'Open' }],
    availability: { mode: 'slots', recurrence: 'this_week', timezone: 'Africa/Nairobi', slots: [] },
    favorite_spots: [{ name: 'Pallet Cafe', address: 'Kilimani' }],
    created_at: new Date().toISOString(),
  };
}

function makeNeighbor(overrides: Partial<Neighbor> = {}): Neighbor {
  const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: 'own-new-1',
    userId: 'user-owner-1',
    name: 'Achieng Otieno',
    initials: 'AO',
    neighborhood: 'Kilimani',
    coords: { lat: -1.29, lng: 36.79 },
    distanceLabel: 'Kilimani · Nearby',
    memberSince: 'Kilimani · Member since Dec 2026',
    memberSinceIso: new Date().toISOString(),
    createdAtIso: new Date().toISOString(),
    status: 'active',
    statusLabel: 'Available',
    freeToday: false,
    cardBio: 'Morning pour-over and quiet reading at Pallet Cafe.',
    fullBio: 'Morning pour-over and quiet reading at Pallet Cafe.',
    tags: ['Coffee & chai'],
    detailInterests: ['Coffee & chai'],
    topics: ['Coffee'],
    nextTime: 'Tue, 10:30 AM',
    nextTimeIso: futureIso,
    defaultSpot: 'Pallet Cafe',
    openTimes: [{ slot: 'Tue, 10:30 AM', iso: futureIso, duration: 'Open' }],
    favoriteSpots: [{ name: 'Pallet Cafe', address: 'Kilimani' }],
    isOwnPost: true,
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  mockSupabase.configured = true;
  mockSupabase.user = { id: 'user-owner-1', email_confirmed_at: '2026-01-01T00:00:00Z' };
  mockSupabase.neighborsRows = [
    makeRow('own-1', 'user-owner-1', 'Achieng'),
    makeRow('other-1', 'user-other-1', 'Kamau'),
    makeRow('other-2', 'user-other-2', 'Zawadi'),
  ];
  mockSupabase.openTablesShouldThrow = false;
  mockSupabase.onNeighborsSelect = null;
  mockSupabase.upsertCalls = [];
  mockSupabase.rpcResult = { deleted: true, cancelled_pending_ids: [], revoked_accepted_ids: [] };
  mockSupabase.rpcError = null;
  dataService.clearSyncedNeighborsStore();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('neighbor sync store, immediate delete, and upsert onConflict', () => {
  it('writes full synced neighbors into shared store while keeping localStorage own-post-only', async () => {
    const emitted: Neighbor[][] = [];
    const unsubscribe = dataService.subscribeNeighbors((items) => emitted.push(items));

    const snapshot = await dataService.syncAllFromSupabase({ force: true });
    unsubscribe();

    expect(snapshot?.neighbors.map((n) => n.id)).toEqual(['own-1', 'other-1', 'other-2']);
    expect(dataService.getNeighbors().map((n) => n.id)).toEqual(['own-1', 'other-1', 'other-2']);
    expect(emitted.at(-1)?.map((n) => n.id)).toEqual(['own-1', 'other-1', 'other-2']);

    const cachedRaw = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.neighbors) || '[]') as Neighbor[];
    expect(cachedRaw.map((n) => n.id)).toEqual(['own-1']);
  });

  it('still updates shared neighbors store even when open_tables fails during sync', async () => {
    mockSupabase.openTablesShouldThrow = true;
    const emitted: Neighbor[][] = [];
    const unsubscribe = dataService.subscribeNeighbors((items) => emitted.push(items));

    await expect(dataService.syncAllFromSupabase({ force: true })).rejects.toThrow(/open_tables/);
    unsubscribe();

    expect(dataService.getNeighbors().map((n) => n.id)).toEqual(['own-1', 'other-1', 'other-2']);
    expect(emitted.at(-1)?.map((n) => n.id)).toEqual(['own-1', 'other-1', 'other-2']);
  });

  it('updates shared state immediately on delete and keeps other users intact', async () => {
    await dataService.syncAllFromSupabase({ force: true });
    const emitted: Neighbor[][] = [];
    const unsubscribe = dataService.subscribeNeighbors((items) => emitted.push(items));

    const afterDelete = await dataService.deleteNeighbor('own-1');
    unsubscribe();

    expect(afterDelete.map((n) => n.id)).toEqual(['other-1', 'other-2']);
    expect(dataService.getNeighbors().map((n) => n.id)).toEqual(['other-1', 'other-2']);
    expect(emitted.at(-1)?.map((n) => n.id)).toEqual(['other-1', 'other-2']);
    const cachedRaw = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.neighbors) || '[]') as Neighbor[];
    expect(cachedRaw).toEqual([]);
  });

  it('does not let an in-flight pre-delete sync resurrect a deleted card', async () => {
    await dataService.syncAllFromSupabase({ force: true });

    let releaseStaleSync!: (val: { data: unknown[]; error: unknown }) => void;
    mockSupabase.onNeighborsSelect = () =>
      new Promise((resolve) => {
        releaseStaleSync = resolve;
      });

    const staleSyncPromise = dataService.syncAllFromSupabase({ force: true });
    await Promise.resolve();
    await dataService.deleteNeighbor('own-1');

    releaseStaleSync({ data: mockSupabase.neighborsRows, error: null });
    await staleSyncPromise;

    expect(dataService.getNeighbors().map((n) => n.id)).toEqual(['other-1', 'other-2']);
  });

  it('upserts neighbor cards with onConflict: user_id and replaces own row without dropping other users', async () => {
    await dataService.syncAllFromSupabase({ force: true });

    const next = await dataService.createNeighbor(makeNeighbor({ id: 'own-replaced-1', name: 'Achieng Updated' }));

    expect(mockSupabase.upsertCalls).toEqual([
      expect.objectContaining({
        table: 'neighbors',
        options: { onConflict: 'user_id' },
      }),
    ]);
    expect(next.map((n) => n.id)).toEqual(['own-replaced-1', 'other-1', 'other-2']);
    expect(dataService.getNeighbors().map((n) => n.id)).toEqual(['own-replaced-1', 'other-1', 'other-2']);
  });
});
