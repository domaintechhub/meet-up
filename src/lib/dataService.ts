import { getSeedNeighbors, SEED_OPEN_TABLES } from '../data/neighbors';
import {
  clearAllDemoStorage,
  readStorage,
  STORAGE_KEYS,
  writeStorage,
} from '../hooks/useLocalStorage';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import {
  computeStatusBadge,
  formatMemberSince,
  formatRelativeSlot,
  isSameLocalDay,
} from './dates';
import type { Locale } from './i18n';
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
  NeighborStatus,
  OpenTable,
  OpenTableStatus,
  OpenTimeSlot,
  PlaceCategory,
  PriceTier,
  SafeEnvironmentStatus,
  SafetyReport,
  SafetyReportStatus,
} from '../types';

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

async function getAuthenticatedUserId(): Promise<string | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

function runSupabaseUserTask(
  label: string,
  task: (userId: string) => Promise<void>,
): void {
  if (!supabase || !isSupabaseConfigured) return;
  void (async () => {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      console.info(`[Supabase] Skipped "${label}" because no authenticated session is active.`);
      return;
    }
    await task(userId);
  })().catch((error) => {
    console.warn(`[Supabase] ${label} failed, kept local state:`, error);
  });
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

export function subscribePublicRealtime(onUpdate: () => void): () => void {
  const unsubscribeLocal = subscribeLocalDataChanges(onUpdate);
  if (!supabase || !isSupabaseConfigured) {
    return unsubscribeLocal;
  }

  let debounceTimer: number | null = null;
  const triggerDebounced = () => {
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
    }
    debounceTimer = window.setTimeout(() => {
      debounceTimer = null;
      onUpdate();
    }, 250);
  };

  const client = supabase;
  const channel = client
    .channel('public-directory-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'neighbors' }, triggerDebounced)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'open_tables' }, triggerDebounced)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'table_rsvps' }, triggerDebounced)
    .subscribe();

  return () => {
    unsubscribeLocal();
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
    }
    void client.removeChannel(channel);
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

function normalizeStoredNeighbor(raw: Neighbor): Neighbor {
  const nowIso = raw.createdAtIso || raw.memberSinceIso || new Date().toISOString();
  return {
    ...raw,
    id: raw.id || generateStableId('neighbor'),
    createdAtIso: nowIso,
    status: raw.status || 'active',
    isOwnPost: Boolean(raw.isOwnPost),
  };
}

function normalizeStoredOpenTable(raw: OpenTable): OpenTable {
  const nowIso = raw.createdAtIso || new Date().toISOString();
  return {
    ...raw,
    id: raw.id || generateStableId('table'),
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
  return {
    id: neighbor.id,
    user_id: userId,
    name: neighbor.name,
    initials: neighbor.initials ?? null,
    avatar_url: neighbor.avatarUrl ?? null,
    neighborhood: neighbor.neighborhood,
    coords: neighbor.coords ?? null,
    distance_label: neighbor.distanceLabel,
    member_since: neighbor.memberSince,
    member_since_iso: neighbor.memberSinceIso,
    created_at: neighbor.createdAtIso,
    status: neighbor.status,
    status_label: neighbor.statusLabel,
    free_today: neighbor.freeToday,
    card_bio: neighbor.cardBio,
    full_bio: neighbor.fullBio,
    tags: neighbor.tags,
    detail_interests: neighbor.detailInterests,
    topics: neighbor.topics,
    next_time: neighbor.nextTime,
    next_time_iso: neighbor.nextTimeIso,
    default_spot: neighbor.defaultSpot,
    open_times: neighbor.openTimes,
    favorite_spots: neighbor.favoriteSpots,
    contact_email: neighbor.contactEmail ?? null,
    contact_phone: neighbor.contactPhone ?? null,
  };
}

function mapRowToNeighbor(row: Record<string, unknown>, userId: string | null): Neighbor {
  const nextTimeIso = String(row.next_time_iso || new Date().toISOString());
  const memberSinceIso = String(row.member_since_iso || row.created_at || new Date().toISOString());
  const neighborhood = String(row.neighborhood || 'Kilimani');
  return {
    id: String(row.id),
    name: String(row.name || ''),
    initials: typeof row.initials === 'string' ? row.initials : undefined,
    avatarUrl: typeof row.avatar_url === 'string' ? row.avatar_url : undefined,
    neighborhood,
    coords: (row.coords as Coordinates | null) ?? undefined,
    distanceLabel: String(row.distance_label || `${neighborhood} · Nearby`),
    memberSinceIso,
    memberSince: String(row.member_since || `${neighborhood} · ${formatMemberSince(memberSinceIso)}`),
    createdAtIso: String(row.created_at || memberSinceIso),
    status: (row.status as NeighborStatus) || 'active',
    statusLabel: computeStatusBadge(nextTimeIso),
    freeToday: isSameLocalDay(nextTimeIso),
    cardBio: String(row.card_bio || ''),
    fullBio: String(row.full_bio || row.card_bio || ''),
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    detailInterests: Array.isArray(row.detail_interests) ? (row.detail_interests as string[]) : [],
    topics: Array.isArray(row.topics) ? (row.topics as string[]) : [],
    nextTimeIso,
    nextTime: formatRelativeSlot(nextTimeIso),
    defaultSpot: String(row.default_spot || neighborhood),
    openTimes: Array.isArray(row.open_times) ? (row.open_times as OpenTimeSlot[]) : [],
    favoriteSpots: Array.isArray(row.favorite_spots) ? (row.favorite_spots as LocalSpot[]) : [],
    isOwnPost: Boolean(userId && String(row.user_id || '') === userId),
    contactEmail: typeof row.contact_email === 'string' ? row.contact_email : undefined,
    contactPhone: typeof row.contact_phone === 'string' ? row.contact_phone : undefined,
  };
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
    location_and_time: table.locationAndTime,
    schedule: table.schedule,
    schedule_iso: table.scheduleIso ?? null,
    going_count: table.goingCount,
    going_num: table.goingNum,
    capacity: table.capacity ?? null,
    entry_fee_kes: table.entryFeeKes ?? 0,
    image_url: table.imageUrl ?? null,
    description: table.description,
    why_visit: table.whyVisit,
    highlights: table.highlights,
    best_time: table.bestTime,
    entry_info: table.entryInfo,
    host_name: table.hostName,
    price_tier: table.priceTier ?? null,
    contact_method: table.contactMethod ?? null,
    contact_detail: table.contactDetail ?? null,
    contact_verify_note: table.contactVerifyNote ?? null,
    kids_allowed: table.kidsAllowed ?? null,
    family_friendly: table.familyFriendly ?? null,
    safe_environment: table.safeEnvironment ?? null,
    kids_verify_note: table.kidsVerifyNote ?? null,
    created_at: table.createdAtIso,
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
    goingCount: String(row.going_count || '1 going'),
    goingNum: typeof row.going_num === 'number' ? row.going_num : 1,
    capacity: typeof row.capacity === 'number' ? row.capacity : undefined,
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
    contactDetail: typeof row.contact_detail === 'string' ? row.contact_detail : undefined,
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
  };
}

function mapRowToMeetupRequest(row: Record<string, unknown>): MeetupRequest {
  return {
    id: String(row.id),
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

// ---------------------------------------------------------------------------
// 1. Load Data from Supabase (Public Directory + Authenticated User Rows)
// ---------------------------------------------------------------------------

export interface SupabaseHydrationSnapshot {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  sentRequests: MeetupRequest[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  blockedIds: string[];
  reports: SafetyReport[];
}

export async function syncAllFromSupabase(): Promise<SupabaseHydrationSnapshot | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  const userId = await getAuthenticatedUserId();

  const [neighborsRes, tablesRes] = await Promise.all([
    supabase.from('neighbors').select('*').order('created_at', { ascending: false }),
    supabase.from('open_tables').select('*').order('created_at', { ascending: false }),
  ]);

  let neighbors = getNeighbors();
  if (!neighborsRes.error && Array.isArray(neighborsRes.data)) {
    const mappedNeighbors = neighborsRes.data.map((row) =>
      mapRowToNeighbor(row as Record<string, unknown>, userId),
    );
    const unwantedOwnNeighbors = mappedNeighbors.filter(
      (n) => n.isOwnPost && isUnwantedBrandArtifact(n),
    );
    if (unwantedOwnNeighbors.length > 0 && userId) {
      void supabase
        .from('neighbors')
        .delete()
        .in(
          'id',
          unwantedOwnNeighbors.map((n) => n.id),
        )
        .eq('user_id', userId);
    }
    const remoteNeighbors = mappedNeighbors.filter((n) => !isUnwantedBrandArtifact(n));
    const ownRemote = remoteNeighbors.filter((n) => n.isOwnPost);
    writeStorage(STORAGE_KEYS.neighbors, ownRemote);
    neighbors = dedupeById([...remoteNeighbors, ...getSeedNeighbors()]);
  }

  let openTables = getOpenTables();
  if (!tablesRes.error && Array.isArray(tablesRes.data)) {
    const remoteTables = tablesRes.data
      .map((row) => mapRowToOpenTable(row as Record<string, unknown>, userId))
      .filter((t) => !isUnwantedBrandArtifact(t));
    const ownRemoteTables = remoteTables.filter((t) => t.isOwnTable);
    writeStorage(STORAGE_KEYS.openTables, ownRemoteTables);
    openTables = dedupeById([...remoteTables, ...SEED_OPEN_TABLES]);
  }

  // If no user is signed in, clear user-owned private lists
  if (!userId) {
    writeStorage(STORAGE_KEYS.joinedTables, []);
    writeStorage(STORAGE_KEYS.waitlistTables, []);
    writeStorage(STORAGE_KEYS.sentRequests, []);
    writeStorage(STORAGE_KEYS.favoritesPeople, []);
    writeStorage(STORAGE_KEYS.favoritesTables, []);
    writeStorage(STORAGE_KEYS.blockedIds, []);
    writeStorage(STORAGE_KEYS.reports, []);

    return {
      neighbors,
      openTables,
      joinedTableIds: [],
      waitlistTableIds: [],
      sentRequests: [],
      favoritePersonIds: [],
      favoriteTableIds: [],
      blockedIds: [],
      reports: [],
    };
  }

  const [rsvpsRes, requestsRes, favoritesRes, blockedRes, reportsRes] = await Promise.all([
    supabase.from('table_rsvps').select('table_id, kind').eq('user_id', userId),
    supabase
      .from('meetup_requests')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase.from('favorites').select('target_type, target_id').eq('user_id', userId),
    supabase.from('blocked_neighbors').select('person_id').eq('user_id', userId),
    supabase
      .from('safety_reports')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  let joinedTableIds = getJoinedTableIds();
  let waitlistTableIds = getWaitlistTableIds();
  if (!rsvpsRes.error && Array.isArray(rsvpsRes.data)) {
    joinedTableIds = rsvpsRes.data
      .filter((r) => r.kind === 'joined')
      .map((r) => String(r.table_id));
    waitlistTableIds = rsvpsRes.data
      .filter((r) => r.kind === 'waitlist')
      .map((r) => String(r.table_id));
    writeStorage(STORAGE_KEYS.joinedTables, joinedTableIds);
    writeStorage(STORAGE_KEYS.waitlistTables, waitlistTableIds);
  }

  let sentRequests = getSentRequests();
  if (!requestsRes.error && Array.isArray(requestsRes.data)) {
    sentRequests = requestsRes.data
      .map((row) => mapRowToMeetupRequest(row as Record<string, unknown>))
      .filter((req) => !isUnwantedBrandArtifact(req));
    writeStorage(STORAGE_KEYS.sentRequests, sentRequests);
  }

  let favoritePersonIds = getFavoritePersonIds();
  let favoriteTableIds = getFavoriteTableIds();
  if (!favoritesRes.error && Array.isArray(favoritesRes.data)) {
    favoritePersonIds = favoritesRes.data
      .filter((f) => f.target_type === 'person')
      .map((f) => String(f.target_id));
    favoriteTableIds = favoritesRes.data
      .filter((f) => f.target_type === 'table')
      .map((f) => String(f.target_id));
    writeStorage(STORAGE_KEYS.favoritesPeople, favoritePersonIds);
    writeStorage(STORAGE_KEYS.favoritesTables, favoriteTableIds);
  }

  let blockedIds = getBlockedNeighborIds();
  if (!blockedRes.error && Array.isArray(blockedRes.data)) {
    blockedIds = blockedRes.data.map((b) => String(b.person_id));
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
    favoritePersonIds,
    favoriteTableIds,
    blockedIds,
    reports,
  };
}

// ---------------------------------------------------------------------------
// 2. Neighbors CRUD (Load, Create, Update, Delete)
// ---------------------------------------------------------------------------

export function getNeighbors(): Neighbor[] {
  const deleted = new Set(getDeletedNeighborIds());
  return dedupeById([...readStoredNeighbors(), ...getSeedNeighbors()]).filter(
    (n) => !deleted.has(n.id),
  );
}

export function createNeighbor(neighbor: Neighbor): Neighbor[] {
  const record = normalizeStoredNeighbor({ ...neighbor, isOwnPost: true });
  const nextStored = [record, ...readStoredNeighbors().filter((n) => n.id !== record.id)];
  writeStoredNeighbors(nextStored);
  const deleted = getDeletedNeighborIds();
  if (deleted.includes(record.id)) {
    writeDeletedNeighborIds(deleted.filter((id) => id !== record.id));
  }
  emitLocalDataChanged();

  runSupabaseUserTask('create neighbor', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('neighbors')
      .upsert(mapNeighborToRow(record, userId), { onConflict: 'id' });
    if (error) throw error;
  });

  return getNeighbors();
}

export function updateNeighbor(
  personId: string,
  updates: Partial<
    Pick<
      Neighbor,
      | 'name'
      | 'neighborhood'
      | 'cardBio'
      | 'fullBio'
      | 'defaultSpot'
      | 'nextTimeIso'
      | 'nextTime'
      | 'status'
      | 'statusLabel'
      | 'freeToday'
      | 'tags'
      | 'topics'
    >
  >,
): Neighbor[] {
  const stored = readStoredNeighbors();
  const existsInStored = stored.some((n) => n.id === personId);
  let nextStored: Neighbor[];
  if (existsInStored) {
    nextStored = stored.map((n) => (n.id === personId ? { ...n, ...updates } : n));
  } else {
    const seedMatch = getSeedNeighbors().find((n) => n.id === personId);
    nextStored = seedMatch ? [{ ...seedMatch, ...updates }, ...stored] : stored;
  }
  writeStoredNeighbors(nextStored);
  emitLocalDataChanged();

  runSupabaseUserTask('update neighbor', async (userId) => {
    const client = supabase;
    if (!client) return;
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.neighborhood !== undefined) payload.neighborhood = updates.neighborhood;
    if (updates.cardBio !== undefined) payload.card_bio = updates.cardBio;
    if (updates.fullBio !== undefined) payload.full_bio = updates.fullBio;
    if (updates.defaultSpot !== undefined) payload.default_spot = updates.defaultSpot;
    if (updates.nextTimeIso !== undefined) payload.next_time_iso = updates.nextTimeIso;
    if (updates.nextTime !== undefined) payload.next_time = updates.nextTime;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.statusLabel !== undefined) payload.status_label = updates.statusLabel;
    if (updates.freeToday !== undefined) payload.free_today = updates.freeToday;
    if (updates.tags !== undefined) payload.tags = updates.tags;
    if (updates.topics !== undefined) payload.topics = updates.topics;

    if (Object.keys(payload).length === 0) return;

    const { error } = await client
      .from('neighbors')
      .update(payload)
      .eq('id', personId)
      .eq('user_id', userId);
    if (error) throw error;
  });

  return getNeighbors();
}

export function deleteNeighbor(personId: string): Neighbor[] {
  const nextStored = readStoredNeighbors().filter((n) => n.id !== personId);
  writeStoredNeighbors(nextStored);
  if (getSeedNeighbors().some((n) => n.id === personId)) {
    writeDeletedNeighborIds([...getDeletedNeighborIds(), personId]);
  }
  emitLocalDataChanged();

  runSupabaseUserTask('delete neighbor', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('neighbors')
      .delete()
      .eq('id', personId)
      .eq('user_id', userId);
    if (error) throw error;
  });

  return getNeighbors();
}

// ---------------------------------------------------------------------------
// 3. Open Tables & RSVPs CRUD (Load, Create, Update, Delete)
// ---------------------------------------------------------------------------

export function getOpenTables(): OpenTable[] {
  const deleted = new Set(getDeletedTableIds());
  return dedupeById([...readStoredOpenTables(), ...SEED_OPEN_TABLES]).filter(
    (t) => !deleted.has(t.id),
  );
}

export function createOpenTable(table: OpenTable): OpenTable[] {
  const record = normalizeStoredOpenTable({ ...table, isOwnTable: true });
  const nextStored = [record, ...readStoredOpenTables().filter((t) => t.id !== record.id)];
  writeStoredOpenTables(nextStored);
  const deleted = getDeletedTableIds();
  if (deleted.includes(record.id)) {
    writeDeletedTableIds(deleted.filter((id) => id !== record.id));
  }
  emitLocalDataChanged();

  runSupabaseUserTask('create open table', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('open_tables')
      .upsert(mapOpenTableToRow(record, userId), { onConflict: 'id' });
    if (error) throw error;
  });

  return getOpenTables();
}

