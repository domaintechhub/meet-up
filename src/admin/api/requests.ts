import type { MeetupRequestStatus } from '../../types';
import {
  mapAdminMeetupRequestToDbInsert,
  mapDbRowToAdminMeetupRequest,
} from '../mappers';
import type {
  AdminMeetupRequest,
  AdminMeetupRequestFormInput,
  AdminQueryParams,
  DbMeetupRequestRow,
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
  previewBulkRequestStatus,
  previewCreateRequest,
  previewDeleteRequests,
  previewListRequests,
  previewUpdateRequest,
} from './previewStore';

const ALLOWED_SORT_COLUMNS = new Set([
  'person_name',
  'neighborhood',
  'spot',
  'status',
  'created_at',
  'updated_at',
]);

export async function listMeetupRequests(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminMeetupRequest>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListRequests(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('meetup_requests').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = query.or(
      `person_name.ilike.%${search}%,neighborhood.ilike.%${search}%,spot.ilike.%${search}%,note.ilike.%${search}%`,
    );
  }

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  if (params.location && params.location !== 'all') {
    query = query.ilike('neighborhood', `%${params.location.trim()}%`);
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
    throw new Error(formatSupabaseError(error, 'Failed to load meetup requests.'));
  }

  return {
    rows: ((data ?? []) as DbMeetupRequestRow[]).map(mapDbRowToAdminMeetupRequest),
    totalCount: count ?? 0,
  };
}

export async function createMeetupRequestAdmin(
  input: AdminMeetupRequestFormInput,
): Promise<AdminMeetupRequest> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateRequest(input);
  }
  const client = await requireAdminOrThrow();
  const userId = await getAuthenticatedUserIdOrThrow();
  const id = input.id?.trim() || generateAdminId('req');

  let recipientUserId = input.recipientUserId?.trim() || '';
  if (!recipientUserId && input.personId.trim()) {
    const { data: neighborRow } = await client
      .from('neighbors')
      .select('user_id')
      .eq('id', input.personId.trim())
      .maybeSingle();
    if (neighborRow && typeof neighborRow.user_id === 'string') {
      recipientUserId = neighborRow.user_id;
    }
  }
  if (!recipientUserId) {
    throw new Error('Recipient User ID is required (could not derive from Person ID).');
  }

  const rowPayload = mapAdminMeetupRequestToDbInsert(input, id, userId, recipientUserId);

  const { data, error } = await client
    .from('meetup_requests')
    .insert(rowPayload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create meetup request.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'meetup_requests',
    rowId: id,
    details: { personName: rowPayload.person_name, spot: rowPayload.spot, status: rowPayload.status },
  });

  return mapDbRowToAdminMeetupRequest(data as DbMeetupRequestRow);
}

export async function updateMeetupRequestAdmin(
  id: string,
  input: AdminMeetupRequestFormInput,
): Promise<AdminMeetupRequest> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewUpdateRequest(id, input);
  }
  const client = await requireAdminOrThrow();
  const updatePayload: Record<string, unknown> = {
    person_id: input.personId.trim(),
    person_name: input.personName.trim(),
    person_avatar_url: input.personAvatarUrl?.trim() || null,
    neighborhood: input.neighborhood.trim(),
    spot: input.spot.trim(),
    slot_label: input.slotLabel.trim(),
    slot_iso: input.slotIso.trim(),
    note: input.note.trim(),
    status: input.status,
  };
  if (input.recipientUserId?.trim()) {
    updatePayload.recipient_user_id = input.recipientUserId.trim();
  }

  const { data, error } = await client
    .from('meetup_requests')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update meetup request.'));
  }

  await writeAuditLog({
    action: 'update',
    tableName: 'meetup_requests',
    rowId: id,
    details: { personName: input.personName, status: input.status },
  });

  return mapDbRowToAdminMeetupRequest(data as DbMeetupRequestRow);
}

export async function bulkUpdateRequestStatus(
  ids: string[],
  status: MeetupRequestStatus,
): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewBulkRequestStatus(ids, status);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('meetup_requests').update({ status }).in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to update meetup request statuses.'));
  }

  await writeAuditLog({
    action: 'bulk_update',
    tableName: 'meetup_requests',
    rowId: ids.join(','),
    details: { status, count: ids.length },
  });
}

export async function deleteMeetupRequestsAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteRequests(ids);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('meetup_requests').delete().in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete meetup request(s).'));
  }

  await writeAuditLog({
    action: ids.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'meetup_requests',
    rowId: ids.join(','),
    details: { count: ids.length },
  });
}
