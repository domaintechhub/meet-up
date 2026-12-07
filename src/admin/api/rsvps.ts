import {
  mapDbRowToAdminBlockedNeighbor,
  mapDbRowToAdminFavorite,
  mapDbRowToAdminRsvp,
} from '../mappers';
import type {
  AdminBlockedNeighbor,
  AdminFavorite,
  AdminQueryParams,
  AdminTableRsvp,
  DbBlockedNeighborRow,
  DbFavoriteRow,
  DbTableRsvpRow,
  FavoriteTargetType,
  PaginatedResult,
  RsvpKind,
} from '../types';
import { supabase } from '../../supabaseClient';
import {
  assertAdminPreviewAllowed,
  formatSupabaseError,
  getAuthenticatedUserIdOrThrow,
  requireAdminOrThrow,
  sanitizePostgrestSearch,
  writeAuditLog,
} from './client';
import {
  previewBulkRsvpKind,
  previewCreateBlocked,
  previewCreateFavorite,
  previewCreateRsvp,
  previewDeleteBlocked,
  previewDeleteFavorites,
  previewDeleteRsvps,
  previewListBlocked,
  previewListFavorites,
  previewListRsvps,
} from './previewStore';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listTableRsvps(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminTableRsvp>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListRsvps(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('table_rsvps').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = UUID_REGEX.test(search)
      ? query.or(`table_id.ilike.%${search}%,user_id.eq.${search}`)
      : query.ilike('table_id', `%${search}%`);
  }

  if (params.status && params.status !== 'all') {
    query = query.eq('kind', params.status);
  }

  if (params.dateFrom) {
    query = query.gte('created_at', `${params.dateFrom}T00:00:00.000Z`);
  }
  if (params.dateTo) {
    query = query.lte('created_at', `${params.dateTo}T23:59:59.999Z`);
  }

  const sortCol =
    params.sortBy === 'table_id' || params.sortBy === 'kind' || params.sortBy === 'created_at'
      ? params.sortBy
      : 'created_at';
  query = query.order(sortCol, { ascending: params.sortDir === 'asc' }).range(from, to);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load table RSVPs.'));
  }

  return {
    rows: ((data ?? []) as DbTableRsvpRow[]).map(mapDbRowToAdminRsvp),
    totalCount: count ?? 0,
  };
}

export async function createTableRsvpAdmin(input: {
  tableId: string;
  kind: RsvpKind;
  userId?: string;
}): Promise<AdminTableRsvp> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateRsvp(input);
  }
  const client = await requireAdminOrThrow();
  const userId = input.userId?.trim() || (await getAuthenticatedUserIdOrThrow());

  const { data, error } = await client
    .from('table_rsvps')
    .insert({
      user_id: userId,
      table_id: input.tableId.trim(),
      kind: input.kind,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create RSVP.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'table_rsvps',
    rowId: (data as DbTableRsvpRow).id,
    details: { tableId: input.tableId, kind: input.kind },
  });

  return mapDbRowToAdminRsvp(data as DbTableRsvpRow);
}

export async function bulkUpdateRsvpKind(ids: string[], kind: RsvpKind): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewBulkRsvpKind(ids, kind);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('table_rsvps').update({ kind }).in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to update RSVP status.'));
  }

  await writeAuditLog({
    action: 'bulk_update',
    tableName: 'table_rsvps',
    rowId: ids.join(','),
    details: { kind, count: ids.length },
  });
}

export async function deleteTableRsvpsAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteRsvps(ids);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('table_rsvps').delete().in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete RSVP(s).'));
  }

  await writeAuditLog({
    action: ids.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'table_rsvps',
    rowId: ids.join(','),
    details: { count: ids.length },
  });
}