export function updateOpenTable(
  tableId: string,
  updates: Partial<
    Pick<
      OpenTable,
      'title' | 'placeName' | 'schedule' | 'scheduleIso' | 'description' | 'capacity' | 'status'
    >
  >,
): OpenTable[] {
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
  emitLocalDataChanged();

  runSupabaseUserTask('update open table', async (userId) => {
    const client = supabase;
    if (!client) return;
    const payload: Record<string, unknown> = {};
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.placeName !== undefined) payload.place_name = updates.placeName;
    if (updates.schedule !== undefined) payload.schedule = updates.schedule;
    if (updates.scheduleIso !== undefined) payload.schedule_iso = updates.scheduleIso;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.capacity !== undefined) payload.capacity = updates.capacity;
    if (updates.status !== undefined) payload.status = updates.status;

    if (Object.keys(payload).length === 0) return;

    const { error } = await client
      .from('open_tables')
      .update(payload)
      .eq('id', tableId)
      .eq('user_id', userId);
    if (error) throw error;
  });

  return getOpenTables();
}

export function deleteOpenTable(tableId: string): OpenTable[] {
  const nextStored = readStoredOpenTables().filter((t) => t.id !== tableId);
  writeStoredOpenTables(nextStored);
  if (SEED_OPEN_TABLES.some((t) => t.id === tableId)) {
    writeDeletedTableIds([...getDeletedTableIds(), tableId]);
  }
  emitLocalDataChanged();

  runSupabaseUserTask('delete open table', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('open_tables')
      .delete()
      .eq('id', tableId)
      .eq('user_id', userId);
    if (error) throw error;
  });

  return getOpenTables();
}

