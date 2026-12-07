import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { validateMeetupRequestInput } from '../../lib/validation';
import type { MeetupRequestStatus } from '../../types';
import { logCsvExportAdmin } from '../api/auditLog';
import { subscribeAdminRealtime } from '../api/realtime';
import {
  bulkUpdateRequestStatus,
  createMeetupRequestAdmin,
  deleteMeetupRequestsAdmin,
  listMeetupRequests,
  updateMeetupRequestAdmin,
} from '../api/requests';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { SlideOver } from '../components/SlideOver';
import { exportRowsToCsv } from '../mappers';
import type { AdminMeetupRequest, AdminMeetupRequestFormInput, SortDirection } from '../types';

function createEmptyRequestForm(): AdminMeetupRequestFormInput {
  return {
    recipientUserId: '',
    personId: '',
    personName: '',
    personAvatarUrl: '',
    neighborhood: '',
    spot: '',
    slotLabel: '',
    slotIso: new Date().toISOString(),
    note: '',
    status: 'pending',
  };
}

function requestToForm(r: AdminMeetupRequest): AdminMeetupRequestFormInput {
  return {
    id: r.id,
    recipientUserId: r.recipientUserId ?? '',
    personId: r.personId,
    personName: r.personName,
    personAvatarUrl: r.personAvatarUrl ?? '',
    neighborhood: r.neighborhood,
    spot: r.spot,
    slotLabel: r.slotLabel,
    slotIso: r.slotIso,
    note: r.note,
    status: r.status,
  };
}

