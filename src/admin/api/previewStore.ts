import { IMAGES } from '../../assets/images';
import { getSeedNeighbors, SEED_OPEN_TABLES } from '../../data/neighbors';
import type {
  MeetupRequestStatus,
  NeighborStatus,
  OpenTableStatus,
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
  AdminSafetyReport,
  AdminSafetyReportFormInput,
  AdminTableRsvp,
  AdminUserRecord,
  FavoriteTargetType,
  PaginatedResult,
  RsvpKind,
} from '../types';
import { generateAdminId } from './client';

const PREVIEW_ADMIN_UUID = '00000000-0000-0000-0000-000000000001';

function buildInitialNeighbors(): AdminNeighbor[] {
  return getSeedNeighbors().map((n) => ({
    ...n,
    userId: PREVIEW_ADMIN_UUID,
    updatedAtIso: n.createdAtIso,
  }));
}

function buildInitialTables(): AdminOpenTable[] {
  return SEED_OPEN_TABLES.map((t) => ({
    ...t,
    userId: PREVIEW_ADMIN_UUID,
    updatedAtIso: t.createdAtIso,
  }));
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

const state: {
  neighbors: AdminNeighbor[];
  tables: AdminOpenTable[];
  requests: AdminMeetupRequest[];
  rsvps: AdminTableRsvp[];
  favorites: AdminFavorite[];
  blocked: AdminBlockedNeighbor[];
  reports: AdminSafetyReport[];
  users: AdminUserRecord[];
  media: AdminMediaFile[];
  auditLogs: AdminAuditLogEntry[];
} = {
  neighbors: buildInitialNeighbors(),
  tables: buildInitialTables(),
  requests: [
    {
      id: 'req-preview-1',
      userId: '00000000-0000-0000-0000-000000000002',
      personId: 'wanjiku-kamau',
      personName: 'Wanjiku Kamau',
      personAvatarUrl: IMAGES.neighborWanjiku,
      neighborhood: 'Kilimani',
      spot: 'The Arbor Courtyard',
      slotLabel: 'Today · 3:30 PM',
      slotIso: daysAgoIso(0),
      note: 'Would love to bring my sketchbook and grab a Nyeri pour-over.',
      status: 'pending',
      createdAtIso: daysAgoIso(0),
      updatedAtIso: daysAgoIso(0),
    },
    {
      id: 'req-preview-2',
      userId: '00000000-0000-0000-0000-000000000003',
      personId: 'zawadi-mutua',
      personName: 'Zawadi Mutua',
      personAvatarUrl: IMAGES.neighborZawadi,
      neighborhood: 'Lavington',
      spot: 'Karura Gate A · River Cafe',
      slotLabel: 'Tomorrow · 8:00 AM',
      slotIso: daysAgoIso(1),
      note: 'Joining for the 5km waterfall loop before heading to work.',
      status: 'accepted',
      createdAtIso: daysAgoIso(1),
      updatedAtIso: daysAgoIso(1),
    },
    {
      id: 'req-preview-3',
      userId: '00000000-0000-0000-0000-000000000004',
      personId: 'amina-hassan',
      personName: 'Amina Hassan',
      personAvatarUrl: IMAGES.neighborAmina,
      neighborhood: 'Nyali, Mombasa',
      spot: 'Pavilion Coffee Nyali',
      slotLabel: 'Sat · 10:00 AM',
      slotIso: daysAgoIso(2),
      note: 'Bringing my laptop for two hours of quiet product work and iced dawa.',
      status: 'pending',
      createdAtIso: daysAgoIso(2),
      updatedAtIso: daysAgoIso(2),
    },
  ],
  rsvps: [
    {
      id: 'rsvp-preview-1',
      userId: '00000000-0000-0000-0000-000000000002',
      tableId: 'sketch-nyeri-coffee',
      kind: 'joined',
      createdAtIso: daysAgoIso(1),
    },
    {
      id: 'rsvp-preview-2',
      userId: '00000000-0000-0000-0000-000000000003',
      tableId: 'karura-waterfall-walk',
      kind: 'joined',
      createdAtIso: daysAgoIso(2),
    },
    {
      id: 'rsvp-preview-3',
      userId: '00000000-0000-0000-0000-000000000004',
      tableId: 'k1-flea-bao',
      kind: 'waitlist',
      createdAtIso: daysAgoIso(3),
    },
  ],
  favorites: [
    {
      id: 'fav-preview-1',
      userId: '00000000-0000-0000-0000-000000000002',
      targetType: 'table',
      targetId: 'sketch-nyeri-coffee',
      createdAtIso: daysAgoIso(2),
    },
    {
      id: 'fav-preview-2',
      userId: '00000000-0000-0000-0000-000000000002',
      targetType: 'person',
      targetId: 'wanjiku-kamau',
      createdAtIso: daysAgoIso(4),
    },
  ],
  blocked: [
    {
      id: '00000000-0000-0000-0000-000000000004::kamau-njoroge',
      userId: '00000000-0000-0000-0000-000000000004',
      personId: 'kamau-njoroge',
      createdAtIso: daysAgoIso(5),
    },
  ],
  reports: [
    {
      id: 'report-preview-1',
      userId: '00000000-0000-0000-0000-000000000003',
      personId: 'otieno-ochieng',
      personName: 'Otieno Ochieng',
      reason: 'Changed venue last minute without notice',
      note: 'Moved Bao meetup from Westlands without updating the card slot.',
      status: 'submitted',
      createdAtIso: daysAgoIso(0),
      updatedAtIso: daysAgoIso(0),
    },
    {
      id: 'report-preview-2',
      userId: '00000000-0000-0000-0000-000000000002',
      personId: 'kiprop-tanui',
      personName: 'Kiprop Tanui',
      reason: 'Duplicate meetup card',
      note: 'Verified with host; resolved after cleaning up extra note.',
      status: 'resolved',
      createdAtIso: daysAgoIso(4),
      updatedAtIso: daysAgoIso(3),
    },
  ],
  users: [
    {
      id: PREVIEW_ADMIN_UUID,
      email: 'colorizetech1@gmail.com',
      createdAtIso: daysAgoIso(25),
      lastSignInAtIso: daysAgoIso(0),
      bannedUntilIso: null,
      isAdmin: true,
    },
    {
      id: '00000000-0000-0000-0000-000000000002',
      email: 'wanjiku.kilimani@example.co.ke',
      createdAtIso: daysAgoIso(14),
      lastSignInAtIso: daysAgoIso(1),
      bannedUntilIso: null,
      isAdmin: false,
    },
    {
      id: '00000000-0000-0000-0000-000000000003',
      email: 'zawadi.karura@example.co.ke',
      createdAtIso: daysAgoIso(6),
      lastSignInAtIso: daysAgoIso(0),
      bannedUntilIso: null,
      isAdmin: false,
    },
    {
      id: '00000000-0000-0000-0000-000000000004',
      email: 'amina.nyali@example.co.ke',
      createdAtIso: daysAgoIso(2),
      lastSignInAtIso: daysAgoIso(1),
      bannedUntilIso: null,
      isAdmin: false,
    },
  ],
  media: [
    {
      id: 'media-wanjiku',
      name: 'kenya_neighbor_wanjiku.jpg',
      path: 'avatars/kenya_neighbor_wanjiku.jpg',
      folder: 'avatars',
      publicUrl: IMAGES.neighborWanjiku,
      sizeBytes: 124800,
      mimeType: 'image/jpeg',
      createdAtIso: daysAgoIso(12),
      updatedAtIso: daysAgoIso(12),
      isOrphaned: false,
      usedBy: ['Neighbor: Wanjiku Kamau (wanjiku-kamau)'],
    },
    {
      id: 'media-arbor',
      name: 'place_arbor_kilimani.jpg',
      path: 'tables/place_arbor_kilimani.jpg',
      folder: 'tables',
      publicUrl: IMAGES.placeArborKilimani,
      sizeBytes: 184200,
      mimeType: 'image/jpeg',
      createdAtIso: daysAgoIso(10),
      updatedAtIso: daysAgoIso(10),
      isOrphaned: false,
      usedBy: ['Table: The Arbor Courtyard (sketch-nyeri-coffee)'],
    },
    {
      id: 'media-dunga',
      name: 'place_dunga_kisumu.jpg',
      path: 'tables/place_dunga_kisumu.jpg',
      folder: 'tables',
      publicUrl: IMAGES.placeDungaKisumu,
      sizeBytes: 162400,
      mimeType: 'image/jpeg',
      createdAtIso: daysAgoIso(8),
      updatedAtIso: daysAgoIso(8),
      isOrphaned: false,
      usedBy: ['Table: Dunga Hill Camp (dunga-sunset-jam)'],
    },
    {
      id: 'media-orphan-test',
      name: 'unused_draft_banner.jpg',
      path: 'admin/unused_draft_banner.jpg',
      folder: 'admin',
      publicUrl: IMAGES.kenyaBaoCoffeeTable,
      sizeBytes: 98200,
      mimeType: 'image/jpeg',
      createdAtIso: daysAgoIso(3),
      updatedAtIso: daysAgoIso(3),
      isOrphaned: true,
      usedBy: [],
    },
  ],
  auditLogs: [
    {
      id: 'audit-preview-1',
      adminId: PREVIEW_ADMIN_UUID,
      action: 'grant_admin',
      tableName: 'admins',
      rowId: PREVIEW_ADMIN_UUID,
      details: { email: 'colorizetech1@gmail.com', mode: 'preview' },
      createdAtIso: daysAgoIso(1),
    },
  ],
};

function recordPreviewAudit(action: string, tableName: string, rowId: string, details: Record<string, unknown>) {
  state.auditLogs.unshift({
    id: generateAdminId('audit'),
    adminId: PREVIEW_ADMIN_UUID,
    action,
    tableName,
    rowId,
    details,
    createdAtIso: new Date().toISOString(),
  });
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

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export function previewDashboardStats(): AdminDashboardStats {
  return {
    neighborsTotal: state.neighbors.length,
    neighborsActive: state.neighbors.filter((n) => n.status === 'active').length,
    neighborsPaused: state.neighbors.filter((n) => n.status === 'paused').length,
    openTablesTotal: state.tables.length,
    openTablesOpen: state.tables.filter((t) => t.status === 'open').length,
    openTablesFull: state.tables.filter((t) => t.status === 'full').length,
    openTablesCancelled: state.tables.filter((t) => t.status === 'cancelled').length,
    meetupRequestsTotal: state.requests.length,
    meetupRequestsPending: state.requests.filter((r) => r.status === 'pending').length,
    tableRsvpsTotal: state.rsvps.length,
    favoritesTotal: state.favorites.length,
    blockedNeighborsTotal: state.blocked.length,
    safetyReportsTotal: state.reports.length,
    safetyReportsUnresolved: state.reports.filter((r) => r.status !== 'resolved').length,
    usersTotal: state.users.length,
    signupsThisWeek: state.users.filter(
      (u) => new Date(u.createdAtIso).getTime() >= Date.now() - 7 * 86400_000,
    ).length,
  };
}

export function previewSignupsLast30Days(): AdminDailySignup[] {
  const res: AdminDailySignup[] = [];
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    const actual = state.users.filter((u) => u.createdAtIso.slice(0, 10) === dateKey).length;
    const baseline = i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
    res.push({
      signupDate: dateKey,
      signupCount: actual + baseline,
    });
  }
  return res;
}

export function previewLatestActivity(): AdminActivityItem[] {
  const items: AdminActivityItem[] = [
    ...state.auditLogs.slice(0, 6).map((a) => ({
      id: `audit-${a.id}`,
      kind: 'audit' as const,
      title: `Admin ${a.action.replace(/_/g, ' ')} on ${a.tableName}`,
      subtitle: `Row ${a.rowId}`,
      createdAtIso: a.createdAtIso,
      href: '/admin/audit-log',
    })),
    ...state.reports.slice(0, 4).map((r) => ({
      id: `report-${r.id}`,
      kind: 'report' as const,
      title: `Safety report (${r.status}): ${r.personName}`,
      subtitle: r.reason,
      createdAtIso: r.createdAtIso,
      href: '/admin/reports',
    })),
    ...state.requests.slice(0, 4).map((req) => ({
      id: `request-${req.id}`,
      kind: 'request' as const,
      title: `Meetup request (${req.status}) to ${req.personName}`,
      subtitle: `${req.spot} · ${req.neighborhood}`,
      createdAtIso: req.createdAtIso,
      href: '/admin/requests',
    })),
  ];
  items.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  return items.slice(0, 12);
}

export function previewPendingReports(): AdminSafetyReport[] {
  return state.reports.filter((r) => r.status !== 'resolved').slice(0, 6);
}

// ---------------------------------------------------------------------------
// Neighbors
// ---------------------------------------------------------------------------

export function previewListNeighbors(params: AdminQueryParams): PaginatedResult<AdminNeighbor> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.neighbors.filter((n) => {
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

export function previewCreateNeighbor(input: AdminNeighborFormInput): AdminNeighbor {
  const nowIso = new Date().toISOString();
  const id = input.id?.trim() || generateAdminId('neighbor');
  const created: AdminNeighbor = {
    id,
    userId: PREVIEW_ADMIN_UUID,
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
    updatedAtIso: nowIso,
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
  state.neighbors.unshift(created);
  recordPreviewAudit('create', 'neighbors', id, { name: created.name, neighborhood: created.neighborhood });
  return created;
}

export function previewUpdateNeighbor(id: string, input: AdminNeighborFormInput): AdminNeighbor {
  const idx = state.neighbors.findIndex((n) => n.id === id);
  if (idx === -1) throw new Error('Neighbor not found.');
  const updated: AdminNeighbor = {
    ...state.neighbors[idx],
    name: input.name.trim(),
    initials: input.initials?.trim() || state.neighbors[idx].initials,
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
    updatedAtIso: new Date().toISOString(),
  };
  state.neighbors[idx] = updated;
  recordPreviewAudit('update', 'neighbors', id, { name: updated.name, status: updated.status });
  return updated;
}

export function previewToggleNeighborStatus(id: string, nextStatus: NeighborStatus): AdminNeighbor {
  const idx = state.neighbors.findIndex((n) => n.id === id);
  if (idx === -1) throw new Error('Neighbor not found.');
  state.neighbors[idx] = {
    ...state.neighbors[idx],
    status: nextStatus,
    updatedAtIso: new Date().toISOString(),
  };
  recordPreviewAudit('update', 'neighbors', id, { status: nextStatus });
  return state.neighbors[idx];
}

export function previewBulkNeighborStatus(ids: string[], status: NeighborStatus): void {
  const set = new Set(ids);
  const now = new Date().toISOString();
  state.neighbors = state.neighbors.map((n) => (set.has(n.id) ? { ...n, status, updatedAtIso: now } : n));
  recordPreviewAudit('bulk_update', 'neighbors', ids.join(','), { status, count: ids.length });
}

export function previewDeleteNeighbors(ids: string[]): void {
  const set = new Set(ids);
  state.neighbors = state.neighbors.filter((n) => !set.has(n.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'neighbors', ids.join(','), {
    count: ids.length,
  });
}

// ---------------------------------------------------------------------------
// Open Tables
// ---------------------------------------------------------------------------

export function previewListOpenTables(params: AdminQueryParams): PaginatedResult<AdminOpenTable> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.tables.filter((t) => {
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
  const created: AdminOpenTable = {
    ...input,
    id,
    userId: PREVIEW_ADMIN_UUID,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    isOwnTable: false,
    locationAndTime: input.locationAndTime.trim() || `${input.placeName.trim()} • ${input.schedule.trim()}`,
    goingCount: input.goingCount.trim() || `${input.goingNum} going`,
  };
  state.tables.unshift(created);
  recordPreviewAudit('create', 'open_tables', id, { placeName: created.placeName, city: created.city });
  return created;
}

export function previewUpdateOpenTable(id: string, input: AdminOpenTableFormInput): AdminOpenTable {
  const idx = state.tables.findIndex((t) => t.id === id);
  if (idx === -1) throw new Error('Open table not found.');
  const updated: AdminOpenTable = {
    ...state.tables[idx],
    ...input,
    id,
    locationAndTime: input.locationAndTime.trim() || `${input.placeName.trim()} • ${input.schedule.trim()}`,
    goingCount: input.goingCount.trim() || `${input.goingNum} going`,
    updatedAtIso: new Date().toISOString(),
  };
  state.tables[idx] = updated;
  recordPreviewAudit('update', 'open_tables', id, { placeName: updated.placeName, status: updated.status });
  return updated;
}

export function previewBulkTableStatus(ids: string[], status: OpenTableStatus): void {
  const set = new Set(ids);
  const now = new Date().toISOString();
  state.tables = state.tables.map((t) => (set.has(t.id) ? { ...t, status, updatedAtIso: now } : t));
  recordPreviewAudit('bulk_update', 'open_tables', ids.join(','), { status, count: ids.length });
}

export function previewDeleteOpenTables(ids: string[]): void {
  const set = new Set(ids);
  state.tables = state.tables.filter((t) => !set.has(t.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'open_tables', ids.join(','), {
    count: ids.length,
  });
}

// ---------------------------------------------------------------------------
// Meetup Requests
// ---------------------------------------------------------------------------

export function previewListRequests(params: AdminQueryParams): PaginatedResult<AdminMeetupRequest> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.requests.filter((r) => {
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
  const created: AdminMeetupRequest = {
    ...input,
    id,
    userId: PREVIEW_ADMIN_UUID,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
  state.requests.unshift(created);
  recordPreviewAudit('create', 'meetup_requests', id, { personName: created.personName, status: created.status });
  return created;
}

export function previewUpdateRequest(id: string, input: AdminMeetupRequestFormInput): AdminMeetupRequest {
  const idx = state.requests.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Meetup request not found.');
  const updated: AdminMeetupRequest = {
    ...state.requests[idx],
    ...input,
    id,
    updatedAtIso: new Date().toISOString(),
  };
  state.requests[idx] = updated;
  recordPreviewAudit('update', 'meetup_requests', id, { status: updated.status });
  return updated;
}

export function previewBulkRequestStatus(ids: string[], status: MeetupRequestStatus): void {
  const set = new Set(ids);
  const now = new Date().toISOString();
  state.requests = state.requests.map((r) => (set.has(r.id) ? { ...r, status, updatedAtIso: now } : r));
  recordPreviewAudit('bulk_update', 'meetup_requests', ids.join(','), { status, count: ids.length });
}

export function previewDeleteRequests(ids: string[]): void {
  const set = new Set(ids);
  state.requests = state.requests.filter((r) => !set.has(r.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'meetup_requests', ids.join(','), {
    count: ids.length,
  });
}

// ---------------------------------------------------------------------------
// RSVPs, Favorites, Blocked Neighbors
// ---------------------------------------------------------------------------

export function previewListRsvps(params: AdminQueryParams): PaginatedResult<AdminTableRsvp> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.rsvps.filter((r) => {
    if (params.status && params.status !== 'all' && r.kind !== params.status) return false;
    if (!q) return true;
    return r.tableId.toLowerCase().includes(q) || r.userId.toLowerCase().includes(q);
  });
  return paginate(filtered, params);
}

export function previewCreateRsvp(input: { tableId: string; kind: RsvpKind; userId?: string }): AdminTableRsvp {
  const item: AdminTableRsvp = {
    id: generateAdminId('rsvp'),
    userId: input.userId?.trim() || PREVIEW_ADMIN_UUID,
    tableId: input.tableId.trim(),
    kind: input.kind,
    createdAtIso: new Date().toISOString(),
  };
  state.rsvps.unshift(item);
  recordPreviewAudit('create', 'table_rsvps', item.id, { tableId: item.tableId, kind: item.kind });
  return item;
}

export function previewBulkRsvpKind(ids: string[], kind: RsvpKind): void {
  const set = new Set(ids);
  state.rsvps = state.rsvps.map((r) => (set.has(r.id) ? { ...r, kind } : r));
  recordPreviewAudit('bulk_update', 'table_rsvps', ids.join(','), { kind, count: ids.length });
}

export function previewDeleteRsvps(ids: string[]): void {
  const set = new Set(ids);
  state.rsvps = state.rsvps.filter((r) => !set.has(r.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'table_rsvps', ids.join(','), {
    count: ids.length,
  });
}

export function previewListFavorites(params: AdminQueryParams): PaginatedResult<AdminFavorite> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.favorites.filter((f) => {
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
  const item: AdminFavorite = {
    id: generateAdminId('fav'),
    userId: input.userId?.trim() || PREVIEW_ADMIN_UUID,
    targetType: input.targetType,
    targetId: input.targetId.trim(),
    createdAtIso: new Date().toISOString(),
  };
  state.favorites.unshift(item);
  recordPreviewAudit('create', 'favorites', item.id, {
    targetType: item.targetType,
    targetId: item.targetId,
  });
  return item;
}

export function previewDeleteFavorites(ids: string[]): void {
  const set = new Set(ids);
  state.favorites = state.favorites.filter((f) => !set.has(f.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'favorites', ids.join(','), {
    count: ids.length,
  });
}

export function previewListBlocked(params: AdminQueryParams): PaginatedResult<AdminBlockedNeighbor> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.blocked.filter((b) => {
    if (!q) return true;
    return b.personId.toLowerCase().includes(q) || b.userId.toLowerCase().includes(q);
  });
  return paginate(filtered, params);
}

export function previewCreateBlocked(input: { personId: string; userId?: string }): AdminBlockedNeighbor {
  const userId = input.userId?.trim() || PREVIEW_ADMIN_UUID;
  const personId = input.personId.trim();
  const item: AdminBlockedNeighbor = {
    id: `${userId}::${personId}`,
    userId,
    personId,
    createdAtIso: new Date().toISOString(),
  };
  state.blocked.unshift(item);
  recordPreviewAudit('create', 'blocked_neighbors', item.id, { personId });
  return item;
}

export function previewDeleteBlocked(ids: string[]): void {
  const set = new Set(ids);
  state.blocked = state.blocked.filter((b) => !set.has(b.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'blocked_neighbors', ids.join(','), {
    count: ids.length,
  });
}

// ---------------------------------------------------------------------------
// Safety Reports
// ---------------------------------------------------------------------------

export function previewListReports(params: AdminQueryParams): PaginatedResult<AdminSafetyReport> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.reports.filter((r) => {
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
  const created: AdminSafetyReport = {
    ...input,
    id,
    userId: PREVIEW_ADMIN_UUID,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
  state.reports.unshift(created);
  recordPreviewAudit('create', 'safety_reports', id, { personId: created.personId, reason: created.reason });
  return created;
}

export function previewUpdateReportStatus(
  id: string,
  status: SafetyReportStatus,
  note?: string,
): AdminSafetyReport {
  const idx = state.reports.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Safety report not found.');
  state.reports[idx] = {
    ...state.reports[idx],
    status,
    note: note !== undefined ? note.trim() : state.reports[idx].note,
    updatedAtIso: new Date().toISOString(),
  };
  recordPreviewAudit('update', 'safety_reports', id, { status });
  return state.reports[idx];
}

export function previewBulkReportStatus(ids: string[], status: SafetyReportStatus): void {
  const set = new Set(ids);
  const now = new Date().toISOString();
  state.reports = state.reports.map((r) => (set.has(r.id) ? { ...r, status, updatedAtIso: now } : r));
  recordPreviewAudit('bulk_update', 'safety_reports', ids.join(','), { status, count: ids.length });
}

export function previewDeleteReports(ids: string[]): void {
  const set = new Set(ids);
  state.reports = state.reports.filter((r) => !set.has(r.id));
  recordPreviewAudit(ids.length > 1 ? 'bulk_delete' : 'delete', 'safety_reports', ids.join(','), {
    count: ids.length,
  });
}

export function previewFetchNeighborById(personId: string): AdminNeighbor | null {
  return state.neighbors.find((n) => n.id === personId) ?? null;
}

// ---------------------------------------------------------------------------
// Users & Roles
// ---------------------------------------------------------------------------

export function previewListUsers(): AdminUserRecord[] {
  return [...state.users];
}

export function previewGrantAdmin(userId: string): void {
  state.users = state.users.map((u) => (u.id === userId ? { ...u, isAdmin: true } : u));
  recordPreviewAudit('grant_admin', 'admins', userId, { targetUserId: userId });
}

export function previewRevokeAdmin(userId: string): void {
  if (userId === PREVIEW_ADMIN_UUID) {
    throw new Error('You cannot revoke your own admin role.');
  }
  state.users = state.users.map((u) => (u.id === userId ? { ...u, isAdmin: false } : u));
  recordPreviewAudit('revoke_admin', 'admins', userId, { targetUserId: userId });
}

export function previewEdgeUserAction(
  action: 'ban' | 'unban' | 'delete' | 'reset_password',
  targetUserId: string,
  banDuration?: '24h' | '168h' | '720h' | '876000h',
): { message: string } {
  if ((action === 'ban' || action === 'delete') && targetUserId === PREVIEW_ADMIN_UUID) {
    throw new Error(`You cannot ${action} your own account.`);
  }
  if (action === 'ban') {
    const hours = banDuration === '24h' ? 24 : banDuration === '168h' ? 168 : banDuration === '720h' ? 720 : 876000;
    const until = new Date(Date.now() + hours * 3600_000).toISOString();
    state.users = state.users.map((u) => (u.id === targetUserId ? { ...u, bannedUntilIso: until } : u));
    recordPreviewAudit('ban_user', 'auth.users', targetUserId, { banDuration: banDuration ?? '168h' });
    return { message: `Preview: user banned for ${banDuration ?? '168h'}.` };
  }
  if (action === 'unban') {
    state.users = state.users.map((u) => (u.id === targetUserId ? { ...u, bannedUntilIso: null } : u));
    recordPreviewAudit('unban_user', 'auth.users', targetUserId, {});
    return { message: 'Preview: user unbanned.' };
  }
  if (action === 'delete') {
    state.users = state.users.filter((u) => u.id !== targetUserId);
    recordPreviewAudit('delete_user', 'auth.users', targetUserId, {});
    return { message: 'Preview: user removed.' };
  }
  recordPreviewAudit('reset_password', 'auth.users', targetUserId, {});
  return { message: 'Preview: password recovery simulation logged.' };
}

// ---------------------------------------------------------------------------
// Media Bucket
// ---------------------------------------------------------------------------

export function previewListMedia(): AdminMediaFile[] {
  return [...state.media];
}

export function previewUploadMedia(blob: Blob, folder = 'admin'): AdminMediaFile {
  const objectUrl = URL.createObjectURL(blob);
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const name = `${generateAdminId('media')}.${ext}`;
  const path = `${folder}/${name}`;
  const nowIso = new Date().toISOString();
  const entry: AdminMediaFile = {
    id: path,
    name,
    path,
    folder,
    publicUrl: objectUrl,
    sizeBytes: blob.size,
    mimeType: blob.type || 'image/jpeg',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    isOrphaned: true,
    usedBy: [],
  };
  state.media.unshift(entry);
  recordPreviewAudit('upload_media', 'storage.objects', path, { sizeBytes: blob.size });
  return entry;
}

export function previewDeleteMedia(paths: string[]): void {
  const set = new Set(paths);
  state.media = state.media.filter((m) => !set.has(m.path));
  recordPreviewAudit(paths.length > 1 ? 'bulk_delete_media' : 'delete_media', 'storage.objects', paths.join(','), {
    count: paths.length,
  });
}

// ---------------------------------------------------------------------------
// Audit Log
// ---------------------------------------------------------------------------

export function previewListAuditLogs(params: AdminQueryParams): PaginatedResult<AdminAuditLogEntry> {
  const q = params.search?.trim().toLowerCase() ?? '';
  const filtered = state.auditLogs.filter((entry) => {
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
