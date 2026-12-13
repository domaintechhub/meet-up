// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import { MyActivityPage } from '../components/MyActivityPage';
import { PersonDetail } from '../components/PersonDetail';
import { PostDetails } from '../components/PostDetails';
import type { MeetupRequest, Neighbor } from '../types';
import { STORAGE_KEYS } from './storageKeys';

const mockSupabaseState = vi.hoisted(() => ({
  configured: false,
  user: null as { id: string; email_confirmed_at?: string | null } | null,
  updatedRows: [] as Array<{ id: string }>,
  rpcResult: null as unknown,
  rpcError: null as { message: string; code?: string } | null,
  invokeMock: vi.fn().mockResolvedValue({ data: { ok: true }, error: null }),
}));

vi.mock('../supabaseClient', () => ({
  get isSupabaseConfigured() {
    return mockSupabaseState.configured;
  },
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: mockSupabaseState.user }, error: null }),
      getSession: async () => ({
        data: { session: mockSupabaseState.user ? { user: mockSupabaseState.user } : null },
        error: null,
      }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: (table: string) => ({
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: async () => ({
              data: table === 'neighbors' ? mockSupabaseState.updatedRows : [],
              error: null,
            }),
          }),
        }),
      }),
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    }),
    rpc: async () => ({
      data: mockSupabaseState.rpcResult,
      error: mockSupabaseState.rpcError,
    }),
    functions: {
      invoke: mockSupabaseState.invokeMock,
    },
  },
}));

import * as dataService from './dataService';

function buildOwnNeighbor(overrides: Partial<Neighbor> = {}): Neighbor {
  const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: 'neighbor-own-1',
    userId: 'user-owner-1',
    name: 'Achieng Otieno',
    initials: 'AO',
    avatarUrl: 'https://example.com/achieng.webp',
    neighborhood: 'Kilimani',
    coords: { lat: -1.29, lng: 36.79 },
    distanceLabel: 'Kilimani · 1.2 km · approx. area',
    memberSince: 'Kilimani · Member since Dec 2026',
    memberSinceIso: new Date().toISOString(),
    createdAtIso: new Date().toISOString(),
    status: 'active',
    statusLabel: 'Available',
    freeToday: false,
    cardBio: 'Looking for someone to grab Kenyan pour-over and chat books near Yaya.',
    fullBio: 'Looking for someone to grab Kenyan pour-over and chat books near Yaya.',
    tags: ['Coffee & chai', 'Books & film'],
    detailInterests: ['Coffee & chai', 'Books & film'],
    topics: ['Coffee', 'Books'],
    nextTime: 'Tue, 10:30 AM',
    nextTimeIso: futureIso,
    defaultSpot: 'Pallet Cafe',
    openTimes: [{ slot: 'Tue, 10:30 AM', iso: futureIso, duration: 'Open' }],
    favoriteSpots: [{ name: 'Pallet Cafe', address: 'Kilimani • Preferred local spot' }],
    isOwnPost: true,
    contactPhone: '+254712345678',
    ...overrides,
  };
}

beforeEach(() => {
  mockSupabaseState.configured = false;
  mockSupabaseState.user = null;
  mockSupabaseState.updatedRows = [];
  mockSupabaseState.rpcResult = null;
  mockSupabaseState.rpcError = null;
  mockSupabaseState.invokeMock.mockClear();
  window.localStorage.clear();
  window.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
});

