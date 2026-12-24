import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, PauseCircle, Plus, Trash2, Upload } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, compressProfilePhoto } from '../../lib/imageUpload';
import { isValidEmail, normalizeKenyanPhone } from '../../lib/validation';
import type { NeighborStatus } from '../../types';
import { logCsvExportAdmin } from '../api/auditLog';
import {
  bulkUpdateNeighborStatus,
  createNeighborAdmin,
  deleteNeighborsAdmin,
  listNeighbors,
  toggleNeighborStatusAdmin,
  updateNeighborAdmin,
  uploadAdminAvatar,
} from '../api/neighbors';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import {
  CoordsEditor,
  FavoriteSpotsEditor,
  OpenTimesEditor,
  TagChipsEditor,
} from '../components/JsonFieldEditors';
import { SlideOver } from '../components/SlideOver';
import { exportRowsToCsv } from '../mappers';
import type { AdminNeighbor, AdminNeighborFormInput, SortDirection } from '../types';

function createEmptyNeighborForm(): AdminNeighborFormInput {
  return {
    name: '',
    initials: '',
    avatarUrl: '',
    neighborhood: 'Kilimani',
    coords: undefined,
    distanceLabel: 'Kilimani · Nearby',
    status: 'active',
    statusLabel: 'Free today',
    freeToday: true,
    cardBio: '',
    fullBio: '',
    tags: [],
    detailInterests: [],
    topics: [],
    nextTime: 'Sat 10:30 AM',
    nextTimeIso: new Date().toISOString(),
    defaultSpot: '',
    openTimes: [{ slot: 'Sat 10:30 AM', duration: '45 mins', iso: '' }],
    favoriteSpots: [],
    contactEmail: '',
    contactPhone: '',
  };
}

function neighborToForm(n: AdminNeighbor): AdminNeighborFormInput {
  return {
    id: n.id,
    name: n.name,
    initials: n.initials ?? '',
    avatarUrl: n.avatarUrl ?? '',
    neighborhood: n.neighborhood,
    coords: n.coords,
    distanceLabel: n.distanceLabel,
    status: n.status,
    statusLabel: n.statusLabel,
    freeToday: n.freeToday,
    cardBio: n.cardBio,
    fullBio: n.fullBio,
    tags: n.tags,
    detailInterests: n.detailInterests,
    topics: n.topics,
    nextTime: n.nextTime,
    nextTimeIso: n.nextTimeIso,
    defaultSpot: n.defaultSpot,
    openTimes: n.openTimes,
    favoriteSpots: n.favoriteSpots,
    contactEmail: n.contactEmail ?? '',
    contactPhone: n.contactPhone ?? '',
  };
}

