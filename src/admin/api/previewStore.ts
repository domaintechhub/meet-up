import { getSeedNeighbors, SEED_OPEN_TABLES } from '../../data/neighbors';
import { readStorage, STORAGE_KEYS, writeStorage } from '../../hooks/useLocalStorage';
import {
  blobToDataUrl,
  emitLocalDataChanged,
  getBlockedNeighborIds,
  getDeletedNeighborIds,
  getDeletedTableIds,
  getFavoritePersonIds,
  getFavoriteTableIds,
  getJoinedTableIds,
  getLocalMetaMap,
  getNeighbors,
  getOpenTables,
  getReports,
  getSentRequests,
  getWaitlistTableIds,
  readStoredNeighbors,
  readStoredOpenTables,
  removeLocalMetaTimestamp,
  setLocalMetaTimestamp,
  writeBlockedNeighborIds,
  writeDeletedNeighborIds,
  writeDeletedTableIds,
  writeFavoritePersonIds,
  writeFavoriteTableIds,
  writeJoinedTableIds,
  writeReports,
  writeSentRequests,
  writeStoredNeighbors,
  writeStoredOpenTables,
  writeWaitlistTableIds,
} from '../../lib/dataService';
import { ensureWebpImage, imageExtensionForMime } from '../../lib/imageUpload';
import {
  getLocalFollows,
  getLocalNotifications,
  getLocalWaitlistHolds,
} from '../../lib/retentionService';
import type {
  MeetupRequest,
  MeetupRequestStatus,
  Neighbor,
  NeighborStatus,
  OpenTable,
  OpenTableStatus,
  SafetyReport,
  SafetyReportStatus,
} from '../../types';
import type {
  AdminActivityItem,
  AdminAuditLogEntry,
  AdminBlockedNeighbor,
  AdminDailySignup,
  AdminDashboardStats,
  AdminFavorite,
  AdminMediaFile,
  AdminMeetupRequest,
  AdminMeetupRequestFormInput,
  AdminNeighbor,
  AdminNeighborFormInput,
  AdminOpenTable,
  AdminOpenTableFormInput,
  AdminQueryParams,
  AdminRetentionMetrics,
  AdminSafetyReport,
  AdminSafetyReportFormInput,
  AdminTableRsvp,
  AdminUserRecord,
  FavoriteTargetType,
  PaginatedResult,
  RsvpKind,
} from '../types';
import { generateAdminId } from './client';

const LOCAL_BROWSER_ACTOR = 'local-browser';
const MAX_AUDIT_ENTRIES = 500;

interface StoredMediaRecord {
  id: string;
  name: string;
  path: string;
  folder: string;
  publicUrl: string;
  sizeBytes: number;
  mimeType: string;
  createdAtIso: string;
  updatedAtIso: string;
}

function setUpdatedTimestamp(key: string, iso = new Date().toISOString()): void {
  const map = getLocalMetaMap();
  writeStorage(STORAGE_KEYS.localRsvpMeta, { ...map, [key]: iso });
}

function readAuditLogs(): AdminAuditLogEntry[] {
  const stored = readStorage<AdminAuditLogEntry[]>(STORAGE_KEYS.adminAuditLogs, []);
  return Array.isArray(stored) ? stored : [];
}

function recordLocalAudit(
  action: string,
  tableName: string,
  rowId: string,
  details: Record<string, unknown>,
): void {
  const next: AdminAuditLogEntry[] = [
    {
      id: generateAdminId('audit'),
      adminId: LOCAL_BROWSER_ACTOR,
      action,
      tableName,
      rowId,
      details,
      createdAtIso: new Date().toISOString(),
    },
    ...readAuditLogs(),
  ].slice(0, MAX_AUDIT_ENTRIES);
  writeStorage(STORAGE_KEYS.adminAuditLogs, next);
}

function readStoredMediaRecords(): StoredMediaRecord[] {
  const stored = readStorage<StoredMediaRecord[]>(STORAGE_KEYS.adminMedia, []);
  return Array.isArray(stored) ? stored : [];
}

function writeStoredMediaRecords(records: StoredMediaRecord[]): void {
  writeStorage(STORAGE_KEYS.adminMedia, records);
}

function paginate<T>(items: T[], params: AdminQueryParams): PaginatedResult<T> {
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const start = (page - 1) * pageSize;
  return {
    rows: items.slice(start, start + pageSize),
    totalCount: items.length,
  };
}

function matchesDateRange(iso: string, dateFrom?: string, dateTo?: string): boolean {
  const ts = new Date(iso).getTime();
  if (dateFrom && ts < new Date(`${dateFrom}T00:00:00.000Z`).getTime()) return false;
  if (dateTo && ts > new Date(`${dateTo}T23:59:59.999Z`).getTime()) return false;
  return true;
}

function toAdminNeighbor(n: Neighbor, metaMap: Record<string, string>): AdminNeighbor {
  return {
    ...n,
    userId: LOCAL_BROWSER_ACTOR,
    updatedAtIso: metaMap[`updated:neighbor:${n.id}`] || n.createdAtIso,
  };
}

function toAdminOpenTable(t: OpenTable, metaMap: Record<string, string>): AdminOpenTable {
  return {
    ...t,
    userId: LOCAL_BROWSER_ACTOR,
    updatedAtIso: metaMap[`updated:table:${t.id}`] || t.createdAtIso,
  };
}

function toAdminRequest(r: MeetupRequest, metaMap: Record<string, string>): AdminMeetupRequest {
  return {
    ...r,
    userId: LOCAL_BROWSER_ACTOR,
    updatedAtIso: metaMap[`updated:request:${r.id}`] || r.createdAtIso,
  };
}

function toAdminReport(r: SafetyReport, metaMap: Record<string, string>): AdminSafetyReport {
  return {
    ...r,
    userId: LOCAL_BROWSER_ACTOR,
    updatedAtIso: metaMap[`updated:report:${r.id}`] || r.createdAtIso,
  };
}