export function getJoinedTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.joinedTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeJoinedTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.joinedTables, Array.from(new Set(ids)));
}

export function toggleJoinTable(tableId: string): { ids: string[]; joined: boolean } {
  const current = getJoinedTableIds();
  const isJoined = current.includes(tableId);
  const ids = isJoined ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeJoinedTableIds(ids);
  if (isJoined) {
    removeLocalMetaTimestamp(`rsvp:joined:${tableId}`);
  } else {
    setLocalMetaTimestamp(`rsvp:joined:${tableId}`);
  }
  emitLocalDataChanged();

  runSupabaseUserTask('toggle table join', async (userId) => {
    const client = supabase;
    if (!client) return;
    if (isJoined) {
      const { error } = await client
        .from('table_rsvps')
        .delete()
        .eq('table_id', tableId)
        .eq('user_id', userId)
        .eq('kind', 'joined');
      if (error) throw error;
    } else {
      const { error } = await client
        .from('table_rsvps')
        .upsert(
          { table_id: tableId, user_id: userId, kind: 'joined' },
          { onConflict: 'table_id,user_id,kind' },
        );
      if (error) throw error;
    }
  });

  return { ids, joined: !isJoined };
}

export function getWaitlistTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.waitlistTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeWaitlistTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.waitlistTables, Array.from(new Set(ids)));
}

