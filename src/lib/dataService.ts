import { getSeedNeighbors, SEED_OPEN_TABLES } from '../data/neighbors';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  clearAllDemoStorage,
  readStorage,
  STORAGE_KEYS,
  writeStorage,
} from '../hooks/useLocalStorage';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import { abortable, SupabaseBackendUnresponsiveError, supabaseRequest, SupabaseRequestTimeoutError } from './supabaseResilient';
import {
  computeStatusBadge,
  formatMemberSince,
  formatRelativeSlot,
  isSameLocalDay,
  withFreshTableStatus,
} from './dates';
import { roundToApproximateCoords } from './geo';
import { ensureWebpImage, imageExtensionForMime } from './imageUpload';
import type { Locale } from './i18n';
import {
  formatSupabaseMutationError,
  isNonVenuePlaceholder,
  isPrivateHomeNeighbor,
  sanitizeHttpUrl,
} from './validation';
import {
  lockLocalConversationForRequest,
  lockLocalConversationsForPerson,
} from './messagesService';
import { sanitizePlaceText } from './placesSearch/relevance';
import type { PlaceReportInput, PlaceReportRecord, PlaceResult } from './placesSearch/types';
import type {
  ContactMethodType,
  Coordinates,
  FamilyFriendlyStatus,
  KenyanCity,
  KidsAllowedStatus,
  LocalSpot,
  MeetupRequest,
  MeetupRequestStatus,
  Neighbor,
  NeighborAvailability,
  NeighborStatus,
  OpenTable,
  OpenTableStatus,
  OpenTimeSlot,
  PlaceCategory,
  PriceTier,
  SafeEnvironmentStatus,
  SafetyReport,
  SafetyReportStatus,
  SavedPlaceRecord,
} from '../types';

const NEIGHBOR_PUBLIC_COLUMNS =
  'id, user_id, name, initials, avatar_url, neighborhood, coords, distance_label, member_since, member_since_iso, status, status_label, free_today, card_bio, full_bio, tags, detail_interests, topics, next_time, next_time_iso, default_spot, open_times, availability, favorite_spots, created_at';

const NEIGHBOR_CONTACT_COLUMNS = 'neighbor_id, user_id, contact_email, contact_phone';

const OPEN_TABLE_PUBLIC_COLUMNS =
  'id, user_id, title, place_name, city, area, address, coords, category, location_and_time, schedule, schedule_iso, starts_at, ends_at, timezone, going_count, going_num, capacity, entry_fee_kes, image_url, description, why_visit, highlights, best_time, entry_info, host_name, price_tier, contact_method, contact_detail, contact_verify_note, kids_allowed, family_friendly, safe_environment, kids_verify_note, place_source, place_source_id, status, created_at';

const MEETUP_REQUEST_COLUMNS =
  'id, user_id, recipient_user_id, person_id, person_name, person_avatar_url, neighborhood, spot, slot_label, slot_iso, note, status, created_at';

const SAFETY_REPORT_COLUMNS = 'id, user_id, person_id, person_name, reason, note, status, created_at';

const SAVED_PLACE_COLUMNS =
  'id, place_id, source, name, category, address, city, area, coords, website, phone, opening_hours, attribution, created_at';