function getLiveRsvps(): AdminTableRsvp[] {
  const metaMap = getLocalMetaMap();
  const fallbackIso = new Date().toISOString();
  const joined = getJoinedTableIds().map((tableId) => ({
    id: `joined::${tableId}`,
    userId: LOCAL_BROWSER_ACTOR,
    tableId,
    kind: 'joined' as const,
    createdAtIso: metaMap[`rsvp:joined:${tableId}`] || fallbackIso,
  }));
  const waitlist = getWaitlistTableIds().map((tableId) => ({
    id: `waitlist::${tableId}`,
    userId: LOCAL_BROWSER_ACTOR,
    tableId,
    kind: 'waitlist' as const,
    createdAtIso: metaMap[`rsvp:waitlist:${tableId}`] || fallbackIso,
  }));
  return [...joined, ...waitlist].sort(
    (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime(),
  );
}

function getLiveFavorites(): AdminFavorite[] {
  const metaMap = getLocalMetaMap();
  const fallbackIso = new Date().toISOString();
  const people = getFavoritePersonIds().map((personId) => ({
    id: `person::${personId}`,
    userId: LOCAL_BROWSER_ACTOR,
    targetType: 'person' as const,
    targetId: personId,
    createdAtIso: metaMap[`fav:person:${personId}`] || fallbackIso,
  }));
  const tables = getFavoriteTableIds().map((tableId) => ({
    id: `table::${tableId}`,
    userId: LOCAL_BROWSER_ACTOR,
    targetType: 'table' as const,
    targetId: tableId,
    createdAtIso: metaMap[`fav:table:${tableId}`] || fallbackIso,
  }));
  return [...people, ...tables].sort(
    (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime(),
  );
}

function getLiveBlocked(): AdminBlockedNeighbor[] {
  const metaMap = getLocalMetaMap();
  const fallbackIso = new Date().toISOString();
  return getBlockedNeighborIds()
    .map((personId) => ({
      id: `${LOCAL_BROWSER_ACTOR}::${personId}`,
      userId: LOCAL_BROWSER_ACTOR,
      personId,
      createdAtIso: metaMap[`block:${personId}`] || fallbackIso,
    }))
    .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export function previewDashboardStats(): AdminDashboardStats {
  const neighbors = getNeighbors();
  const tables = getOpenTables();
  const requests = getSentRequests();
  const joinedIds = getJoinedTableIds();
  const waitlistIds = getWaitlistTableIds();
  const favPersonIds = getFavoritePersonIds();
  const favTableIds = getFavoriteTableIds();
  const blocked = getBlockedNeighborIds().length;
  const reports = getReports();

  const selectedTableIds = new Set([...joinedIds, ...waitlistIds, ...favTableIds]);
  const estimatedSelectionFeesKes = tables.reduce((sum, table) => {
    if (selectedTableIds.has(table.id) && table.entryFeeKes && table.entryFeeKes > 0) {
      return sum + table.entryFeeKes;
    }
    return sum;
  }, 0);

  return {
    neighborsTotal: neighbors.length,
    neighborsActive: neighbors.filter((n) => n.status === 'active').length,
    neighborsPaused: neighbors.filter((n) => n.status === 'paused').length,
    neighborsFreeToday: neighbors.filter((n) => n.status === 'active' && n.freeToday).length,
    openTablesTotal: tables.length,
    openTablesOpen: tables.filter((t) => t.status === 'open').length,
    openTablesFull: tables.filter((t) => t.status === 'full').length,
    openTablesCancelled: tables.filter((t) => t.status === 'cancelled').length,
    meetupRequestsTotal: requests.length,
    meetupRequestsPending: requests.filter((r) => r.status === 'pending').length,
    meetupRequestsAccepted: requests.filter((r) => r.status === 'accepted').length,
    tableRsvpsTotal: joinedIds.length + waitlistIds.length,
    rsvpsJoined: joinedIds.length,
    rsvpsWaitlist: waitlistIds.length,
    favoritesTotal: favPersonIds.length + favTableIds.length,
    favoritesPeople: favPersonIds.length,
    favoritesTables: favTableIds.length,
    blockedNeighborsTotal: blocked,
    safetyReportsTotal: reports.length,
    safetyReportsUnresolved: reports.filter((r) => r.status !== 'resolved').length,
    usersTotal: 0,
    signupsThisWeek: 0,
    estimatedSelectionFeesKes,
  };
}

export function previewDashboardInsights(): import('../types').AdminDashboardInsights {
  const neighbors = getNeighbors();
  const tables = getOpenTables();
  const requests = getSentRequests();
  const rsvps = getLiveRsvps();
  const favorites = getLiveFavorites();
  const reports = getReports();

  const topicDefs = [
    { topic: 'Coffee', label: 'Coffee & chai', color: '#6F3E1D' },
    { topic: 'Walks', label: 'Nature walks', color: '#1F5C2C' },
    { topic: 'Board games', label: 'Board games', color: '#006763' },
    { topic: 'Co-working', label: 'Co-working', color: '#3730A3' },
    { topic: 'Books', label: 'Books & film', color: '#6B3460' },
  ];

  const topicCounts = topicDefs.map((def) => ({
    topic: def.topic,
    label: def.label,
    color: def.color,
    count: neighbors.filter((n) => n.status === 'active' && n.topics.includes(def.topic)).length,
  }));

  const categoryMap = new Map<string, number>();
  const cityMap = new Map<string, number>();

  for (const table of tables) {
    categoryMap.set(table.category, (categoryMap.get(table.category) ?? 0) + 1);
    cityMap.set(table.city, (cityMap.get(table.city) ?? 0) + 1);
  }

  const categoryCounts = Array.from(categoryMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  const cityCounts = Array.from(cityMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const dayCounts = new Map<string, number>();
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    dayCounts.set(d.toISOString().slice(0, 10), 0);
  }

  const bumpDate = (iso: string | undefined) => {
    if (!iso) return;
    const key = iso.slice(0, 10);
    if (dayCounts.has(key)) {
      dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
    }
  };

  neighbors.forEach((n) => bumpDate(n.createdAtIso));
  tables.forEach((t) => bumpDate(t.createdAtIso));
  requests.forEach((r) => bumpDate(r.createdAtIso));
  rsvps.forEach((r) => bumpDate(r.createdAtIso));
  favorites.forEach((f) => bumpDate(f.createdAtIso));
  reports.forEach((r) => bumpDate(r.createdAtIso));

  const activityLast30Days: AdminDailySignup[] = Array.from(dayCounts.entries()).map(
    ([signupDate, signupCount]) => ({ signupDate, signupCount }),
  );

  const rsvpCountByTable = new Map<string, number>();
  for (const rsvp of rsvps) {
    rsvpCountByTable.set(rsvp.tableId, (rsvpCountByTable.get(rsvp.tableId) ?? 0) + 1);
  }
  const favCountByTable = new Map<string, number>();
  for (const fav of favorites) {
    if (fav.targetType === 'table') {
      favCountByTable.set(fav.targetId, (favCountByTable.get(fav.targetId) ?? 0) + 1);
    }
  }

  const popularTables = tables
    .filter((t) => t.status !== 'cancelled')
    .map((table) => ({
      id: table.id,
      placeName: table.placeName,
      city: table.city,
      goingNum: table.goingNum,
      rsvpCount: rsvpCountByTable.get(table.id) ?? 0,
      favoriteCount: favCountByTable.get(table.id) ?? 0,
      entryFeeKes: table.entryFeeKes ?? 0,
    }))
    .sort(
      (a, b) =>
        b.rsvpCount * 5 + b.favoriteCount * 4 + b.goingNum -
        (a.rsvpCount * 5 + a.favoriteCount * 4 + a.goingNum),
    )
    .slice(0, 5);

  return {
    topicCounts,
    categoryCounts,
    cityCounts,
    activityLast30Days,
    popularTables,
  };
}

export function previewSignupsLast30Days(): AdminDailySignup[] {
  const res: AdminDailySignup[] = [];
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    res.push({
      signupDate: d.toISOString().slice(0, 10),
      signupCount: 0,
    });
  }
  return res;
}

export function previewLatestActivity(): AdminActivityItem[] {
  const auditLogs = readAuditLogs();
  const reports = getReports();
  const requests = getSentRequests();
  const rsvps = getLiveRsvps();
  const favorites = getLiveFavorites();
  const tablesById = new Map(getOpenTables().map((t) => [t.id, t]));
  const neighborsById = new Map(getNeighbors().map((n) => [n.id, n]));

  const items: AdminActivityItem[] = [
    ...auditLogs.slice(0, 5).map((a) => ({
      id: `audit-${a.id}`,
      kind: 'audit' as const,
      title: `Admin ${a.action.replace(/_/g, ' ')} on ${a.tableName}`,
      subtitle: `Row ${a.rowId}`,
      createdAtIso: a.createdAtIso,
      href: '/admin/audit-log',
    })),
    ...reports.slice(0, 4).map((r) => ({
      id: `report-${r.id}`,
      kind: 'report' as const,
      title: `Safety report (${r.status}): ${r.personName}`,
      subtitle: r.reason,
      createdAtIso: r.createdAtIso,
      href: '/admin/reports',
    })),
    ...requests.slice(0, 4).map((req) => ({
      id: `request-${req.id}`,
      kind: 'request' as const,
      title: `Meetup request (${req.status}) to ${req.personName}`,
      subtitle: `${req.spot} · ${req.neighborhood}`,
      createdAtIso: req.createdAtIso,
      href: '/admin/requests',
    })),
    ...rsvps.slice(0, 4).map((rsvp) => {
      const table = tablesById.get(rsvp.tableId);
      return {
        id: `rsvp-${rsvp.id}`,
        kind: 'rsvp' as const,
        title: `${rsvp.kind === 'joined' ? 'Seat saved' : 'Waitlisted'}: ${table?.placeName ?? rsvp.tableId}`,
        subtitle: table ? `${table.area}, ${table.city} · ${table.schedule}` : rsvp.tableId,
        createdAtIso: rsvp.createdAtIso,
        href: '/admin/rsvps',
      };
    }),
    ...favorites.slice(0, 4).map((fav) => {
      const label =
        fav.targetType === 'table'
          ? tablesById.get(fav.targetId)?.placeName ?? fav.targetId
          : neighborsById.get(fav.targetId)?.name ?? fav.targetId;
      return {
        id: `fav-${fav.id}`,
        kind: 'favorite' as const,
        title: `Liked ${fav.targetType}: ${label}`,
        subtitle: `Saved to meetup bag`,
        createdAtIso: fav.createdAtIso,
        href: '/admin/rsvps',
      };
    }),
  ];
  items.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  return items.slice(0, 12);
}

export function previewPendingReports(): AdminSafetyReport[] {
  const metaMap = getLocalMetaMap();
  return getReports()
    .filter((r) => r.status !== 'resolved')
    .slice(0, 6)
    .map((r) => toAdminReport(r, metaMap));
}

export function previewRetentionMetrics(): AdminRetentionMetrics {
  const notifications = getLocalNotifications();
  const follows = getLocalFollows();
  const activeHolds = getLocalWaitlistHolds();
  const waitlistCount = getWaitlistTableIds().length;
  const promotedCount = notifications.filter((n) => n.kind === 'waitlist_promoted').length;
  return {
    d7EligibleUsers: 0,
    d7ReturnedUsers: 0,
    d7RetentionPct: 0,
    d30EligibleUsers: 0,
    d30ReturnedUsers: 0,
    d30RetentionPct: 0,
    waitlistTotalCount: waitlistCount,
    waitlistPromotedCount: promotedCount,
    waitlistActiveHoldsCount: activeHolds.length,
    notificationsTotal: notifications.length,
    notificationsUnread: notifications.filter((n) => !n.readAtIso).length,
    followsTotal: follows.length,
    uniqueFollowers: follows.length > 0 ? 1 : 0,
  };
}

// ---------------------------------------------------------------------------
// Neighbors
// ---------------------------------------------------------------------------

export function previewListNeighbors(params: AdminQueryParams): PaginatedResult<AdminNeighbor> {
  const metaMap = getLocalMetaMap();
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getNeighbors()
    .map((n) => toAdminNeighbor(n, metaMap))
    .filter((n) => {
      if (params.status && params.status !== 'all' && n.status !== params.status) return false;
      if (
        params.location &&
        params.location !== 'all' &&
        !n.neighborhood.toLowerCase().includes(params.location.trim().toLowerCase())
      ) {
        return false;
      }
      if (!matchesDateRange(n.createdAtIso, params.dateFrom, params.dateTo)) return false;
      if (!q) return true;
      return (
        n.name.toLowerCase().includes(q) ||
        n.neighborhood.toLowerCase().includes(q) ||
        n.defaultSpot.toLowerCase().includes(q) ||
        (n.contactEmail ?? '').toLowerCase().includes(q)
      );
    });

  const dir = params.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (params.sortBy === 'name') return a.name.localeCompare(b.name) * dir;
    if (params.sortBy === 'neighborhood') return a.neighborhood.localeCompare(b.neighborhood) * dir;
    if (params.sortBy === 'status') return a.status.localeCompare(b.status) * dir;
    return (new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime()) * dir;
  });

  return paginate(filtered, params);
}

export function previewRecordAudit(
  action: string,
  tableName: string,
  rowId: string,
  details: Record<string, unknown> = {},
): void {
  recordLocalAudit(action, tableName, rowId, details);
  emitLocalDataChanged();
}

export function previewCreateNeighbor(input: AdminNeighborFormInput): AdminNeighbor {
  const nowIso = new Date().toISOString();
  const id = input.id?.trim() || generateAdminId('neighbor');
  const created: Neighbor = {
    id,
    name: input.name.trim(),
    initials:
      input.initials?.trim() ||
      input.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') ||
      'TP',
    avatarUrl: input.avatarUrl?.trim() || undefined,
    neighborhood: input.neighborhood.trim(),
    coords: input.coords,
    distanceLabel: input.distanceLabel.trim() || `${input.neighborhood.trim()} · Nearby`,
    memberSince: `${input.neighborhood.trim()} · New member`,
    memberSinceIso: nowIso,
    createdAtIso: nowIso,
    status: input.status,
    statusLabel: input.statusLabel.trim() || (input.freeToday ? 'Free today' : 'Available'),
    freeToday: input.freeToday,
    cardBio: input.cardBio.trim(),
    fullBio: input.fullBio.trim() || input.cardBio.trim(),
    tags: input.tags,
    detailInterests: input.detailInterests,
    topics: input.topics,
    nextTime: input.nextTime.trim(),
    nextTimeIso: input.nextTimeIso || nowIso,
    defaultSpot: input.defaultSpot.trim(),
    openTimes: input.openTimes,
    favoriteSpots: input.favoriteSpots,
    isOwnPost: false,
    contactEmail: input.contactEmail?.trim() || undefined,
    contactPhone: input.contactPhone?.trim() || undefined,
  };

  const nextStored = [created, ...readStoredNeighbors().filter((n) => n.id !== id)];
  writeStoredNeighbors(nextStored);
  const deleted = getDeletedNeighborIds();
  if (deleted.includes(id)) {
    writeDeletedNeighborIds(deleted.filter((d) => d !== id));
  }
  setUpdatedTimestamp(`updated:neighbor:${id}`, nowIso);
  recordLocalAudit('create', 'neighbors', id, { name: created.name, neighborhood: created.neighborhood });
  emitLocalDataChanged();
  return toAdminNeighbor(created, getLocalMetaMap());
}

export function previewUpdateNeighbor(id: string, input: AdminNeighborFormInput): AdminNeighbor {
  const existing = getNeighbors().find((n) => n.id === id);
  if (!existing) throw new Error('Neighbor not found.');
  const nowIso = new Date().toISOString();
  const updated: Neighbor = {
    ...existing,
    name: input.name.trim(),
    initials: input.initials?.trim() || existing.initials,
    avatarUrl: input.avatarUrl?.trim() || undefined,
    neighborhood: input.neighborhood.trim(),
    coords: input.coords,
    distanceLabel: input.distanceLabel.trim(),
    status: input.status,
    statusLabel: input.statusLabel.trim(),
    freeToday: input.freeToday,
    cardBio: input.cardBio.trim(),
    fullBio: input.fullBio.trim() || input.cardBio.trim(),
    tags: input.tags,
    detailInterests: input.detailInterests,
    topics: input.topics,
    nextTime: input.nextTime.trim(),
    nextTimeIso: input.nextTimeIso,
    defaultSpot: input.defaultSpot.trim(),
    openTimes: input.openTimes,
    favoriteSpots: input.favoriteSpots,
    contactEmail: input.contactEmail?.trim() || undefined,
    contactPhone: input.contactPhone?.trim() || undefined,
  };

  const stored = readStoredNeighbors();
  const existsInStored = stored.some((n) => n.id === id);
  const nextStored = existsInStored
    ? stored.map((n) => (n.id === id ? updated : n))
    : [updated, ...stored];
  writeStoredNeighbors(nextStored);
  setUpdatedTimestamp(`updated:neighbor:${id}`, nowIso);
  recordLocalAudit('update', 'neighbors', id, { name: updated.name, status: updated.status });
  emitLocalDataChanged();
  return toAdminNeighbor(updated, getLocalMetaMap());
}

export function previewToggleNeighborStatus(id: string, nextStatus: NeighborStatus): AdminNeighbor {
  const existing = getNeighbors().find((n) => n.id === id);
  if (!existing) throw new Error('Neighbor not found.');
  const nowIso = new Date().toISOString();
  const updated: Neighbor = { ...existing, status: nextStatus };

  const stored = readStoredNeighbors();
  const existsInStored = stored.some((n) => n.id === id);
  const nextStored = existsInStored
    ? stored.map((n) => (n.id === id ? updated : n))
    : [updated, ...stored];
  writeStoredNeighbors(nextStored);
  setUpdatedTimestamp(`updated:neighbor:${id}`, nowIso);
  recordLocalAudit('update', 'neighbors', id, { status: nextStatus });
  emitLocalDataChanged();
  return toAdminNeighbor(updated, getLocalMetaMap());
}

export function previewBulkNeighborStatus(ids: string[], status: NeighborStatus): void {
  const set = new Set(ids);
  const nowIso = new Date().toISOString();
  const allById = new Map(getNeighbors().map((n) => [n.id, n]));
  const stored = readStoredNeighbors();
  const storedMap = new Map(stored.map((n) => [n.id, n]));

  for (const id of ids) {
    const base = storedMap.get(id) ?? allById.get(id);
    if (base) {
      storedMap.set(id, { ...base, status });
      setUpdatedTimestamp(`updated:neighbor:${id}`, nowIso);
    }
  }

  const nextStored = [
    ...Array.from(storedMap.values()).filter((n) => set.has(n.id)),
    ...stored.filter((n) => !set.has(n.id)),
  ];
  writeStoredNeighbors(nextStored);
  recordLocalAudit('bulk_update', 'neighbors', ids.join(','), { status, count: ids.length });
  emitLocalDataChanged();
}

export function previewDeleteNeighbors(ids: string[]): void {
  const set = new Set(ids);
  const seedIds = new Set(getSeedNeighbors().map((n) => n.id));
  const nextStored = readStoredNeighbors().filter((n) => !set.has(n.id));
  writeStoredNeighbors(nextStored);

  const newlyDeletedSeeds = ids.filter((id) => seedIds.has(id));
  if (newlyDeletedSeeds.length > 0) {
    writeDeletedNeighborIds([...getDeletedNeighborIds(), ...newlyDeletedSeeds]);
  }

  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'neighbors', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

// ---------------------------------------------------------------------------
// Open Tables
// ---------------------------------------------------------------------------

export function previewListOpenTables(params: AdminQueryParams): PaginatedResult<AdminOpenTable> {
  const metaMap = getLocalMetaMap();
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getOpenTables()
    .map((t) => toAdminOpenTable(t, metaMap))
    .filter((t) => {
      if (params.status && params.status !== 'all' && t.status !== params.status) return false;
      if (params.category && params.category !== 'all' && t.category !== params.category) return false;
      if (
        params.location &&
        params.location !== 'all' &&
        !t.city.toLowerCase().includes(params.location.trim().toLowerCase())
      ) {
        return false;
      }
      if (!matchesDateRange(t.createdAtIso, params.dateFrom, params.dateTo)) return false;
      if (!q) return true;
      return (
        t.placeName.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.area.toLowerCase().includes(q) ||
        t.hostName.toLowerCase().includes(q)
      );
    });

  const dir = params.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (params.sortBy === 'place_name') return a.placeName.localeCompare(b.placeName) * dir;
    if (params.sortBy === 'city') return a.city.localeCompare(b.city) * dir;
    if (params.sortBy === 'status') return a.status.localeCompare(b.status) * dir;
    if (params.sortBy === 'going_num') return (a.goingNum - b.goingNum) * dir;
    return (new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime()) * dir;
  });

  return paginate(filtered, params);
}

