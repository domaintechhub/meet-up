import type { NeighborStatus } from '../../types';
import {
  mapAdminNeighborToDbInsert,
  mapAdminNeighborToDbUpdate,
  mapDbRowToAdminNeighbor,
} from '../mappers';
import type {
  AdminNeighbor,
  AdminNeighborFormInput,
  AdminQueryParams,
  DbNeighborRow,
  PaginatedResult,
} from '../types';
import { supabase } from '../../supabaseClient';
import {
  formatSupabaseError,
  generateAdminId,
  getAuthenticatedUserIdOrThrow,
  requireSupabase,
  sanitizePostgrestSearch,
  writeAuditLog,
} from './client';
import {
  previewBulkNeighborStatus,
  previewCreateNeighbor,
  previewDeleteNeighbors,
  previewListNeighbors,
  previewToggleNeighborStatus,
  previewUpdateNeighbor,
  previewUploadMedia,
} from './previewStore';

const ALLOWED_SORT_COLUMNS = new Set([
  'name',
  'neighborhood',
  'status',
  'free_today',
  'created_at',
  'updated_at',
]);

export async function listNeighbors(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminNeighbor>> {
  if (!supabase) return previewListNeighbors(params);
  const client = requireSupabase();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('neighbors').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = query.or(
      `name.ilike.%${search}%,neighborhood.ilike.%${search}%,default_spot.ilike.%${search}%,contact_email.ilike.%${search}%`,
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
    throw new Error(formatSupabaseError(error, 'Failed to load neighbors.'));
  }

  return {
    rows: ((data ?? []) as DbNeighborRow[]).map(mapDbRowToAdminNeighbor),
    totalCount: count ?? 0,
  };
}

export async function createNeighborAdmin(input: AdminNeighborFormInput): Promise<AdminNeighbor> {
  if (!supabase) return previewCreateNeighbor(input);
  const client = requireSupabase();
  const userId = await getAuthenticatedUserIdOrThrow();
  const id = input.id?.trim() || generateAdminId('neighbor');
  const rowPayload = mapAdminNeighborToDbInsert(input, id, userId);

  const { data, error } = await client
    .from('neighbors')
    .insert(rowPayload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create neighbor.'));
  }

  await writeAuditLog({
    action: 'create',
    tableName: 'neighbors',
    rowId: id,
    details: { name: rowPayload.name, neighborhood: rowPayload.neighborhood, status: rowPayload.status },
  });

  return mapDbRowToAdminNeighbor(data as DbNeighborRow);
}

export async function updateNeighborAdmin(
  id: string,
  input: AdminNeighborFormInput,
): Promise<AdminNeighbor> {
  if (!supabase) return previewUpdateNeighbor(id, input);
  const client = requireSupabase();
  const updatePayload = mapAdminNeighborToDbUpdate(input);

  const { data, error } = await client
    .from('neighbors')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update neighbor.'));
  }

  await writeAuditLog({
    action: 'update',
    tableName: 'neighbors',
    rowId: id,
    details: { name: input.name, neighborhood: input.neighborhood, status: input.status },
  });

  return mapDbRowToAdminNeighbor(data as DbNeighborRow);
}

export async function toggleNeighborStatusAdmin(
  id: string,
  nextStatus: NeighborStatus,
): Promise<AdminNeighbor> {
  if (!supabase) return previewToggleNeighborStatus(id, nextStatus);
  const client = requireSupabase();
  const { data, error } = await client
    .from('neighbors')
    .update({ status: nextStatus })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update neighbor status.'));
  }

  await writeAuditLog({
    action: 'update',
    tableName: 'neighbors',
    rowId: id,
    details: { status: nextStatus },
  });

  return mapDbRowToAdminNeighbor(data as DbNeighborRow);
}

export async function bulkUpdateNeighborStatus(
  ids: string[],
  status: NeighborStatus,
): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    previewBulkNeighborStatus(ids, status);
    return;
  }
  const client = requireSupabase();
  const { error } = await client.from('neighbors').update({ status }).in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to bulk update neighbor statuses.'));
  }

  await writeAuditLog({
    action: 'bulk_update',
    tableName: 'neighbors',
    rowId: ids.join(','),
    details: { status, count: ids.length },
  });
}

export async function deleteNeighborsAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    previewDeleteNeighbors(ids);
    return;
  }
  const client = requireSupabase();
  const { error } = await client.from('neighbors').delete().in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete neighbor(s).'));
  }

  await writeAuditLog({
    action: ids.length > 1 ? 'bulk_delete' : 'delete',
    tableName: 'neighbors',
    rowId: ids.join(','),
    details: { count: ids.length },
  });
}

export async function uploadAdminAvatar(blob: Blob, folder = 'admin'): Promise<string> {
  if (!supabase) return (await previewUploadMedia(blob, folder)).publicUrl;
  const client = requireSupabase();
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const filePath = `${folder}/${generateAdminId('avatar')}.${ext}`;

  const { error } = await client.storage.from('avatars').upload(filePath, blob, {
    contentType: blob.type || 'image/jpeg',
    upsert: false,
  });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to upload avatar to storage.'));
  }

  const { data } = client.storage.from('avatars').getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Uploaded file but failed to obtain public URL.');
  }

  await writeAuditLog({
    action: 'upload_media',
    tableName: 'storage.objects',
    rowId: filePath,
    details: { bucket: 'avatars', publicUrl: data.publicUrl },
  });

  return data.publicUrl;
}