export function toggleWaitlistTable(tableId: string): { ids: string[]; waitlisted: boolean } {
  const current = getWaitlistTableIds();
  const isWaitlisted = current.includes(tableId);
  const ids = isWaitlisted ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeWaitlistTableIds(ids);
  if (isWaitlisted) {
    removeLocalMetaTimestamp(`rsvp:waitlist:${tableId}`);
  } else {
    setLocalMetaTimestamp(`rsvp:waitlist:${tableId}`);
  }
  emitLocalDataChanged();

  runSupabaseUserTask('toggle table waitlist', async (userId) => {
    const client = supabase;
    if (!client) return;
    if (isWaitlisted) {
      const { error } = await client
        .from('table_rsvps')
        .delete()
        .eq('table_id', tableId)
        .eq('user_id', userId)
        .eq('kind', 'waitlist');
      if (error) throw error;
    } else {
      const { error } = await client
        .from('table_rsvps')
        .upsert(
          { table_id: tableId, user_id: userId, kind: 'waitlist' },
          { onConflict: 'table_id,user_id,kind' },
        );
      if (error) throw error;
    }
  });

  return { ids, waitlisted: !isWaitlisted };
}

// ---------------------------------------------------------------------------
// 4. Meetup Requests CRUD (Load, Create, Update, Delete)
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