export function previewCreateOpenTable(input: AdminOpenTableFormInput): AdminOpenTable {
  const nowIso = new Date().toISOString();
  const id = input.id?.trim() || generateAdminId('table');
  const created: OpenTable = {
    ...input,
    id,
    createdAtIso: nowIso,
    isOwnTable: false,
    locationAndTime: input.locationAndTime.trim() || `${input.placeName.trim()} • ${input.schedule.trim()}`,
    goingCount: input.goingCount.trim() || `${input.goingNum} going`,
  };
  const nextStored = [created, ...readStoredOpenTables().filter((t) => t.id !== id)];
  writeStoredOpenTables(nextStored);
  const deleted = getDeletedTableIds();
  if (deleted.includes(id)) {
    writeDeletedTableIds(deleted.filter((d) => d !== id));
  }
  setUpdatedTimestamp(`updated:table:${id}`, nowIso);
  recordLocalAudit('create', 'open_tables', id, { placeName: created.placeName, city: created.city });
  emitLocalDataChanged();
  return toAdminOpenTable(created, getLocalMetaMap());
}

export function previewUpdateOpenTable(id: string, input: AdminOpenTableFormInput): AdminOpenTable {
  const existing = getOpenTables().find((t) => t.id === id);
  if (!existing) throw new Error('Open table not found.');
  const nowIso = new Date().toISOString();
  const updated: OpenTable = {
    ...existing,
    ...input,
    id,
    locationAndTime: input.locationAndTime.trim() || `${input.placeName.trim()} • ${input.schedule.trim()}`,
    goingCount: input.goingCount.trim() || `${input.goingNum} going`,
  };

  const stored = readStoredOpenTables();
  const existsInStored = stored.some((t) => t.id === id);
  const nextStored = existsInStored
    ? stored.map((t) => (t.id === id ? updated : t))
    : [updated, ...stored];
  writeStoredOpenTables(nextStored);
  setUpdatedTimestamp(`updated:table:${id}`, nowIso);
  recordLocalAudit('update', 'open_tables', id, { placeName: updated.placeName, status: updated.status });
  emitLocalDataChanged();
  return toAdminOpenTable(updated, getLocalMetaMap());
}