export const NeighborsPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();

  const [rows, setRows] = useState<AdminNeighbor[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | NeighborStatus>('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdminNeighborFormInput>(createEmptyNeighborForm);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listNeighbors({
        page,
        pageSize,
        search,
        status: statusFilter,
        location: locationFilter || 'all',
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy,
        sortDir,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load neighbors.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter, locationFilter, dateFrom, dateTo, sortBy, sortDir, onNotify]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleSortChange = (colKey: string) => {
    if (sortBy === colKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir('asc');
    }
    setPage(1);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(createEmptyNeighborForm());
    setDrawerOpen(true);
  };

  const openEdit = (neighbor: AdminNeighbor) => {
    setEditingId(neighbor.id);
    setForm(neighborToForm(neighbor));
    setDrawerOpen(true);
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressProfilePhoto(file, 800);
      const url = await uploadAdminAvatar(compressed, 'admin');
      setForm((prev) => ({ ...prev, avatarUrl: url }));
      onNotify(
        isPreviewMode
          ? 'Avatar converted to WebP and saved locally.'
          : 'Avatar converted to WebP and uploaded to avatars bucket.',
        'success',
      );
    } catch (err) {
      onNotify(
        `Error: ${err instanceof Error ? err.message : 'Avatar upload failed.'}`,
        'info',
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim() || !form.neighborhood.trim() || !form.cardBio.trim() || !form.defaultSpot.trim()) {
      onNotify('Error: Name, neighborhood, card bio, and default spot are required.', 'info');
      return;
    }

    if (form.contactEmail?.trim() && !isValidEmail(form.contactEmail)) {
      onNotify('Error: Please enter a valid contact email.', 'info');
      return;
    }

    let normalizedPhone = form.contactPhone?.trim() || '';
    if (normalizedPhone) {
      const check = normalizeKenyanPhone(normalizedPhone);
      if (!check) {
        onNotify('Error: Contact phone must be a valid Kenyan number (e.g. +254712345678).', 'info');
        return;
      }
      normalizedPhone = check;
    }

    setSaving(true);
    try {
      const payload: AdminNeighborFormInput = {
        ...form,
        contactPhone: normalizedPhone,
      };
      if (editingId) {
        await updateNeighborAdmin(editingId, payload);
        onNotify(`Updated neighbor "${payload.name}".`, 'success');
      } else {
        await createNeighborAdmin(payload);
        onNotify(`Created neighbor "${payload.name}".`, 'success');
      }
      setDrawerOpen(false);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to save neighbor.'}`, 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (neighbor: AdminNeighbor) => {
    const nextStatus: NeighborStatus = neighbor.status === 'active' ? 'paused' : 'active';
    try {
      await toggleNeighborStatusAdmin(neighbor.id, nextStatus);
      onNotify(`${neighbor.name} set to ${nextStatus}.`, 'success');
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Status update failed.'}`, 'info');
    }
  };

  const handleBulkStatus = async (ids: string[], nextStatus: NeighborStatus) => {
    try {
      await bulkUpdateNeighborStatus(ids, nextStatus);
      onNotify(`Updated ${ids.length} neighbor(s) to ${nextStatus}.`, 'success');
      setSelectedIds([]);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Bulk update failed.'}`, 'info');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteIds || confirmDeleteIds.length === 0) return;
    setDeleting(true);
    try {
      await deleteNeighborsAdmin(confirmDeleteIds);
      onNotify(`Deleted ${confirmDeleteIds.length} neighbor(s).`, 'info');
      setSelectedIds((prev) => prev.filter((id) => !confirmDeleteIds.includes(id)));
      setConfirmDeleteIds(null);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Delete failed.'}`, 'info');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'thirdplace-neighbors.csv',
      [
        { label: 'ID', getValue: (r) => r.id },
        { label: 'Name', getValue: (r) => r.name },
        { label: 'Neighborhood', getValue: (r) => r.neighborhood },
        { label: 'Status', getValue: (r) => r.status },
        { label: 'Free Today', getValue: (r) => r.freeToday },
        { label: 'Default Spot', getValue: (r) => r.defaultSpot },
        { label: 'Next Time', getValue: (r) => r.nextTime },
        { label: 'Contact Email', getValue: (r) => r.contactEmail ?? '' },
        { label: 'Contact Phone', getValue: (r) => r.contactPhone ?? '' },
        { label: 'Created At', getValue: (r) => r.createdAtIso },
      ],
      rows,
    );
    void logCsvExportAdmin({
      resource: 'neighbors',
      filename: 'thirdplace-neighbors.csv',
      rowCount: rows.length,
    }).catch(() => {});
  };

  const columns: DataTableColumn<AdminNeighbor>[] = useMemo(
    () => [
      {
        key: 'name',
        label: 'Neighbor',
        sortKey: 'name',
        render: (row) => (
          <div className="flex items-center gap-2.5 min-w-[180px]">
            {row.avatarUrl ? (
              <img
                src={row.avatarUrl}
                alt={row.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-light-surface-container text-light-primary font-label text-label-md flex items-center justify-center shrink-0">
                {row.initials || row.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-title font-semibold text-light-on-surface truncate">{row.name}</div>
              <div className="font-mono text-[11px] text-light-outline truncate">{row.id}</div>
            </div>
          </div>
        ),
      },
      {
        key: 'neighborhood',
        label: 'Neighborhood',
        sortKey: 'neighborhood',
        render: (row) => (
          <div>
            <div>{row.neighborhood}</div>
            <div className="font-body text-body-sm text-light-on-surface-variant truncate max-w-[180px]">
              {row.defaultSpot}
            </div>
          </div>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        sortKey: 'status',
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-[11px] ${
                row.status === 'active'
                  ? 'bg-light-tertiary/15 text-light-tertiary'
                  : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              {row.status}
            </span>
            {row.freeToday && (
              <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-primary font-mono text-[11px]">
                free today
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'next_time',
        label: 'Availability',
        render: (row) => (
          <div className="font-body text-body-sm">
            <div>{row.nextTime}</div>
            <div className="text-light-on-surface-variant">{row.tags.slice(0, 2).join(', ')}</div>
          </div>
        ),
      },
      {
        key: 'created_at',
        label: 'Created',
        sortKey: 'created_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
            {new Date(row.createdAtIso).toLocaleDateString('en-KE')}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => (
          <div
            className="flex items-center gap-1.5"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <button
              type="button"
              onClick={() => void handleQuickToggleStatus(row)}
              title={row.status === 'active' ? 'Pause neighbor' : 'Activate neighbor'}
              aria-label={row.status === 'active' ? `Pause ${row.name}` : `Activate ${row.name}`}
              className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
            >
              {row.status === 'active' ? (
                <PauseCircle className="w-4 h-4 text-light-primary" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => openEdit(row)}
              aria-label={`Edit ${row.name}`}
              className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteIds([row.id])}
              aria-label={`Delete ${row.name}`}
              className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Neighbors</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {isPreviewMode
            ? 'Create, edit, pause, or remove neighbor directory cards synced live with the public directory.'
            : 'Create, edit, pause, or remove neighbor directory cards directly in Supabase.'}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        loading={loading}
        error={error}
        search={search}
        searchPlaceholder="Search name, neighborhood, spot, email..."
        sortBy={sortBy}
        sortDir={sortDir}
        selectedIds={selectedIds}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onSortChange={handleSortChange}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onSelectIds={setSelectedIds}
        onRefresh={() => void loadRows()}
        onExportCsv={handleExportCsv}
        onRowClick={openEdit}
        headerActions={
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New neighbor</span>
          </button>
        }
        bulkActions={[
          {
            id: 'activate',
            label: 'Set active',
            tone: 'primary',
            onClick: (ids) => void handleBulkStatus(ids, 'active'),
          },
          {
            id: 'pause',
            label: 'Pause selected',
            onClick: (ids) => void handleBulkStatus(ids, 'paused'),
          },
          {
            id: 'delete',
            label: 'Delete selected',
            tone: 'danger',
            onClick: (ids) => setConfirmDeleteIds(ids),
          },
        ]}
        filtersSlot={
          <>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | NeighborStatus);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
            <input
              type="text"
              aria-label="Filter by neighborhood"
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Neighborhood filter..."
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            />
            <input
              type="date"
              aria-label="Created from date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
            <input
              type="date"
              aria-label="Created to date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
          </>
        }
      />

      <SlideOver
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? `Edit ${form.name || 'Neighbor'}` : 'Create Neighbor'}
        subtitle={
          editingId ?? (isPreviewMode ? 'New local neighbor record' : 'New Supabase neighbors record')
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-neighbor-form"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create neighbor'}
            </button>
          </>
        }
      >
        <form id="admin-neighbor-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Initials</label>
              <input
                type="text"
                maxLength={4}
                value={form.initials ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, initials: e.target.value }))}
                placeholder="Auto-generated if blank"
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          {/* Avatar Upload & URL */}
          <div className="p-3.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {form.avatarUrl ? (
                  <img
                    src={form.avatarUrl}
                    alt="Avatar preview"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-light-outline-variant"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center font-label text-label-md text-light-primary">
                    IMG
                  </div>
                )}
                <div>
                  <div className="font-label text-label-md">Profile avatar</div>
                  <div className="font-body text-body-sm text-light-on-surface-variant">
                    {isPreviewMode
                      ? 'Saves image in browser storage and syncs to directory'
                      : 'Uploads to Supabase avatars bucket'}
                  </div>
                </div>
              </div>
              <label className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploadingPhoto ? 'Uploading...' : 'Upload photo'}</span>
                <input
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES}
                  disabled={uploadingPhoto}
                  onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
            </div>
            <input
              type="text"
              value={form.avatarUrl ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, avatarUrl: e.target.value }))}
              placeholder="Or paste avatar URL (https://...)"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Neighborhood *</label>
              <input
                type="text"
                required
                value={form.neighborhood}
                onChange={(e) => setForm((p) => ({ ...p, neighborhood: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Distance Label</label>
              <input
                type="text"
                value={form.distanceLabel}
                onChange={(e) => setForm((p) => ({ ...p, distanceLabel: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block font-label text-label-md mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as NeighborStatus }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Status Label</label>
              <input
                type="text"
                value={form.statusLabel}
                onChange={(e) => setForm((p) => ({ ...p, statusLabel: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <label className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.freeToday}
                onChange={(e) => setForm((p) => ({ ...p, freeToday: e.target.checked }))}
                className="w-4 h-4 accent-[#9D3D26]"
              />
              <span className="font-label text-label-md">Free today</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Default Spot *</label>
              <input
                type="text"
                required
                value={form.defaultSpot}
                onChange={(e) => setForm((p) => ({ ...p, defaultSpot: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Next Time Label *</label>
              <input
                type="text"
                required
                value={form.nextTime}
                onChange={(e) => setForm((p) => ({ ...p, nextTime: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">Card Bio *</label>
            <textarea
              required
              rows={2}
              value={form.cardBio}
              onChange={(e) => setForm((p) => ({ ...p, cardBio: e.target.value }))}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">Full Bio</label>
            <textarea
              rows={3}
              value={form.fullBio}
              onChange={(e) => setForm((p) => ({ ...p, fullBio: e.target.value }))}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Contact Email</label>
              <input
                type="email"
                value={form.contactEmail ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Contact Phone</label>
              <input
                type="tel"
                value={form.contactPhone ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))}
                placeholder="+2547..."
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <TagChipsEditor
            label="Tags"
            values={form.tags}
            onChange={(tags) => setForm((p) => ({ ...p, tags }))}
          />
          <TagChipsEditor
            label="Detail interests"
            values={form.detailInterests}
            onChange={(detailInterests) => setForm((p) => ({ ...p, detailInterests }))}
          />
          <TagChipsEditor
            label="Conversation topics"
            values={form.topics}
            onChange={(topics) => setForm((p) => ({ ...p, topics }))}
          />

          <OpenTimesEditor
            values={form.openTimes}
            onChange={(openTimes) => setForm((p) => ({ ...p, openTimes }))}
          />

          <FavoriteSpotsEditor
            values={form.favoriteSpots}
            onChange={(favoriteSpots) => setForm((p) => ({ ...p, favoriteSpots }))}
          />

          <CoordsEditor
            value={form.coords}
            onChange={(coords) => setForm((p) => ({ ...p, coords }))}
          />
        </form>
      </SlideOver>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteIds)}
        onClose={() => setConfirmDeleteIds(null)}
        onConfirm={() => void handleConfirmDelete()}
        busy={deleting}
        title="Delete neighbor record(s)?"
        description={
          isPreviewMode
            ? `This removes ${confirmDeleteIds?.length ?? 0} neighbor card(s) from the local directory. This action is logged in the audit log.`
            : `This permanently removes ${confirmDeleteIds?.length ?? 0} neighbor card(s) from Supabase. This action is logged and cannot be undone.`
        }
        confirmLabel="Delete permanently"
      />
    </div>
  );
};