export async function listFavorites(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminFavorite>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListFavorites(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('favorites').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = UUID_REGEX.test(search)
      ? query.or(`target_id.ilike.%${search}%,user_id.eq.${search}`)
      : query.ilike('target_id', `%${search}%`);
  }

  if (params.status && params.status !== 'all') {
    query = query.eq('target_type', params.status);
  }

  if (params.dateFrom) {
    query = query.gte('created_at', `${params.dateFrom}T00:00:00.000Z`);
  }
  if (params.dateTo) {
    query = query.lte('created_at', `${params.dateTo}T23:59:59.999Z`);
  }

  const sortCol =
    params.sortBy === 'target_type' || params.sortBy === 'target_id' || params.sortBy === 'created_at'
      ? params.sortBy
      : 'created_at';
  query = query.order(sortCol, { ascending: params.sortDir === 'asc' }).range(from, to);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load favorites.'));
  }

  return {
    rows: ((data ?? []) as DbFavoriteRow[]).map(mapDbRowToAdminFavorite),
    totalCount: count ?? 0,
  };
}

export async function createFavoriteAdmin(input: {
  targetType: FavoriteTargetType;
  targetId: string;
  userId?: string;
}): Promise<AdminFavorite> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateFavorite(input);
  }
  const client = await requireAdminOrThrow();
  const userId = input.userId?.trim() || (await getAuthenticatedUserIdOrThrow());

  const { data, error } = await client
    .from('favorites')
    .insert({
      user_id: userId,
      target_type: input.targetType,
      target_id: input.targetId.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create favorite.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'favorites',
    rowId: (data as DbFavoriteRow).id,
    details: { targetType: input.targetType, targetId: input.targetId },
  });

  return mapDbRowToAdminFavorite(data as DbFavoriteRow);
}

export async function deleteFavoritesAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteFavorites(ids);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('favorites').delete().in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete favorite(s).'));
  }

  await writeAuditLog({
    action: ids.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'favorites',
    rowId: ids.join(','),
    details: { count: ids.length },
  });
}

export async function listBlockedNeighbors(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminBlockedNeighbor>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListBlocked(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('blocked_neighbors').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = UUID_REGEX.test(search)
      ? query.or(`person_id.ilike.%${search}%,user_id.eq.${search}`)
      : query.ilike('person_id', `%${search}%`);
  }

  if (params.dateFrom) {
    query = query.gte('created_at', `${params.dateFrom}T00:00:00.000Z`);
  }
  if (params.dateTo) {
    query = query.lte('created_at', `${params.dateTo}T23:59:59.999Z`);
  }

  const sortCol =
    params.sortBy === 'person_id' || params.sortBy === 'created_at'
      ? params.sortBy
      : 'created_at';
  query = query.order(sortCol, { ascending: params.sortDir === 'asc' }).range(from, to);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to load blocked neighbors.'));
  }

  return {
    rows: ((data ?? []) as DbBlockedNeighborRow[]).map(mapDbRowToAdminBlockedNeighbor),
    totalCount: count ?? 0,
  };
}

export async function createBlockedNeighborAdmin(input: {
  personId: string;
  userId?: string;
}): Promise<AdminBlockedNeighbor> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateBlocked(input);
  }
  const client = await requireAdminOrThrow();
  const userId = input.userId?.trim() || (await getAuthenticatedUserIdOrThrow());

  const { data, error } = await client
    .from('blocked_neighbors')
    .insert({
      user_id: userId,
      person_id: input.personId.trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to add blocked neighbor record.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'blocked_neighbors',
    rowId: `${userId}::${input.personId}`,
    details: { personId: input.personId },
  });

  return mapDbRowToAdminBlockedNeighbor(data as DbBlockedNeighborRow);
}

export async function deleteBlockedNeighborsAdmin(compositeIds: string[]): Promise<void> {
  if (compositeIds.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteBlocked(compositeIds);
    return;
  }
  const client = await requireAdminOrThrow();

  for (const composite of compositeIds) {
    const [userId, personId] = composite.split('::');
    if (!userId || !personId) continue;
    const { error } = await client
      .from('blocked_neighbors')
      .delete()
      .eq('user_id', userId)
      .eq('person_id', personId);
    if (error) {
      throw new Error(formatSupabaseError(error, 'Failed to remove blocked neighbor record.'));
    }
  }

  await writeAuditLog({
    action: compositeIds.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'blocked_neighbors',
    rowId: compositeIds.join(','),
    details: { count: compositeIds.length },
  });
}