export function previewBulkTableStatus(ids: string[], status: OpenTableStatus): void {
  const set = new Set(ids);
  const nowIso = new Date().toISOString();
  const allById = new Map(getOpenTables().map((t) => [t.id, t]));
  const stored = readStoredOpenTables();
  const storedMap = new Map(stored.map((t) => [t.id, t]));

  for (const id of ids) {
    const base = storedMap.get(id) ?? allById.get(id);
    if (base) {
      storedMap.set(id, { ...base, status });
      setUpdatedTimestamp(`updated:table:${id}`, nowIso);
    }
  }

  const nextStored = [
    ...Array.from(storedMap.values()).filter((t) => set.has(t.id)),
    ...stored.filter((t) => !set.has(t.id)),
  ];
  writeStoredOpenTables(nextStored);
  recordLocalAudit('bulk_update', 'open_tables', ids.join(','), { status, count: ids.length });
  emitLocalDataChanged();
}

export function previewDeleteOpenTables(ids: string[]): void {
  const set = new Set(ids);
  const seedIds = new Set(SEED_OPEN_TABLES.map((t) => t.id));
  const nextStored = readStoredOpenTables().filter((t) => !set.has(t.id));
  writeStoredOpenTables(nextStored);

  const newlyDeletedSeeds = ids.filter((id) => seedIds.has(id));
  if (newlyDeletedSeeds.length > 0) {
    writeDeletedTableIds([...getDeletedTableIds(), ...newlyDeletedSeeds]);
  }

  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'open_tables', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

// ---------------------------------------------------------------------------
// Meetup Requests
// ---------------------------------------------------------------------------

export function previewListRequests(params: AdminQueryParams): PaginatedResult<AdminMeetupRequest> {
  const metaMap = getLocalMetaMap();
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getSentRequests()
    .map((r) => toAdminRequest(r, metaMap))
    .filter((r) => {
      if (params.status && params.status !== 'all' && r.status !== params.status) return false;
      if (!matchesDateRange(r.createdAtIso, params.dateFrom, params.dateTo)) return false;
      if (!q) return true;
      return (
        r.personName.toLowerCase().includes(q) ||
        r.neighborhood.toLowerCase().includes(q) ||
        r.spot.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q)
      );
    });

  const dir = params.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (params.sortBy === 'person_name') return a.personName.localeCompare(b.personName) * dir;
    if (params.sortBy === 'spot') return a.spot.localeCompare(b.spot) * dir;
    if (params.sortBy === 'status') return a.status.localeCompare(b.status) * dir;
    return (new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime()) * dir;
  });

  return paginate(filtered, params);
}

