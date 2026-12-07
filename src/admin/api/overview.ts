import {
  mapDbRowToAdminAuditLog,
  mapDbRowToAdminMeetupRequest,
  mapDbRowToAdminSafetyReport,
} from '../mappers';
import type {
  AdminActivityItem,
  AdminDailySignup,
  AdminDashboardInsights,
  AdminDashboardStats,
  AdminRetentionMetrics,
  AdminSafetyReport,
  DbAdminAuditLogRow,
  DbFavoriteRow,
  DbMeetupRequestRow,
  DbNeighborRow,
  DbOpenTableRow,
  DbSafetyReportRow,
  DbTableRsvpRow,
} from '../types';
import { supabase } from '../../supabaseClient';
import {
  assertAdminPreviewAllowed,
  formatSupabaseError,
  requireAdminOrThrow,
} from './client';
import {
  previewDashboardInsights,
  previewDashboardStats,
  previewLatestActivity,
  previewPendingReports,
  previewRetentionMetrics,
  previewSignupsLast30Days,
} from './previewStore';

interface RawStatsJson {
  neighbors_total?: number;
  neighbors_active?: number;
  neighbors_paused?: number;
  open_tables_total?: number;
  open_tables_open?: number;
  open_tables_full?: number;
  open_tables_cancelled?: number;
  meetup_requests_total?: number;
  meetup_requests_pending?: number;
  table_rsvps_total?: number;
  favorites_total?: number;
  blocked_neighbors_total?: number;
  safety_reports_total?: number;
  safety_reports_unresolved?: number;
  users_total?: number;
  signups_this_week?: number;
}

export async function fetchDashboardStats(): Promise<AdminDashboardStats> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewDashboardStats();
  }
  const client = await requireAdminOrThrow();
  const [rpcRes, neighborsRes, requestsRes, rsvpsRes, favsRes, tablesFeeRes] = await Promise.all([
    client.rpc('admin_dashboard_stats'),
    client.from('neighbors').select('id').eq('status', 'active').eq('free_today', true),
    client.from('meetup_requests').select('id').eq('status', 'accepted'),
    client.from('table_rsvps').select('table_id, kind'),
    client.from('favorites').select('target_type, target_id'),
    client.from('open_tables').select('id, entry_fee_kes'),
  ]);

  if (rpcRes.error) {
    throw new Error(formatSupabaseError(rpcRes.error, 'Failed to load dashboard stats.'));
  }

  const raw = (rpcRes.data ?? {}) as RawStatsJson;
  const rsvpRows = (rsvpsRes.data ?? []) as Array<{ table_id: string; kind: string }>;
  const favRows = (favsRes.data ?? []) as Array<{ target_type: string; target_id: string }>;
  const tableFeeRows = (tablesFeeRes.data ?? []) as Array<{ id: string; entry_fee_kes: number | null }>;

  const rsvpsJoined = rsvpRows.filter((r) => r.kind === 'joined').length;
  const rsvpsWaitlist = rsvpRows.filter((r) => r.kind === 'waitlist').length;
  const favoritesPeople = favRows.filter((f) => f.target_type === 'person').length;
  const favoritesTables = favRows.filter((f) => f.target_type === 'table').length;

  const selectedTableIds = new Set<string>([
    ...rsvpRows.map((r) => r.table_id),
    ...favRows.filter((f) => f.target_type === 'table').map((f) => f.target_id),
  ]);
  const estimatedSelectionFeesKes = tableFeeRows.reduce((sum, table) => {
    if (selectedTableIds.has(table.id) && table.entry_fee_kes && table.entry_fee_kes > 0) {
      return sum + table.entry_fee_kes;
    }
    return sum;
  }, 0);

  return {
    neighborsTotal: Number(raw.neighbors_total ?? 0),
    neighborsActive: Number(raw.neighbors_active ?? 0),
    neighborsPaused: Number(raw.neighbors_paused ?? 0),
    neighborsFreeToday: (neighborsRes.data ?? []).length,
    openTablesTotal: Number(raw.open_tables_total ?? 0),
    openTablesOpen: Number(raw.open_tables_open ?? 0),
    openTablesFull: Number(raw.open_tables_full ?? 0),
    openTablesCancelled: Number(raw.open_tables_cancelled ?? 0),
    meetupRequestsTotal: Number(raw.meetup_requests_total ?? 0),
    meetupRequestsPending: Number(raw.meetup_requests_pending ?? 0),
    meetupRequestsAccepted: (requestsRes.data ?? []).length,
    tableRsvpsTotal: Number(raw.table_rsvps_total ?? rsvpRows.length),
    rsvpsJoined,
    rsvpsWaitlist,
    favoritesTotal: Number(raw.favorites_total ?? favRows.length),
    favoritesPeople,
    favoritesTables,
    blockedNeighborsTotal: Number(raw.blocked_neighbors_total ?? 0),
    safetyReportsTotal: Number(raw.safety_reports_total ?? 0),
    safetyReportsUnresolved: Number(raw.safety_reports_unresolved ?? 0),
    usersTotal: Number(raw.users_total ?? 0),
    signupsThisWeek: Number(raw.signups_this_week ?? 0),
    estimatedSelectionFeesKes,
  };
}

