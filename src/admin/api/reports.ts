import { readStorage, writeStorage } from '../../hooks/useLocalStorage';
import { emitFollowupUpdated } from '../../lib/followupService';
import { STORAGE_KEYS } from '../../lib/storageKeys';
import type { MeetupReview, NeighborStatus, SafetyReportStatus } from '../../types';
import {
  mapAdminSafetyReportToDbInsert,
  mapDbRowToAdminNeighbor,
  mapDbRowToAdminSafetyReport,
} from '../mappers';
import type {
  AdminNeighbor,
  AdminQueryParams,
  AdminSafetyReport,
  AdminSafetyReportFormInput,
  DbNeighborRow,
  DbSafetyReportRow,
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
  previewBulkReportStatus,
  previewCreateReport,
  previewDeleteNeighbors,
  previewDeleteReports,
  previewFetchNeighborById,
  previewListReports,
  previewToggleNeighborStatus,
  previewUpdateReportStatus,
} from './previewStore';

const ALLOWED_SORT_COLUMNS = new Set([
  'person_name',
  'reason',
  'status',
  'created_at',
  'updated_at',
]);

export async function listSafetyReports(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminSafetyReport>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListReports(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('safety_reports').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = query.or(
      `person_name.ilike.%${search}%,person_id.ilike.%${search}%,reason.ilike.%${search}%,note.ilike.%${search}%`,
    );
  }

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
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
    throw new Error(formatSupabaseError(error, 'Failed to load safety reports.'));
  }

  return {
    rows: ((data ?? []) as DbSafetyReportRow[]).map(mapDbRowToAdminSafetyReport),
    totalCount: count ?? 0,
  };
}

export async function createSafetyReportAdmin(
  input: AdminSafetyReportFormInput,
): Promise<AdminSafetyReport> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateReport(input);
  }
  const client = await requireAdminOrThrow();
  const userId = await getAuthenticatedUserIdOrThrow();
  const id = input.id?.trim() || generateAdminId('report');
  const rowPayload = mapAdminSafetyReportToDbInsert(input, id, userId);

  const { data, error } = await client
    .from('safety_reports')
    .insert(rowPayload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create safety report.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'safety_reports',
    rowId: id,
    details: { personId: rowPayload.person_id, reason: rowPayload.reason, status: rowPayload.status },
  });

  return mapDbRowToAdminSafetyReport(data as DbSafetyReportRow);
}

export async function updateSafetyReportStatus(
  id: string,
  status: SafetyReportStatus,
  note?: string,
): Promise<AdminSafetyReport> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewUpdateReportStatus(id, status, note);
  }
  const client = await requireAdminOrThrow();
  const payload: { status: SafetyReportStatus; note?: string } = { status };
  if (note !== undefined) {
    payload.note = note.trim();
  }

  const { data, error } = await client
    .from('safety_reports')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update safety report.'));
  }

  await writeAuditLog({
    action: 'update',
    tableName: 'safety_reports',
    rowId: id,
    details: { status },
  });

  return mapDbRowToAdminSafetyReport(data as DbSafetyReportRow);
}

export async function bulkUpdateReportStatus(
  ids: string[],
  status: SafetyReportStatus,
): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewBulkReportStatus(ids, status);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('safety_reports').update({ status }).in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to update safety reports.'));
  }

  await writeAuditLog({
    action: 'bulk_update',
    tableName: 'safety_reports',
    rowId: ids.join(','),
    details: { status, count: ids.length },
  });
}

export async function deleteSafetyReportsAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteReports(ids);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('safety_reports').delete().in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete safety report(s).'));
  }

  await writeAuditLog({
    action: ids.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'safety_reports',
    rowId: ids.join(','),
    details: { count: ids.length },
  });
}

export async function fetchReportedNeighborById(personId: string): Promise<AdminNeighbor | null> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewFetchNeighborById(personId);
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client
    .from('neighbors')
    .select('*')
    .eq('id', personId)
    .maybeSingle();

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load reported neighbor card.'));
  }

  return data ? mapDbRowToAdminNeighbor(data as DbNeighborRow) : null;
}