export function previewCreateRequest(input: AdminMeetupRequestFormInput): AdminMeetupRequest {
  const nowIso = new Date().toISOString();
  const id = input.id?.trim() || generateAdminId('req');
  const created: MeetupRequest = {
    ...input,
    id,
    createdAtIso: nowIso,
  };
  writeSentRequests([created, ...getSentRequests().filter((r) => r.id !== id)]);
  setUpdatedTimestamp(`updated:request:${id}`, nowIso);
  recordLocalAudit('create', 'meetup_requests', id, { personName: created.personName, status: created.status });
  emitLocalDataChanged();
  return toAdminRequest(created, getLocalMetaMap());
}

export function previewUpdateRequest(id: string, input: AdminMeetupRequestFormInput): AdminMeetupRequest {
  const requests = getSentRequests();
  const existing = requests.find((r) => r.id === id);
  if (!existing) throw new Error('Meetup request not found.');
  const nowIso = new Date().toISOString();
  const updated: MeetupRequest = {
    ...existing,
    ...input,
    id,
  };
  writeSentRequests(requests.map((r) => (r.id === id ? updated : r)));
  setUpdatedTimestamp(`updated:request:${id}`, nowIso);
  recordLocalAudit('update', 'meetup_requests', id, { status: updated.status });
  emitLocalDataChanged();
  return toAdminRequest(updated, getLocalMetaMap());
}

