import { Neighbor, OpenTable } from '../data/neighbors';
import { isDemoMode } from './appMode';
import { isTableEnded } from './dates';
import {
  getNeighborhoodCoords,
  getPlaceCoords,
  getStoredPreferredArea,
  haversineKm,
  resolveReferenceCoords,
} from './geo';
import { isOsmSuggestedPlace } from './placeInfo';
import { STORAGE_KEYS } from './storageKeys';
import { isNonVenuePlaceholder, isPrivateHomeNeighbor } from './validation';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import type {
  AppNotification,
  Coordinates,
  DigestFrequency,
  FollowTargetType,
  NotificationKind,
  NotificationPreferences,
  UserFollow,
  WaitlistHold,
} from '../types';

export const RETENTION_UPDATED_EVENT = 'thirdplace:retention-updated';
export const WAITLIST_HOLD_HOURS = 12;
const LOCAL_USER_ID = 'local-demo-user';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inAppEnabled: true,
  emailEnabled: true,
  digestFrequency: 'weekly',
  quietHoursStart: 22,
  quietHoursEnd: 7,
};

function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase && !isDemoMode);
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors in restricted environments
  }
}

function emitRetentionUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(RETENTION_UPDATED_EVENT));
  }
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

// ---------------------------------------------------------------------------
// Quiet Hours Helpers (Africa/Nairobi EAT, UTC+3)
// ---------------------------------------------------------------------------

export function getNairobiHour(now = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const parsed = Number.parseInt(hourStr, 10);
    return Number.isFinite(parsed) ? parsed % 24 : 12;
  } catch {
    return (now.getUTCHours() + 3) % 24;
  }
}

export function isWithinQuietHours(
  prefs: Pick<NotificationPreferences, 'quietHoursStart' | 'quietHoursEnd'>,
  nowOrHour: Date | number = new Date(),
): boolean {
  const start = ((Math.trunc(prefs.quietHoursStart) % 24) + 24) % 24;
  const end = ((Math.trunc(prefs.quietHoursEnd) % 24) + 24) % 24;
  if (start === end) return false;
  const hour =
    typeof nowOrHour === 'number'
      ? ((Math.trunc(nowOrHour) % 24) + 24) % 24
      : getNairobiHour(nowOrHour);
  if (start < end) {
    return hour >= start && hour < end;
  }
  return hour >= start || hour < end;
}

