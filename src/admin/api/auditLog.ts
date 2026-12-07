import { mapDbRowToAdminAuditLog } from '../mappers';
import type {
  AdminAuditLogEntry,
  AdminQueryParams,
  DbAdminAuditLogRow,
  PaginatedResult,
} from '../types';
import { supabase } from '../../supabaseClient';
import {
  assertAdminPreviewAllowed,
  formatSupabaseError,
  requireAdminOrThrow,
  sanitizePostgrestSearch,
  writeAuditLog,
} from './client';
import { previewListAuditLogs, previewRecordAudit } from './previewStore';

const ALLOWED_SORT_COLUMNS = new Set(['action', 'table_name', 'row_id', 'created_at']);

export async function listAuditLogs(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminAuditLogEntry>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListAuditLogs(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('admin_audit_log').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = query.or(
      `action.ilike.%${search}%,table_name.ilike.%${search}%,row_id.ilike.%${search}%`,
    );
  }

  if (params.status && params.status !== 'all') {
    query = query.eq('action', params.status);
  }

  if (params.category && params.category !== 'all') {
    query = query.eq('table_name', params.category);
  }

  if (params.dateFrom) {
    query = query.gte('created_at', `${params.dateFrom}T00:00:00.000Z`);
  }
  if (params.dateTo) {
    query = query.lte('created_at', `${params.dateTo}T23:59:59.999Z`);
  }

  const sortCol =
    params.sortBy && ALLOWED_SORT_COLUMNS.has(params.sortBy) ? params.sortBy : 'created_at';
  query = query.order(sortCol, { ascending: params.sortDir === 'asc' }).range(from, to);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load audit log.'));
  }

  return {
    rows: ((data ?? []) as DbAdminAuditLogRow[]).map(mapDbRowToAdminAuditLog),
    totalCount: count ?? 0,
  };
}

export async function logCsvExportAdmin(params: {
  resource: string;
  filename: string;
  rowCount: number;
}): Promise<void> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewRecordAudit('export_csv', params.resource, params.filename, {
      rowCount: params.rowCount,
    });
    return;
  }
  await requireAdminOrThrow();
  await writeAuditLog({
    action: 'export_csv',
    tableName: params.resource,
    rowId: params.filename,
    details: { rowCount: params.rowCount },
  });
}
