import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, compressProfilePhoto } from '../../lib/imageUpload';
import { validateOpenTableInput } from '../../lib/validation';
import type {
  ContactMethodType,
  FamilyFriendlyStatus,
  KenyanCity,
  KidsAllowedStatus,
  OpenTableStatus,
  PlaceCategory,
  PriceTier,
  SafeEnvironmentStatus,
} from '../../types';
import { logCsvExportAdmin } from '../api/auditLog';
import { uploadAdminAvatar } from '../api/neighbors';
import {
  bulkUpdateTableStatus,
  createOpenTableAdmin,
  deleteOpenTablesAdmin,
  listOpenTables,
  updateOpenTableAdmin,
} from '../api/tables';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { CoordsEditor, TagChipsEditor } from '../components/JsonFieldEditors';
import { SlideOver } from '../components/SlideOver';
import { exportRowsToCsv } from '../mappers';
import type { AdminOpenTable, AdminOpenTableFormInput, SortDirection } from '../types';

const PLACE_CATEGORIES: PlaceCategory[] = [
  'Cafes & Chai',
  'Parks & Trails',
  'Markets & Music',
  'Lakeside & Coast',
  'Culture & Heritage',
];

const KENYAN_CITIES: KenyanCity[] = [
  'Nairobi',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Eldoret',
  'Diani',
  'Kwale',
  'Kilifi',
  'Watamu',
  'Malindi',
  'Lamu',
  'Naivasha',
  'Narok',
  'Kajiado',
  'Nyeri',
  'Nanyuki',
  'Nyahururu',
  'Kericho',
  'Baringo',
  'Iten',
  'Samburu',
  'Machakos',
  'Kiambu',
  'Kakamega',
  'Kitale',
  'Kisii',
  'Homa Bay',
  'Migori',
  'Siaya',
  'Bungoma',
  'Voi',
  'Meru',
  'Embu',
  'Isiolo',
  'Marsabit',
  'Lodwar',
  'Garissa',
  'Kitui',
  'Makueni',
  'Mandera',
  'Tana River',
  'Kenya',
];

function createEmptyTableForm(): AdminOpenTableFormInput {
  return {
    title: '',
    placeName: '',
    city: 'Nairobi',
    area: '',
    address: '',
    coords: undefined,
    category: 'Cafes & Chai',
    locationAndTime: '',
    schedule: 'Open daily',
    scheduleIso: '',
    goingCount: '0 going',
    goingNum: 0,
    capacity: undefined,
    entryFeeKes: 0,
    imageUrl: '',
    description: '',
    whyVisit: '',
    highlights: [],
    bestTime: 'Morning or late afternoon',
    entryInfo: 'Free entry',
    hostName: 'ThirdPlace Kenya Guide',
    priceTier: 'Common',
    contactMethod: undefined,
    contactDetail: '',
    contactVerifyNote: '',
    kidsAllowed: undefined,
    familyFriendly: undefined,
    safeEnvironment: undefined,
    kidsVerifyNote: '',
    status: 'open',
  };
}

function tableToForm(t: AdminOpenTable): AdminOpenTableFormInput {
  return {
    id: t.id,
    title: t.title,
    placeName: t.placeName,
    city: t.city,
    area: t.area,
    address: t.address,
    coords: t.coords,
    category: t.category,
    locationAndTime: t.locationAndTime,
    schedule: t.schedule,
    scheduleIso: t.scheduleIso ?? '',
    goingCount: t.goingCount,
    goingNum: t.goingNum,
    capacity: t.capacity,
    entryFeeKes: t.entryFeeKes ?? 0,
    imageUrl: t.imageUrl ?? '',
    description: t.description,
    whyVisit: t.whyVisit,
    highlights: t.highlights,
    bestTime: t.bestTime,
    entryInfo: t.entryInfo,
    hostName: t.hostName,
    priceTier: t.priceTier,
    contactMethod: t.contactMethod,
    contactDetail: t.contactDetail ?? '',
    contactVerifyNote: t.contactVerifyNote ?? '',
    kidsAllowed: t.kidsAllowed,
    familyFriendly: t.familyFriendly,
    safeEnvironment: t.safeEnvironment,
    kidsVerifyNote: t.kidsVerifyNote ?? '',
    status: t.status,
  };
}