export function sendMeetupRequest(request: MeetupRequest): MeetupRequest[] {
  const record = normalizeMeetupRequest(request);
  const next = [record, ...getSentRequests()];
  writeSentRequests(next);
  emitLocalDataChanged();

  runSupabaseUserTask('create meetup request', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client.from('meetup_requests').upsert(
      {
        id: record.id,
        user_id: userId,
        person_id: record.personId,
        person_name: record.personName,
        person_avatar_url: record.personAvatarUrl ?? null,
        neighborhood: record.neighborhood,
        spot: record.spot,
        slot_label: record.slotLabel,
        slot_iso: record.slotIso,
        note: record.note,
        status: record.status,
        created_at: record.createdAtIso,
      },
      { onConflict: 'id' },
    );
    if (error) throw error;
  });

  return next;
}

export function cancelMeetupRequest(requestId: string): MeetupRequest[] {
  const next = getSentRequests().filter((r) => r.id !== requestId);
  writeSentRequests(next);
  emitLocalDataChanged();

  runSupabaseUserTask('delete meetup request', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('meetup_requests')
      .delete()
      .eq('id', requestId)
      .eq('user_id', userId);
    if (error) throw error;
  });

  return next;
}

export function acceptMeetupRequest(requestId: string): MeetupRequest[] {
  const next = getSentRequests().map((r) =>
    r.id === requestId ? { ...r, status: 'accepted' as const } : r,
  );
  writeSentRequests(next);
  emitLocalDataChanged();

  runSupabaseUserTask('update meetup request status', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('meetup_requests')
      .update({ status: 'accepted' })
      .eq('id', requestId)
      .eq('user_id', userId);
    if (error) throw error;
  });

  return next;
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

