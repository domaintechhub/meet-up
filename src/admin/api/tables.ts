import type { OpenTableStatus } from '../../types';
import {
  mapAdminOpenTableToDbInsert,
  mapAdminOpenTableToDbUpdate,
  mapDbRowToAdminOpenTable,
} from '../mappers';
import type {
  AdminOpenTable,
  AdminOpenTableFormInput,
  AdminQueryParams,
  DbOpenTableRow,
  PaginatedResult,
} from '../types';
import { supabase } from '../../supabaseClient';
import {
  assertAdminPreviewAllowed,
  formatSupabaseError,
  generateAdminId,
  getAuthenticatedUserIdOrThrow,
  requireAdminOrThrow,
  sanitizePostgrestSearch,
  writeAuditLog,
} from './client';
import {
  previewBulkTableStatus,
  previewCreateOpenTable,
  previewDeleteOpenTables,
  previewListOpenTables,
  previewUpdateOpenTable,
} from './previewStore';

const ALLOWED_SORT_COLUMNS = new Set([
  'place_name',
  'title',
  'city',
  'category',
  'status',
  'going_num',
  'entry_fee_kes',
  'created_at',
  'updated_at',
]);

export async function listOpenTables(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminOpenTable>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListOpenTables(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('open_tables').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = query.or(
      `place_name.ilike.%${search}%,title.ilike.%${search}%,city.ilike.%${search}%,area.ilike.%${search}%,host_name.ilike.%${search}%`,
    );
  }

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  if (params.location && params.location !== 'all') {
    query = query.ilike('city', `%${params.location.trim()}%`);
  }

  if (params.category && params.category !== 'all') {
    query = query.eq('category', params.category);
  }

  if (params.dateFrom) {
    query = query.gte('created_at', `${params.dateFrom}T00:00:00.000Z`);
  }

  if (params.dateTo) {
    query = query.lte('created_at', `${params.dateTo}T23:59:59.999Z`);
  }

  const sortCol =
    params.sortBy && ALLOWED_SORT_COLUMNS.has(params.sortBy) ? params.sortBy : 'created_at';
  const ascending = params.sortDir === 'asc';
  query = query.order(sortCol, { ascending }).range(from, to);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load open tables.'));
  }

  return {
    rows: ((data ?? []) as DbOpenTableRow[]).map(mapDbRowToAdminOpenTable),
    totalCount: count ?? 0,
  };
}

export async function createOpenTableAdmin(
  input: AdminOpenTableFormInput,
): Promise<AdminOpenTable> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateOpenTable(input);
  }
  const client = await requireAdminOrThrow();
  const userId = await getAuthenticatedUserIdOrThrow();
  const id = input.id?.trim() || generateAdminId('table');
  const rowPayload = mapAdminOpenTableToDbInsert(input, id, userId);

  const { data, error } = await client
    .from('open_tables')
    .insert(rowPayload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create open table.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'open_tables',
    rowId: id,
    details: { placeName: rowPayload.place_name, city: rowPayload.city, status: rowPayload.status },
  });

  return mapDbRowToAdminOpenTable(data as DbOpenTableRow);
}

export async function updateOpenTableAdmin(
  id: string,
  input: AdminOpenTableFormInput,
): Promise<AdminOpenTable> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewUpdateOpenTable(id, input);
  }
  const client = await requireAdminOrThrow();
  const updatePayload = mapAdminOpenTableToDbUpdate(input);

  const { data, error } = await client
    .from('open_tables')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update open table.'));
  }

  await writeAuditLog({
    action: 'update',
    tableName: 'open_tables',
    rowId: id,
    details: { placeName: input.placeName, city: input.city, status: input.status },
  });

  return mapDbRowToAdminOpenTable(data as DbOpenTableRow);
}

export async function bulkUpdateTableStatus(
  ids: string[],
  status: OpenTableStatus,
): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewBulkTableStatus(ids, status);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('open_tables').update({ status }).in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to bulk update table statuses.'));
  }

  await writeAuditLog({
    action: 'bulk_update',
    tableName: 'open_tables',
    rowId: ids.join(','),
    details: { status, count: ids.length },
  });
}

export async function deleteOpenTablesAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteOpenTables(ids);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('open_tables').delete().in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete open table(s).'));
  }

  await writeAuditLog({
    action: ids.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'open_tables',
    rowId: ids.join(','),
    details: { count: ids.length },
  });
}