describe('I4 card edit, pause/resume, delete cleanup, and owner-only rules', () => {
  it('rejects editing or deleting a card that is not owned by the current user (local mode)', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.neighbors,
      JSON.stringify([buildOwnNeighbor({ id: 'other-member-1', userId: 'other-user', isOwnPost: false })]),
    );

    await expect(
      dataService.updateNeighbor('other-member-1', { name: 'Hijacked Name' }),
    ).rejects.toThrow(/only edit your own neighbor card/i);

    await expect(dataService.deleteNeighbor('other-member-1')).rejects.toThrow(
      /only remove your own neighbor card/i,
    );
  });

  it('rejects editing or deleting another user card in Supabase mode when RLS returns 0 rows or 42501', async () => {
    mockSupabaseState.configured = true;
    mockSupabaseState.user = { id: 'attacker-uid', email_confirmed_at: '2026-01-01T00:00:00Z' };
    mockSupabaseState.updatedRows = [];

    await expect(
      dataService.updateNeighbor('neighbor-victim-1', { cardBio: 'Attempted unauthorized bio edit!!' }),
    ).rejects.toThrow(/only edit your own neighbor card/i);

    mockSupabaseState.rpcError = {
      message: 'You can only delete your own neighbor card.',
      code: '42501',
    };
    await expect(dataService.deleteNeighbor('neighbor-victim-1')).rejects.toThrow(
      /only delete your own neighbor card/i,
    );
  });

  it('updates own card fields + private contact, pauses/resumes, and cleans up requests & notifications on delete', async () => {
    const own = buildOwnNeighbor();
    await dataService.createNeighbor(own);

    const updatedList = await dataService.updateNeighbor(own.id, {
      cardBio: 'Updated intro for spiced chai and quiet co-working at Arbor Kilimani.',
      defaultSpot: 'The Arbor Kilimani',
      favoriteSpots: [{ name: 'The Arbor Kilimani', address: 'Kilimani • Preferred local spot' }],
      contactPhone: '+254798765432',
    });
    const updated = updatedList.find((n) => n.id === own.id);
    expect(updated?.cardBio).toContain('Arbor Kilimani');
    expect(updated?.contactPhone).toBe('+254798765432');

    const pausedList = await dataService.updateNeighbor(own.id, { status: 'paused' });
    expect(pausedList.find((n) => n.id === own.id)?.status).toBe('paused');

    const resumedList = await dataService.updateNeighbor(own.id, { status: 'active' });
    expect(resumedList.find((n) => n.id === own.id)?.status).toBe('active');

    // Seed pending & accepted requests tied to this card
    const pendingReq: MeetupRequest = {
      id: 'req-pending-1',
      personId: own.id,
      personName: own.name,
      neighborhood: own.neighborhood,
      spot: 'The Arbor Kilimani',
      slotLabel: 'Tue, 10:30 AM',
      slotIso: own.nextTimeIso,
      note: 'Would love to join for chai!',
      createdAtIso: new Date().toISOString(),
      status: 'pending',
      direction: 'received',
    };
    const acceptedReq: MeetupRequest = {
      ...pendingReq,
      id: 'req-accepted-1',
      status: 'accepted',
    };
    dataService.writeIncomingRequests([pendingReq, acceptedReq]);
    dataService.writeSentRequests([{ ...pendingReq, id: 'req-sent-1', direction: 'sent' }]);

    mockSupabaseState.configured = true;
    mockSupabaseState.user = { id: 'user-owner-1', email_confirmed_at: '2026-01-01T00:00:00Z' };
    mockSupabaseState.rpcError = null;
    mockSupabaseState.rpcResult = {
      deleted: true,
      cancelled_pending_ids: ['req-pending-1'],
      revoked_accepted_ids: ['req-accepted-1'],
    };

    const afterDelete = await dataService.deleteNeighbor(own.id);
    expect(afterDelete.some((n) => n.id === own.id)).toBe(false);
    expect(dataService.getIncomingRequests().every((r) => r.status === 'cancelled')).toBe(true);
    expect(dataService.getSentRequests().every((r) => r.status === 'cancelled')).toBe(true);
    expect(mockSupabaseState.invokeMock).toHaveBeenCalledWith('meetup-request-notify', {
      body: { requestId: 'req-pending-1', event: 'card_removed' },
    });
    expect(mockSupabaseState.invokeMock).toHaveBeenCalledWith('meetup-request-notify', {
      body: { requestId: 'req-accepted-1', event: 'card_removed' },
    });
  });

  it('renders Edit, Pause/Resume, and confirmed Delete on MyActivityPage -> My posts', async () => {
    const own = buildOwnNeighbor();
    const onTogglePause = vi.fn().mockResolvedValue(true);
    const onDeleteOwnPost = vi.fn().mockResolvedValue(true);

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <MyActivityPage
            requests={[]}
            incomingRequests={[]}
            tables={[]}
            joinedTableIds={[]}
            neighbors={[own]}
            favoritePersonIds={[]}
            favoriteTableIds={[]}
            onCancelRequest={vi.fn()}
            onRespondRequest={vi.fn()}
            onLeaveTable={vi.fn()}
            onTogglePauseOwnPost={onTogglePause}
            onDeleteOwnPost={onDeleteOwnPost}
            onToggleFavoritePerson={vi.fn()}
            onToggleFavoriteTable={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('tab', { name: /My posts/i }));

    const editLink = screen.getByRole('link', { name: /Edit/i });
    expect(editLink).toHaveAttribute('href', `/post?edit=${encodeURIComponent(own.id)}`);

    fireEvent.click(screen.getByRole('button', { name: /Pause/i }));
    await waitFor(() => {
      expect(onTogglePause).toHaveBeenCalledWith(own);
    });

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onDeleteOwnPost).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Delete card/i }));
    await waitFor(() => {
      expect(onDeleteOwnPost).toHaveBeenCalledWith(own.id);
    });
  });

  it('renders paused banner and Edit / Resume / Delete controls on own PersonDetail', async () => {
    const ownPaused = buildOwnNeighbor({ status: 'paused' });
    const onTogglePause = vi.fn().mockResolvedValue(true);
    const onDeleteOwnPost = vi.fn().mockResolvedValue(true);

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <PersonDetail
            person={ownPaused}
            isFavorite={false}
            isBlocked={false}
            onToggleFavorite={vi.fn()}
            onBlockPerson={vi.fn()}
            onUnblockPerson={vi.fn()}
            onReportPerson={vi.fn()}
            onTogglePauseOwnPost={onTogglePause}
            onDeleteOwnPost={onDeleteOwnPost}
            onBack={vi.fn()}
            onSendRequest={vi.fn()}
            onNotify={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Your neighbor card is paused/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Edit card/i })).toHaveAttribute(
      'href',
      `/post?edit=${encodeURIComponent(ownPaused.id)}`,
    );

    const resumeButtons = screen.getAllByRole('button', { name: /Resume card/i });
    fireEvent.click(resumeButtons[0]);
    await waitFor(() => {
      expect(onTogglePause).toHaveBeenCalledWith(ownPaused);
    });

    fireEvent.click(screen.getByRole('button', { name: /Delete card/i }));
    const confirmBtn = screen.getAllByRole('button', { name: /Delete card/i }).at(-1)!;
    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(onDeleteOwnPost).toHaveBeenCalledWith(ownPaused.id);
    });
  });

  it('prefills PostDetails when editing an existing neighbor card and calls onUpdateNeighbor', async () => {
    const own = buildOwnNeighbor();
    const onPublish = vi.fn();
    const onUpdate = vi.fn().mockResolvedValue(true);

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <PostDetails
              editingNeighbor={own}
              onBack={vi.fn()}
              onPublishNeighbor={onPublish}
              onUpdateNeighbor={onUpdate}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Edit your neighbor card/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Your name/i)).toHaveValue(own.name);
    expect(screen.getByLabelText(/What would you like to meet up for/i)).toHaveValue(own.cardBio);

    fireEvent.change(screen.getByLabelText(/What would you like to meet up for/i), {
      target: { value: 'Updated bio for weekend pour-over coffee and sketching at Kilimani.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));

    await waitFor(() => {
      expect(onUpdate).toHaveBeenCalledWith(
        own.id,
        expect.objectContaining({
          cardBio: 'Updated bio for weekend pour-over coffee and sketching at Kilimani.',
        }),
      );
    });
    expect(onPublish).not.toHaveBeenCalled();
  });
});