export function toggleFavoritePerson(personId: string): { ids: string[]; isFavorite: boolean } {
  const current = getFavoritePersonIds();
  const exists = current.includes(personId);
  const ids = exists ? current.filter((id) => id !== personId) : [...current, personId];
  writeFavoritePersonIds(ids);
  if (exists) {
    removeLocalMetaTimestamp(`fav:person:${personId}`);
  } else {
    setLocalMetaTimestamp(`fav:person:${personId}`);
  }
  emitLocalDataChanged();

  runSupabaseUserTask('toggle favorite person', async (userId) => {
    const client = supabase;
    if (!client) return;
    if (exists) {
      const { error } = await client
        .from('favorites')
        .delete()
        .eq('user_id', userId)
        .eq('target_type', 'person')
        .eq('target_id', personId);
      if (error) throw error;
    } else {
      const { error } = await client
        .from('favorites')
        .upsert(
          { user_id: userId, target_type: 'person', target_id: personId },
          { onConflict: 'user_id,target_type,target_id' },
        );
      if (error) throw error;
    }
  });

  return { ids, isFavorite: !exists };
}

export function getFavoriteTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.favoritesTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function writeFavoriteTableIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.favoritesTables, Array.from(new Set(ids)));
}

export function toggleFavoriteTable(tableId: string): { ids: string[]; isFavorite: boolean } {
  const current = getFavoriteTableIds();
  const exists = current.includes(tableId);
  const ids = exists ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeFavoriteTableIds(ids);
  if (exists) {
    removeLocalMetaTimestamp(`fav:table:${tableId}`);
  } else {
    setLocalMetaTimestamp(`fav:table:${tableId}`);
  }
  emitLocalDataChanged();

  runSupabaseUserTask('toggle favorite table', async (userId) => {
    const client = supabase;
    if (!client) return;
    if (exists) {
      const { error } = await client
        .from('favorites')
        .delete()
        .eq('user_id', userId)
        .eq('target_type', 'table')
        .eq('target_id', tableId);
      if (error) throw error;
    } else {
      const { error } = await client
        .from('favorites')
        .upsert(
          { user_id: userId, target_type: 'table', target_id: tableId },
          { onConflict: 'user_id,target_type,target_id' },
        );
      if (error) throw error;
    }
  });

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

export function blockNeighbor(personId: string): string[] {
  const current = getBlockedNeighborIds();
  const next = current.includes(personId) ? current : [...current, personId];
  writeBlockedNeighborIds(next);
  setLocalMetaTimestamp(`block:${personId}`);
  emitLocalDataChanged();

  runSupabaseUserTask('block neighbor', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('blocked_neighbors')
      .upsert(
        { user_id: userId, person_id: personId },
        { onConflict: 'user_id,person_id' },
      );
    if (error) throw error;
  });

  return next;
}