export const TablesPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();

  const [rows, setRows] = useState<AdminOpenTable[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OpenTableStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PlaceCategory>('all');
  const [cityFilter, setCityFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdminOpenTableFormInput>(createEmptyTableForm);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listOpenTables({
        page,
        pageSize,
        search,
        status: statusFilter,
        category: categoryFilter,
        location: cityFilter || 'all',
        sortBy,
        sortDir,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load open tables.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter, categoryFilter, cityFilter, sortBy, sortDir, onNotify]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleSortChange = (colKey: string) => {
    if (sortBy === colKey) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir('asc');
    }
    setPage(1);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(createEmptyTableForm());
    setDrawerOpen(true);
  };

  const openEdit = (table: AdminOpenTable) => {
    setEditingId(table.id);
    setForm(tableToForm(table));
    setDrawerOpen(true);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const compressed = await compressProfilePhoto(file, 1200);
      const url = await uploadAdminAvatar(compressed, 'tables');
      setForm((p) => ({ ...p, imageUrl: url }));
      onNotify(
        isPreviewMode
          ? 'Place photo converted to WebP and saved locally.'
          : 'Place photo converted to WebP and uploaded to avatars bucket.',
        'success',
      );
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Image upload failed.'}`, 'info');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateOpenTableInput({
      placeName: form.placeName,
      title: form.title,
      schedule: form.schedule,
      description: form.description,
      entryFeeKes: form.entryFeeKes,
      contactDetail: form.contactDetail && form.contactDetail.startsWith('http') ? form.contactDetail : undefined,
    });
    if (!check.valid) {
      onNotify(`Error: ${check.error}`, 'info');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateOpenTableAdmin(editingId, form);
        onNotify(`Updated table "${form.placeName}".`, 'success');
      } else {
        await createOpenTableAdmin(form);
        onNotify(`Created table "${form.placeName}".`, 'success');
      }
      setDrawerOpen(false);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to save open table.'}`, 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkStatus = async (ids: string[], status: OpenTableStatus) => {
    try {
      await bulkUpdateTableStatus(ids, status);
      onNotify(`Updated ${ids.length} table(s) to ${status}.`, 'success');
      setSelectedIds([]);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Bulk status update failed.'}`, 'info');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteIds || confirmDeleteIds.length === 0) return;
    setDeleting(true);
    try {
      await deleteOpenTablesAdmin(confirmDeleteIds);
      onNotify(`Deleted ${confirmDeleteIds.length} table(s).`, 'info');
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
      'thirdplace-open-tables.csv',
      [
        { label: 'ID', getValue: (r) => r.id },
        { label: 'Place Name', getValue: (r) => r.placeName },
        { label: 'Title', getValue: (r) => r.title },
        { label: 'City', getValue: (r) => r.city },
        { label: 'Area', getValue: (r) => r.area },
        { label: 'Category', getValue: (r) => r.category },
        { label: 'Status', getValue: (r) => r.status },
        { label: 'Entry KES', getValue: (r) => r.entryFeeKes ?? 0 },
        { label: 'Going', getValue: (r) => r.goingNum },
        { label: 'Host', getValue: (r) => r.hostName },
      ],
      rows,
    );
    void logCsvExportAdmin({
      resource: 'open_tables',
      filename: 'thirdplace-open-tables.csv',
      rowCount: rows.length,
    }).catch(() => {});
  };

  const columns: DataTableColumn<AdminOpenTable>[] = useMemo(
    () => [
      {
        key: 'place_name',
        label: 'Place & Title',
        sortKey: 'place_name',
        render: (row) => (
          <div className="min-w-[200px]">
            <div className="font-title font-semibold text-light-on-surface">{row.placeName}</div>
            <div className="font-body text-body-sm text-light-on-surface-variant truncate max-w-[260px]">
              {row.title}
            </div>
          </div>
        ),
      },
      {
        key: 'city',
        label: 'City / Category',
        sortKey: 'city',
        render: (row) => (
          <div>
            <div>
              {row.city}
              {row.area ? ` · ${row.area}` : ''}
            </div>
            <div className="font-mono text-[11px] text-light-primary">{row.category}</div>
          </div>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        sortKey: 'status',
        render: (row) => (
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[11px] ${
              row.status === 'open'
                ? 'bg-light-tertiary/15 text-light-tertiary'
                : row.status === 'full'
                  ? 'bg-light-surface-container text-light-primary'
                  : 'bg-light-error-container text-light-on-error-container'
            }`}
          >
            {row.status}
          </span>
        ),
      },
      {
        key: 'going_num',
        label: 'Attendance / Fee',
        sortKey: 'going_num',
        render: (row) => (
          <div className="font-mono text-mono-sm">
            <div>
              {row.goingNum}
              {row.capacity ? ` / ${row.capacity}` : ''} going
            </div>
            <div className="text-light-on-surface-variant">
              {row.entryFeeKes && row.entryFeeKes > 0 ? `KES ${row.entryFeeKes}` : 'Free'}
            </div>
          </div>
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
              onClick={() => openEdit(row)}
              aria-label={`Edit ${row.placeName}`}
              className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteIds([row.id])}
              aria-label={`Delete ${row.placeName}`}
              className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Open Tables & Places</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Manage all open tables, places, pricing, meetup, friendly &amp; couples tags, and status.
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
        searchPlaceholder="Search place, title, city, area, host..."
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
            <span>New table</span>
          </button>
        }
        bulkActions={[
          {
            id: 'open',
            label: 'Mark open',
            tone: 'primary',
            onClick: (ids) => void handleBulkStatus(ids, 'open'),
          },
          {
            id: 'full',
            label: 'Mark full',
            onClick: (ids) => void handleBulkStatus(ids, 'full'),
          },
          {
            id: 'cancelled',
            label: 'Cancel selected',
            onClick: (ids) => void handleBulkStatus(ids, 'cancelled'),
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
                setStatusFilter(e.target.value as 'all' | OpenTableStatus);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="full">Full</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'all' | PlaceCategory);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All categories</option>
              {PLACE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
              placeholder="City filter..."
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            />
          </>
        }
      />

      <SlideOver
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? `Edit ${form.placeName}` : 'Create Open Table'}
        subtitle={
          editingId ?? (isPreviewMode ? 'New local open table record' : 'New Supabase open_tables record')
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-table-form"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create table'}
            </button>
          </>
        }
      >
        <form id="admin-table-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Place Name *</label>
              <input
                type="text"
                required
                value={form.placeName}
                onChange={(e) => setForm((p) => ({ ...p, placeName: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Table Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">City *</label>
              <select
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value as KenyanCity }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                {KENYAN_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Area</label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as PlaceCategory }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                {PLACE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Host Name *</label>
              <input
                type="text"
                required
                value={form.hostName}
                onChange={(e) => setForm((p) => ({ ...p, hostName: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Schedule *</label>
              <input
                type="text"
                required
                value={form.schedule}
                onChange={(e) => setForm((p) => ({ ...p, schedule: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as OpenTableStatus }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="open">Open</option>
                <option value="full">Full</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Price Tier</label>
              <select
                value={form.priceTier ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    priceTier: (e.target.value || undefined) as PriceTier | undefined,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="">Unspecified</option>
                <option value="Cheap">Cheap</option>
                <option value="Common">Common</option>
                <option value="High-end">High-end</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Going #</label>
              <input
                type="number"
                min={0}
                value={form.goingNum}
                onChange={(e) => setForm((p) => ({ ...p, goingNum: Number(e.target.value) || 0 }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Capacity</label>
              <input
                type="number"
                min={1}
                value={form.capacity ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    capacity: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Entry Fee (KES)</label>
              <input
                type="number"
                min={0}
                value={form.entryFeeKes ?? 0}
                onChange={(e) =>
                  setForm((p) => ({ ...p, entryFeeKes: Number(e.target.value) || 0 }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Entry Info</label>
              <input
                type="text"
                value={form.entryInfo}
                onChange={(e) => setForm((p) => ({ ...p, entryInfo: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md">Place image</span>
              <label className="min-h-[38px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES}
                  disabled={uploadingImage}
                  onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
            </div>
            <input
              type="text"
              value={form.imageUrl ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
              placeholder="Image URL (optional)"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">Why Visit</label>
            <textarea
              rows={2}
              value={form.whyVisit}
              onChange={(e) => setForm((p) => ({ ...p, whyVisit: e.target.value }))}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Best Time</label>
              <input
                type="text"
                value={form.bestTime}
                onChange={(e) => setForm((p) => ({ ...p, bestTime: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Contact Method</label>
              <select
                value={form.contactMethod ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    contactMethod: (e.target.value || undefined) as ContactMethodType | undefined,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="">Unspecified</option>
                <option value="Website + Phone">Website + Phone</option>
                <option value="Email + Website + Phone">Email + Website + Phone</option>
                <option value="In-person / Phone (WhatsApp common)">
                  In-person / Phone (WhatsApp common)
                </option>
                <option value="In-person / no official contact; verify">
                  In-person / no official contact; verify
                </option>
                <option value="Unknown / verify">Unknown / verify</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Contact Detail</label>
              <input
                type="text"
                value={form.contactDetail ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, contactDetail: e.target.value }))}
                placeholder="Website URL, phone, or directions note"
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Meetups Welcome</label>
              <select
                value={form.kidsAllowed ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    kidsAllowed: (e.target.value || undefined) as KidsAllowedStatus | undefined,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="">Unspecified</option>
                <option value="Yes">Yes</option>
                <option value="Yes, with supervision + safety rules">
                  Yes, with supervision + safety rules
                </option>
                <option value="Likely">Likely</option>
                <option value="Likely, but unsupervised public; verify">
                  Likely, but unsupervised public; verify
                </option>
                <option value="Verify">Verify</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Friendly &amp; Couples</label>
              <select
                value={form.familyFriendly ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    familyFriendly: (e.target.value || undefined) as FamilyFriendlyStatus | undefined,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="">Unspecified</option>
                <option value="Yes">Yes</option>
                <option value="Yes (family); verify">Yes (family); verify</option>
                <option value="Likely">Likely</option>
                <option value="Likely (with supervision)">Likely (with supervision)</option>
                <option value="Limited">Limited</option>
                <option value="Verify">Verify</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Safe Environment</label>
              <select
                value={form.safeEnvironment ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    safeEnvironment: (e.target.value || undefined) as SafeEnvironmentStatus | undefined,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="">Unspecified</option>
                <option value="Yes (clear rules; verify)">Yes (clear rules; verify)</option>
                <option value="Yes (rules; verify)">Yes (rules; verify)</option>
                <option value="Verify; public space">Verify; public space</option>
                <option value="Likely">Likely</option>
                <option value="Limited (informal; cash; verify)">
                  Limited (informal; cash; verify)
                </option>
                <option value="Verify">Verify</option>
              </select>
            </div>
          </div>

          <TagChipsEditor
            label="Highlights"
            values={form.highlights}
            onChange={(highlights) => setForm((p) => ({ ...p, highlights }))}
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
        title="Delete open table(s)?"
        description={
          isPreviewMode
            ? `This removes ${confirmDeleteIds?.length ?? 0} open table record(s) from the local directory.`
            : `This permanently removes ${confirmDeleteIds?.length ?? 0} open table record(s) from Supabase.`
        }
        confirmLabel="Delete permanently"
      />
    </div>
  );
};