async function setReportedNeighborStatus(
  personId: string,
  status: NeighborStatus,
): Promise<AdminNeighbor> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewToggleNeighborStatus(personId, status);
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client
    .from('neighbors')
    .update({ status })
    .eq('id', personId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, `Failed to set neighbor status to ${status}.`));
  }

  await writeAuditLog({
    action: status === 'paused' ? 'suspend' : 'update',
    tableName: 'neighbors',
    rowId: personId,
    details: { status, source: 'safety_report_moderation' },
  });

  return mapDbRowToAdminNeighbor(data as DbNeighborRow);
}

export async function pauseNeighborFromReport(personId: string): Promise<AdminNeighbor> {
  return setReportedNeighborStatus(personId, 'paused');
}

export async function activateNeighborFromReport(personId: string): Promise<AdminNeighbor> {
  return setReportedNeighborStatus(personId, 'active');
}

export async function deleteNeighborFromReport(personId: string): Promise<void> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteNeighbors([personId]);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('neighbors').delete().eq('id', personId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete reported neighbor card.'));
  }

  await writeAuditLog({
    action: 'delete',
    tableName: 'neighbors',
    rowId: personId,
    details: { source: 'safety_report_moderation' },
  });
}

function mapDbRowToReview(row: Record<string, unknown>): MeetupReview {
  return {
    id: String(row.id),
    authorUserId: String(row.author_user_id || ''),
    requestId: String(row.request_id || ''),
    targetType: row.target_type === 'table' ? 'table' : 'neighbor',
    targetId: String(row.target_id || ''),
    rating: Number(row.rating || 5),
    comment: typeof row.comment === 'string' ? row.comment : '',
    isFlagged: Boolean(row.is_flagged),
    isHidden: Boolean(row.is_hidden),
    flagReason: row.flag_reason ? String(row.flag_reason) : undefined,
    createdAtIso: String(row.created_at || new Date().toISOString()),
    updatedAtIso: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function listFlaggedReviewsAdmin(): Promise<MeetupReview[]> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return readStorage<MeetupReview[]>(STORAGE_KEYS.reviews, []).filter(
      (r) => r.isFlagged || r.isHidden,
    );
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client
    .from('reviews')
    .select('*')
    .or('is_flagged.eq.true,is_hidden.eq.true')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load flagged reviews.'));
  }

  return (data ?? []).map((row) => mapDbRowToReview(row as Record<string, unknown>));
}

export async function moderateReviewAdmin(
  reviewId: string,
  action: 'hide' | 'unhide' | 'dismiss_flag',
): Promise<MeetupReview> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    const list = readStorage<MeetupReview[]>(STORAGE_KEYS.reviews, []);
    let updated: MeetupReview | null = null;
    const nextList = list.map((rev) => {
      if (rev.id !== reviewId) return rev;
      updated =
        action === 'hide'
          ? { ...rev, isHidden: true }
          : action === 'unhide'
            ? { ...rev, isHidden: false, isFlagged: false }
            : { ...rev, isFlagged: false };
      return updated;
    });
    if (!updated) {
      throw new Error('Review not found.');
    }
    writeStorage(STORAGE_KEYS.reviews, nextList);
    emitFollowupUpdated();
    return updated;
  }

  const client = await requireAdminOrThrow();
  const payload =
    action === 'hide'
      ? { is_hidden: true }
      : action === 'unhide'
        ? { is_hidden: false, is_flagged: false }
        : { is_flagged: false };

  const { data, error } = await client
    .from('reviews')
    .update(payload)
    .eq('id', reviewId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to moderate review.'));
  }

  await writeAuditLog({
    action:
      action === 'hide'
        ? 'hide_review'
        : action === 'unhide'
          ? 'unhide_review'
          : 'dismiss_review_flag',
    tableName: 'reviews',
    rowId: reviewId,
    details: payload,
  });

  return mapDbRowToReview(data as Record<string, unknown>);
}
