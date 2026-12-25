import type { AdminMediaFile } from '../types';
import { ensureWebpImage, imageExtensionForMime } from '../../lib/imageUpload';
import { supabase } from '../../supabaseClient';
import {
  assertAdminPreviewAllowed,
  formatSupabaseError,
  generateAdminId,
  requireAdminOrThrow,
  writeAuditLog,
} from './client';
import { previewDeleteMedia, previewListMedia, previewUploadMedia } from './previewStore';

interface StorageListItem {
  name: string;
  id: string | null;
  created_at: string | null;
  updated_at: string | null;
  metadata?: {
    size?: number;
    mimetype?: string;
  } | null;
}

const MAX_RECURSIVE_FOLDERS = 250;

export async function listAvatarsMedia(): Promise<AdminMediaFile[]> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListMedia();
  }
  const client = await requireAdminOrThrow();

  const [neighborsRes, tablesRes, requestsRes] = await Promise.all([
    client.from('neighbors').select('id, name, avatar_url'),
    client.from('open_tables').select('id, place_name, image_url'),
    client.from('meetup_requests').select('id, person_name, person_avatar_url'),
  ]);

  if (neighborsRes.error) {
    throw new Error(formatSupabaseError(neighborsRes.error, 'Failed to check neighbor avatar references.'));
  }
  if (tablesRes.error) {
    throw new Error(formatSupabaseError(tablesRes.error, 'Failed to check open table image references.'));
  }
  if (requestsRes.error) {
    throw new Error(formatSupabaseError(requestsRes.error, 'Failed to check request avatar references.'));
  }

  const urlRefs = new Map<string, string[]>();
  const addRef = (url: string | null | undefined, label: string) => {
    if (!url || !url.trim()) return;
    const clean = url.split('?')[0].trim();
    const list = urlRefs.get(clean) ?? [];
    list.push(label);
    urlRefs.set(clean, list);
  };

  for (const row of (neighborsRes.data ?? []) as Array<{ id: string; name: string; avatar_url: string | null }>) {
    addRef(row.avatar_url, `Neighbor: ${row.name} (${row.id})`);
  }
  for (const row of (tablesRes.data ?? []) as Array<{ id: string; place_name: string; image_url: string | null }>) {
    addRef(row.image_url, `Table: ${row.place_name} (${row.id})`);
  }
  for (const row of (requestsRes.data ?? []) as Array<{ id: string; person_name: string; person_avatar_url: string | null }>) {
    addRef(row.person_avatar_url, `Request: ${row.person_name} (${row.id})`);
  }

  const files: AdminMediaFile[] = [];
  const queue: string[] = [''];
  let visitedFolders = 0;

  while (queue.length > 0 && visitedFolders < MAX_RECURSIVE_FOLDERS) {
    const folder = queue.shift() ?? '';
    visitedFolders += 1;

    const { data, error } = await client.storage.from('avatars').list(folder, {
      limit: 200,
      offset: 0,
      sortBy: { column: 'created_at', order: 'desc' },
    });

    if (error) {
      throw new Error(formatSupabaseError(error, `Failed to list storage folder "${folder || '/'}".`));
    }

    for (const item of (data ?? []) as StorageListItem[]) {
      if (!item.name || item.name === '.emptyFolderPlaceholder') continue;
      const fullPath = folder ? `${folder}/${item.name}` : item.name;
      // Supabase Storage returns id === null for virtual folders
      if (item.id === null) {
        queue.push(fullPath);
        continue;
      }

      const { data: urlData } = client.storage.from('avatars').getPublicUrl(fullPath);
      const publicUrl = urlData?.publicUrl ?? '';
      const cleanUrl = publicUrl.split('?')[0].trim();
      const usedBy = urlRefs.get(cleanUrl) ?? [];

      files.push({
        id: item.id || fullPath,
        name: item.name,
        path: fullPath,
        folder: folder || '/',
        publicUrl,
        sizeBytes: Number(item.metadata?.size ?? 0),
        mimeType: String(item.metadata?.mimetype ?? 'image/jpeg'),
        createdAtIso: item.created_at ?? new Date().toISOString(),
        updatedAtIso: item.updated_at ?? item.created_at ?? new Date().toISOString(),
        isOrphaned: usedBy.length === 0,
        usedBy,
      });
    }
  }

  files.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
  return files;
}

export async function uploadMediaFile(blob: Blob, folder = 'admin'): Promise<AdminMediaFile> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewUploadMedia(blob, folder);
  }
  const client = await requireAdminOrThrow();
  const processedBlob = await ensureWebpImage(blob, 1200);
  const contentType = processedBlob.type || 'image/jpeg';
  const cleanFolder = folder.replace(/^\/+|\/+$/g, '') || 'admin';
  const fileName = `${generateAdminId('media')}.${imageExtensionForMime(contentType)}`;
  const path = `${cleanFolder}/${fileName}`;

  const { error } = await client.storage.from('avatars').upload(path, processedBlob, {
    contentType,
    upsert: false,
  });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to upload image to avatars bucket.'));
  }

  const { data } = client.storage.from('avatars').getPublicUrl(path);
  const publicUrl = data?.publicUrl ?? '';

  await writeAuditLog({
    action: 'upload_media',
    tableName: 'storage.objects',
    rowId: path,
    details: { bucket: 'avatars', publicUrl, sizeBytes: processedBlob.size },
  });

  const nowIso = new Date().toISOString();
  return {
    id: path,
    name: fileName,
    path,
    folder: cleanFolder,
    publicUrl,
    sizeBytes: processedBlob.size,
    mimeType: contentType,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    isOrphaned: true,
    usedBy: [],
  };
}

export async function deleteMediaFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewDeleteMedia(paths);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.storage.from('avatars').remove(paths);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete storage file(s).'));
  }

  await writeAuditLog({
    action: paths.length > 1 ? 'bulk_delete_media' : 'delete_media',
    tableName: 'storage.objects',
    rowId: paths.join(','),
    details: { bucket: 'avatars', count: paths.length, paths },
  });
}