export function previewBulkRequestStatus(ids: string[], status: MeetupRequestStatus): void {
  const set = new Set(ids);
  const nowIso = new Date().toISOString();
  const next = getSentRequests().map((r) => {
    if (set.has(r.id)) {
      setUpdatedTimestamp(`updated:request:${r.id}`, nowIso);
      return { ...r, status };
    }
    return r;
  });
  writeSentRequests(next);
  recordLocalAudit('bulk_update', 'meetup_requests', ids.join(','), { status, count: ids.length });
  emitLocalDataChanged();
}

export function previewDeleteRequests(ids: string[]): void {
  const set = new Set(ids);
  writeSentRequests(getSentRequests().filter((r) => !set.has(r.id)));
  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'meetup_requests', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

// ---------------------------------------------------------------------------
// RSVPs, Favorites, Blocked Neighbors
// ---------------------------------------------------------------------------

export function previewListRsvps(params: AdminQueryParams): PaginatedResult<AdminTableRsvp> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getLiveRsvps().filter((r) => {
    if (params.status && params.status !== 'all' && r.kind !== params.status) return false;
    if (!q) return true;
    return r.tableId.toLowerCase().includes(q) || r.userId.toLowerCase().includes(q);
  });
  return paginate(filtered, params);
}

export function previewCreateRsvp(input: { tableId: string; kind: RsvpKind; userId?: string }): AdminTableRsvp {
  const tableId = input.tableId.trim();
  const nowIso = new Date().toISOString();
  if (input.kind === 'joined') {
    const current = getJoinedTableIds();
    if (!current.includes(tableId)) {
      writeJoinedTableIds([...current, tableId]);
    }
    setLocalMetaTimestamp(`rsvp:joined:${tableId}`, nowIso);
  } else {
    const current = getWaitlistTableIds();
    if (!current.includes(tableId)) {
      writeWaitlistTableIds([...current, tableId]);
    }
    setLocalMetaTimestamp(`rsvp:waitlist:${tableId}`, nowIso);
  }

  const item: AdminTableRsvp = {
    id: `${input.kind}::${tableId}`,
    userId: input.userId?.trim() || LOCAL_BROWSER_ACTOR,
    tableId,
    kind: input.kind,
    createdAtIso: nowIso,
  };
  recordLocalAudit('create', 'table_rsvps', item.id, { tableId: item.tableId, kind: item.kind });
  emitLocalDataChanged();
  return item;
}

export function previewBulkRsvpKind(ids: string[], kind: RsvpKind): void {
  let joined = getJoinedTableIds();
  let waitlist = getWaitlistTableIds();
  const nowIso = new Date().toISOString();

  for (const id of ids) {
    const [oldKind, ...rest] = id.split('::');
    const tableId = rest.join('::') || id;
    if (oldKind === 'joined') {
      joined = joined.filter((t) => t !== tableId);
      removeLocalMetaTimestamp(`rsvp:joined:${tableId}`);
    } else if (oldKind === 'waitlist') {
      waitlist = waitlist.filter((t) => t !== tableId);
      removeLocalMetaTimestamp(`rsvp:waitlist:${tableId}`);
    }
    if (kind === 'joined') {
      if (!joined.includes(tableId)) joined = [...joined, tableId];
      setLocalMetaTimestamp(`rsvp:joined:${tableId}`, nowIso);
    } else {
      if (!waitlist.includes(tableId)) waitlist = [...waitlist, tableId];
      setLocalMetaTimestamp(`rsvp:waitlist:${tableId}`, nowIso);
    }
  }

  writeJoinedTableIds(joined);
  writeWaitlistTableIds(waitlist);
  recordLocalAudit('bulk_update', 'table_rsvps', ids.join(','), { kind, count: ids.length });
  emitLocalDataChanged();
}

export function previewDeleteRsvps(ids: string[]): void {
  const joinedSet = new Set<string>();
  const waitlistSet = new Set<string>();
  for (const id of ids) {
    const [kind, ...rest] = id.split('::');
    const tableId = rest.join('::') || id;
    if (kind === 'waitlist') {
      waitlistSet.add(tableId);
      removeLocalMetaTimestamp(`rsvp:waitlist:${tableId}`);
    } else {
      joinedSet.add(tableId);
      removeLocalMetaTimestamp(`rsvp:joined:${tableId}`);
    }
  }

  writeJoinedTableIds(getJoinedTableIds().filter((id) => !joinedSet.has(id)));
  writeWaitlistTableIds(getWaitlistTableIds().filter((id) => !waitlistSet.has(id)));
  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'table_rsvps', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

export function previewListFavorites(params: AdminQueryParams): PaginatedResult<AdminFavorite> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getLiveFavorites().filter((f) => {
    if (params.status && params.status !== 'all' && f.targetType !== params.status) return false;
    if (!q) return true;
    return f.targetId.toLowerCase().includes(q) || f.userId.toLowerCase().includes(q);
  });
  return paginate(filtered, params);
}

export function previewCreateFavorite(input: {
  targetType: FavoriteTargetType;
  targetId: string;
  userId?: string;
}): AdminFavorite {
  const targetId = input.targetId.trim();
  const nowIso = new Date().toISOString();
  if (input.targetType === 'person') {
    const current = getFavoritePersonIds();
    if (!current.includes(targetId)) {
      writeFavoritePersonIds([...current, targetId]);
    }
    setLocalMetaTimestamp(`fav:person:${targetId}`, nowIso);
  } else {
    const current = getFavoriteTableIds();
    if (!current.includes(targetId)) {
      writeFavoriteTableIds([...current, targetId]);
    }
    setLocalMetaTimestamp(`fav:table:${targetId}`, nowIso);
  }

  const item: AdminFavorite = {
    id: `${input.targetType}::${targetId}`,
    userId: input.userId?.trim() || LOCAL_BROWSER_ACTOR,
    targetType: input.targetType,
    targetId,
    createdAtIso: nowIso,
  };
  recordLocalAudit('create', 'favorites', item.id, {
    targetType: item.targetType,
    targetId: item.targetId,
  });
  emitLocalDataChanged();
  return item;
}