export function generateStableId(prefix?: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${raw}` : raw;
}

export function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase);
}

async function getAuthenticatedSessionUser(): Promise<{
  id: string;
  emailConfirmed: boolean;
} | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabaseRequest<{ data: { user: { id: string; email_confirmed_at?: string } | null }; error: unknown }>(
      'getAuthenticatedSessionUser:getUser',
      () => supabase!.auth.getUser(),
    );
    if (error || !data.user) return null;
    return {
      id: data.user.id,
      emailConfirmed: Boolean(data.user.email_confirmed_at),
    };
  } catch (err) {
    if (err instanceof SupabaseRequestTimeoutError || err instanceof SupabaseBackendUnresponsiveError) throw err;
    return null;
  }
}

async function requireAuthenticatedUser(options?: {
  requireVerified?: boolean;
}): Promise<{ id: string; emailConfirmed: boolean }> {
  const user = await getAuthenticatedSessionUser();
  if (!user) {
    throw new Error('Please sign in to your account to save changes.');
  }
  if (options?.requireVerified && !user.emailConfirmed) {
    throw new Error('Please verify your email address before posting or sending meetup requests.');
  }
  return user;
}

const LOCAL_DATA_CHANGED_EVENT = 'thirdplace:data-changed';

export function emitLocalDataChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LOCAL_DATA_CHANGED_EVENT));
  }
}

export function subscribeLocalDataChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleEvent = () => callback();
  window.addEventListener(LOCAL_DATA_CHANGED_EVENT, handleEvent);
  window.addEventListener('storage', handleEvent);
  return () => {
    window.removeEventListener(LOCAL_DATA_CHANGED_EVENT, handleEvent);
    window.removeEventListener('storage', handleEvent);
  };
}

export type RealtimeOnUpdate = (table?: PublicRealtimeTable) => void;

type RealtimeClient = NonNullable<typeof supabase>;

function removeRealtimeChannelSafely(
  client: RealtimeClient,
  channel: RealtimeChannel,
  prefix: string,
): void {
  try {
    void Promise.resolve(client.removeChannel(channel)).catch((error: unknown) => {
      console.error(`${prefix} failed to remove realtime channel`, error);
    });
  } catch (error) {
    console.error(`${prefix} failed to remove realtime channel`, error);
  }
}

let publicRealtimeChannelCounter = 0;

export function subscribePublicRealtime(onUpdate: RealtimeOnUpdate): () => void {
  // Local (non-backend) mode: fire on local changes.
  if (!supabase || !isSupabaseConfigured) {
    const unsubscribeLocal = subscribeLocalDataChanges(() => onUpdate());
    return unsubscribeLocal;
  }

  const REALTIME_DEBOUNCE_MS = 1000;
  let debounceTimer: number | null = null;
  let pendingTables = new Set<PublicRealtimeTable>();

  const isHidden = () =>
    typeof document !== 'undefined' && document.visibilityState === 'hidden';

  const flush = () => {
    debounceTimer = null;
    if (isHidden()) return; // paused; resume on visibility
    if (pendingTables.size === 0) return;
    const tables = [...pendingTables];
    pendingTables = new Set();
    for (const table of tables) onUpdate(table); // only affected tables
  };

  const schedule = () => {
    if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    if (isHidden()) return; // paused; don't schedule while hidden
    debounceTimer = window.setTimeout(flush, REALTIME_DEBOUNCE_MS);
  };

  const triggerDebounced = (table: PublicRealtimeTable) => () => {
    pendingTables.add(table);
    schedule();
  };

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      if (pendingTables.size > 0) schedule();
    } else if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  const client = supabase;
  let channel: RealtimeChannel | null = null;
  const prefix = '[subscribePublicRealtime]';

  const cleanupLocal = () => {
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', handleVisibility);
    if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    debounceTimer = null;
    pendingTables = new Set();
  };

  try {
    // Per-instance topic: concurrent subscribers + immediate remount while
    // async removeChannel is pending can't reuse an already-subscribed channel.
    const topic = `public-directory-live-${++publicRealtimeChannelCounter}`;
    channel = client.channel(topic);
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'neighbors' }, triggerDebounced('neighbors'));
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'open_tables' }, triggerDebounced('open_tables'));
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'table_rsvps' }, triggerDebounced('table_rsvps'));
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'meetup_requests' }, triggerDebounced('meetup_requests'));
    channel.subscribe();
  } catch (error) {
    console.error(`${prefix} failed to set up realtime channel`, error);
    cleanupLocal();
    if (channel) removeRealtimeChannelSafely(client, channel, `${prefix} partial-cleanup`);
    return () => {};
  }

  const activeChannel = channel;
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    cleanupLocal();
    removeRealtimeChannelSafely(client, activeChannel, prefix);
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file contents.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to encode image for local storage.'));
    reader.readAsDataURL(blob);
  });
}

function normalizeApproxCoords(coords: Coordinates | undefined | null): Coordinates | undefined {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) {
    return undefined;
  }
  return roundToApproximateCoords(coords);
}

function normalizeStoredNeighbor(raw: Neighbor): Neighbor {
  const nowIso = raw.createdAtIso || raw.memberSinceIso || new Date().toISOString();
  return {
    ...raw,
    id: raw.id || generateStableId('neighbor'),
    coords: normalizeApproxCoords(raw.coords),
    avatarUrl: sanitizeHttpUrl(raw.avatarUrl) ?? (raw.avatarUrl?.startsWith('data:image/') ? raw.avatarUrl : undefined),
    createdAtIso: nowIso,
    status: raw.status || 'active',
    isOwnPost: Boolean(raw.isOwnPost),
  };
}

function toNullableTimestamptz(value?: string | null): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function normalizeStoredOpenTable(raw: OpenTable): OpenTable {
  const nowIso = raw.createdAtIso || new Date().toISOString();
  const scheduleIso = raw.scheduleIso?.trim() || undefined;
  const startsAt = raw.startsAt?.trim() || undefined;
  const endsAt = raw.endsAt?.trim() || undefined;
  return {
    ...raw,
    id: raw.id || generateStableId('table'),
    scheduleIso,
    startsAt,
    endsAt,
    imageUrl: sanitizeHttpUrl(raw.imageUrl) ?? raw.imageUrl,
    contactDetail: sanitizeHttpUrl(raw.contactDetail) ?? undefined,
    createdAtIso: nowIso,
    status: raw.status || 'open',
    isOwnTable: Boolean(raw.isOwnTable),
  };
}

function normalizeMeetupRequest(raw: MeetupRequest): MeetupRequest {
  return {
    ...raw,
    id: raw.id || generateStableId('req'),
    createdAtIso: raw.createdAtIso || new Date().toISOString(),
    status: raw.status || 'pending',
  };
}

function normalizeSafetyReport(raw: SafetyReport): SafetyReport {
  return {
    ...raw,
    id: raw.id || generateStableId('rep'),
    createdAtIso: raw.createdAtIso || new Date().toISOString(),
    status: raw.status || 'submitted',
  };
}

function isUnwantedBrandArtifact(item: {
  name?: string;
  hostName?: string;
  personName?: string;
  contactEmail?: string;
  avatarUrl?: string;
  personAvatarUrl?: string;
}): boolean {
  const fields = [
    item.name,
    item.hostName,
    item.personName,
    item.contactEmail,
    item.avatarUrl,
    item.personAvatarUrl,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());

  return fields.some(
    (text) =>
      text.includes('domaintechhub') ||
      text.includes('domain techhub') ||
      text.includes('domain tech hub') ||
      text.includes('da20ff83') ||
      text.includes('e25ccdce'),
  );
}

/**
 * Strip private contact fields from any neighbor card unless the viewer owns the
 * card or has an accepted meetup request linking them with that neighbor.
 */
function stripUnauthorizedContacts(
  neighbors: Neighbor[],
  allRequests: MeetupRequest[],
): Neighbor[] {
  const acceptedPersonIds = new Set<string>();
  const acceptedUserIds = new Set<string>();

  for (const req of allRequests) {
    if (req.status !== 'accepted') continue;
    acceptedPersonIds.add(req.personId);
    if (req.senderUserId) acceptedUserIds.add(req.senderUserId);
    if (req.recipientUserId) acceptedUserIds.add(req.recipientUserId);
  }

  return neighbors.map((neighbor) => {
    const canSeeContact =
      neighbor.isOwnPost ||
      acceptedPersonIds.has(neighbor.id) ||
      Boolean(neighbor.userId && acceptedUserIds.has(neighbor.userId));

    if (canSeeContact) {
      return neighbor;
    }

    if (!neighbor.contactEmail && !neighbor.contactPhone) {
      return neighbor;
    }

    const sanitized = { ...neighbor };
    delete sanitized.contactEmail;
    delete sanitized.contactPhone;
    return sanitized;
  });
}

export function readStoredNeighbors(): Neighbor[] {
  const stored = readStorage<Neighbor[]>(STORAGE_KEYS.neighbors, []);
  if (!Array.isArray(stored)) return [];
  const filtered = stored
    .filter((item) => Boolean(item && item.id) && !isUnwantedBrandArtifact(item))
    .map(normalizeStoredNeighbor);
  if (filtered.length !== stored.length) {
    writeStorage(STORAGE_KEYS.neighbors, filtered);
  }
  return filtered;
}

export function writeStoredNeighbors(items: Neighbor[]): void {
  writeStorage(STORAGE_KEYS.neighbors, items.map(normalizeStoredNeighbor));
}

export function getDeletedNeighborIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.deletedNeighborIds, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeDeletedNeighborIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.deletedNeighborIds, Array.from(new Set(ids)));
}

export function readStoredOpenTables(): OpenTable[] {
  const stored = readStorage<OpenTable[]>(STORAGE_KEYS.openTables, []);
  if (!Array.isArray(stored)) return [];
  const filtered = stored
    .filter((item) => Boolean(item && item.id) && !isUnwantedBrandArtifact(item))
    .map(normalizeStoredOpenTable);
  if (filtered.length !== stored.length) {
    writeStorage(STORAGE_KEYS.openTables, filtered);
  }
  return filtered;
}

export function writeStoredOpenTables(items: OpenTable[]): void {
  writeStorage(STORAGE_KEYS.openTables, items.map(normalizeStoredOpenTable));
}

export function getDeletedTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.deletedTableIds, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeDeletedTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.deletedTableIds, Array.from(new Set(ids)));
}

export function getLocalMetaMap(): Record<string, string> {
  const stored = readStorage<Record<string, string>>(STORAGE_KEYS.localRsvpMeta, {});
  return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
}

export function setLocalMetaTimestamp(key: string, iso = new Date().toISOString()): void {
  const map = getLocalMetaMap();
  if (!map[key]) {
    writeStorage(STORAGE_KEYS.localRsvpMeta, { ...map, [key]: iso });
  }
}

export function removeLocalMetaTimestamp(key: string): void {
  const map = getLocalMetaMap();
  if (key in map) {
    const next = { ...map };
    delete next[key];
    writeStorage(STORAGE_KEYS.localRsvpMeta, next);
  }
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Supabase Row Mappers
// ---------------------------------------------------------------------------

function mapNeighborToRow(neighbor: Neighbor, userId: string) {
  const approxCoords = normalizeApproxCoords(neighbor.coords);
  const safeAvatarUrl = sanitizeHttpUrl(neighbor.avatarUrl);
  // Both columns are NOT NULL with no database default: never send null/undefined.
  const memberSinceIso = neighbor.memberSinceIso || neighbor.createdAtIso || new Date().toISOString();
  const nextTimeIso = neighbor.nextTimeIso || memberSinceIso;
  return {
    id: neighbor.id,
    user_id: userId,
    name: neighbor.name,
    initials: neighbor.initials ?? null,
    avatar_url: safeAvatarUrl,
    neighborhood: neighbor.neighborhood,
    coords: approxCoords ?? null,
    distance_label: neighbor.distanceLabel,
    member_since: neighbor.memberSince,
    member_since_iso: memberSinceIso,
    status: neighbor.status,
    status_label: neighbor.statusLabel,
    free_today: neighbor.freeToday,
    card_bio: neighbor.cardBio,
    full_bio: neighbor.fullBio,
    tags: neighbor.tags,
    detail_interests: neighbor.detailInterests,
    topics: neighbor.topics,
    next_time: neighbor.nextTime,
    next_time_iso: nextTimeIso,
    default_spot: neighbor.defaultSpot?.trim() || null,
    open_times: neighbor.openTimes,
    availability: neighbor.availability ?? {
      mode: 'slots',
      recurrence: 'this_week',
      timezone: 'Africa/Nairobi',
      slots: [],
    },
    favorite_spots: Array.isArray(neighbor.favoriteSpots) ? neighbor.favoriteSpots : [],
  };
}

function mapRowToNeighbor(row: Record<string, unknown>, userId: string | null): Neighbor {
  const nextTimeIso = String(row.next_time_iso || new Date().toISOString());
  const memberSinceIso = String(row.member_since_iso || row.created_at || new Date().toISOString());
  const neighborhood = String(row.neighborhood || 'Kilimani');
  const rowUserId = typeof row.user_id === 'string' ? row.user_id : undefined;
  const rawAvailability =
    row.availability && typeof row.availability === 'object'
      ? (row.availability as NeighborAvailability)
      : undefined;
  const isFlexible = rawAvailability?.mode === 'flexible' || String(row.status_label || '') === 'Flexible';

  return {
    id: String(row.id),
    userId: rowUserId,
    name: String(row.name || ''),
    initials: typeof row.initials === 'string' ? row.initials : undefined,
    avatarUrl:
      typeof row.avatar_url === 'string' ? sanitizeHttpUrl(row.avatar_url) ?? undefined : undefined,
    neighborhood,
    coords: normalizeApproxCoords(row.coords as Coordinates | null),
    distanceLabel: String(row.distance_label || `${neighborhood} · Nearby`),
    memberSinceIso,
    memberSince: String(row.member_since || `${neighborhood} · ${formatMemberSince(memberSinceIso)}`),
    createdAtIso: String(row.created_at || memberSinceIso),
    status: (row.status as NeighborStatus) || 'active',
    statusLabel: isFlexible ? 'Flexible' : computeStatusBadge(nextTimeIso),
    freeToday: isFlexible ? false : isSameLocalDay(nextTimeIso),
    cardBio: String(row.card_bio || ''),
    fullBio: String(row.full_bio || row.card_bio || ''),
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    detailInterests: Array.isArray(row.detail_interests) ? (row.detail_interests as string[]) : [],
    topics: Array.isArray(row.topics) ? (row.topics as string[]) : [],
    nextTimeIso,
    nextTime: isFlexible ? 'Flexible, ask me' : formatRelativeSlot(nextTimeIso),
    defaultSpot: typeof row.default_spot === 'string' ? row.default_spot : '',
    openTimes: Array.isArray(row.open_times) ? (row.open_times as OpenTimeSlot[]) : [],
    availability: rawAvailability,
    favoriteSpots: Array.isArray(row.favorite_spots) ? (row.favorite_spots as LocalSpot[]) : [],
    isOwnPost: Boolean(userId && rowUserId === userId),
  };
}

function normalizeTableCapacity(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 500) return null;
  return rounded;
}

function mapOpenTableToRow(table: OpenTable, userId: string) {
  return {
    id: table.id,
    user_id: userId,
    title: table.title,
    place_name: table.placeName,
    city: table.city,
    area: table.area,
    address: table.address,
    coords: table.coords ?? null,
    category: table.category,
    location_and_time: (table.locationAndTime || '').slice(0, 500),
    schedule: table.schedule,
    schedule_iso: toNullableTimestamptz(table.scheduleIso),
    starts_at: toNullableTimestamptz(table.startsAt) ?? toNullableTimestamptz(table.scheduleIso),
    ends_at: toNullableTimestamptz(table.endsAt),
    timezone: table.timezone?.trim() || 'Africa/Nairobi',
    going_count: table.goingCount,
    going_num: table.goingNum,
    capacity: normalizeTableCapacity(table.capacity),
    entry_fee_kes: table.entryFeeKes ?? 0,
    image_url: sanitizeHttpUrl(table.imageUrl),
    description: table.description,
    why_visit: (table.whyVisit || '').slice(0, 1000),
    highlights: table.highlights,
    best_time: (table.bestTime || '').slice(0, 240),
    entry_info: (table.entryInfo || '').slice(0, 500),
    host_name: table.hostName,
    price_tier: table.priceTier ?? null,
    contact_method: table.contactMethod ?? null,
    contact_detail: sanitizeHttpUrl(table.contactDetail),
    contact_verify_note: table.contactVerifyNote ?? null,
    kids_allowed: table.kidsAllowed ?? null,
    family_friendly: table.familyFriendly ?? null,
    safe_environment: table.safeEnvironment ?? null,
    kids_verify_note: table.kidsVerifyNote ?? null,
    place_source: table.placeSource ?? null,
    place_source_id: table.placeSourceId ?? null,
    status: table.status,
  };
}

function mapRowToOpenTable(row: Record<string, unknown>, userId: string | null): OpenTable {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    placeName: String(row.place_name || ''),
    city: (row.city as KenyanCity) || 'Nairobi',
    area: String(row.area || ''),
    address: String(row.address || ''),
    coords: (row.coords as Coordinates | null) ?? undefined,
    category: (row.category as PlaceCategory) || 'Cafes & Chai',
    locationAndTime: String(row.location_and_time || ''),
    schedule: String(row.schedule || ''),
    scheduleIso: typeof row.schedule_iso === 'string' ? row.schedule_iso : undefined,
    startsAt: typeof row.starts_at === 'string' ? row.starts_at : undefined,
    endsAt: typeof row.ends_at === 'string' ? row.ends_at : undefined,
    timezone: typeof row.timezone === 'string' ? row.timezone : undefined,
    goingCount: String(row.going_count || '1 going'),
    goingNum: typeof row.going_num === 'number' ? row.going_num : 1,
    capacity: normalizeTableCapacity(row.capacity) ?? undefined,
    entryFeeKes: typeof row.entry_fee_kes === 'number' ? row.entry_fee_kes : 0,
    imageUrl: typeof row.image_url === 'string' ? row.image_url : undefined,
    description: String(row.description || ''),
    whyVisit: String(row.why_visit || ''),
    highlights: Array.isArray(row.highlights) ? (row.highlights as string[]) : [],
    bestTime: String(row.best_time || ''),
    entryInfo: String(row.entry_info || ''),
    hostName: String(row.host_name || ''),
    createdAtIso: String(row.created_at || new Date().toISOString()),
    status: (row.status as OpenTableStatus) || 'open',
    isOwnTable: Boolean(userId && String(row.user_id || '') === userId),
    priceTier: typeof row.price_tier === 'string' ? (row.price_tier as PriceTier) : undefined,
    contactMethod:
      typeof row.contact_method === 'string'
        ? (row.contact_method as ContactMethodType)
        : undefined,
    contactDetail:
      typeof row.contact_detail === 'string'
        ? sanitizeHttpUrl(row.contact_detail) ?? undefined
        : undefined,
    contactVerifyNote:
      typeof row.contact_verify_note === 'string' ? row.contact_verify_note : undefined,
    kidsAllowed:
      typeof row.kids_allowed === 'string' ? (row.kids_allowed as KidsAllowedStatus) : undefined,
    familyFriendly:
      typeof row.family_friendly === 'string'
        ? (row.family_friendly as FamilyFriendlyStatus)
        : undefined,
    safeEnvironment:
      typeof row.safe_environment === 'string'
        ? (row.safe_environment as SafeEnvironmentStatus)
        : undefined,
    kidsVerifyNote:
      typeof row.kids_verify_note === 'string' ? row.kids_verify_note : undefined,
    placeSource:
      row.place_source === 'osm' || row.place_source === 'google' || row.place_source === 'mapbox'
        ? row.place_source
        : undefined,
    placeSourceId:
      typeof row.place_source_id === 'string' ? row.place_source_id : undefined,
  };
}

function mapRowToMeetupRequest(
  row: Record<string, unknown>,
  viewerUserId?: string | null,
): MeetupRequest {
  const senderUserId = typeof row.user_id === 'string' ? row.user_id : undefined;
  const recipientUserId =
    typeof row.recipient_user_id === 'string' ? row.recipient_user_id : undefined;
  const direction =
    viewerUserId && recipientUserId === viewerUserId && senderUserId !== viewerUserId
      ? 'received'
      : 'sent';

  return {
    id: String(row.id),
    senderUserId,
    recipientUserId,
    direction,
    personId: String(row.person_id),
    personName: String(row.person_name || ''),
    personAvatarUrl: typeof row.person_avatar_url === 'string' ? row.person_avatar_url : undefined,
    neighborhood: String(row.neighborhood || ''),
    spot: String(row.spot || ''),
    slotLabel: String(row.slot_label || ''),
    slotIso: String(row.slot_iso || ''),
    note: String(row.note || ''),
    createdAtIso: String(row.created_at || new Date().toISOString()),
    status: (row.status as MeetupRequestStatus) || 'pending',
  };
}

function mapRowToSafetyReport(row: Record<string, unknown>): SafetyReport {
  return {
    id: String(row.id),
    personId: String(row.person_id),
    personName: String(row.person_name || ''),
    reason: String(row.reason || ''),
    note: String(row.note || ''),
    createdAtIso: String(row.created_at || new Date().toISOString()),
    status: (row.status as SafetyReportStatus) || 'submitted',
  };
}

function sortIncomingRequests(items: MeetupRequest[]): MeetupRequest[] {
  return [...items].sort((a, b) => {
    const aPending = a.status === 'pending' ? 0 : 1;
    const bPending = b.status === 'pending' ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime();
  });
}

// ---------------------------------------------------------------------------
// 1. Load Data from Supabase (Public Directory + Authenticated User Rows)
// ---------------------------------------------------------------------------

export interface SupabaseHydrationSnapshot {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  sentRequests: MeetupRequest[];
  incomingRequests: MeetupRequest[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  savedPlaces: SavedPlaceRecord[];
  blockedIds: string[];
  reports: SafetyReport[];
}

export type PublicRealtimeTable = 'neighbors' | 'open_tables' | 'table_rsvps' | 'meetup_requests';

export interface SyncAllFromSupabaseOptions {
  /** Refetch only one affected table (realtime); default = full sync. */
  onlyTable?: PublicRealtimeTable;
  /** Skip min-interval + return cached; realtime + manual retry use force. */
  force?: boolean;
}

let syncAllInFlight: Promise<SupabaseHydrationSnapshot | null> | null = null;
let lastSyncFinishedAt = 0;
let lastSyncSnapshot: SupabaseHydrationSnapshot | null = null;
let syncedNeighborsStore: Neighbor[] | null = null;
let neighborsSyncVersion = 0;
const neighborsStoreListeners = new Set<(neighbors: Neighbor[]) => void>();
let syncedOpenTablesStore: OpenTable[] | null = null;
let openTablesSyncVersion = 0;
const openTablesStoreListeners = new Set<(tables: OpenTable[]) => void>();
const SYNC_MIN_INTERVAL_MS = 3000;

export function subscribeNeighbors(listener: (neighbors: Neighbor[]) => void): () => void {
  neighborsStoreListeners.add(listener);
  return () => {
    neighborsStoreListeners.delete(listener);
  };
}

function emitNeighborsStore(items: Neighbor[]): void {
  for (const listener of neighborsStoreListeners) {
    listener(items);
  }
}

export function subscribeOpenTables(listener: (tables: OpenTable[]) => void): () => void {
  openTablesStoreListeners.add(listener);
  return () => {
    openTablesStoreListeners.delete(listener);
  };
}

function emitOpenTablesStore(items: OpenTable[]): void {
  for (const listener of openTablesStoreListeners) {
    listener(items);
  }
}

function setSyncedNeighbors(items: Neighbor[]): Neighbor[] {
  const deleted = new Set(getDeletedNeighborIds());
  const includeSamples = shouldIncludeSampleContent();
  const normalized = dedupeById(items.map(normalizeStoredNeighbor)).filter(
    (n) => !deleted.has(n.id) && (includeSamples || !isSampleNeighbor(n)) && !isPrivateHomeNeighbor(n),
  );
  syncedNeighborsStore = normalized;
  if (lastSyncSnapshot) {
    lastSyncSnapshot = { ...lastSyncSnapshot, neighbors: normalized };
  }
  return normalized;
}

function setSyncedOpenTables(items: OpenTable[]): OpenTable[] {
  const deleted = new Set(getDeletedTableIds());
  const includeSamples = shouldIncludeSampleContent();
  const normalized = dedupeById(items.map((t) => withFreshTableStatus(normalizeStoredOpenTable(t)))).filter(
    (t) =>
      !deleted.has(t.id) &&
      (includeSamples || !isSampleTable(t)) &&
      !isNonVenuePlaceholder(t.placeName),
  );
  syncedOpenTablesStore = normalized;
  if (lastSyncSnapshot) {
    lastSyncSnapshot = { ...lastSyncSnapshot, openTables: normalized };
  }
  return normalized;
}

export function clearSyncedNeighborsStore(): void {
  syncedNeighborsStore = null;
  lastSyncSnapshot = null;
  lastSyncFinishedAt = 0;
  neighborsSyncVersion += 1;
}

export function clearSyncedOpenTablesStore(): void {
  syncedOpenTablesStore = null;
  lastSyncSnapshot = null;
  lastSyncFinishedAt = 0;
  openTablesSyncVersion += 1;
}

export async function syncAllFromSupabase(options: SyncAllFromSupabaseOptions = {}): Promise<SupabaseHydrationSnapshot | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  // Single-flight: share in-progress runs.
  if (syncAllInFlight) return syncAllInFlight;

  const force = Boolean(options.force);
  const onlyTable = options.onlyTable;

  // Minimum interval between runs (unless forced or scoped).
  if (
    !force &&
    !onlyTable &&
    lastSyncSnapshot &&
    Date.now() - lastSyncFinishedAt < SYNC_MIN_INTERVAL_MS
  ) {
    return lastSyncSnapshot;
  }

  syncAllInFlight = syncAllFromSupabaseInner(options);
  try {
    const snapshot = await syncAllInFlight;
    if (!onlyTable && snapshot) lastSyncSnapshot = snapshot;
    return snapshot;
  } finally {
    syncAllInFlight = null;
    lastSyncFinishedAt = Date.now();
  }
}

type SupabaseReadResult = {
  data: unknown[] | null;
  error: { message?: string; code?: string; status?: number; statusCode?: number } | null;
};

async function syncAllFromSupabaseInner(options: SyncAllFromSupabaseOptions = {}): Promise<SupabaseHydrationSnapshot | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  const onlyTable = options.onlyTable;
  if (!supabase || !isSupabaseConfigured) return null;

  const needNeighbors = !onlyTable || onlyTable === 'neighbors';
  const needOpenTables = !onlyTable || onlyTable === 'open_tables';

  const client = supabase;

  const syncVersionAtStart = neighborsSyncVersion;
  const tablesSyncVersionAtStart = openTablesSyncVersion;
  let userId: string | null = null;

  // Start public directory reads in parallel with auth verification so /tables
  // and /browse never stall or drop results while auth state settles.
  const sessionUserPromise = getAuthenticatedSessionUser().then((sessionUser) => {
    userId = sessionUser?.id ?? null;
    return sessionUser;
  });

  const commitSyncedNeighbors = (items: Neighbor[], requestsForContacts: MeetupRequest[]): Neighbor[] => {
    const stripped = stripUnauthorizedContacts(items, requestsForContacts);
    if (syncVersionAtStart !== neighborsSyncVersion) {
      return getNeighbors();
    }
    const stored = setSyncedNeighbors(stripped);
    emitNeighborsStore(stored);
    return stored;
  };

  const applyNeighborsReadResult = (res: SupabaseReadResult, resolvedUserId: string | null): Neighbor[] | null => {
    if (res.error || !Array.isArray(res.data)) return null;
    if (syncVersionAtStart !== neighborsSyncVersion) return getNeighbors();

    const mappedNeighbors = res.data.map((row) =>
      mapRowToNeighbor(row as Record<string, unknown>, resolvedUserId),
    );
    const unwantedOwnNeighbors = mappedNeighbors.filter(
      (n) => n.isOwnPost && isUnwantedBrandArtifact(n),
    );
    if (unwantedOwnNeighbors.length > 0 && resolvedUserId) {
      void supabase!
        .from('neighbors')
        .delete()
        .in(
          'id',
          unwantedOwnNeighbors.map((n) => n.id),
        )
        .eq('user_id', resolvedUserId);
    }
    const remoteNeighbors = mappedNeighbors.filter(
      (n) => !isUnwantedBrandArtifact(n) && !isPrivateHomeNeighbor(n),
    );
    if (resolvedUserId) {
      const ownRemote = remoteNeighbors.filter((n) => n.isOwnPost);
      writeStorage(STORAGE_KEYS.neighbors, ownRemote);
    }
    const includeSamples = shouldIncludeSampleContent();
    const realRemoteNeighbors = remoteNeighbors.filter((n) => includeSamples || !isSampleNeighbor(n));
    const fullSyncedNeighbors = dedupeById([
      ...realRemoteNeighbors,
      ...(includeSamples ? getSeedNeighbors() : []),
    ]);
    return commitSyncedNeighbors(
      fullSyncedNeighbors,
      resolvedUserId ? [...getSentRequests(), ...getIncomingRequests()] : [],
    );
  };

  const applyOpenTablesReadResult = (res: SupabaseReadResult, resolvedUserId: string | null): OpenTable[] | null => {
    if (res.error || !Array.isArray(res.data)) return null;
    if (tablesSyncVersionAtStart !== openTablesSyncVersion) return getOpenTables();

    const remoteTables = res.data
      .map((row) => withFreshTableStatus(mapRowToOpenTable(row as Record<string, unknown>, resolvedUserId)))
      .filter((t) => !isUnwantedBrandArtifact(t) && !isNonVenuePlaceholder(t.placeName));
    if (resolvedUserId) {
      const ownRemoteTables = remoteTables.filter((t) => t.isOwnTable);
      writeStorage(STORAGE_KEYS.openTables, ownRemoteTables);
    }
    const includeSamples = shouldIncludeSampleContent();
    const realRemoteTables = remoteTables.filter((t) => includeSamples || !isSampleTable(t));
    const fullSyncedTables = dedupeById([
      ...realRemoteTables,
      ...(includeSamples ? SEED_OPEN_TABLES : []),
    ]);
    const stored = setSyncedOpenTables(fullSyncedTables);
    emitOpenTablesStore(stored);
    return stored;
  };

  let neighbors = getNeighbors();
  let openTables = getOpenTables();

  const [, neighborsRes, tablesRes] = (await Promise.all([
    sessionUserPromise,
    needNeighbors
      ? supabaseRequest<SupabaseReadResult>('sync:neighbors', (signal) =>
          abortable(
            client.from('neighbors').select(NEIGHBOR_PUBLIC_COLUMNS).order('created_at', { ascending: false }),
            signal,
          ) as PromiseLike<SupabaseReadResult>,
        ).then((res) => {
          const applied = applyNeighborsReadResult(res, userId);
          if (applied !== null) {
            neighbors = applied;
          }
          return res;
        })
      : Promise.resolve({ data: null, error: null }),
    needOpenTables
      ? supabaseRequest<SupabaseReadResult>('sync:open_tables', (signal) =>
          abortable(
            client.from('open_tables').select(OPEN_TABLE_PUBLIC_COLUMNS).order('created_at', { ascending: false }),
            signal,
          ) as PromiseLike<SupabaseReadResult>,
        ).then((res) => {
          const applied = applyOpenTablesReadResult(res, userId);
          if (applied !== null) {
            openTables = applied;
          }
          return res;
        })
      : Promise.resolve({ data: null, error: null }),
  ])) as [unknown, SupabaseReadResult, SupabaseReadResult];

  // Re-apply with finalized userId so isOwnPost/isOwnTable and own-only caches are always exact.
  if (!neighborsRes.error && Array.isArray(neighborsRes.data)) {
    const applied = applyNeighborsReadResult(neighborsRes, userId);
    if (applied !== null) {
      neighbors = applied;
    }
  }

  if (!tablesRes.error && Array.isArray(tablesRes.data)) {
    const applied = applyOpenTablesReadResult(tablesRes, userId);
    if (applied !== null) {
      openTables = applied;
    }
  }

  // If no user is signed in, clear user-owned private lists and strip contacts
  if (!userId) {
    writeStorage(STORAGE_KEYS.joinedTables, []);
    writeStorage(STORAGE_KEYS.waitlistTables, []);
    writeStorage(STORAGE_KEYS.sentRequests, []);
    writeStorage(STORAGE_KEYS.incomingRequests, []);
    writeStorage(STORAGE_KEYS.favoritesPeople, []);
    writeStorage(STORAGE_KEYS.favoritesTables, []);
    writeStorage(STORAGE_KEYS.savedPlaces, []);
    writeStorage(STORAGE_KEYS.blockedIds, []);
    writeStorage(STORAGE_KEYS.reports, []);

    const signedOutNeighbors = commitSyncedNeighbors(neighbors, []);

    return {
      neighbors: signedOutNeighbors,
      openTables,
      joinedTableIds: [],
      waitlistTableIds: [],
      sentRequests: [],
      incomingRequests: [],
      favoritePersonIds: [],
      favoriteTableIds: [],
      savedPlaces: [],
      blockedIds: [],
      reports: [],
    };
  }

  const needRsvps = !onlyTable || onlyTable === 'table_rsvps';
  const needRequests = !onlyTable || onlyTable === 'meetup_requests';
  const needContacts = !onlyTable; // contacts + extras only on full sync
  const needExtras = !onlyTable;

  const [rsvpsRes, requestsRes, contactsRes, favoritesRes, savedPlacesRes, blockedRes, reportsRes] =
    ((await Promise.all([
      needRsvps
        ? supabaseRequest<SupabaseReadResult>('sync:table_rsvps', (signal) =>
            abortable(client.from('table_rsvps').select('table_id, kind').eq('user_id', userId), signal) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
      needRequests
        ? supabaseRequest<SupabaseReadResult>('sync:meetup_requests', (signal) =>
            abortable(
              client
                .from('meetup_requests')
                .select(MEETUP_REQUEST_COLUMNS)
                .or(`user_id.eq.${userId},recipient_user_id.eq.${userId}`)
                .order('created_at', { ascending: false }),
              signal,
            ) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
      needContacts
        ? supabaseRequest<SupabaseReadResult>('sync:neighbor_contacts', (signal) =>
            abortable(client.from('neighbor_contacts').select(NEIGHBOR_CONTACT_COLUMNS), signal) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
      needExtras
        ? supabaseRequest<SupabaseReadResult>('sync:favorites', (signal) =>
            abortable(client.from('favorites').select('target_type, target_id').eq('user_id', userId), signal) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
      needExtras
        ? supabaseRequest<SupabaseReadResult>('sync:saved_places', (signal) =>
            abortable(
              client.from('saved_places').select(SAVED_PLACE_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }),
              signal,
            ) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
      needExtras
        ? supabaseRequest<SupabaseReadResult>('sync:blocked_neighbors', (signal) =>
            abortable(client.from('blocked_neighbors').select('person_id').eq('user_id', userId), signal) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
      needExtras
        ? supabaseRequest<SupabaseReadResult>('sync:safety_reports', (signal) =>
            abortable(
              client.from('safety_reports').select(SAFETY_REPORT_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }),
              signal,
            ) as PromiseLike<SupabaseReadResult>,
          )
        : Promise.resolve({ data: null, error: null }),
    ])) as [SupabaseReadResult, SupabaseReadResult, SupabaseReadResult, SupabaseReadResult, SupabaseReadResult, SupabaseReadResult, SupabaseReadResult]);

  let joinedTableIds = getJoinedTableIds();
  let waitlistTableIds = getWaitlistTableIds();
  if (!rsvpsRes.error && Array.isArray(rsvpsRes.data)) {
    const rsvpRows = rsvpsRes.data as Array<{ kind?: string; table_id?: unknown }>;
    joinedTableIds = rsvpRows
      .filter((r) => r.kind === 'joined')
      .map((r) => String(r.table_id));
    waitlistTableIds = rsvpRows
      .filter((r) => r.kind === 'waitlist')
      .map((r) => String(r.table_id));
    writeStorage(STORAGE_KEYS.joinedTables, joinedTableIds);
    writeStorage(STORAGE_KEYS.waitlistTables, waitlistTableIds);
  }

  let sentRequests = getSentRequests();
  let incomingRequests = getIncomingRequests();
  if (!requestsRes.error && Array.isArray(requestsRes.data)) {
    const allMapped = requestsRes.data
      .map((row) => mapRowToMeetupRequest(row as Record<string, unknown>, userId))
      .filter((req) => !isUnwantedBrandArtifact(req));

    sentRequests = allMapped.filter((req) => req.senderUserId === userId);
    incomingRequests = sortIncomingRequests(
      allMapped.filter(
        (req) => req.recipientUserId === userId && req.senderUserId !== userId,
      ),
    );
    writeStorage(STORAGE_KEYS.sentRequests, sentRequests);
    writeStorage(STORAGE_KEYS.incomingRequests, incomingRequests);
  }

  // Merge authorized contacts (RLS returns own row + accepted counterpart rows)
  if (!contactsRes.error && Array.isArray(contactsRes.data)) {
    const byNeighborId = new Map<string, { email?: string; phone?: string }>();
    const byUserId = new Map<string, { email?: string; phone?: string }>();
    for (const row of contactsRes.data as Array<Record<string, unknown>>) {
      const contact = {
        email: typeof row.contact_email === 'string' ? row.contact_email : undefined,
        phone: typeof row.contact_phone === 'string' ? row.contact_phone : undefined,
      };
      if (typeof row.neighbor_id === 'string') {
        byNeighborId.set(row.neighbor_id, contact);
      }
      if (typeof row.user_id === 'string') {
        byUserId.set(row.user_id, contact);
      }
    }

    neighbors = neighbors.map((n) => {
      const matched = byNeighborId.get(n.id) ?? (n.userId ? byUserId.get(n.userId) : undefined);
      if (!matched) return n;
      return {
        ...n,
        contactEmail: matched.email,
        contactPhone: matched.phone,
      };
    });

    const ownWithContacts = neighbors.filter((n) => n.isOwnPost);
    if (syncVersionAtStart === neighborsSyncVersion) {
      writeStorage(STORAGE_KEYS.neighbors, ownWithContacts);
    }
  }

  neighbors = commitSyncedNeighbors(neighbors, [...sentRequests, ...incomingRequests]);

  let favoritePersonIds = getFavoritePersonIds();
  let favoriteTableIds = getFavoriteTableIds();
  if (!favoritesRes.error && Array.isArray(favoritesRes.data)) {
    const favRows = favoritesRes.data as Array<{ target_type?: string; target_id?: unknown }>;
    favoritePersonIds = favRows
      .filter((f) => f.target_type === 'person')
      .map((f) => String(f.target_id));
    favoriteTableIds = favRows
      .filter((f) => f.target_type === 'table')
      .map((f) => String(f.target_id));
    writeStorage(STORAGE_KEYS.favoritesPeople, favoritePersonIds);
    writeStorage(STORAGE_KEYS.favoritesTables, favoriteTableIds);
  }

  let savedPlaces = getSavedPlaces();
  if (!savedPlacesRes.error && Array.isArray(savedPlacesRes.data)) {
    savedPlaces = savedPlacesRes.data.map((row) =>
      mapRowToSavedPlace(row as Record<string, unknown>),
    );
    writeSavedPlaces(savedPlaces);
  }

  let blockedIds = getBlockedNeighborIds();
  if (!blockedRes.error && Array.isArray(blockedRes.data)) {
    blockedIds = (blockedRes.data as Array<{ person_id?: unknown }>).map((b) => String(b.person_id));
    writeStorage(STORAGE_KEYS.blockedIds, blockedIds);
  }

  let reports = getReports();
  if (!reportsRes.error && Array.isArray(reportsRes.data)) {
    reports = reportsRes.data.map((row) => mapRowToSafetyReport(row as Record<string, unknown>));
    writeStorage(STORAGE_KEYS.reports, reports);
  }

  return {
    neighbors,
    openTables,
    joinedTableIds,
    waitlistTableIds,
    sentRequests,
    incomingRequests,
    favoritePersonIds,
    favoriteTableIds,
    savedPlaces,
    blockedIds,
    reports,
  };
}

// ---------------------------------------------------------------------------
// 2. Neighbors CRUD (Load, Create, Update, Delete)
// ---------------------------------------------------------------------------

export function shouldIncludeSampleContent(): boolean {
  // Production can only render real backend/member content. Explicit local
  // development samples remain available for offline work only.
  if (import.meta.env.PROD) return false;
  return !isBackendEnabled() || import.meta.env.VITE_SHOW_SAMPLE_DATA === 'true';
}

function isSampleNeighbor(neighbor: Neighbor): boolean {
  return Boolean(neighbor.isSample) || neighbor.id.startsWith('seed-');
}

function isSampleTable(table: OpenTable): boolean {
  return Boolean(table.isSample) || table.id.startsWith('seed-');
}

export function getNeighbors(): Neighbor[] {
  const deleted = new Set(getDeletedNeighborIds());
  const includeSamples = shouldIncludeSampleContent();
  const stored = readStoredNeighbors().filter(
    (n) => (includeSamples || !isSampleNeighbor(n)) && !isPrivateHomeNeighbor(n),
  );
  const synced = syncedNeighborsStore ?? [];
  const samples = includeSamples ? getSeedNeighbors() : [];
  const all = dedupeById([...stored, ...synced, ...samples]).filter(
    (n) => !deleted.has(n.id) && (includeSamples || !isSampleNeighbor(n)) && !isPrivateHomeNeighbor(n),
  );
  return stripUnauthorizedContacts(all, [...getSentRequests(), ...getIncomingRequests()]);
}

export async function createNeighbor(neighbor: Neighbor): Promise<Neighbor[]> {
  const record = normalizeStoredNeighbor({
    ...neighbor,
    coords: normalizeApproxCoords(neighbor.coords),
    isOwnPost: true,
  });

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser({ requireVerified: true });
    const { error: neighborError } = await supabase
      .from('neighbors')
      .upsert(mapNeighborToRow(record, user.id), { onConflict: 'user_id' });
    if (neighborError) {
      throw new Error(
        formatSupabaseMutationError(neighborError, 'Could not publish your neighbor card.'),
      );
    }

    if (record.contactEmail || record.contactPhone) {
      const { error: contactError } = await supabase.from('neighbor_contacts').upsert(
        {
          neighbor_id: record.id,
          user_id: user.id,
          contact_email: record.contactEmail ?? null,
          contact_phone: record.contactPhone ?? null,
        },
        { onConflict: 'neighbor_id' },
      );
      if (contactError) {
        throw new Error(
          formatSupabaseMutationError(contactError, 'Could not save your private contact details.'),
        );
      }
    }
    record.userId = user.id;
  }

  const replacesOwnRecord = (n: Neighbor) =>
    n.id === record.id || Boolean(record.userId && n.isOwnPost && n.userId === record.userId);
  const nextStored = [record, ...readStoredNeighbors().filter((n) => !replacesOwnRecord(n))];
  writeStoredNeighbors(nextStored);
  const deleted = getDeletedNeighborIds();
  if (deleted.includes(record.id)) {
    writeDeletedNeighborIds(deleted.filter((id) => id !== record.id));
  }
  neighborsSyncVersion += 1;
  lastSyncFinishedAt = 0;
  if (syncedNeighborsStore !== null) {
    setSyncedNeighbors([record, ...syncedNeighborsStore.filter((n) => !replacesOwnRecord(n))]);
  }
  const nextNeighbors = getNeighbors();
  emitNeighborsStore(nextNeighbors);
  emitLocalDataChanged();
  return nextNeighbors;
}

export type NeighborUpdateFields = Partial<
  Pick<
    Neighbor,
    | 'name'
    | 'initials'
    | 'avatarUrl'
    | 'neighborhood'
    | 'coords'
    | 'distanceLabel'
    | 'cardBio'
    | 'fullBio'
    | 'defaultSpot'
    | 'nextTimeIso'
    | 'nextTime'
    | 'status'
    | 'statusLabel'
    | 'freeToday'
    | 'tags'
    | 'detailInterests'
    | 'topics'
    | 'openTimes'
    | 'availability'
    | 'favoriteSpots'
    | 'contactEmail'
    | 'contactPhone'
  >
>;

export async function updateNeighbor(
  personId: string,
  updates: NeighborUpdateFields,
): Promise<Neighbor[]> {
  const knownNeighbors = getNeighbors();
  personId =
    knownNeighbors.find(
      (n) => n.id === personId || n.id === `seed-${personId}` || n.id === personId.replace(/^seed-/, ''),
    )?.id ?? personId;

  const normalizedUpdates: NeighborUpdateFields = { ...updates };
  if (normalizedUpdates.coords !== undefined) {
    normalizedUpdates.coords = normalizeApproxCoords(normalizedUpdates.coords);
  }
  if (normalizedUpdates.avatarUrl !== undefined) {
    normalizedUpdates.avatarUrl =
      sanitizeHttpUrl(normalizedUpdates.avatarUrl) ??
      (normalizedUpdates.avatarUrl?.startsWith('data:image/')
        ? normalizedUpdates.avatarUrl
        : undefined);
  }

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const payload: Record<string, unknown> = {};
    if (normalizedUpdates.name !== undefined) payload.name = normalizedUpdates.name;
    if (normalizedUpdates.initials !== undefined) payload.initials = normalizedUpdates.initials ?? null;
    if (normalizedUpdates.avatarUrl !== undefined) {
      payload.avatar_url = sanitizeHttpUrl(normalizedUpdates.avatarUrl);
    }
    if (normalizedUpdates.neighborhood !== undefined) {
      payload.neighborhood = normalizedUpdates.neighborhood;
    }
    if (normalizedUpdates.coords !== undefined) payload.coords = normalizedUpdates.coords ?? null;
    if (normalizedUpdates.distanceLabel !== undefined) {
      payload.distance_label = normalizedUpdates.distanceLabel;
    }
    if (normalizedUpdates.cardBio !== undefined) payload.card_bio = normalizedUpdates.cardBio;
    if (normalizedUpdates.fullBio !== undefined) payload.full_bio = normalizedUpdates.fullBio;
    if (normalizedUpdates.defaultSpot !== undefined) {
      payload.default_spot = normalizedUpdates.defaultSpot;
    }
    if (normalizedUpdates.nextTimeIso !== undefined) {
      payload.next_time_iso = normalizedUpdates.nextTimeIso;
    }
    if (normalizedUpdates.nextTime !== undefined) payload.next_time = normalizedUpdates.nextTime;
    if (normalizedUpdates.status !== undefined) payload.status = normalizedUpdates.status;
    if (normalizedUpdates.statusLabel !== undefined) {
      payload.status_label = normalizedUpdates.statusLabel;
    }
    if (normalizedUpdates.freeToday !== undefined) payload.free_today = normalizedUpdates.freeToday;
    if (normalizedUpdates.tags !== undefined) payload.tags = normalizedUpdates.tags;
    if (normalizedUpdates.detailInterests !== undefined) {
      payload.detail_interests = normalizedUpdates.detailInterests;
    }
    if (normalizedUpdates.topics !== undefined) payload.topics = normalizedUpdates.topics;
    if (normalizedUpdates.openTimes !== undefined) payload.open_times = normalizedUpdates.openTimes;
    if (normalizedUpdates.availability !== undefined) {
      payload.availability = normalizedUpdates.availability;
    }
    if (normalizedUpdates.favoriteSpots !== undefined) {
      payload.favorite_spots = normalizedUpdates.favoriteSpots;
    }

    if (Object.keys(payload).length > 0) {
      const { data: updatedRows, error } = await supabase
        .from('neighbors')
        .update(payload)
        .eq('id', personId)
        .eq('user_id', user.id)
        .select('id');
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not update your neighbor card.'));
      }
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('You can only edit your own neighbor card.');
      }
    } else {
      const { data: ownerCheck, error: ownerError } = await supabase
        .from('neighbors')
        .select('id')
        .eq('id', personId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (ownerError) {
        throw new Error(formatSupabaseMutationError(ownerError, 'Could not verify card ownership.'));
      }
      if (!ownerCheck) {
        throw new Error('You can only edit your own neighbor card.');
      }
    }

    if (
      normalizedUpdates.contactEmail !== undefined ||
      normalizedUpdates.contactPhone !== undefined
    ) {
      const nextEmail = normalizedUpdates.contactEmail ?? null;
      const nextPhone = normalizedUpdates.contactPhone ?? null;
      if (nextEmail || nextPhone) {
        const { data: updatedContact, error: contactUpdateError } = await supabase
          .from('neighbor_contacts')
          .update({
            contact_email: nextEmail,
            contact_phone: nextPhone,
          })
          .eq('neighbor_id', personId)
          .eq('user_id', user.id)
          .select('neighbor_id');
        if (contactUpdateError) {
          throw new Error(
            formatSupabaseMutationError(
              contactUpdateError,
              'Could not update your private contact details.',
            ),
          );
        }
        if (!updatedContact || updatedContact.length === 0) {
          const { error: contactInsertError } = await supabase.from('neighbor_contacts').insert({
            neighbor_id: personId,
            user_id: user.id,
            contact_email: nextEmail,
            contact_phone: nextPhone,
          });
          if (contactInsertError) {
            throw new Error(
              formatSupabaseMutationError(
                contactInsertError,
                'Could not save your private contact details.',
              ),
            );
          }
        }
      }
    }
  } else {
    const existing = getNeighbors().find((n) => n.id === personId);
    if (!existing) {
      throw new Error('Neighbor card not found.');
    }
    if (!existing.isOwnPost) {
      throw new Error('You can only edit your own neighbor card.');
    }
  }

  const stored = readStoredNeighbors();
  const existsInStored = stored.some((n) => n.id === personId);
  let nextStored: Neighbor[];
  if (existsInStored) {
    nextStored = stored.map((n) => (n.id === personId ? { ...n, ...normalizedUpdates } : n));
  } else {
    const seedMatch = getSeedNeighbors().find((n) => n.id === personId);
    nextStored = seedMatch ? [{ ...seedMatch, ...normalizedUpdates }, ...stored] : stored;
  }
  writeStoredNeighbors(nextStored);
  neighborsSyncVersion += 1;
  lastSyncFinishedAt = 0;
  if (syncedNeighborsStore !== null) {
    const existsInSynced = syncedNeighborsStore.some((n) => n.id === personId);
    const nextSynced = existsInSynced
      ? syncedNeighborsStore.map((n) => (n.id === personId ? { ...n, ...normalizedUpdates } : n))
      : nextStored.find((n) => n.id === personId)
        ? [nextStored.find((n) => n.id === personId)!, ...syncedNeighborsStore]
        : syncedNeighborsStore;
    setSyncedNeighbors(nextSynced);
  }
  const nextNeighbors = getNeighbors();
  emitNeighborsStore(nextNeighbors);
  emitLocalDataChanged();
  return nextNeighbors;
}

export async function deleteNeighbor(personId: string): Promise<Neighbor[]> {
  const knownNeighbors = getNeighbors();
  personId =
    knownNeighbors.find(
      (n) => n.id === personId || n.id === `seed-${personId}` || n.id === personId.replace(/^seed-/, ''),
    )?.id ?? personId;

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    let affectedRequestIds: string[] = [];

    const { data: rpcResult, error: rpcError } = await supabase.rpc('delete_own_neighbor_card', {
      p_person_id: personId,
    });

    if (rpcError) {
      const rpcMissing =
        rpcError.code === '42883' ||
        rpcError.code === 'PGRST202' ||
        rpcError.message.toLowerCase().includes('delete_own_neighbor_card');

      if (!rpcMissing) {
        throw new Error(
          formatSupabaseMutationError(rpcError, 'You can only remove your own neighbor card.'),
        );
      }

      const { data: ownerRows, error: ownerFetchError } = await supabase
        .from('neighbors')
        .select('id')
        .eq('id', personId)
        .eq('user_id', user.id);
      if (ownerFetchError) {
        throw new Error(
          formatSupabaseMutationError(ownerFetchError, 'Could not remove your neighbor card.'),
        );
      }
      if (!ownerRows || ownerRows.length === 0) {
        throw new Error('You can only remove your own neighbor card.');
      }

      const { data: relatedRequests } = await supabase
        .from('meetup_requests')
        .select('id')
        .eq('person_id', personId)
        .eq('recipient_user_id', user.id)
        .in('status', ['pending', 'accepted']);

      affectedRequestIds = Array.isArray(relatedRequests)
        ? relatedRequests.map((r) => String(r.id))
        : [];

      const { error: contactDelError } = await supabase
        .from('neighbor_contacts')
        .delete()
        .eq('neighbor_id', personId)
        .eq('user_id', user.id);
      if (contactDelError) {
        throw new Error(
          formatSupabaseMutationError(
            contactDelError,
            'Could not remove your private contact details.',
          ),
        );
      }

      const { data: deletedRows, error: deleteError } = await supabase
        .from('neighbors')
        .delete()
        .eq('id', personId)
        .eq('user_id', user.id)
        .select('id');
      if (deleteError) {
        throw new Error(
          formatSupabaseMutationError(deleteError, 'Could not remove your neighbor card.'),
        );
      }
      if (!deletedRows || deletedRows.length === 0) {
        throw new Error('You can only remove your own neighbor card.');
      }
    } else if (rpcResult && typeof rpcResult === 'object') {
      const payload = rpcResult as {
        cancelled_pending_ids?: unknown;
        revoked_accepted_ids?: unknown;
      };
      const pendingIds = Array.isArray(payload.cancelled_pending_ids)
        ? payload.cancelled_pending_ids.map(String)
        : [];
      const revokedIds = Array.isArray(payload.revoked_accepted_ids)
        ? payload.revoked_accepted_ids.map(String)
        : [];
      affectedRequestIds = Array.from(new Set([...pendingIds, ...revokedIds]));
    }

    for (const requestId of affectedRequestIds) {
      void supabase.functions
        .invoke('meetup-request-notify', {
          body: { requestId, event: 'card_removed' },
        })
        .catch(() => {
          // Notification email failures never revert card deletion.
        });
    }
  } else {
    const existing = getNeighbors().find((n) => n.id === personId);
    if (!existing) {
      throw new Error('Neighbor card not found.');
    }
    if (!existing.isOwnPost) {
      throw new Error('You can only remove your own neighbor card.');
    }
  }

  const nextStored = readStoredNeighbors().filter((n) => n.id !== personId);
  writeStoredNeighbors(nextStored);
  neighborsSyncVersion += 1;
  lastSyncFinishedAt = 0;
  if (syncedNeighborsStore !== null) {
    setSyncedNeighbors(syncedNeighborsStore.filter((n) => n.id !== personId));
  } else if (lastSyncSnapshot) {
    lastSyncSnapshot = {
      ...lastSyncSnapshot,
      neighbors: lastSyncSnapshot.neighbors.filter((n) => n.id !== personId),
    };
  }

  // Cancel any pending or accepted requests tied to this card and revoke cached contact access
  const nextIncoming = getIncomingRequests().map((r) =>
    r.personId === personId && (r.status === 'pending' || r.status === 'accepted')
      ? { ...r, status: 'cancelled' as const }
      : r,
  );
  writeIncomingRequests(nextIncoming);

  const nextSent = getSentRequests().map((r) =>
    r.personId === personId && (r.status === 'pending' || r.status === 'accepted')
      ? { ...r, status: 'cancelled' as const }
      : r,
  );
  writeSentRequests(nextSent);

  if (getSeedNeighbors().some((n) => n.id === personId)) {
    writeDeletedNeighborIds([...getDeletedNeighborIds(), personId]);
  }
  lockLocalConversationsForPerson(personId);
  const nextNeighbors = getNeighbors();
  emitNeighborsStore(nextNeighbors);
  emitLocalDataChanged();
  return nextNeighbors;
}

// ---------------------------------------------------------------------------
// 3. Open Tables & RSVPs CRUD (Load, Create, Update, Delete)
// ---------------------------------------------------------------------------

export function getOpenTables(): OpenTable[] {
  const deleted = new Set(getDeletedTableIds());
  const includeSamples = shouldIncludeSampleContent();
  const stored = readStoredOpenTables()
    .map((t) => withFreshTableStatus(t))
    .filter((t) => (includeSamples || !isSampleTable(t)) && !isNonVenuePlaceholder(t.placeName));
  const synced = syncedOpenTablesStore ?? [];
  const samples = includeSamples ? SEED_OPEN_TABLES : [];
  return dedupeById([...stored, ...synced, ...samples]).filter(
    (t) =>
      !deleted.has(t.id) &&
      (includeSamples || !isSampleTable(t)) &&
      !isNonVenuePlaceholder(t.placeName),
  );
}

export async function createOpenTable(table: OpenTable): Promise<OpenTable[]> {
  const record = normalizeStoredOpenTable({ ...table, isOwnTable: true });

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser({ requireVerified: true });
    const { error } = await supabase
      .from('open_tables')
      .upsert(mapOpenTableToRow(record, user.id), { onConflict: 'id' });
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not publish open table.'));
    }
  }

  const nextStored = [record, ...readStoredOpenTables().filter((t) => t.id !== record.id)];
  writeStoredOpenTables(nextStored);
  const deleted = getDeletedTableIds();
  if (deleted.includes(record.id)) {
    writeDeletedTableIds(deleted.filter((id) => id !== record.id));
  }
  openTablesSyncVersion += 1;
  lastSyncFinishedAt = 0;
  if (syncedOpenTablesStore !== null) {
    setSyncedOpenTables([record, ...syncedOpenTablesStore.filter((t) => t.id !== record.id)]);
  }
  const nextTables = getOpenTables();
  emitOpenTablesStore(nextTables);
  emitLocalDataChanged();
  return nextTables;
}

export async function updateOpenTable(
  tableId: string,
  updates: Partial<
    Pick<
      OpenTable,
      'title' | 'placeName' | 'schedule' | 'scheduleIso' | 'description' | 'capacity' | 'status'
    >
  >,
): Promise<OpenTable[]> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const payload: Record<string, unknown> = {};
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.placeName !== undefined) payload.place_name = updates.placeName;
    if (updates.schedule !== undefined) payload.schedule = updates.schedule;
    if (updates.scheduleIso !== undefined) {
      payload.schedule_iso = toNullableTimestamptz(updates.scheduleIso);
      payload.starts_at = toNullableTimestamptz(updates.scheduleIso);
    }
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.capacity !== undefined) payload.capacity = normalizeTableCapacity(updates.capacity);
    if (updates.status !== undefined) payload.status = updates.status;

    if (Object.keys(payload).length > 0) {
      const { error } = await supabase
        .from('open_tables')
        .update(payload)
        .eq('id', tableId)
        .eq('user_id', user.id);
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not update open table.'));
      }
    }
  }

  const stored = readStoredOpenTables();
  const existsInStored = stored.some((t) => t.id === tableId);
  let nextStored: OpenTable[];
  if (existsInStored) {
    nextStored = stored.map((t) => (t.id === tableId ? { ...t, ...updates } : t));
  } else {
    const seedMatch = SEED_OPEN_TABLES.find((t) => t.id === tableId);
    nextStored = seedMatch ? [{ ...seedMatch, ...updates }, ...stored] : stored;
  }
  writeStoredOpenTables(nextStored);
  openTablesSyncVersion += 1;
  lastSyncFinishedAt = 0;
  if (syncedOpenTablesStore !== null) {
    setSyncedOpenTables(
      syncedOpenTablesStore.map((t) => (t.id === tableId ? { ...t, ...updates } : t)),
    );
  }
  const nextTables = getOpenTables();
  emitOpenTablesStore(nextTables);
  emitLocalDataChanged();
  return nextTables;
}

export async function deleteOpenTable(tableId: string): Promise<OpenTable[]> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const { error } = await supabase
      .from('open_tables')
      .delete()
      .eq('id', tableId)
      .eq('user_id', user.id);
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not delete open table.'));
    }
  }

  const nextStored = readStoredOpenTables().filter((t) => t.id !== tableId);
  writeStoredOpenTables(nextStored);
  if (SEED_OPEN_TABLES.some((t) => t.id === tableId)) {
    writeDeletedTableIds([...getDeletedTableIds(), tableId]);
  }
  openTablesSyncVersion += 1;
  lastSyncFinishedAt = 0;
  if (syncedOpenTablesStore !== null) {
    setSyncedOpenTables(syncedOpenTablesStore.filter((t) => t.id !== tableId));
  }
  const nextTables = getOpenTables();
  emitOpenTablesStore(nextTables);
  emitLocalDataChanged();
  return nextTables;
}

export function getJoinedTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.joinedTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeJoinedTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.joinedTables, Array.from(new Set(ids)));
}

export async function toggleJoinTable(
  tableId: string,
): Promise<{ ids: string[]; joined: boolean; waitlisted: boolean }> {
  const current = getJoinedTableIds();
  const isJoined = current.includes(tableId);

  let joinedOnServer = !isJoined;
  let waitlistedOnServer = false;
  if (isBackendEnabled() && supabase) {
    await requireAuthenticatedUser();
    const { data, error } = await supabase.rpc(
      isJoined ? 'leave_table' : 'join_table',
      { table_id: tableId },
    );
    if (error) {
      // `join_table` does not raise for capacity: it returns `result: 'waitlisted'`
      // (kind='waitlist') when full. See supabase/migrations/015_atomic_rsvp.sql.
      // Only real Supabase errors reach this branch; do not match capacity errors.
      throw new Error(formatSupabaseMutationError(error, 'Could not update table seat.'));
    }
    const response = data as { is_joined?: boolean; result?: string } | null;
    joinedOnServer = Boolean(response?.is_joined);
    waitlistedOnServer = !isJoined && response?.result === 'waitlisted';
  }

  const ids = isJoined
    ? current.filter((id) => id !== tableId)
    : joinedOnServer
      ? Array.from(new Set([...current, tableId]))
      : current;
  writeJoinedTableIds(ids);
  if (waitlistedOnServer) {
    writeWaitlistTableIds(Array.from(new Set([...getWaitlistTableIds(), tableId])));
  }
  if (joinedOnServer) {
    writeWaitlistTableIds(getWaitlistTableIds().filter((id) => id !== tableId));
  }
  if (isJoined) {
    removeLocalMetaTimestamp(`rsvp:joined:${tableId}`);
  } else {
    setLocalMetaTimestamp(`rsvp:joined:${tableId}`);
  }
  emitLocalDataChanged();
  return { ids, joined: ids.includes(tableId), waitlisted: waitlistedOnServer };
}

export function getWaitlistTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.waitlistTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeWaitlistTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.waitlistTables, Array.from(new Set(ids)));
}

export async function toggleWaitlistTable(
  tableId: string,
): Promise<{ ids: string[]; waitlisted: boolean }> {
  const current = getWaitlistTableIds();
  const isWaitlisted = current.includes(tableId);

  if (isBackendEnabled() && supabase) {
    await requireAuthenticatedUser();
    const { error } = await supabase.rpc(
      isWaitlisted ? 'leave_table' : 'join_waitlist',
      { table_id: tableId },
    );
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not update waitlist.'));
    }
  }

  const ids = isWaitlisted ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeWaitlistTableIds(ids);
  if (isWaitlisted) {
    removeLocalMetaTimestamp(`rsvp:waitlist:${tableId}`);
  } else {
    setLocalMetaTimestamp(`rsvp:waitlist:${tableId}`);
  }
  emitLocalDataChanged();
  return { ids, waitlisted: !isWaitlisted };
}

// ---------------------------------------------------------------------------
// 4. Meetup Requests CRUD (Real Recipient Flow)
// ---------------------------------------------------------------------------

export function getSentRequests(): MeetupRequest[] {
  const stored = readStorage<MeetupRequest[]>(STORAGE_KEYS.sentRequests, []);
  if (!Array.isArray(stored)) return [];
  const filtered = stored
    .map(normalizeMeetupRequest)
    .filter((req) => !isUnwantedBrandArtifact(req));
  if (filtered.length !== stored.length) {
    writeStorage(STORAGE_KEYS.sentRequests, filtered);
  }
  return filtered;
}

export function writeSentRequests(requests: MeetupRequest[]): void {
  writeStorage(STORAGE_KEYS.sentRequests, requests.map(normalizeMeetupRequest));
}

export function getIncomingRequests(): MeetupRequest[] {
  const stored = readStorage<MeetupRequest[]>(STORAGE_KEYS.incomingRequests, []);
  if (!Array.isArray(stored)) return [];
  const filtered = sortIncomingRequests(
    stored
      .map((req) => normalizeMeetupRequest({ ...req, direction: 'received' }))
      .filter((req) => !isUnwantedBrandArtifact(req)),
  );
  if (filtered.length !== stored.length) {
    writeStorage(STORAGE_KEYS.incomingRequests, filtered);
  }
  return filtered;
}

export function writeIncomingRequests(requests: MeetupRequest[]): void {
  writeStorage(
    STORAGE_KEYS.incomingRequests,
    sortIncomingRequests(
      requests.map((req) => normalizeMeetupRequest({ ...req, direction: 'received' })),
    ),
  );
}

export async function sendMeetupRequest(request: MeetupRequest): Promise<MeetupRequest[]> {
  const existingPending = getSentRequests().some(
    (r) => r.personId === request.personId && r.status === 'pending',
  );
  if (existingPending) {
    throw new Error('You already have a pending meetup request with this neighbor.');
  }

  const targetLocal = getNeighbors().find((n) => n.id === request.personId);
  if (targetLocal?.isOwnPost) {
    throw new Error('You cannot send a meetup request to your own neighbor card.');
  }

  const record = normalizeMeetupRequest({
    ...request,
    direction: 'sent',
    status: 'pending',
  });

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser({ requireVerified: true });

    let recipientUserId = record.recipientUserId || targetLocal?.userId;
    if (!recipientUserId) {
      const { data: targetRow } = await supabase
        .from('neighbors')
        .select('user_id')
        .eq('id', record.personId)
        .maybeSingle();
      if (targetRow && typeof targetRow.user_id === 'string') {
        recipientUserId = targetRow.user_id;
      }
    }

    if (!recipientUserId) {
      throw new Error(
        'This neighbor card is a community preview and does not have a registered recipient account yet.',
      );
    }

    if (recipientUserId === user.id) {
      throw new Error('You cannot send a meetup request to your own neighbor card.');
    }

    const { error } = await supabase.from('meetup_requests').insert({
      id: record.id,
      user_id: user.id,
      recipient_user_id: recipientUserId,
      person_id: record.personId,
      person_name: record.personName,
      person_avatar_url: sanitizeHttpUrl(record.personAvatarUrl),
      neighborhood: record.neighborhood,
      spot: record.spot,
      slot_label: record.slotLabel,
      slot_iso: record.slotIso,
      note: record.note,
      status: 'pending',
    });

    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not send meetup request.'));
    }

    record.senderUserId = user.id;
    record.recipientUserId = recipientUserId;

    void supabase.functions
      .invoke('meetup-request-notify', {
        body: { requestId: record.id, event: 'created' },
      })
      .catch(() => {
        // Email notification failures never undo a persisted request.
      });
  }

  const next = [record, ...getSentRequests()];
  writeSentRequests(next);
  emitLocalDataChanged();
  return next;
}

export async function cancelMeetupRequest(requestId: string): Promise<MeetupRequest[]> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const { error } = await supabase
      .from('meetup_requests')
      .update({ status: 'cancelled' })
      .eq('id', requestId)
      .eq('user_id', user.id);

    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not cancel meetup request.'));
    }
  }

  const next = getSentRequests().map((r) =>
    r.id === requestId ? { ...r, status: 'cancelled' as const } : r,
  );
  writeSentRequests(next);
  lockLocalConversationForRequest(requestId);
  emitLocalDataChanged();
  return next;
}

export async function respondToMeetupRequest(
  requestId: string,
  decision: 'accepted' | 'declined',
): Promise<MeetupRequest[]> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser({ requireVerified: true });
    const { data, error } = await supabase
      .from('meetup_requests')
      .update({ status: decision })
      .eq('id', requestId)
      .eq('recipient_user_id', user.id)
      .select(MEETUP_REQUEST_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(
        formatSupabaseMutationError(error, `Could not mark request as ${decision}.`),
      );
    }

    void supabase.functions
      .invoke('meetup-request-notify', {
        body: { requestId, event: decision },
      })
      .catch(() => {
        // Notification failure is non-blocking.
      });
  }

  const nextIncoming = getIncomingRequests().map((r) =>
    r.id === requestId ? { ...r, status: decision } : r,
  );
  writeIncomingRequests(nextIncoming);

  const sent = getSentRequests();
  if (sent.some((r) => r.id === requestId)) {
    writeSentRequests(sent.map((r) => (r.id === requestId ? { ...r, status: decision } : r)));
  }

  if (decision === 'declined') {
    lockLocalConversationForRequest(requestId);
  }
  emitLocalDataChanged();
  return sortIncomingRequests(nextIncoming);
}

// ---------------------------------------------------------------------------
// 5. Favorites CRUD (Load, Create, Delete)
// ---------------------------------------------------------------------------

export function getFavoritePersonIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.favoritesPeople, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeFavoritePersonIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.favoritesPeople, Array.from(new Set(ids)));
}

export async function toggleFavoritePerson(
  personId: string,
): Promise<{ ids: string[]; isFavorite: boolean }> {
  const current = getFavoritePersonIds();
  const exists = current.includes(personId);

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    if (exists) {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('target_type', 'person')
        .eq('target_id', personId);
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not remove saved neighbor.'));
      }
    } else {
      const { error } = await supabase
        .from('favorites')
        .upsert(
          { user_id: user.id, target_type: 'person', target_id: personId },
          { onConflict: 'user_id,target_type,target_id' },
        );
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not save neighbor.'));
      }
    }
  }

  const ids = exists ? current.filter((id) => id !== personId) : [...current, personId];
  writeFavoritePersonIds(ids);
  if (exists) {
    removeLocalMetaTimestamp(`fav:person:${personId}`);
  } else {
    setLocalMetaTimestamp(`fav:person:${personId}`);
  }
  emitLocalDataChanged();
  return { ids, isFavorite: !exists };
}

export function getFavoriteTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.favoritesTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeFavoriteTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.favoritesTables, Array.from(new Set(ids)));
}

export async function toggleFavoriteTable(
  tableId: string,
): Promise<{ ids: string[]; isFavorite: boolean }> {
  const current = getFavoriteTableIds();
  const exists = current.includes(tableId);

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    if (exists) {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('target_type', 'table')
        .eq('target_id', tableId);
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not remove saved table.'));
      }
    } else {
      const { error } = await supabase
        .from('favorites')
        .upsert(
          { user_id: user.id, target_type: 'table', target_id: tableId },
          { onConflict: 'user_id,target_type,target_id' },
        );
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not save open table.'));
      }
    }
  }

  const ids = exists ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeFavoriteTableIds(ids);
  if (exists) {
    removeLocalMetaTimestamp(`fav:table:${tableId}`);
  } else {
    setLocalMetaTimestamp(`fav:table:${tableId}`);
  }
  emitLocalDataChanged();
  return { ids, isFavorite: !exists };
}

// ---------------------------------------------------------------------------
// 6. Trust & Safety (Blocks & Reports)
// ---------------------------------------------------------------------------

export function getBlockedNeighborIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.blockedIds, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeBlockedNeighborIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.blockedIds, Array.from(new Set(ids)));
}

export async function blockNeighbor(personId: string): Promise<string[]> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const { error } = await supabase
      .from('blocked_neighbors')
      .upsert(
        { user_id: user.id, person_id: personId },
        { onConflict: 'user_id,person_id' },
      );
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not block profile.'));
    }
  }

  const current = getBlockedNeighborIds();
  const next = current.includes(personId) ? current : [...current, personId];
  writeBlockedNeighborIds(next);
  setLocalMetaTimestamp(`block:${personId}`);
  lockLocalConversationsForPerson(personId);
  emitLocalDataChanged();
  return next;
}

export async function unblockNeighbor(personId: string): Promise<string[]> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const { error } = await supabase
      .from('blocked_neighbors')
      .delete()
      .eq('user_id', user.id)
      .eq('person_id', personId);
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not unblock profile.'));
    }
  }

  const next = getBlockedNeighborIds().filter((id) => id !== personId);
  writeBlockedNeighborIds(next);
  removeLocalMetaTimestamp(`block:${personId}`);
  emitLocalDataChanged();
  return next;
}

export function getReports(): SafetyReport[] {
  const stored = readStorage<SafetyReport[]>(STORAGE_KEYS.reports, []);
  return Array.isArray(stored) ? stored.map(normalizeSafetyReport) : [];
}

export function writeReports(reports: SafetyReport[]): void {
  writeStorage(STORAGE_KEYS.reports, reports.map(normalizeSafetyReport));
}

export async function submitReport(
  report: Omit<SafetyReport, 'id' | 'createdAtIso' | 'status'> &
    Partial<Pick<SafetyReport, 'id' | 'createdAtIso' | 'status'>>,
  alsoBlock = false,
): Promise<{ reports: SafetyReport[]; blockedIds: string[] }> {
  const record = normalizeSafetyReport({
    id: report.id || generateStableId('rep'),
    personId: report.personId,
    personName: report.personName,
    reason: report.reason,
    note: report.note,
    createdAtIso: report.createdAtIso || new Date().toISOString(),
    status: report.status || 'submitted',
  });

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const { error } = await supabase.from('safety_reports').insert({
      id: record.id,
      user_id: user.id,
      person_id: record.personId,
      person_name: record.personName,
      reason: record.reason,
      note: record.note,
      status: 'submitted',
    });
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not submit safety report.'));
    }
  }

  const nextReports = [record, ...getReports()];
  writeReports(nextReports);

  const blockedIds = alsoBlock
    ? await blockNeighbor(report.personId)
    : getBlockedNeighborIds();
  emitLocalDataChanged();
  return { reports: nextReports, blockedIds };
}

// ---------------------------------------------------------------------------
// 7. Media Upload (User-Scoped Storage Path, 2 MB + MIME enforced)
// ---------------------------------------------------------------------------

export async function uploadProfilePhoto(photo: Blob): Promise<string> {
  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser({ requireVerified: true });
    const processedPhoto = await ensureWebpImage(photo, 800);
    const contentType = processedPhoto.type || 'image/jpeg';
    const path = `${user.id}/${generateStableId()}.${imageExtensionForMime(contentType)}`;
    const { error } = await supabase.storage.from('avatars').upload(path, processedPhoto, {
      contentType,
      upsert: false,
    });
    if (error) {
      throw new Error(
        formatSupabaseMutationError(error, 'Failed to upload profile photo. Please try a smaller image.'),
      );
    }
    const { data } = supabase.storage.from('avatars').getPublicUrl(path);
    if (!data?.publicUrl) {
      throw new Error('Uploaded photo, but could not obtain its public URL.');
    }
    return data.publicUrl;
  }

  const webpPhoto = await ensureWebpImage(photo, 800);
  try {
    return await blobToDataUrl(webpPhoto);
  } catch {
    return URL.createObjectURL(webpPhoto);
  }
}

// ---------------------------------------------------------------------------
// Preferences & Demo Reset
// ---------------------------------------------------------------------------

export function getLocale(): Locale {
  const stored = readStorage<Locale>(STORAGE_KEYS.locale, 'en');
  return stored === 'sw' ? 'sw' : 'en';
}

export function saveLocale(locale: Locale): Locale {
  writeStorage(STORAGE_KEYS.locale, locale);
  return locale;
}

export function getDataSaver(): boolean {
  return Boolean(readStorage<boolean>(STORAGE_KEYS.dataSaver, false));
}

export function saveDataSaver(enabled: boolean): boolean {
  writeStorage(STORAGE_KEYS.dataSaver, enabled);
  return enabled;
}

export function resetPreferences(persist = true): { locale: Locale; dataSaver: boolean } {
  if (persist) {
    saveLocale('en');
    saveDataSaver(false);
  } else if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.locale);
      window.localStorage.removeItem(STORAGE_KEYS.dataSaver);
    } catch {
      // ignore storage errors
    }
  }
  return { locale: 'en', dataSaver: false };
}

// ---------------------------------------------------------------------------
// 8. Saved Places, Place Reports & Map Location Privacy Notice
// ---------------------------------------------------------------------------

function mapRowToSavedPlace(row: Record<string, unknown>): SavedPlaceRecord {
  const source =
    row.source === 'google' || row.source === 'mapbox' ? row.source : 'osm';
  const rawCoords = (row.coords as Coordinates | null) ?? { lat: -1.2864, lng: 36.8172 };
  return {
    id: String(row.id),
    placeId: String(row.place_id || row.placeId || ''),
    source,
    name: sanitizePlaceText(row.name, 160),
    category: (row.category as PlaceCategory) || 'Cafes & Chai',
    address: sanitizePlaceText(row.address, 200),
    city: sanitizePlaceText(row.city, 60) || 'Kenya',
    area: sanitizePlaceText(row.area, 80),
    coords: {
      lat: Number(rawCoords.lat),
      lng: Number(rawCoords.lng),
    },
    website:
      typeof row.website === 'string' ? sanitizeHttpUrl(row.website) ?? undefined : undefined,
    phone: typeof row.phone === 'string' ? sanitizePlaceText(row.phone, 40) : undefined,
    openingHours:
      typeof row.opening_hours === 'string'
        ? sanitizePlaceText(row.opening_hours, 120)
        : undefined,
    attribution: sanitizePlaceText(row.attribution, 80) || '© OpenStreetMap contributors',
    createdAtIso: String(row.created_at || row.createdAtIso || new Date().toISOString()),
  };
}

export function getSavedPlaces(): SavedPlaceRecord[] {
  const stored = readStorage<SavedPlaceRecord[]>(STORAGE_KEYS.savedPlaces, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((item) => Boolean(item && item.placeId && item.name));
}

export function writeSavedPlaces(places: SavedPlaceRecord[]): void {
  writeStorage(STORAGE_KEYS.savedPlaces, places);
}

export async function toggleSavePlace(
  place: PlaceResult,
): Promise<{ places: SavedPlaceRecord[]; saved: boolean }> {
  const current = getSavedPlaces();
  const exists = current.some((p) => p.placeId === place.id && p.source === place.source);

  const sanitizedName = sanitizePlaceText(place.name, 160) || 'Kenyan Spot';
  const sanitizedAddress = sanitizePlaceText(place.address, 200);
  const sanitizedCity = sanitizePlaceText(place.city, 60) || 'Kenya';
  const sanitizedArea = sanitizePlaceText(place.area, 80) || sanitizedCity;
  const sanitizedWebsite = sanitizeHttpUrl(place.website) ?? undefined;
  const sanitizedPhone = place.phone ? sanitizePlaceText(place.phone, 40) : undefined;
  const sanitizedHours = place.openingHours
    ? sanitizePlaceText(place.openingHours, 120)
    : undefined;
  const sanitizedAttribution =
    sanitizePlaceText(place.attribution, 80) || '© OpenStreetMap contributors';

  const record: SavedPlaceRecord = {
    id: generateStableId('place'),
    placeId: place.id,
    source: place.source,
    name: sanitizedName,
    category: place.category,
    address: sanitizedAddress,
    city: sanitizedCity,
    area: sanitizedArea,
    coords: { lat: Number(place.coords.lat.toFixed(5)), lng: Number(place.coords.lng.toFixed(5)) },
    website: sanitizedWebsite,
    phone: sanitizedPhone,
    openingHours: sanitizedHours,
    attribution: sanitizedAttribution,
    createdAtIso: new Date().toISOString(),
  };

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    if (exists) {
      const { error } = await supabase
        .from('saved_places')
        .delete()
        .eq('user_id', user.id)
        .eq('source', place.source)
        .eq('place_id', place.id);
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not remove saved place.'));
      }
    } else {
      const { error } = await supabase.from('saved_places').upsert(
        {
          id: record.id,
          user_id: user.id,
          place_id: record.placeId,
          source: record.source,
          name: record.name,
          category: record.category,
          address: record.address,
          city: record.city,
          area: record.area,
          coords: record.coords,
          website: record.website ?? null,
          phone: record.phone ?? null,
          opening_hours: record.openingHours ?? null,
          attribution: record.attribution,
        },
        { onConflict: 'user_id,source,place_id' },
      );
      if (error) {
        throw new Error(formatSupabaseMutationError(error, 'Could not save place.'));
      }
    }
  }

  const next = exists
    ? current.filter((p) => !(p.placeId === place.id && p.source === place.source))
    : [record, ...current];
  writeSavedPlaces(next);
  emitLocalDataChanged();
  return { places: next, saved: !exists };
}

export function getPlaceReports(): PlaceReportRecord[] {
  const stored = readStorage<PlaceReportRecord[]>(STORAGE_KEYS.placeReports, []);
  return Array.isArray(stored) ? stored : [];
}

export async function submitPlaceReport(input: PlaceReportInput): Promise<PlaceReportRecord> {
  const record: PlaceReportRecord = {
    id: generateStableId('prep'),
    placeSource: input.placeSource,
    placeSourceId: sanitizePlaceText(input.placeSourceId, 200),
    placeName: sanitizePlaceText(input.placeName, 160) || 'Map place',
    reason: sanitizePlaceText(input.reason, 120) || 'Inaccurate details',
    note: sanitizePlaceText(input.note || '', 1000),
    status: 'submitted',
    createdAtIso: new Date().toISOString(),
  };

  if (isBackendEnabled() && supabase) {
    const user = await requireAuthenticatedUser();
    const { error } = await supabase.from('place_reports').insert({
      id: record.id,
      user_id: user.id,
      place_source: record.placeSource,
      place_source_id: record.placeSourceId,
      place_name: record.placeName,
      reason: record.reason,
      note: record.note,
      status: 'submitted',
    });
    if (error) {
      throw new Error(formatSupabaseMutationError(error, 'Could not submit place report.'));
    }
  }

  const next = [record, ...getPlaceReports()];
  writeStorage(STORAGE_KEYS.placeReports, next);
  emitLocalDataChanged();
  return record;
}

export function hasAcceptedPlacesPrivacyNotice(): boolean {
  return Boolean(readStorage<boolean>(STORAGE_KEYS.placesPrivacyNoticeSeen, false));
}

export function setAcceptedPlacesPrivacyNotice(): void {
  writeStorage(STORAGE_KEYS.placesPrivacyNoticeSeen, true);
}

export function resetAllDemoData() {
  clearAllDemoStorage();
  clearSyncedNeighborsStore();
  clearSyncedOpenTablesStore();
  const nextNeighbors = getNeighbors();
  const nextOpenTables = getOpenTables();
  emitNeighborsStore(nextNeighbors);
  emitOpenTablesStore(nextOpenTables);
  emitLocalDataChanged();
  return {
    neighbors: nextNeighbors,
    openTables: nextOpenTables,
    joinedTableIds: [] as string[],
    waitlistTableIds: [] as string[],
    sentRequests: [] as MeetupRequest[],
    incomingRequests: [] as MeetupRequest[],
    favoritePersonIds: [] as string[],
    favoriteTableIds: [] as string[],
    savedPlaces: [] as SavedPlaceRecord[],
    blockedIds: [] as string[],
    reports: [] as SafetyReport[],
  };
}

/**
 * Live search against the public Supabase `neighbors` table.
 * Sanitizes PostgREST filter characters and applies the same visibility/privacy guards as sync.
 */
export async function searchNeighborsLive(
  query: string,
  userId?: string | null,
): Promise<Neighbor[]> {
  const sanitized = query.trim().replace(/[(),.%*\\]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!sanitized || sanitized.length < 2) return [];
  if (!isSupabaseConfigured || !supabase) return [];

  const pattern = `*${sanitized}*`;
  const client = supabase;
  const res = await supabaseRequest<SupabaseReadResult>(
    `search:neighbors:${sanitized.toLowerCase()}`,
    (signal) =>
      abortable(
        client
          .from('neighbors')
          .select(NEIGHBOR_PUBLIC_COLUMNS)
          .eq('status', 'active')
          .or(
            `name.ilike.${pattern},neighborhood.ilike.${pattern},card_bio.ilike.${pattern},default_spot.ilike.${pattern}`,
          )
          .order('created_at', { ascending: false })
          .limit(8),
        signal,
      ) as PromiseLike<SupabaseReadResult>,
  );

  if (res.error || !Array.isArray(res.data)) {
    return [];
  }

  const includeSamples = shouldIncludeSampleContent();
  const mapped = res.data
    .map((row) => mapRowToNeighbor(row as Record<string, unknown>, userId ?? null))
    .filter(
      (n) =>
        !isUnwantedBrandArtifact(n) &&
        (!isPrivateHomeNeighbor(n) || n.isOwnPost) &&
        (includeSamples || !isSampleNeighbor(n)),
    );

  return stripUnauthorizedContacts(mapped, []);
}

