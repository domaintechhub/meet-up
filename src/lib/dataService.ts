import { getSeedNeighbors, SEED_OPEN_TABLES } from '../data/neighbors';
import {
  clearAllDemoStorage,
  readStorage,
  STORAGE_KEYS,
  writeStorage,
} from '../hooks/useLocalStorage';
import type { Locale } from './i18n';
import type {
  MeetupRequest,
  Neighbor,
  OpenTable,
  SafetyReport,
} from '../types';

export function generateStableId(prefix?: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${raw}` : raw;
}

function normalizeUserNeighbor(raw: Neighbor): Neighbor {
  const nowIso = raw.createdAtIso || raw.memberSinceIso || new Date().toISOString();
  return {
    ...raw,
    id: raw.id || generateStableId('neighbor'),
    createdAtIso: nowIso,
    status: raw.status || 'active',
    isOwnPost: true,
  };
}

function normalizeUserOpenTable(raw: OpenTable): OpenTable {
  const nowIso = raw.createdAtIso || new Date().toISOString();
  return {
    ...raw,
    id: raw.id || generateStableId('table'),
    createdAtIso: nowIso,
    status: raw.status || 'open',
    isOwnTable: true,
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

function readUserNeighbors(): Neighbor[] {
  const stored = readStorage<Neighbor[]>(STORAGE_KEYS.neighbors, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((item) => Boolean(item && item.isOwnPost)).map(normalizeUserNeighbor);
}

function readUserOpenTables(): OpenTable[] {
  const stored = readStorage<OpenTable[]>(STORAGE_KEYS.openTables, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((item) => Boolean(item && item.isOwnTable)).map(normalizeUserOpenTable);
}

// ---------------------------------------------------------------------------
// Neighbors
// ---------------------------------------------------------------------------

export function getNeighbors(): Neighbor[] {
  return [...readUserNeighbors(), ...getSeedNeighbors()];
}

export function createNeighbor(neighbor: Neighbor): Neighbor[] {
  const record = normalizeUserNeighbor({ ...neighbor, isOwnPost: true });
  const nextUserNeighbors = [record, ...readUserNeighbors()];
  writeStorage(STORAGE_KEYS.neighbors, nextUserNeighbors);
  return [...nextUserNeighbors, ...getSeedNeighbors()];
}

export function deleteNeighbor(personId: string): Neighbor[] {
  const nextUserNeighbors = readUserNeighbors().filter((n) => n.id !== personId);
  writeStorage(STORAGE_KEYS.neighbors, nextUserNeighbors);
  return [...nextUserNeighbors, ...getSeedNeighbors()];
}

// ---------------------------------------------------------------------------
// Open Tables
// ---------------------------------------------------------------------------

export function getOpenTables(): OpenTable[] {
  return [...readUserOpenTables(), ...SEED_OPEN_TABLES];
}

export function createOpenTable(table: OpenTable): OpenTable[] {
  const record = normalizeUserOpenTable({ ...table, isOwnTable: true });
  const nextUserTables = [record, ...readUserOpenTables()];
  writeStorage(STORAGE_KEYS.openTables, nextUserTables);
  return [...nextUserTables, ...SEED_OPEN_TABLES];
}

export function getJoinedTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.joinedTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function toggleJoinTable(tableId: string): { ids: string[]; joined: boolean } {
  const current = getJoinedTableIds();
  const isJoined = current.includes(tableId);
  const ids = isJoined ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeStorage(STORAGE_KEYS.joinedTables, ids);
  return { ids, joined: !isJoined };
}

export function getWaitlistTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.waitlistTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function toggleWaitlistTable(tableId: string): { ids: string[]; waitlisted: boolean } {
  const current = getWaitlistTableIds();
  const isWaitlisted = current.includes(tableId);
  const ids = isWaitlisted ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeStorage(STORAGE_KEYS.waitlistTables, ids);
  return { ids, waitlisted: !isWaitlisted };
}

// ---------------------------------------------------------------------------
// Meetup Requests
// ---------------------------------------------------------------------------

export function getSentRequests(): MeetupRequest[] {
  const stored = readStorage<MeetupRequest[]>(STORAGE_KEYS.sentRequests, []);
  return Array.isArray(stored) ? stored.map(normalizeMeetupRequest) : [];
}

export function sendMeetupRequest(request: MeetupRequest): MeetupRequest[] {
  const record = normalizeMeetupRequest(request);
  const next = [record, ...getSentRequests()];
  writeStorage(STORAGE_KEYS.sentRequests, next);
  return next;
}

export function cancelMeetupRequest(requestId: string): MeetupRequest[] {
  const next = getSentRequests().filter((r) => r.id !== requestId);
  writeStorage(STORAGE_KEYS.sentRequests, next);
  return next;
}

export function acceptMeetupRequest(requestId: string): MeetupRequest[] {
  const next = getSentRequests().map((r) =>
    r.id === requestId ? { ...r, status: 'accepted' as const } : r,
  );
  writeStorage(STORAGE_KEYS.sentRequests, next);
  return next;
}

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

export function getFavoritePersonIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.favoritesPeople, []);
  return Array.isArray(stored) ? stored : [];
}

export function toggleFavoritePerson(personId: string): { ids: string[]; isFavorite: boolean } {
  const current = getFavoritePersonIds();
  const exists = current.includes(personId);
  const ids = exists ? current.filter((id) => id !== personId) : [...current, personId];
  writeStorage(STORAGE_KEYS.favoritesPeople, ids);
  return { ids, isFavorite: !exists };
}

export function getFavoriteTableIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.favoritesTables, []);
  return Array.isArray(stored) ? stored : [];
}

export function toggleFavoriteTable(tableId: string): { ids: string[]; isFavorite: boolean } {
  const current = getFavoriteTableIds();
  const exists = current.includes(tableId);
  const ids = exists ? current.filter((id) => id !== tableId) : [...current, tableId];
  writeStorage(STORAGE_KEYS.favoritesTables, ids);
  return { ids, isFavorite: !exists };
}

// ---------------------------------------------------------------------------
// Trust & Safety (Blocks & Reports)
// ---------------------------------------------------------------------------

export function getBlockedNeighborIds(): string[] {
  const stored = readStorage<string[]>(STORAGE_KEYS.blockedIds, []);
  return Array.isArray(stored) ? stored : [];
}

export function blockNeighbor(personId: string): string[] {
  const current = getBlockedNeighborIds();
  const next = current.includes(personId) ? current : [...current, personId];
  writeStorage(STORAGE_KEYS.blockedIds, next);
  return next;
}

export function unblockNeighbor(personId: string): string[] {
  const next = getBlockedNeighborIds().filter((id) => id !== personId);
  writeStorage(STORAGE_KEYS.blockedIds, next);
  return next;
}

export function getReports(): SafetyReport[] {
  const stored = readStorage<SafetyReport[]>(STORAGE_KEYS.reports, []);
  return Array.isArray(stored) ? stored.map(normalizeSafetyReport) : [];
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
  writeStorage(STORAGE_KEYS.reports, nextReports);

  const blockedIds = alsoBlock ? blockNeighbor(report.personId) : getBlockedNeighborIds();
  return { reports: nextReports, blockedIds };
}

// ---------------------------------------------------------------------------
// Media Upload
// ---------------------------------------------------------------------------

/**
 * Local-only stand-in for uploading a compressed profile photo Blob.
 * Swap this body for `supabase.storage.from('avatars').upload(...)` + `getPublicUrl`
 * when wiring the Supabase backend.
 */
export function uploadProfilePhoto(photo: Blob): string {
  return URL.createObjectURL(photo);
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