export async function fetchDashboardInsights(): Promise<AdminDashboardInsights> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewDashboardInsights();
  }
  const client = await requireAdminOrThrow();

  const [neighborsRes, tablesRes, rsvpsRes, favsRes, requestsRes, reportsRes] = await Promise.all([
    client.from('neighbors').select('id, status, topics, created_at'),
    client.from('open_tables').select('id, place_name, city, category, going_num, entry_fee_kes, status, created_at'),
    client.from('table_rsvps').select('table_id, created_at'),
    client.from('favorites').select('target_type, target_id, created_at'),
    client.from('meetup_requests').select('created_at'),
    client.from('safety_reports').select('created_at'),
  ]);

  if (neighborsRes.error) {
    throw new Error(formatSupabaseError(neighborsRes.error, 'Failed to load neighbor insights.'));
  }
  if (tablesRes.error) {
    throw new Error(formatSupabaseError(tablesRes.error, 'Failed to load open table insights.'));
  }

  const neighborRows = (neighborsRes.data ?? []) as Array<
    Pick<DbNeighborRow, 'id' | 'status' | 'topics' | 'created_at'>
  >;
  const tableRows = (tablesRes.data ?? []) as Array<
    Pick<DbOpenTableRow, 'id' | 'place_name' | 'city' | 'category' | 'going_num' | 'entry_fee_kes' | 'status' | 'created_at'>
  >;
  const rsvpRows = (rsvpsRes.data ?? []) as Array<Pick<DbTableRsvpRow, 'table_id' | 'created_at'>>;
  const favRows = (favsRes.data ?? []) as Array<Pick<DbFavoriteRow, 'target_type' | 'target_id' | 'created_at'>>;
  const reqRows = (requestsRes.data ?? []) as Array<{ created_at: string }>;
  const repRows = (reportsRes.data ?? []) as Array<{ created_at: string }>;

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
    count: neighborRows.filter(
      (n) => n.status === 'active' && Array.isArray(n.topics) && n.topics.includes(def.topic),
    ).length,
  }));

  const categoryMap = new Map<string, number>();
  const cityMap = new Map<string, number>();
  for (const t of tableRows) {
    categoryMap.set(t.category, (categoryMap.get(t.category) ?? 0) + 1);
    cityMap.set(t.city, (cityMap.get(t.city) ?? 0) + 1);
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
    if (dayCounts.has(key)) dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
  };

  neighborRows.forEach((n) => bumpDate(n.created_at));
  tableRows.forEach((t) => bumpDate(t.created_at));
  rsvpRows.forEach((r) => bumpDate(r.created_at));
  favRows.forEach((f) => bumpDate(f.created_at));
  reqRows.forEach((r) => bumpDate(r.created_at));
  repRows.forEach((r) => bumpDate(r.created_at));

  const activityLast30Days: AdminDailySignup[] = Array.from(dayCounts.entries()).map(
    ([signupDate, signupCount]) => ({ signupDate, signupCount }),
  );

  const rsvpCountByTable = new Map<string, number>();
  for (const r of rsvpRows) {
    rsvpCountByTable.set(r.table_id, (rsvpCountByTable.get(r.table_id) ?? 0) + 1);
  }
  const favCountByTable = new Map<string, number>();
  for (const f of favRows) {
    if (f.target_type === 'table') {
      favCountByTable.set(f.target_id, (favCountByTable.get(f.target_id) ?? 0) + 1);
    }
  }

  const popularTables = tableRows
    .filter((t) => t.status !== 'cancelled')
    .map((table) => ({
      id: table.id,
      placeName: table.place_name,
      city: table.city,
      goingNum: table.going_num,
      rsvpCount: rsvpCountByTable.get(table.id) ?? 0,
      favoriteCount: favCountByTable.get(table.id) ?? 0,
      entryFeeKes: table.entry_fee_kes ?? 0,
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

export async function fetchSignupsLast30Days(): Promise<AdminDailySignup[]> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewSignupsLast30Days();
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client.rpc('admin_signups_last_30_days');
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load signups chart data.'));
  }
  const rows = Array.isArray(data)
    ? (data as Array<{ signup_date: string; signup_count: number }>)
    : [];
  return rows.map((row) => ({
    signupDate: String(row.signup_date),
    signupCount: Number(row.signup_count ?? 0),
  }));
}

export async function fetchLatestActivity(): Promise<AdminActivityItem[]> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewLatestActivity();
  }
  const client = await requireAdminOrThrow();
  const [auditRes, reportRes, requestRes, rsvpRes, favRes] = await Promise.all([
    client
      .from('admin_audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(6),
    client
      .from('safety_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5),
    client
      .from('meetup_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5),
    client
      .from('table_rsvps')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(4),
    client
      .from('favorites')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(4),
  ]);

  if (auditRes.error) {
    throw new Error(formatSupabaseError(auditRes.error, 'Failed to load recent audit activity.'));
  }
  if (reportRes.error) {
    throw new Error(formatSupabaseError(reportRes.error, 'Failed to load recent reports.'));
  }
  if (requestRes.error) {
    throw new Error(formatSupabaseError(requestRes.error, 'Failed to load recent meetup requests.'));
  }

  const items: AdminActivityItem[] = [];

  for (const row of (auditRes.data ?? []) as DbAdminAuditLogRow[]) {
    const entry = mapDbRowToAdminAuditLog(row);
    items.push({
      id: `audit-${entry.id}`,
      kind: 'audit',
      title: `Admin ${entry.action.replace(/_/g, ' ')} on ${entry.tableName}`,
      subtitle: `Row ${entry.rowId}`,
      createdAtIso: entry.createdAtIso,
      href: '/admin/audit-log',
    });
  }

  for (const row of (reportRes.data ?? []) as DbSafetyReportRow[]) {
    const report = mapDbRowToAdminSafetyReport(row);
    items.push({
      id: `report-${report.id}`,
      kind: 'report',
      title: `Safety report (${report.status}): ${report.personName}`,
      subtitle: report.reason,
      createdAtIso: report.createdAtIso,
      href: '/admin/reports',
    });
  }

  for (const row of (requestRes.data ?? []) as DbMeetupRequestRow[]) {
    const req = mapDbRowToAdminMeetupRequest(row);
    items.push({
      id: `request-${req.id}`,
      kind: 'request',
      title: `Meetup request (${req.status}) to ${req.personName}`,
      subtitle: `${req.spot} · ${req.neighborhood}`,
      createdAtIso: req.createdAtIso,
      href: '/admin/requests',
    });
  }

  for (const row of (rsvpRes.data ?? []) as DbTableRsvpRow[]) {
    items.push({
      id: `rsvp-${row.id}`,
      kind: 'rsvp',
      title: `${row.kind === 'joined' ? 'Seat saved' : 'Waitlisted'}: ${row.table_id}`,
      subtitle: `Table RSVP`,
      createdAtIso: row.created_at,
      href: '/admin/rsvps',
    });
  }

  for (const row of (favRes.data ?? []) as DbFavoriteRow[]) {
    items.push({
      id: `fav-${row.id}`,
      kind: 'favorite',
      title: `Liked ${row.target_type}: ${row.target_id}`,
      subtitle: `Saved to user meetup bag`,
      createdAtIso: row.created_at,
      href: '/admin/rsvps',
    });
  }

  items.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  return items.slice(0, 12);
}

export async function fetchPendingReportsPreview(): Promise<AdminSafetyReport[]> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewPendingReports();
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client
    .from('safety_reports')
    .select('*')
    .in('status', ['submitted', 'reviewed'])
    .order('created_at', { ascending: false })
    .limit(6);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load unresolved safety reports.'));
  }
  return ((data ?? []) as DbSafetyReportRow[]).map(mapDbRowToAdminSafetyReport);
}