export function unblockNeighbor(personId: string): string[] {
  const next = getBlockedNeighborIds().filter((id) => id !== personId);
  writeBlockedNeighborIds(next);
  removeLocalMetaTimestamp(`block:${personId}`);
  emitLocalDataChanged();

  runSupabaseUserTask('unblock neighbor', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client
      .from('blocked_neighbors')
      .delete()
      .eq('user_id', userId)
      .eq('person_id', personId);
    if (error) throw error;
  });

  return next;
}

export function getReports(): SafetyReport[] {
  const stored = readStorage<SafetyReport[]>(STORAGE_KEYS.reports, []);
  return Array.isArray(stored) ? stored.map(normalizeSafetyReport) : [];
}

export function writeReports(reports: SafetyReport[]): void {
  writeStorage(STORAGE_KEYS.reports, reports.map(normalizeSafetyReport));
}

export function submitReport(
  report: Omit<SafetyReport, 'id' | 'createdAtIso' | 'status'> &
    Partial<Pick<SafetyReport, 'id' | 'createdAtIso' | 'status'>>,
  alsoBlock = false,
): { reports: SafetyReport[]; blockedIds: string[] } {
  const record = normalizeSafetyReport({
    id: report.id || generateStableId('rep'),
    personId: report.personId,
    personName: report.personName,
    reason: report.reason,
    note: report.note,
    createdAtIso: report.createdAtIso || new Date().toISOString(),
    status: report.status || 'submitted',
  });
  const nextReports = [record, ...getReports()];
  writeReports(nextReports);

  runSupabaseUserTask('create safety report', async (userId) => {
    const client = supabase;
    if (!client) return;
    const { error } = await client.from('safety_reports').upsert(
      {
        id: record.id,
        user_id: userId,
        person_id: record.personId,
        person_name: record.personName,
        reason: record.reason,
        note: record.note,
        status: record.status,
        created_at: record.createdAtIso,
      },
      { onConflict: 'id' },
    );
    if (error) throw error;
  });

  const blockedIds = alsoBlock ? blockNeighbor(report.personId) : getBlockedNeighborIds();
  emitLocalDataChanged();
  return { reports: nextReports, blockedIds };
}

// ---------------------------------------------------------------------------
// 7. Media Upload (User-Scoped Storage Path)
// ---------------------------------------------------------------------------

export async function uploadProfilePhoto(photo: Blob): Promise<string> {
  if (supabase && isSupabaseConfigured) {
    const userId = await getAuthenticatedUserId();
    if (userId) {
      const ext = photo.type === 'image/webp' ? 'webp' : photo.type === 'image/png' ? 'png' : 'jpg';
      const path = `${userId}/${generateStableId('avatar')}.${ext}`;
      try {
        const { error } = await supabase.storage.from('avatars').upload(path, photo, {
          contentType: photo.type || 'image/jpeg',
          upsert: false,
        });
        if (!error) {
          const { data } = supabase.storage.from('avatars').getPublicUrl(path);
          if (data?.publicUrl) {
            return data.publicUrl;
          }
        } else {
          console.warn('[Supabase] Avatar upload failed, using local data URL:', error.message);
        }
      } catch (err) {
        console.warn('[Supabase] Avatar upload failed, using local data URL:', err);
      }
    }
  }
  try {
    return await blobToDataUrl(photo);
  } catch {
    return URL.createObjectURL(photo);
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

export function resetPreferences(): { locale: Locale; dataSaver: boolean } {
  saveLocale('en');
  saveDataSaver(false);
  return { locale: 'en', dataSaver: false };
}

export function resetAllDemoData() {
  clearAllDemoStorage();
  emitLocalDataChanged();
  return {
    neighbors: getNeighbors(),
    openTables: getOpenTables(),
    joinedTableIds: [] as string[],
    waitlistTableIds: [] as string[],
    sentRequests: [] as MeetupRequest[],
    favoritePersonIds: [] as string[],
    favoriteTableIds: [] as string[],
    blockedIds: [] as string[],
    reports: [] as SafetyReport[],
  };
}