export function formatHourLabel(hour: number): string {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}:00`;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

interface DbNotificationRow {
  id: string;
  user_id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link_url: string | null;
  metadata: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

function mapNotificationRow(row: DbNotificationRow): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    linkUrl: row.link_url,
    metadata: row.metadata ?? {},
    readAtIso: row.read_at,
    createdAtIso: row.created_at,
  };
}

export function getLocalNotifications(): AppNotification[] {
  const stored = readLocalJson<AppNotification[]>(STORAGE_KEYS.notifications, []);
  if (!Array.isArray(stored)) return [];
  return [...stored].sort(
    (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime(),
  );
}

export async function fetchNotifications(userId?: string): Promise<AppNotification[]> {
  if (isBackendEnabled() && supabase && userId) {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, user_id, kind, title, body, link_url, metadata, read_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error && Array.isArray(data)) {
      return (data as DbNotificationRow[]).map(mapNotificationRow);
    }
  }
  return getLocalNotifications();
}

export async function createNotification(input: {
  userId?: string;
  kind: NotificationKind;
  title: string;
  body: string;
  linkUrl?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<AppNotification> {
  const effectiveUserId = input.userId || LOCAL_USER_ID;
  const item: AppNotification = {
    id: makeId('notif'),
    userId: effectiveUserId,
    kind: input.kind,
    title: input.title.trim().slice(0, 180),
    body: input.body.trim().slice(0, 600),
    linkUrl: input.linkUrl ?? null,
    metadata: input.metadata ?? {},
    readAtIso: null,
    createdAtIso: new Date().toISOString(),
  };

  if (isBackendEnabled() && supabase && input.userId) {
    const { data, error } = await supabase
      .from('notifications')
      .insert({
        id: item.id,
        user_id: input.userId,
        kind: item.kind,
        title: item.title,
        body: item.body,
        link_url: item.linkUrl,
        metadata: item.metadata ?? {},
      })
      .select('id, user_id, kind, title, body, link_url, metadata, read_at, created_at')
      .single();
    if (error) {
      throw new Error(error.message || 'Could not save notification.');
    }
    emitRetentionUpdated();
    return mapNotificationRow(data as DbNotificationRow);
  }

  const next = [item, ...getLocalNotifications()].slice(0, 60);
  writeLocalJson(STORAGE_KEYS.notifications, next);
  emitRetentionUpdated();
  return item;
}

export async function markNotificationRead(
  notificationId: string,
  userId?: string,
): Promise<void> {
  const nowIso = new Date().toISOString();
  if (isBackendEnabled() && supabase && userId) {
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: nowIso })
      .eq('id', notificationId)
      .eq('user_id', userId);
    if (error) {
      throw new Error(error.message || 'Could not mark notification as read.');
    }
    emitRetentionUpdated();
    return;
  }

  const next = getLocalNotifications().map((n) =>
    n.id === notificationId && !n.readAtIso ? { ...n, readAtIso: nowIso } : n,
  );
  writeLocalJson(STORAGE_KEYS.notifications, next);
  emitRetentionUpdated();
}

export async function markAllNotificationsRead(userId?: string): Promise<void> {
  const nowIso = new Date().toISOString();
  if (isBackendEnabled() && supabase && userId) {
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: nowIso })
      .eq('user_id', userId)
      .is('read_at', null);
    if (error) {
      throw new Error(error.message || 'Could not mark all notifications as read.');
    }
    emitRetentionUpdated();
    return;
  }

  const next = getLocalNotifications().map((n) =>
    n.readAtIso ? n : { ...n, readAtIso: nowIso },
  );
  writeLocalJson(STORAGE_KEYS.notifications, next);
  emitRetentionUpdated();
}

// ---------------------------------------------------------------------------
// Notification Preferences
// ---------------------------------------------------------------------------

interface DbNotificationPrefsRow {
  user_id: string;
  in_app_enabled: boolean;
  email_enabled: boolean;
  digest_frequency: DigestFrequency;
  quiet_hours_start: number;
  quiet_hours_end: number;
  updated_at: string;
}

export function getLocalNotificationPreferences(): NotificationPreferences {
  const stored = readLocalJson<Partial<NotificationPreferences>>(
    STORAGE_KEYS.notificationPrefs,
    {},
  );
  const digest: DigestFrequency =
    stored.digestFrequency === 'daily' || stored.digestFrequency === 'off'
      ? stored.digestFrequency
      : 'weekly';
  const start =
    typeof stored.quietHoursStart === 'number' &&
    stored.quietHoursStart >= 0 &&
    stored.quietHoursStart <= 23
      ? Math.trunc(stored.quietHoursStart)
      : DEFAULT_NOTIFICATION_PREFERENCES.quietHoursStart;
  const end =
    typeof stored.quietHoursEnd === 'number' &&
    stored.quietHoursEnd >= 0 &&
    stored.quietHoursEnd <= 23
      ? Math.trunc(stored.quietHoursEnd)
      : DEFAULT_NOTIFICATION_PREFERENCES.quietHoursEnd;

  return {
    inAppEnabled:
      typeof stored.inAppEnabled === 'boolean'
        ? stored.inAppEnabled
        : DEFAULT_NOTIFICATION_PREFERENCES.inAppEnabled,
    emailEnabled:
      typeof stored.emailEnabled === 'boolean'
        ? stored.emailEnabled
        : DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled,
    digestFrequency: digest,
    quietHoursStart: start,
    quietHoursEnd: end,
    updatedAtIso: stored.updatedAtIso,
  };
}

export async function fetchNotificationPreferences(
  userId?: string,
): Promise<NotificationPreferences> {
  if (isBackendEnabled() && supabase && userId) {
    const { data, error } = await supabase
      .from('notification_preferences')
      .select(
        'user_id, in_app_enabled, email_enabled, digest_frequency, quiet_hours_start, quiet_hours_end, updated_at',
      )
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && data) {
      const row = data as DbNotificationPrefsRow;
      return {
        userId: row.user_id,
        inAppEnabled: row.in_app_enabled,
        emailEnabled: row.email_enabled,
        digestFrequency: row.digest_frequency,
        quietHoursStart: row.quiet_hours_start,
        quietHoursEnd: row.quiet_hours_end,
        updatedAtIso: row.updated_at,
      };
    }
  }
  return getLocalNotificationPreferences();
}

export async function saveNotificationPreferences(
  prefs: NotificationPreferences,
  userId?: string,
): Promise<NotificationPreferences> {
  const sanitized: NotificationPreferences = {
    userId: userId || prefs.userId,
    inAppEnabled: Boolean(prefs.inAppEnabled),
    emailEnabled: Boolean(prefs.emailEnabled),
    digestFrequency:
      prefs.digestFrequency === 'daily' || prefs.digestFrequency === 'off'
        ? prefs.digestFrequency
        : 'weekly',
    quietHoursStart: Math.max(0, Math.min(23, Math.trunc(prefs.quietHoursStart))),
    quietHoursEnd: Math.max(0, Math.min(23, Math.trunc(prefs.quietHoursEnd))),
    updatedAtIso: new Date().toISOString(),
  };

  if (isBackendEnabled() && supabase && userId) {
    const { error } = await supabase.from('notification_preferences').upsert(
      {
        user_id: userId,
        in_app_enabled: sanitized.inAppEnabled,
        email_enabled: sanitized.emailEnabled,
        digest_frequency: sanitized.digestFrequency,
        quiet_hours_start: sanitized.quietHoursStart,
        quiet_hours_end: sanitized.quietHoursEnd,
      },
      { onConflict: 'user_id' },
    );
    if (error) {
      throw new Error(error.message || 'Could not update notification preferences.');
    }
    emitRetentionUpdated();
    return sanitized;
  }

  writeLocalJson(STORAGE_KEYS.notificationPrefs, sanitized);
  emitRetentionUpdated();
  return sanitized;
}

// ---------------------------------------------------------------------------
// Followed Neighborhoods & Hosts
// ---------------------------------------------------------------------------

interface DbFollowRow {
  id: string;
  follower_user_id: string;
  target_type: FollowTargetType;
  target_value: string;
  created_at: string;
}

function mapFollowRow(row: DbFollowRow): UserFollow {
  return {
    id: row.id,
    followerUserId: row.follower_user_id,
    targetType: row.target_type,
    targetValue: row.target_value,
    createdAtIso: row.created_at,
  };
}

export function getLocalFollows(): UserFollow[] {
  const stored = readLocalJson<UserFollow[]>(STORAGE_KEYS.follows, []);
  if (!Array.isArray(stored)) return [];
  if (isBackendEnabled()) {
    return stored.filter((f) => f && f.followerUserId !== LOCAL_USER_ID);
  }
  return stored;
}

export function isFollowingTarget(
  follows: UserFollow[],
  targetType: FollowTargetType,
  targetValue: string,
): boolean {
  const norm = targetValue.trim().toLowerCase();
  if (!norm) return false;
  return follows.some(
    (f) => f.targetType === targetType && f.targetValue.trim().toLowerCase() === norm,
  );
}

export async function fetchFollows(userId?: string): Promise<UserFollow[]> {
  if (isBackendEnabled()) {
    if (!userId || !supabase) return [];
    const { data, error } = await supabase
      .from('follows')
      .select('id, follower_user_id, target_type, target_value, created_at')
      .eq('follower_user_id', userId)
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      return (data as DbFollowRow[]).map(mapFollowRow);
    }
    return [];
  }
  return getLocalFollows();
}

export async function toggleFollow(
  targetType: FollowTargetType,
  targetValue: string,
  userId?: string,
): Promise<{ follows: UserFollow[]; following: boolean }> {
  const cleanValue = targetValue.trim();
  if (!cleanValue) {
    throw new Error('Select a neighborhood or host to follow.');
  }
  const norm = cleanValue.toLowerCase();

  if (isBackendEnabled() && supabase && userId) {
    const current = await fetchFollows(userId);
    const existing = current.find(
      (f) => f.targetType === targetType && f.targetValue.trim().toLowerCase() === norm,
    );
    if (existing) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('id', existing.id)
        .eq('follower_user_id', userId);
      if (error) {
        throw new Error(error.message || 'Could not unfollow.');
      }
      const follows = current.filter((f) => f.id !== existing.id);
      emitRetentionUpdated();
      return { follows, following: false };
    }

    const row: DbFollowRow = {
      id: makeId('follow'),
      follower_user_id: userId,
      target_type: targetType,
      target_value: cleanValue,
      created_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('follows').insert({
      id: row.id,
      follower_user_id: row.follower_user_id,
      target_type: row.target_type,
      target_value: row.target_value,
    });
    if (error) {
      throw new Error(error.message || 'Could not follow.');
    }
    const follows = [mapFollowRow(row), ...current];
    emitRetentionUpdated();
    return { follows, following: true };
  }

  const current = getLocalFollows();
  const existing = current.find(
    (f) => f.targetType === targetType && f.targetValue.trim().toLowerCase() === norm,
  );
  if (existing) {
    const follows = current.filter((f) => f.id !== existing.id);
    writeLocalJson(STORAGE_KEYS.follows, follows);
    emitRetentionUpdated();
    return { follows, following: false };
  }

  const nextItem: UserFollow = {
    id: makeId('follow'),
    followerUserId: userId || LOCAL_USER_ID,
    targetType,
    targetValue: cleanValue,
    createdAtIso: new Date().toISOString(),
  };
  const follows = [nextItem, ...current];
  writeLocalJson(STORAGE_KEYS.follows, follows);
  emitRetentionUpdated();
  return { follows, following: true };
}

// ---------------------------------------------------------------------------
// Waitlist 12-Hour Hold Helpers
// ---------------------------------------------------------------------------

const WAITLIST_HOLD_META_PREFIX = 'waitlistHold:';

function readLocalRsvpMeta(): Record<string, string> {
  return readLocalJson<Record<string, string>>(STORAGE_KEYS.localRsvpMeta, {});
}

function writeLocalRsvpMeta(meta: Record<string, string>): void {
  writeLocalJson(STORAGE_KEYS.localRsvpMeta, meta);
}

export function getLocalWaitlistHolds(nowMs = Date.now()): WaitlistHold[] {
  const meta = readLocalRsvpMeta();
  const holds: WaitlistHold[] = [];
  for (const [key, raw] of Object.entries(meta)) {
    if (!key.startsWith(WAITLIST_HOLD_META_PREFIX)) continue;
    try {
      const parsed = JSON.parse(raw) as WaitlistHold;
      if (
        parsed?.tableId &&
        parsed?.holdExpiresAtIso &&
        new Date(parsed.holdExpiresAtIso).getTime() > nowMs
      ) {
        holds.push(parsed);
      }
    } catch {
      // ignore invalid meta entry
    }
  }
  return holds;
}

export async function fetchWaitlistHolds(userId?: string): Promise<WaitlistHold[]> {
  const nowIso = new Date().toISOString();
  if (isBackendEnabled() && supabase && userId) {
    const { data, error } = await supabase
      .from('table_rsvps')
      .select('table_id, promoted_at, hold_expires_at')
      .eq('user_id', userId)
      .eq('kind', 'waitlist')
      .gt('hold_expires_at', nowIso);
    if (!error && Array.isArray(data)) {
      return (
        data as Array<{
          table_id: string;
          promoted_at: string | null;
          hold_expires_at: string | null;
        }>
      )
        .filter((row) => Boolean(row.hold_expires_at))
        .map((row) => ({
          tableId: row.table_id,
          promotedAtIso: row.promoted_at || nowIso,
          holdExpiresAtIso: row.hold_expires_at as string,
        }));
    }
  }
  return getLocalWaitlistHolds();
}

export async function promoteLocalWaitlistHold(params: {
  tableId: string;
  tableName: string;
  userId?: string;
  nowMs?: number;
}): Promise<WaitlistHold> {
  const nowMs = params.nowMs ?? Date.now();
  const hold: WaitlistHold = {
    tableId: params.tableId,
    promotedAtIso: new Date(nowMs).toISOString(),
    holdExpiresAtIso: new Date(nowMs + WAITLIST_HOLD_HOURS * 60 * 60 * 1000).toISOString(),
  };

  const meta = readLocalRsvpMeta();
  meta[`${WAITLIST_HOLD_META_PREFIX}${params.tableId}`] = JSON.stringify(hold);
  writeLocalRsvpMeta(meta);

  await createNotification({
    userId: params.userId,
    kind: 'waitlist_promoted',
    title: `A seat opened at ${params.tableName}`,
    body: `You are next in line. Claim your seat within ${WAITLIST_HOLD_HOURS} hours before it moves to the next neighbor.`,
    linkUrl: `/tables/${params.tableId}`,
    metadata: {
      table_id: params.tableId,
      hold_expires_at: hold.holdExpiresAtIso,
    },
  });

  emitRetentionUpdated();
  return hold;
}

export async function clearLocalWaitlistHold(tableId: string): Promise<void> {
  const meta = readLocalRsvpMeta();
  delete meta[`${WAITLIST_HOLD_META_PREFIX}${tableId}`];
  writeLocalRsvpMeta(meta);
  emitRetentionUpdated();
}

export async function claimWaitlistHold(
  tableId: string,
  userId?: string,
): Promise<{ claimed: boolean; tableId: string }> {
  if (isBackendEnabled() && supabase && userId) {
    const { data, error } = await supabase.rpc('accept_waitlist_hold', {
      p_table_id: tableId,
    });
    if (error) {
      throw new Error(error.message || 'Could not claim your waitlist seat.');
    }
    emitRetentionUpdated();
    const res = (data ?? {}) as { claimed?: boolean; table_id?: string };
    return { claimed: Boolean(res.claimed ?? true), tableId: res.table_id || tableId };
  }

  const holds = getLocalWaitlistHolds();
  const found = holds.find((h) => h.tableId === tableId);
  if (!found) {
    throw new Error('Your 12-hour seat hold expired or is no longer active.');
  }

  const joined = readLocalJson<string[]>(STORAGE_KEYS.joinedTables, []);
  const waitlist = readLocalJson<string[]>(STORAGE_KEYS.waitlistTables, []);
  writeLocalJson(
    STORAGE_KEYS.joinedTables,
    Array.from(new Set([...(Array.isArray(joined) ? joined : []), tableId])),
  );
  writeLocalJson(
    STORAGE_KEYS.waitlistTables,
    (Array.isArray(waitlist) ? waitlist : []).filter((id) => id !== tableId),
  );

  const nowIso = new Date().toISOString();
  const nextNotifications = getLocalNotifications().map((n) =>
    n.kind === 'waitlist_promoted' &&
    !n.readAtIso &&
    (n.metadata?.table_id === tableId || n.linkUrl === `/tables/${tableId}`)
      ? { ...n, readAtIso: nowIso }
      : n,
  );
  writeLocalJson(STORAGE_KEYS.notifications, nextNotifications);
  await clearLocalWaitlistHold(tableId);
  return { claimed: true, tableId };
}

export async function declineWaitlistHold(tableId: string, userId?: string): Promise<void> {
  if (isBackendEnabled() && supabase && userId) {
    const { error } = await supabase
      .from('table_rsvps')
      .delete()
      .eq('table_id', tableId)
      .eq('user_id', userId)
      .eq('kind', 'waitlist');
    if (error) {
      throw new Error(error.message || 'Could not release your waitlist hold.');
    }
    emitRetentionUpdated();
    return;
  }

  const waitlist = readLocalJson<string[]>(STORAGE_KEYS.waitlistTables, []);
  writeLocalJson(
    STORAGE_KEYS.waitlistTables,
    (Array.isArray(waitlist) ? waitlist : []).filter((id) => id !== tableId),
  );
  await clearLocalWaitlistHold(tableId);
}

export function formatHoldTimeRemaining(holdExpiresAtIso: string, nowMs = Date.now()): string {
  const diffMs = new Date(holdExpiresAtIso).getTime() - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Expired';
  const totalMinutes = Math.max(1, Math.floor(diffMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m left`;
  return `${hours}h ${minutes}m left`;
}