interface RawRetentionJson {
  d7_eligible_users?: number;
  d7_returned_users?: number;
  d7_retention_pct?: number;
  d30_eligible_users?: number;
  d30_returned_users?: number;
  d30_retention_pct?: number;
  waitlist_total_count?: number;
  waitlist_promoted_count?: number;
  waitlist_active_holds_count?: number;
  notifications_total?: number;
  notifications_unread?: number;
  follows_total?: number;
  unique_followers?: number;
}

export async function fetchRetentionMetrics(): Promise<AdminRetentionMetrics> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewRetentionMetrics();
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client.rpc('admin_retention_metrics');
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load retention metrics.'));
  }
  const raw = (data ?? {}) as RawRetentionJson;
  return {
    d7EligibleUsers: Number(raw.d7_eligible_users ?? 0),
    d7ReturnedUsers: Number(raw.d7_returned_users ?? 0),
    d7RetentionPct: Number(raw.d7_retention_pct ?? 0),
    d30EligibleUsers: Number(raw.d30_eligible_users ?? 0),
    d30ReturnedUsers: Number(raw.d30_returned_users ?? 0),
    d30RetentionPct: Number(raw.d30_retention_pct ?? 0),
    waitlistTotalCount: Number(raw.waitlist_total_count ?? 0),
    waitlistPromotedCount: Number(raw.waitlist_promoted_count ?? 0),
    waitlistActiveHoldsCount: Number(raw.waitlist_active_holds_count ?? 0),
    notificationsTotal: Number(raw.notifications_total ?? 0),
    notificationsUnread: Number(raw.notifications_unread ?? 0),
    followsTotal: Number(raw.follows_total ?? 0),
    uniqueFollowers: Number(raw.unique_followers ?? 0),
  };
}
