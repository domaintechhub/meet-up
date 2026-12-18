// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '../supabaseClient';
import type { Neighbor } from '../types';
import { ProfilePage } from './ProfilePage';

vi.mock('../contexts/AuthContext', () => ({
  useOptionalAuth: () => ({
    user: {
      id: 'user-1',
      email: 'mary@example.com',
      user_metadata: { full_name: 'Mary Ann' },
      email_confirmed_at: '2026-01-01T00:00:00Z',
    },
  }),
}));

vi.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      updateUser: vi.fn().mockResolvedValue({ data: { user: {} }, error: null }),
    },
  },
}));

function buildOwnCard(overrides: Partial<Neighbor> = {}): Neighbor {
  const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: 'neighbor-own-1',
    userId: 'user-1',
    name: 'Mary Ann',
    initials: 'MA',
    neighborhood: 'Kilimani',
    distanceLabel: 'Kilimani · 1.2 km · approx. area',
    memberSince: 'Kilimani · Member since Dec 2026',
    memberSinceIso: new Date().toISOString(),
    createdAtIso: new Date().toISOString(),
    status: 'active',
    statusLabel: 'Available',
    freeToday: false,
    cardBio: 'Looking for coffee and a book chat in Kilimani.',
    fullBio: 'Looking for coffee and a book chat in Kilimani.',
    tags: ['Coffee & chai'],
    detailInterests: ['Coffee & chai'],
    topics: ['Coffee'],
    nextTime: 'Tue, 10:30 AM',
    nextTimeIso: futureIso,
    defaultSpot: 'Pallet Cafe',
    openTimes: [{ slot: 'Tue, 10:30 AM', iso: futureIso, duration: 'Open' }],
    favoriteSpots: [{ name: 'Pallet Cafe', address: 'Kilimani • Preferred local spot' }],
    isOwnPost: true,
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ProfilePage', () => {
  it('shows account details and lets a signed-in user edit, pause, or delete their profile card', async () => {
    const own = buildOwnCard();
    const onTogglePauseOwnPost = vi.fn().mockResolvedValue(true);
    const onDeleteOwnPost = vi.fn().mockResolvedValue(true);

    render(
      <MemoryRouter>
        <ProfilePage
          neighbors={[own]}
          onTogglePauseOwnPost={onTogglePauseOwnPost}
          onDeleteOwnPost={onDeleteOwnPost}
        />
      </MemoryRouter>,
    );

    expect(screen.getByDisplayValue('Mary Ann')).toBeInTheDocument();
    expect(screen.getByText('mary@example.com')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Edit$/i })).toHaveAttribute(
      'href',
      `/post?edit=${encodeURIComponent(own.id)}`,
    );

    fireEvent.click(screen.getByRole('button', { name: /^Pause$/i }));
    await waitFor(() => expect(onTogglePauseOwnPost).toHaveBeenCalledWith(own));

    fireEvent.click(screen.getByRole('button', { name: /Delete profile/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onDeleteOwnPost).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^Delete card$/i }));
    await waitFor(() => expect(onDeleteOwnPost).toHaveBeenCalledWith(own.id));
  });

  it('invites the user to create a card when they have no public profile yet', () => {
    render(
      <MemoryRouter>
        <ProfilePage neighbors={[]} onDeleteOwnPost={vi.fn()} />
      </MemoryRouter>,
    );

    const createLink = screen.getByRole('link', { name: /Create profile card/i });
    expect(createLink).toHaveAttribute('href', '/post');
  });

  it('saves the display name to the account and own profile cards', async () => {
    const own = buildOwnCard();
    const onRenameOwnPosts = vi.fn().mockResolvedValue(true);
    const onNotify = vi.fn();

    render(
      <MemoryRouter>
        <ProfilePage
          neighbors={[own]}
          onRenameOwnPosts={onRenameOwnPosts}
          onDeleteOwnPost={vi.fn()}
          onNotify={onNotify}
        />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Display name/i), {
      target: { value: 'Mary Wanjiku' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save name/i }));

    await waitFor(() => {
      expect(supabase!.auth.updateUser).toHaveBeenCalledWith({
        data: { full_name: 'Mary Wanjiku' },
      });
      expect(onRenameOwnPosts).toHaveBeenCalledWith('Mary Wanjiku');
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Your profile name is saved.');
    expect(onNotify).toHaveBeenCalledWith('Profile name updated.', 'success');
  });

  it('validates the display name before calling Supabase', async () => {
    render(
      <MemoryRouter>
        <ProfilePage neighbors={[]} onDeleteOwnPost={vi.fn()} />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Display name/i), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save name/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please enter your display name.',
    );
    expect(supabase!.auth.updateUser).not.toHaveBeenCalled();
  });
});