// ---------------------------------------------------------------------------
// Personalized Recommendations Feed ("Following & Recommended Nearby")
// ---------------------------------------------------------------------------

export interface PersonalizedFeedResult {
  matchedNeighbors: Neighbor[];
  matchedTables: OpenTable[];
  usingFollows: boolean;
  usingLocation: boolean;
  followedAreas: string[];
  followedHosts: string[];
  preferredArea: string;
  neighborDistances: Record<string, number>;
  tableDistances: Record<string, number>;
}

function proximityBonus(distanceKm: number): number {
  if (distanceKm <= 2) return 120;
  if (distanceKm <= 5) return 95;
  if (distanceKm <= 10) return 75;
  if (distanceKm <= 25) return 50;
  if (distanceKm <= 50) return 25;
  return Math.max(0, 15 - distanceKm / 40);
}

export function buildPersonalizedFeed(params: {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  follows: UserFollow[];
  userCoords?: Coordinates | null;
  preferredArea?: string;
  blockedIds?: string[];
  maxNeighbors?: number;
  maxTables?: number;
}): PersonalizedFeedResult {
  const blockedSet = new Set(params.blockedIds ?? []);
  const followedAreas = params.follows
    .filter((f) => f.targetType === 'neighborhood')
    .map((f) => f.targetValue);
  const followedHosts = params.follows
    .filter((f) => f.targetType === 'host')
    .map((f) => f.targetValue);

  const areaLower = followedAreas.map((a) => a.toLowerCase());
  const hostLower = followedHosts.map((h) => h.toLowerCase());
  const preferredArea = (params.preferredArea ?? getStoredPreferredArea() ?? '').trim();
  const prefLower = preferredArea.toLowerCase();
  const usingFollows = areaLower.length > 0 || hostLower.length > 0;
  const referenceCoords = resolveReferenceCoords(params.userCoords, preferredArea || null);
  const usingLocation = Boolean(params.userCoords || referenceCoords);

  const activeNeighbors = params.neighbors.filter(
    (n) => n.status === 'active' && !blockedSet.has(n.id) && !isPrivateHomeNeighbor(n),
  );
  const activeTables = params.openTables.filter(
    (t) =>
      t.status !== 'cancelled' &&
      t.status !== 'ended' &&
      !isTableEnded(t) &&
      !isOsmSuggestedPlace(t) &&
      !isNonVenuePlaceholder(t.placeName),
  );

  const neighborDistances: Record<string, number> = {};
  if (referenceCoords) {
    for (const n of activeNeighbors) {
      const target = n.coords || getNeighborhoodCoords(n.neighborhood);
      neighborDistances[n.id] = haversineKm(referenceCoords, target);
    }
  }

  const tableDistances: Record<string, number> = {};
  if (referenceCoords) {
    for (const t of activeTables) {
      const target = getPlaceCoords(t.city, t.area, t.coords);
      tableDistances[t.id] = haversineKm(referenceCoords, target);
    }
  }

  const scoreNeighbor = (n: Neighbor): number => {
    const nb = n.neighborhood.toLowerCase();
    const name = n.name.toLowerCase();
    let score = 0;
    if (areaLower.some((a) => nb === a || nb.includes(a))) score += 100;
    if (hostLower.some((h) => name === h)) score += 90;
    if (prefLower && (nb === prefLower || nb.includes(prefLower))) score += 45;
    if (n.freeToday) score += 20;
    if (referenceCoords && neighborDistances[n.id] !== undefined) {
      score += proximityBonus(neighborDistances[n.id]);
    }
    return score;
  };

  const scoreTable = (t: OpenTable): number => {
    const area = t.area.toLowerCase();
    const city = t.city.toLowerCase();
    const host = t.hostName.toLowerCase();
    let score = 0;
    if (areaLower.some((a) => area.includes(a) || city.includes(a))) score += 100;
    if (hostLower.some((h) => host === h)) score += 90;
    if (prefLower && (area.includes(prefLower) || city.includes(prefLower))) score += 45;
    if (t.status === 'open') score += 15;
    if (referenceCoords && tableDistances[t.id] !== undefined) {
      score += proximityBonus(tableDistances[t.id]);
    }
    return score;
  };

  const matchedNeighbors = [...activeNeighbors]
    .sort((a, b) => {
      const diff = scoreNeighbor(b) - scoreNeighbor(a);
      if (Math.abs(diff) > 0.01) return diff;
      if (referenceCoords) {
        return (neighborDistances[a.id] ?? 9999) - (neighborDistances[b.id] ?? 9999);
      }
      return 0;
    })
    .slice(0, params.maxNeighbors ?? 4);

  const matchedTables = [...activeTables]
    .sort((a, b) => {
      const diff = scoreTable(b) - scoreTable(a);
      if (Math.abs(diff) > 0.01) return diff;
      if (referenceCoords) {
        return (tableDistances[a.id] ?? 9999) - (tableDistances[b.id] ?? 9999);
      }
      return 0;
    })
    .slice(0, params.maxTables ?? 3);

  return {
    matchedNeighbors,
    matchedTables,
    usingFollows,
    usingLocation,
    followedAreas,
    followedHosts,
    preferredArea,
    neighborDistances,
    tableDistances,
  };
}
