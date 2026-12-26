// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../components/Header';
import { PersonalizedFeedSection } from '../components/PersonalizedFeedSection';
import { SettingsPage } from '../components/SettingsPage';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { SEED_OPEN_TABLES, type Neighbor } from '../data/neighbors';
import { STORAGE_KEYS } from './storageKeys';
import {
  buildPersonalizedFeed,
  claimWaitlistHold,
  createNotification,
  declineWaitlistHold,
  fetchFollows,
  fetchNotificationPreferences,
  fetchNotifications,
  fetchWaitlistHolds,
  formatHoldTimeRemaining,
  getNairobiHour,
  isFollowingTarget,
  isWithinQuietHours,
  markAllNotificationsRead,
  markNotificationRead,
  promoteLocalWaitlistHold,
  saveNotificationPreferences,
  toggleFollow,
} from './retentionService';

let mockAuthUser: { id: string; email: string } | null = null;

vi.mock('../contexts/AuthContext', () => ({
  useOptionalAuth: () => (mockAuthUser ? { user: mockAuthUser } : null),
}));

beforeEach(() => {
  mockAuthUser = null;
  window.localStorage.clear();
  vi.clearAllMocks();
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
});

afterEach(() => {
  cleanup();
});

describe('I14: Retention basics (quiet hours, notifications, follows, 12h waitlist holds)', () => {
  it('evaluates EAT quiet hours across overnight, daytime, and disabled windows', () => {
    expect(isWithinQuietHours({ quietHoursStart: 22, quietHoursEnd: 7 }, 23)).toBe(true);
    expect(isWithinQuietHours({ quietHoursStart: 22, quietHoursEnd: 7 }, 2)).toBe(true);
    expect(isWithinQuietHours({ quietHoursStart: 22, quietHoursEnd: 7 }, 7)).toBe(false);
    expect(isWithinQuietHours({ quietHoursStart: 22, quietHoursEnd: 7 }, 14)).toBe(false);

    expect(isWithinQuietHours({ quietHoursStart: 13, quietHoursEnd: 16 }, 14)).toBe(true);
    expect(isWithinQuietHours({ quietHoursStart: 13, quietHoursEnd: 16 }, 16)).toBe(false);

    expect(isWithinQuietHours({ quietHoursStart: 22, quietHoursEnd: 22 }, 23)).toBe(false);

    const utc2000 = new Date('2026-12-07T20:00:00.000Z');
    expect(getNairobiHour(utc2000)).toBe(23);
  });

  it('persists notification preferences and manages in-app notification read states', async () => {
    await saveNotificationPreferences({
      inAppEnabled: true,
      emailEnabled: false,
      digestFrequency: 'daily',
      quietHoursStart: 21,
      quietHoursEnd: 6,
    });

    const prefs = await fetchNotificationPreferences();
    expect(prefs.emailEnabled).toBe(false);
    expect(prefs.digestFrequency).toBe('daily');
    expect(prefs.quietHoursStart).toBe(21);
    expect(prefs.quietHoursEnd).toBe(6);

    const n1 = await createNotification({
      kind: 'digest',
      title: 'Weekly Kilimani Digest',
      body: '2 open tables welcoming newcomers this week.',
      linkUrl: '/tables',
    });
    const n2 = await createNotification({
      kind: 'meetup_accepted',
      title: 'Amani accepted your request',
      body: 'Your meetup for Saturday coffee is confirmed.',
      linkUrl: '/me',
    });

    let list = await fetchNotifications();
    expect(list).toHaveLength(2);
    expect(list.filter((n) => !n.readAtIso)).toHaveLength(2);

    await markNotificationRead(n1.id);
    list = await fetchNotifications();
    expect(list.find((n) => n.id === n1.id)?.readAtIso).not.toBeNull();
    expect(list.find((n) => n.id === n2.id)?.readAtIso).toBeNull();

    await markAllNotificationsRead();
    list = await fetchNotifications();
    expect(list.every((n) => Boolean(n.readAtIso))).toBe(true);
  });

  it('toggles neighborhood and host follows and prioritizes them in PersonalizedFeedSection & builder', async () => {
    const seedNeighbors: Neighbor[] = [
      {
        id: 'test-westlands-1',
        name: 'Westlands Neighbor',
        avatarUrl: '',
        neighborhood: 'Westlands',
        coords: { lat: -1.2648, lng: 36.8048 },
        distanceLabel: 'Westlands · 1.0 km',
        memberSinceIso: '2026-01-01T09:00:00.000Z',
        memberSince: 'Westlands · Jan 2026',
        statusLabel: 'Free today',
        freeToday: true,
        cardBio: 'Board games and Kenyan coffee.',
        fullBio: 'Board games and Kenyan coffee.',
        tags: ['Board games'],
        detailInterests: ['Board games'],
        topics: ['Board games'],
        nextTimeIso: '2026-12-13T18:00:00.000Z',
        nextTime: 'Today · 6:00 PM',
        defaultSpot: 'Artcaffe Westgate, Westlands',
        openTimes: [{ iso: '2026-12-13T18:00:00.000Z', slot: 'Today · 6:00 PM', duration: '2 hrs' }],
        favoriteSpots: [{ name: 'Artcaffe Westgate', address: 'Mwanzi Rd' }],
        createdAtIso: '2026-01-01T09:00:00.000Z',
        status: 'active',
        isOwnPost: false,
      },
    ];
    const targetNeighbor = seedNeighbors[0];
    expect(targetNeighbor).toBeDefined();

    const firstToggle = await toggleFollow('neighborhood', targetNeighbor.neighborhood);
    expect(firstToggle.following).toBe(true);
    const secondToggle = await toggleFollow('host', targetNeighbor.name);
    expect(secondToggle.following).toBe(true);

    const savedFollows = await fetchFollows();
    expect(isFollowingTarget(savedFollows, 'neighborhood', targetNeighbor.neighborhood)).toBe(true);
    expect(isFollowingTarget(savedFollows, 'host', targetNeighbor.name)).toBe(true);

    const feed = buildPersonalizedFeed({
      neighbors: seedNeighbors,
      openTables: SEED_OPEN_TABLES,
      follows: savedFollows,
      maxNeighbors: 3,
      maxTables: 2,
    });
    expect(feed.usingFollows).toBe(true);
    expect(feed.matchedNeighbors[0]?.id).toBe(targetNeighbor.id);

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <PersonalizedFeedSection
            neighbors={seedNeighbors}
            openTables={SEED_OPEN_TABLES}
            onSelectNeighbor={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/For you & neighborhoods you follow/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(targetNeighbor.name)).not.toBeInTheDocument();
  });

  it('promotes, claims, and passes 12-hour waitlist seat holds cleanly', async () => {
    const table = SEED_OPEN_TABLES[0];
    window.localStorage.setItem(STORAGE_KEYS.waitlistTables, JSON.stringify([table.id]));

    const nowMs = Date.now();
    const hold = await promoteLocalWaitlistHold({
      tableId: table.id,
      tableName: table.placeName,
      nowMs,
    });

    expect(hold.tableId).toBe(table.id);
    expect(formatHoldTimeRemaining(hold.holdExpiresAtIso, nowMs)).toMatch(/12h|11h/);

    const holds = await fetchWaitlistHolds();
    expect(holds).toHaveLength(1);

    const claimRes = await claimWaitlistHold(table.id);
    expect(claimRes).toEqual({ claimed: true, tableId: table.id });

    const joined = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.joinedTables) || '[]');
    const waitlist = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.waitlistTables) || '[]');
    expect(joined).toContain(table.id);
    expect(waitlist).not.toContain(table.id);
    expect(await fetchWaitlistHolds()).toHaveLength(0);

    // Also test passing on a second waitlist hold
    const table2 = SEED_OPEN_TABLES[1];
    window.localStorage.setItem(STORAGE_KEYS.waitlistTables, JSON.stringify([table2.id]));
    await promoteLocalWaitlistHold({ tableId: table2.id, tableName: table2.placeName });
    expect(await fetchWaitlistHolds()).toHaveLength(1);
    await declineWaitlistHold(table2.id);
    expect(await fetchWaitlistHolds()).toHaveLength(0);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.waitlistTables) || '[]')).not.toContain(
      table2.id,
    );
  });

  it('gates preference saving when signed out and allows saving when signed in on SettingsPage', async () => {
    await createNotification({
      kind: 'waitlist_promoted',
      title: 'Seat opened at Karura Forest',
      body: 'Claim your seat within 12 hours.',
      linkUrl: '/tables',
    });

    const onNotify = vi.fn();

    // Signed-out preview mode
    const { unmount: unmountSignedOut } = render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <SettingsPage onNotify={onNotify} />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Preview mode:/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in to save/i })).toBeDisabled();
    unmountSignedOut();

    // Signed-in save flow
    mockAuthUser = { id: 'test-user-1', email: 'member@example.com' };
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <SettingsPage onNotify={onNotify} />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const dailyRadio = await screen.findByRole('radio', { name: 'Daily' });
    fireEvent.click(dailyRadio);
    expect(dailyRadio).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: /Save preferences/i }));

    await waitFor(() => {
      expect(onNotify).toHaveBeenCalledWith('Notification settings saved.', 'success');
    });

    const savedPrefs = await fetchNotificationPreferences();
    expect(savedPrefs.digestFrequency).toBe('daily');

    cleanup();

    const noop = vi.fn();
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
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
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const bellBtn = await screen.findByRole('button', { name: /Notifications \(1 unread\)/i });
    fireEvent.click(bellBtn);

    await waitFor(() => {
      expect(screen.getByText('Seat opened at Karura Forest')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Mark all read/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    });
  });
});