export function previewDeleteFavorites(ids: string[]): void {
  const personSet = new Set<string>();
  const tableSet = new Set<string>();
  for (const id of ids) {
    const [targetType, ...rest] = id.split('::');
    const targetId = rest.join('::') || id;
    if (targetType === 'person') {
      personSet.add(targetId);
      removeLocalMetaTimestamp(`fav:person:${targetId}`);
    } else {
      tableSet.add(targetId);
      removeLocalMetaTimestamp(`fav:table:${targetId}`);
    }
  }
  writeFavoritePersonIds(getFavoritePersonIds().filter((id) => !personSet.has(id)));
  writeFavoriteTableIds(getFavoriteTableIds().filter((id) => !tableSet.has(id)));
  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'favorites', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

export function previewListBlocked(params: AdminQueryParams): PaginatedResult<AdminBlockedNeighbor> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getLiveBlocked().filter((b) => {
    if (!q) return true;
    return b.personId.toLowerCase().includes(q) || b.userId.toLowerCase().includes(q);
  });
  return paginate(filtered, params);
}

export function previewCreateBlocked(input: { personId: string; userId?: string }): AdminBlockedNeighbor {
  const userId = input.userId?.trim() || LOCAL_BROWSER_ACTOR;
  const personId = input.personId.trim();
  const nowIso = new Date().toISOString();
  const current = getBlockedNeighborIds();
  if (!current.includes(personId)) {
    writeBlockedNeighborIds([...current, personId]);
  }
  setLocalMetaTimestamp(`block:${personId}`, nowIso);

  const item: AdminBlockedNeighbor = {
    id: `${userId}::${personId}`,
    userId,
    personId,
    createdAtIso: nowIso,
  };
  recordLocalAudit('create', 'blocked_neighbors', item.id, { personId });
  emitLocalDataChanged();
  return item;
}

export function previewDeleteBlocked(ids: string[]): void {
  const personIdsToRemove = new Set<string>();
  for (const id of ids) {
    const personId = id.includes('::') ? id.split('::').slice(1).join('::') : id;
    personIdsToRemove.add(personId);
    removeLocalMetaTimestamp(`block:${personId}`);
  }
  writeBlockedNeighborIds(getBlockedNeighborIds().filter((id) => !personIdsToRemove.has(id)));
  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'blocked_neighbors', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

// ---------------------------------------------------------------------------
// Safety Reports
// ---------------------------------------------------------------------------

export function previewListReports(params: AdminQueryParams): PaginatedResult<AdminSafetyReport> {
  const metaMap = getLocalMetaMap();
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = getReports()
    .map((r) => toAdminReport(r, metaMap))
    .filter((r) => {
      if (params.status && params.status !== 'all' && r.status !== params.status) return false;
      if (!q) return true;
      return (
        r.personName.toLowerCase().includes(q) ||
        r.personId.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q)
      );
    });
  return paginate(filtered, params);
}

export function previewCreateReport(input: AdminSafetyReportFormInput): AdminSafetyReport {
  const nowIso = new Date().toISOString();
  const id = input.id?.trim() || generateAdminId('report');
  const created: SafetyReport = {
    ...input,
    id,
    createdAtIso: nowIso,
  };
  writeReports([created, ...getReports().filter((r) => r.id !== id)]);
  setUpdatedTimestamp(`updated:report:${id}`, nowIso);
  recordLocalAudit('create', 'safety_reports', id, { personId: created.personId, reason: created.reason });
  emitLocalDataChanged();
  return toAdminReport(created, getLocalMetaMap());
}

export function previewUpdateReportStatus(
  id: string,
  status: SafetyReportStatus,
  note?: string,
): AdminSafetyReport {
  const reports = getReports();
  const existing = reports.find((r) => r.id === id);
  if (!existing) throw new Error('Safety report not found.');
  const nowIso = new Date().toISOString();
  const updated: SafetyReport = {
    ...existing,
    status,
    note: note !== undefined ? note.trim() : existing.note,
  };
  writeReports(reports.map((r) => (r.id === id ? updated : r)));
  setUpdatedTimestamp(`updated:report:${id}`, nowIso);
  recordLocalAudit('update', 'safety_reports', id, { status });
  emitLocalDataChanged();
  return toAdminReport(updated, getLocalMetaMap());
}

export function previewBulkReportStatus(ids: string[], status: SafetyReportStatus): void {
  const set = new Set(ids);
  const nowIso = new Date().toISOString();
  const next = getReports().map((r) => {
    if (set.has(r.id)) {
      setUpdatedTimestamp(`updated:report:${r.id}`, nowIso);
      return { ...r, status };
    }
    return r;
  });
  writeReports(next);
  recordLocalAudit('bulk_update', 'safety_reports', ids.join(','), { status, count: ids.length });
  emitLocalDataChanged();
}

export function previewDeleteReports(ids: string[]): void {
  const set = new Set(ids);
  writeReports(getReports().filter((r) => !set.has(r.id)));
  recordLocalAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'safety_reports', ids.join(','), {
    count: ids.length,
  });
  emitLocalDataChanged();
}

export function previewFetchNeighborById(personId: string): AdminNeighbor | null {
  const found = getNeighbors().find((n) => n.id === personId);
  return found ? toAdminNeighbor(found, getLocalMetaMap()) : null;
}

// ---------------------------------------------------------------------------
// Users & Roles (Requires Supabase Auth)
// ---------------------------------------------------------------------------

export function previewListUsers(): AdminUserRecord[] {
  return [];
}

export function previewGrantAdmin(_userId: string): void {
  throw new Error('User account management requires a connected Supabase backend.');
}

export function previewRevokeAdmin(_userId: string): void {
  throw new Error('User account management requires a connected Supabase backend.');
}

export function previewEdgeUserAction(
  _action: 'ban' | 'unban' | 'delete' | 'reset_password',
  _targetUserId: string,
  _banDuration?: '24h' | '168h' | '720h' | '876000h',
): { message: string } {
  throw new Error('User account management requires a connected Supabase backend.');
}

// ---------------------------------------------------------------------------
// Media Inventory (Derived Live from Directory + Browser Uploads)
// ---------------------------------------------------------------------------

