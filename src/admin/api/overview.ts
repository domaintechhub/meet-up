import {
  mapDbRowToAdminAuditLog,
  mapDbRowToAdminMeetupRequest,
  mapDbRowToAdminSafetyReport,
} from '../mappers';
import type {
  AdminActivityItem,
  AdminDailySignup,
  AdminDashboardStats,
  AdminSafetyReport,
  DbAdminAuditLogRow,
  DbMeetupRequestRow,
  DbSafetyReportRow,
} from '../types';
import { supabase } from '../../supabaseClient';
import { formatSupabaseError, requireSupabase } from './client';
import {
  previewDashboardStats,
  previewLatestActivity,
  previewPendingReports,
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
  if (!supabase) return previewDashboardStats();
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_dashboard_stats');
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load dashboard stats.'));
  }

  const raw = (data ?? {}) as RawStatsJson;
  return {
    neighborsTotal: Number(raw.neighbors_total ?? 0),
    neighborsActive: Number(raw.neighbors_active ?? 0),
    neighborsPaused: Number(raw.neighbors_paused ?? 0),
    openTablesTotal: Number(raw.open_tables_total ?? 0),
    openTablesOpen: Number(raw.open_tables_open ?? 0),
    openTablesFull: Number(raw.open_tables_full ?? 0),
    openTablesCancelled: Number(raw.open_tables_cancelled ?? 0),
    meetupRequestsTotal: Number(raw.meetup_requests_total ?? 0),
    meetupRequestsPending: Number(raw.meetup_requests_pending ?? 0),
    tableRsvpsTotal: Number(raw.table_rsvps_total ?? 0),
    favoritesTotal: Number(raw.favorites_total ?? 0),
    blockedNeighborsTotal: Number(raw.blocked_neighbors_total ?? 0),
    safetyReportsTotal: Number(raw.safety_reports_total ?? 0),
    safetyReportsUnresolved: Number(raw.safety_reports_unresolved ?? 0),
    usersTotal: Number(raw.users_total ?? 0),
    signupsThisWeek: Number(raw.signups_this_week ?? 0),
  };
}

export async function fetchSignupsLast30Days(): Promise<AdminDailySignup[]> {
  if (!supabase) return previewSignupsLast30Days();
  const client = requireSupabase();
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
  if (!supabase) return previewLatestActivity();
  const client = requireSupabase();
  const [auditRes, reportRes, requestRes] = await Promise.all([
    client
      .from('admin_audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(8),
    client
      .from('safety_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(6),
    client
      .from('meetup_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(6),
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

  items.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  return items.slice(0, 12);
}

export async function fetchPendingReportsPreview(): Promise<AdminSafetyReport[]> {
  if (!supabase) return previewPendingReports();
  const client = requireSupabase();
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