export const RequestsPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();

  const [rows, setRows] = useState<AdminMeetupRequest[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MeetupRequestStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdminMeetupRequestFormInput>(createEmptyRequestForm);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listMeetupRequests({
        page,
        pageSize,
        search,
        status: statusFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy,
        sortDir,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load meetup requests.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter, dateFrom, dateTo, sortBy, sortDir, onNotify]);

  useEffect(() => {
    void loadRows();
    const unsubscribe = subscribeAdminRealtime({
      onRequestChange: () => {
        void loadRows();
      },
    });
    return unsubscribe;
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
    setForm(createEmptyRequestForm());
    setDrawerOpen(true);
  };

  const openEdit = (req: AdminMeetupRequest) => {
    setEditingId(req.id);
    setForm(requestToForm(req));
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateMeetupRequestInput({
      personId: form.personId,
      spot: form.spot,
      slotLabel: form.slotLabel,
      note: form.note,
    });
    if (!check.valid) {
      onNotify(`Error: ${check.error}`, 'info');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateMeetupRequestAdmin(editingId, form);
        onNotify('Updated meetup request.', 'success');
      } else {
        await createMeetupRequestAdmin(form);
        onNotify('Created meetup request.', 'success');
      }
      setDrawerOpen(false);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to save request.'}`, 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (id: string, status: MeetupRequestStatus) => {
    try {
      await bulkUpdateRequestStatus([id], status);
      onNotify(`Request marked ${status}.`, 'success');
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to update status.'}`, 'info');
    }
  };

  const handleBulkStatus = async (ids: string[], status: MeetupRequestStatus) => {
    try {
      await bulkUpdateRequestStatus(ids, status);
      onNotify(`Updated ${ids.length} request(s) to ${status}.`, 'success');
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
      await deleteMeetupRequestsAdmin(confirmDeleteIds);
      onNotify(`Deleted ${confirmDeleteIds.length} meetup request(s).`, 'info');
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
      'thirdplace-meetup-requests.csv',
      [
        { label: 'ID', getValue: (r) => r.id },
        { label: 'Person ID', getValue: (r) => r.personId },
        { label: 'Person Name', getValue: (r) => r.personName },
        { label: 'Neighborhood', getValue: (r) => r.neighborhood },
        { label: 'Spot', getValue: (r) => r.spot },
        { label: 'Slot', getValue: (r) => r.slotLabel },
        { label: 'Status', getValue: (r) => r.status },
        { label: 'Note', getValue: (r) => r.note },
        { label: 'Created At', getValue: (r) => r.createdAtIso },
      ],
      rows,
    );
    void logCsvExportAdmin({
      resource: 'meetup_requests',
      filename: 'thirdplace-meetup-requests.csv',
      rowCount: rows.length,
    }).catch(() => {});
  };

  const columns: DataTableColumn<AdminMeetupRequest>[] = useMemo(
    () => [
      {
        key: 'person_name',
        label: 'Neighbor',
        sortKey: 'person_name',
        render: (row) => (
          <div>
            <div className="font-title font-semibold">{row.personName}</div>
            <div className="font-mono text-[11px] text-light-outline">{row.personId}</div>
          </div>
        ),
      },
      {
        key: 'spot',
        label: 'Spot & Slot',
        sortKey: 'spot',
        render: (row) => (
          <div>
            <div>{row.spot}</div>
            <div className="font-body text-body-sm text-light-on-surface-variant">
              {row.neighborhood} · {row.slotLabel}
            </div>
          </div>
        ),
      },
      {
        key: 'note',
        label: 'Intro Note',
        render: (row) => (
          <p className="font-body text-body-sm text-light-on-surface-variant max-w-[280px] line-clamp-2">
            {row.note}
          </p>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        sortKey: 'status',
        render: (row) => (
          <select
            aria-label={`Change status for ${row.personName}`}
            value={row.status}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => void handleQuickStatus(row.id, e.target.value as MeetupRequestStatus)}
            className="min-h-[36px] px-2.5 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-[12px]"
          >
            <option value="pending">pending</option>
            <option value="accepted">accepted</option>
            <option value="declined">declined</option>
            <option value="cancelled">cancelled</option>
          </select>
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
              onClick={() => openEdit(row)}
              aria-label={`Edit request ${row.id}`}
              className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteIds([row.id])}
              aria-label={`Delete request ${row.id}`}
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
        <h1 className="font-headline text-headline-lg text-light-on-surface">Meetup Requests</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Monitor, update, create, or delete neighbor meetup requests in real time.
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
        searchPlaceholder="Search neighbor, neighborhood, spot, note..."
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
            <span>New request</span>
          </button>
        }
        bulkActions={[
          {
            id: 'accept',
            label: 'Mark accepted',
            tone: 'primary',
            onClick: (ids) => void handleBulkStatus(ids, 'accepted'),
          },
          {
            id: 'decline',
            label: 'Mark declined',
            onClick: (ids) => void handleBulkStatus(ids, 'declined'),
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
                setStatusFilter(e.target.value as 'all' | MeetupRequestStatus);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
            <input
              type="date"
              aria-label="To date"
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
        title={editingId ? 'Edit Meetup Request' : 'Create Meetup Request'}
        subtitle={
          editingId ?? (isPreviewMode ? 'New local meetup request record' : 'New Supabase meetup_requests record')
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
              form="admin-request-form"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create request'}
            </button>
          </>
        }
      >
        <form id="admin-request-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Person ID *</label>
              <input
                type="text"
                required
                value={form.personId}
                onChange={(e) => setForm((p) => ({ ...p, personId: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Person Name *</label>
              <input
                type="text"
                required
                value={form.personName}
                onChange={(e) => setForm((p) => ({ ...p, personName: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">
              Recipient User ID (auto-derived from Person ID if blank)
            </label>
            <input
              type="text"
              value={form.recipientUserId ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, recipientUserId: e.target.value }))}
              placeholder="UUID of recipient auth user"
              className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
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
              <label className="block font-label text-label-md mb-1">Spot *</label>
              <input
                type="text"
                required
                value={form.spot}
                onChange={(e) => setForm((p) => ({ ...p, spot: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-md mb-1">Slot Label *</label>
              <input
                type="text"
                required
                value={form.slotLabel}
                onChange={(e) => setForm((p) => ({ ...p, slotLabel: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              />
            </div>
            <div>
              <label className="block font-label text-label-md mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.target.value as MeetupRequestStatus }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="pending">pending</option>
                <option value="accepted">accepted</option>
                <option value="declined">declined</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">Intro Note *</label>
            <textarea
              required
              rows={4}
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>
        </form>
      </SlideOver>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteIds)}
        onClose={() => setConfirmDeleteIds(null)}
        onConfirm={() => void handleConfirmDelete()}
        busy={deleting}
        title="Delete meetup request(s)?"
        description={
          isPreviewMode
            ? `This removes ${confirmDeleteIds?.length ?? 0} meetup request(s) from local storage.`
            : `This permanently deletes ${confirmDeleteIds?.length ?? 0} meetup request(s) from Supabase.`
        }
        confirmLabel="Delete permanently"
      />
    </div>
  );
};