export function previewListMedia(): AdminMediaFile[] {
  const neighbors = getNeighbors();
  const tables = getOpenTables();
  const requests = getSentRequests();
  const storedUploads = readStoredMediaRecords();

  const urlRefs = new Map<string, string[]>();
  const addRef = (url: string | undefined, label: string) => {
    if (!url || !url.trim()) return;
    const clean = url.split('?')[0].trim();
    const list = urlRefs.get(clean) ?? [];
    list.push(label);
    urlRefs.set(clean, list);
  };

  for (const n of neighbors) {
    addRef(n.avatarUrl, `Neighbor: ${n.name} (${n.id})`);
  }
  for (const t of tables) {
    addRef(t.imageUrl, `Table: ${t.placeName} (${t.id})`);
  }
  for (const r of requests) {
    addRef(r.personAvatarUrl, `Request: ${r.personName} (${r.id})`);
  }

  const byUrl = new Map<string, AdminMediaFile>();
  for (const upload of storedUploads) {
    const clean = upload.publicUrl.split('?')[0].trim();
    const usedBy = urlRefs.get(clean) ?? [];
    byUrl.set(clean, {
      ...upload,
      isOrphaned: usedBy.length === 0,
      usedBy,
    });
  }

  const detectMimeType = (url: string): string => {
    const lower = url.toLowerCase();
    if (lower.startsWith('data:image/webp') || /\.webp(?:[?#]|$)/.test(lower)) return 'image/webp';
    if (lower.startsWith('data:image/png') || /\.png(?:[?#]|$)/.test(lower)) return 'image/png';
    return 'image/jpeg';
  };

  const deriveFolderAndName = (url: string, fallbackFolder: string, fallbackId: string) => {
    const mime = detectMimeType(url);
    const defaultExt = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
    if (url.startsWith('data:')) {
      return { folder: fallbackFolder, name: `${fallbackId}.${defaultExt}`, mimeType: mime };
    }
    const clean = url.split('?')[0].split('#')[0];
    const parts = clean.split('/').filter(Boolean);
    const name = parts[parts.length - 1] || `${fallbackId}.${defaultExt}`;
    return { folder: fallbackFolder, name, mimeType: mime };
  };

  for (const n of neighbors) {
    const url = n.avatarUrl?.trim();
    if (!url) continue;
    const clean = url.split('?')[0].trim();
    if (byUrl.has(clean)) continue;
    const { folder, name, mimeType } = deriveFolderAndName(url, 'avatars', n.id);
    const usedBy = urlRefs.get(clean) ?? [`Neighbor: ${n.name} (${n.id})`];
    byUrl.set(clean, {
      id: `media-neighbor-${n.id}`,
      name,
      path: `${folder}/${name}`,
      folder,
      publicUrl: url,
      sizeBytes: 0,
      mimeType,
      createdAtIso: n.createdAtIso,
      updatedAtIso: n.createdAtIso,
      isOrphaned: usedBy.length === 0,
      usedBy,
    });
  }

  for (const t of tables) {
    const url = t.imageUrl?.trim();
    if (!url) continue;
    const clean = url.split('?')[0].trim();
    if (byUrl.has(clean)) continue;
    const { folder, name, mimeType } = deriveFolderAndName(url, 'tables', t.id);
    const usedBy = urlRefs.get(clean) ?? [`Table: ${t.placeName} (${t.id})`];
    byUrl.set(clean, {
      id: `media-table-${t.id}`,
      name,
      path: `${folder}/${name}`,
      folder,
      publicUrl: url,
      sizeBytes: 0,
      mimeType,
      createdAtIso: t.createdAtIso,
      updatedAtIso: t.createdAtIso,
      isOrphaned: usedBy.length === 0,
      usedBy,
    });
  }

  const files = Array.from(byUrl.values());
  files.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  return files;
}

export async function previewUploadMedia(blob: Blob, folder = 'admin'): Promise<AdminMediaFile> {
  const processedBlob = await ensureWebpImage(blob, 1200);
  const mimeType = processedBlob.type || 'image/jpeg';
  const cleanFolder = folder.replace(/^\/+|\/+$/g, '') || 'admin';
  const name = `${generateAdminId('media')}.${imageExtensionForMime(mimeType)}`;
  const path = `${cleanFolder}/${name}`;
  const nowIso = new Date().toISOString();

  let publicUrl: string;
  try {
    publicUrl = await blobToDataUrl(processedBlob);
  } catch {
    publicUrl = URL.createObjectURL(processedBlob);
  }

  const storedRecord: StoredMediaRecord = {
    id: path,
    name,
    path,
    folder: cleanFolder,
    publicUrl,
    sizeBytes: processedBlob.size,
    mimeType,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  writeStoredMediaRecords([storedRecord, ...readStoredMediaRecords().filter((m) => m.path !== path)]);
  recordLocalAudit('upload_media', 'storage.objects', path, { sizeBytes: processedBlob.size });
  emitLocalDataChanged();

  return {
    ...storedRecord,
    isOrphaned: true,
    usedBy: [],
  };
}

export function previewDeleteMedia(paths: string[]): void {
  const pathSet = new Set(paths);
  const currentMedia = previewListMedia();
  const urlsToClear = new Set(
    currentMedia
      .filter((m) => pathSet.has(m.path))
      .map((m) => m.publicUrl.split('?')[0].trim()),
  );

  // Remove uploaded records
  writeStoredMediaRecords(readStoredMediaRecords().filter((m) => !pathSet.has(m.path)));

  // Also clear matching image references on active neighbors/tables so deletion reflects cleanly
  if (urlsToClear.size > 0) {
    const affectedNeighbors = getNeighbors().filter(
      (n) => n.avatarUrl && urlsToClear.has(n.avatarUrl.split('?')[0].trim()),
    );
    if (affectedNeighbors.length > 0) {
      const stored = readStoredNeighbors();
      const map = new Map(stored.map((n) => [n.id, n]));
      for (const n of affectedNeighbors) {
        map.set(n.id, { ...n, avatarUrl: undefined });
      }
      writeStoredNeighbors(Array.from(map.values()));
    }

    const affectedTables = getOpenTables().filter(
      (t) => t.imageUrl && urlsToClear.has(t.imageUrl.split('?')[0].trim()),
    );
    if (affectedTables.length > 0) {
      const stored = readStoredOpenTables();
      const map = new Map(stored.map((t) => [t.id, t]));
      for (const t of affectedTables) {
        map.set(t.id, { ...t, imageUrl: undefined });
      }
      writeStoredOpenTables(Array.from(map.values()));
    }
  }

  recordLocalAudit(paths.length > 1 ? 'bulk_delete_media' : 'delete_media', 'storage.objects', paths.join(','), {
    count: paths.length,
  });
  emitLocalDataChanged();
}

// ---------------------------------------------------------------------------
// Audit Log
// ---------------------------------------------------------------------------

export function previewListAuditLogs(params: AdminQueryParams): PaginatedResult<AdminAuditLogEntry> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = readAuditLogs().filter((entry) => {
    if (params.status && params.status !== 'all' && entry.action !== params.status) return false;
    if (params.category && params.category !== 'all' && entry.tableName !== params.category) {
      return false;
    }
    if (!matchesDateRange(entry.createdAtIso, params.dateFrom, params.dateTo)) return false;
    if (!q) return true;
    return (
      entry.action.toLowerCase().includes(q) ||
      entry.tableName.toLowerCase().includes(q) ||
      entry.rowId.toLowerCase().includes(q)
    );
  });
  return paginate(filtered, params);
}
