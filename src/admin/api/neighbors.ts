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
  DbNeighborContactRow,
  DbNeighborRow,
  PaginatedResult,
} from '../types';
import { ensureWebpImage, imageExtensionForMime } from '../../lib/imageUpload';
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

async function fetchContactsByNeighborIds(
  ids: string[],
): Promise<Map<string, DbNeighborContactRow>> {
  const map = new Map<string, DbNeighborContactRow>();
  if (!supabase || ids.length === 0) return map;
  const { data } = await supabase
    .from('neighbor_contacts')
    .select('neighbor_id, user_id, contact_email, contact_phone, created_at, updated_at')
    .in('neighbor_id', ids);
  for (const row of (data ?? []) as DbNeighborContactRow[]) {
    map.set(row.neighbor_id, row);
  }
  return map;
}

async function upsertNeighborContact(
  neighborId: string,
  userId: string,
  contactEmail?: string,
  contactPhone?: string,
): Promise<DbNeighborContactRow | null> {
  if (!supabase) return null;
  const email = contactEmail?.trim() || null;
  const phone = contactPhone?.trim() || null;
  if (!email && !phone) {
    await supabase.from('neighbor_contacts').delete().eq('neighbor_id', neighborId);
    return null;
  }
  const { data, error } = await supabase
    .from('neighbor_contacts')
    .upsert(
      {
        neighbor_id: neighborId,
        user_id: userId,
        contact_email: email,
        contact_phone: phone,
      },
      { onConflict: 'neighbor_id' },
    )
    .select('neighbor_id, user_id, contact_email, contact_phone, created_at, updated_at')
    .single();
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to save neighbor contact details.'));
  }
  return (data as DbNeighborContactRow) ?? null;
}

export async function listNeighbors(
  params: AdminQueryParams,
): Promise<PaginatedResult<AdminNeighbor>> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListNeighbors(params);
  }
  const client = await requireAdminOrThrow();
  const page = Math.max(1, params.page);
  const pageSize = Math.max(1, params.pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client.from('neighbors').select('*', { count: 'exact' });

  const search = sanitizePostgrestSearch(params.search);
  if (search) {
    query = query.or(
      `name.ilike.%${search}%,neighborhood.ilike.%${search}%,default_spot.ilike.%${search}%`,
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

  const neighborRows = (data ?? []) as DbNeighborRow[];
  const contactsMap = await fetchContactsByNeighborIds(neighborRows.map((r) => r.id));

  return {
    rows: neighborRows.map((row) => mapDbRowToAdminNeighbor(row, contactsMap.get(row.id))),
    totalCount: count ?? 0,
  };
}

export async function createNeighborAdmin(input: AdminNeighborFormInput): Promise<AdminNeighbor> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewCreateNeighbor(input);
  }
  const client = await requireAdminOrThrow();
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

  const contactRow = await upsertNeighborContact(
    id,
    userId,
    input.contactEmail,
    input.contactPhone,
  );

  await writeAuditLog({
    action: 'create',
    tableName: 'neighbors',
    rowId: id,
    details: { name: rowPayload.name, neighborhood: rowPayload.neighborhood, status: rowPayload.status },
  });

  return mapDbRowToAdminNeighbor(data as DbNeighborRow, contactRow);
}

export async function updateNeighborAdmin(
  id: string,
  input: AdminNeighborFormInput,
): Promise<AdminNeighbor> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewUpdateNeighbor(id, input);
  }
  const client = await requireAdminOrThrow();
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

  const neighborRow = data as DbNeighborRow;
  const contactRow = await upsertNeighborContact(
    id,
    neighborRow.user_id,
    input.contactEmail,
    input.contactPhone,
  );

  await writeAuditLog({
    action: 'update',
    tableName: 'neighbors',
    rowId: id,
    details: { name: input.name, neighborhood: input.neighborhood, status: input.status },
  });

  return mapDbRowToAdminNeighbor(neighborRow, contactRow);
}

export async function toggleNeighborStatusAdmin(
  id: string,
  nextStatus: NeighborStatus,
): Promise<AdminNeighbor> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewToggleNeighborStatus(id, nextStatus);
  }
  const client = await requireAdminOrThrow();
  const { data, error } = await client
    .from('neighbors')
    .update({ status: nextStatus })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update neighbor status.'));
  }

  const contactsMap = await fetchContactsByNeighborIds([id]);

  await writeAuditLog({
    action: nextStatus === 'paused' ? 'suspend' : 'update',
    tableName: 'neighbors',
    rowId: id,
    details: { status: nextStatus },
  });

  return mapDbRowToAdminNeighbor(data as DbNeighborRow, contactsMap.get(id));
}

export async function bulkUpdateNeighborStatus(
  ids: string[],
  status: NeighborStatus,
): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewBulkNeighborStatus(ids, status);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('neighbors').update({ status }).in('id', ids);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to bulk update neighbor statuses.'));
  }

  await writeAuditLog({
    action: status === 'paused' ? 'suspend' : 'bulk_update',
    tableName: 'neighbors',
    rowId: ids.join(','),
    details: { status, count: ids.length },
  });
}

export async function deleteNeighborsAdmin(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteNeighbors(ids);
    return;
  }
  const client = await requireAdminOrThrow();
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
  if (!supabase) {
    assertAdminPreviewAllowed();
    return (await previewUploadMedia(blob, folder)).publicUrl;
  }
  const client = await requireAdminOrThrow();
  const processedBlob = await ensureWebpImage(blob, 1200);
  const contentType = processedBlob.type || 'image/jpeg';
  const filePath = `${folder}/${generateAdminId('avatar')}.${imageExtensionForMime(contentType)}`;

  const { error } = await client.storage.from('avatars').upload(filePath, processedBlob, {
    contentType,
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
