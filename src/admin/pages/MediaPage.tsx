import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Eye, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { ACCEPTED_IMAGE_TYPES, compressProfilePhoto } from '../../lib/imageUpload';
import { deleteMediaFiles, listAvatarsMedia, uploadMediaFile } from '../api/media';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { AdminMediaFile } from '../types';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MediaPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();

  const [files, setFiles] = useState<AdminMediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'orphaned' | 'used'>('all');
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [uploadFolder, setUploadFolder] = useState('admin');
  const [uploading, setUploading] = useState(false);

  const [previewFile, setPreviewFile] = useState<AdminMediaFile | null>(null);
  const [confirmDeletePaths, setConfirmDeletePaths] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAvatarsMedia();
      setFiles(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to list avatars bucket.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (filterMode === 'orphaned' && !f.isOrphaned) return false;
      if (filterMode === 'used' && f.isOrphaned) return false;
      if (!q) return true;
      return (
        f.path.toLowerCase().includes(q) ||
        f.usedBy.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [files, search, filterMode]);

  const orphanedPaths = useMemo(
    () => files.filter((f) => f.isOrphaned).map((f) => f.path),
    [files],
  );

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressProfilePhoto(file, 1000);
      await uploadMediaFile(compressed, uploadFolder);
      onNotify(`Converted to WebP and uploaded to avatars/${uploadFolder}.`, 'success');
      await loadFiles();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Upload failed.'}`, 'info');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeletePaths || confirmDeletePaths.length === 0) return;
    setDeleting(true);
    try {
      await deleteMediaFiles(confirmDeletePaths);
      onNotify(
        isPreviewMode
          ? `Removed ${confirmDeletePaths.length} media item(s) from local library.`
          : `Deleted ${confirmDeletePaths.length} file(s) from avatars bucket.`,
        'info',
      );
      setSelectedPaths((prev) => prev.filter((p) => !confirmDeletePaths.includes(p)));
      if (previewFile && confirmDeletePaths.includes(previewFile.path)) {
        setPreviewFile(null);
      }
      setConfirmDeletePaths(null);
      await loadFiles();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Delete failed.'}`, 'info');
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelect = (path: string) => {
    setSelectedPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path],
    );
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onNotify('Public URL copied to clipboard.', 'success');
    } catch {
      onNotify('Error: Clipboard permission unavailable.', 'info');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {isPreviewMode ? (
              'Media Library'
            ) : (
              <>
                Media Bucket (<span className="font-mono text-headline-sm">avatars</span>)
              </>
            )}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isPreviewMode
              ? 'Browse directory images and browser uploads, check live record references, or remove unused assets.'
              : 'Browse uploaded files, cross-reference database usage, upload images, or clean up orphaned assets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Target folder for upload"
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
          >
            <option value="admin">folder: admin/</option>
            <option value="tables">folder: tables/</option>
            <option value="avatars">folder: avatars/</option>
          </select>
          <label className="min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{uploading ? 'Converting to WebP...' : 'Upload image'}</span>
            <input
              type="file"
              accept={ACCEPTED_IMAGE_TYPES}
              disabled={uploading}
              onChange={(e) => void handleUpload(e.target.files?.[0])}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Filter & Bulk Controls */}
      <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file path or referencing record..."
              className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md"
            />
          </div>

          <select
            aria-label="Filter media usage"
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as 'all' | 'orphaned' | 'used')}
            className="min-h-[42px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
          >
            <option value="all">All files ({files.length})</option>
            <option value="orphaned">Orphaned only ({orphanedPaths.length})</option>
            <option value="used">Referenced ({files.length - orphanedPaths.length})</option>
          </select>

          <button
            type="button"
            onClick={() => void loadFiles()}
            disabled={loading}
            className="min-h-[42px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedPaths.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDeletePaths(selectedPaths)}
              className="min-h-[42px] px-3.5 py-1.5 rounded-md bg-light-error text-light-on-error font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Delete selected ({selectedPaths.length})</span>
            </button>
          )}
          {orphanedPaths.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDeletePaths(orphanedPaths)}
              className="min-h-[42px] px-3.5 py-1.5 rounded-md border border-light-error text-light-error hover:bg-light-error-container font-label text-label-md cursor-pointer"
            >
              Delete all orphaned ({orphanedPaths.length})
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-light-error-container text-light-on-error-container border border-light-outline-variant"
        >
          {error}
        </div>
      )}

      {loading && files.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-center">
          <p className="font-headline text-headline-sm text-light-on-surface">No media files found</p>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
            Upload an image or adjust your filter above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((file) => {
            const isSelected = selectedPaths.includes(file.path);
            return (
              <article
                key={file.path}
                className={`rounded-xl border overflow-hidden bg-light-surface-container-lowest flex flex-col ${
                  isSelected ? 'border-light-primary ring-2 ring-light-primary/25' : 'border-light-outline-variant'
                }`}
              >
                <div className="relative aspect-[4/3] bg-light-surface-container-low overflow-hidden">
                  {file.publicUrl.trim() ? (
                    <img
                      src={file.publicUrl}
                      alt={file.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-light-outline font-mono text-[11px]">
                      No preview
                    </div>
                  )}
                  <label className="absolute top-2 left-2 w-8 h-8 rounded-md bg-white/90 border border-black/15 flex items-center justify-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(file.path)}
                      aria-label={`Select ${file.path}`}
                      className="w-4 h-4 accent-[#9D3D26] cursor-pointer"
                    />
                  </label>
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-full font-mono text-[11px] ${
                      file.isOrphaned
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-light-tertiary text-light-on-tertiary'
                    }`}
                  >
                    {file.isOrphaned ? 'orphaned' : `in use (${file.usedBy.length})`}
                  </span>
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-mono-sm text-light-on-surface truncate" title={file.path}>
                      {file.path}
                    </div>
                    <div className="font-mono text-[11px] text-light-on-surface-variant">
                      {formatBytes(file.sizeBytes)} · {file.mimeType}
                    </div>
                    {file.usedBy.length > 0 && (
                      <div className="mt-1 font-body text-body-sm text-light-tertiary truncate">
                        {file.usedBy[0]}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewFile(file)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy URL for ${file.name}`}
                      onClick={() => void copyUrl(file.publicUrl)}
                      className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${file.name}`}
                      onClick={() => setConfirmDeletePaths([file.path])}
                      className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        titleId="admin-media-preview-title"
        maxWidthClass="max-w-2xl"
      >
        {previewFile && (
          <div className="space-y-4">
            <h2 id="admin-media-preview-title" className="font-headline text-headline-sm truncate">
              {previewFile.path}
            </h2>
            <div className="rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-low max-h-[55vh] flex items-center justify-center">
              {previewFile.publicUrl.trim() ? (
                <img
                  src={previewFile.publicUrl}
                  alt={previewFile.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[55vh] w-auto object-contain"
                />
              ) : (
                <div className="p-8 text-light-outline font-mono text-body-sm">No preview available</div>
              )}
            </div>
            <div className="space-y-2 font-body text-body-sm">
              <div className="font-mono text-[11px] break-all p-2 rounded bg-light-surface-container-low border border-light-outline-variant">
                {previewFile.publicUrl}
              </div>
              {previewFile.usedBy.length > 0 ? (
                <div>
                  <span className="font-label text-label-md">Referenced by:</span>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5 text-light-on-surface-variant">
                    {previewFile.usedBy.map((ref, idx) => (
                      <li key={idx}>{ref}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-light-error">
                  Not referenced by any neighbor, open table, or meetup request row.
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void copyUrl(previewFile.publicUrl)}
                className="min-h-[42px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-label text-label-md cursor-pointer"
              >
                Copy URL
              </button>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="min-h-[42px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDeletePaths)}
        onClose={() => setConfirmDeletePaths(null)}
        onConfirm={() => void handleConfirmDelete()}
        busy={deleting}
        title="Delete storage file(s)?"
        description={
          isPreviewMode
            ? `This removes ${confirmDeletePaths?.length ?? 0} file(s) from local storage and clears any matching directory image links.`
            : `This permanently removes ${confirmDeletePaths?.length ?? 0} file(s) from the Supabase avatars storage bucket.`
        }
        confirmLabel="Delete file(s)"
      />
    </div>
  );
};
