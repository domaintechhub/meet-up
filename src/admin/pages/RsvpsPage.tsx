import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Heart, Plus, Trash2 } from 'lucide-react';
import { logCsvExportAdmin } from '../api/auditLog';
import { listNeighbors } from '../api/neighbors';
import { subscribeAdminRealtime } from '../api/realtime';
import {
  bulkUpdateRsvpKind,
  createBlockedNeighborAdmin,
  createFavoriteAdmin,
  createTableRsvpAdmin,
  deleteBlockedNeighborsAdmin,
  deleteFavoritesAdmin,
  deleteTableRsvpsAdmin,
  listBlockedNeighbors,
  listFavorites,
  listTableRsvps,
} from '../api/rsvps';
import { listOpenTables } from '../api/tables';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { SlideOver } from '../components/SlideOver';
import { exportRowsToCsv } from '../mappers';
import type {
  AdminBlockedNeighbor,
  AdminFavorite,
  AdminTableRsvp,
  FavoriteTargetType,
  RsvpKind,
  SortDirection,
} from '../types';

interface TableSummary {
  placeName: string;
  city: string;
  entryFeeKes: number;
}

interface NeighborSummary {
  name: string;
  neighborhood: string;
}

type ActiveTab = 'rsvps' | 'favorites' | 'blocked';

export const RsvpsPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();
  const [tab, setTab] = useState<ActiveTab>('rsvps');

  // Shared query controls reset cleanly when changing tabs
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);

  const [rsvps, setRsvps] = useState<AdminTableRsvp[]>([]);
  const [favorites, setFavorites] = useState<AdminFavorite[]>([]);
  const [blocked, setBlocked] = useState<AdminBlockedNeighbor[]>([]);
  const [tableLookup, setTableLookup] = useState<Record<string, TableSummary>>({});
  const [neighborLookup, setNeighborLookup] = useState<Record<string, NeighborSummary>>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [targetIdInput, setTargetIdInput] = useState('');
  const [userIdInput, setUserIdInput] = useState('');
  const [rsvpKindInput, setRsvpKindInput] = useState<RsvpKind>('joined');
  const [favoriteTypeInput, setFavoriteTypeInput] = useState<FavoriteTargetType>('table');

  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const switchTab = (next: ActiveTab) => {
    setTab(next);
    setPage(1);
    setSearch('');
    setStatusFilter('all');
    setSortBy('created_at');
    setSortDir('desc');
    setSelectedIds([]);
  };

  const loadLookups = useCallback(async () => {
    try {
      const [tablesRes, neighborsRes] = await Promise.all([
        listOpenTables({ page: 1, pageSize: 200 }),
        listNeighbors({ page: 1, pageSize: 200 }),
      ]);
      const nextTables: Record<string, TableSummary> = {};
      for (const t of tablesRes.rows) {
        nextTables[t.id] = {
          placeName: t.placeName,
          city: t.city,
          entryFeeKes: t.entryFeeKes ?? 0,
        };
      }
      const nextNeighbors: Record<string, NeighborSummary> = {};
      for (const n of neighborsRes.rows) {
        nextNeighbors[n.id] = {
          name: n.name,
          neighborhood: n.neighborhood,
        };
      }
      setTableLookup(nextTables);
      setNeighborLookup(nextNeighbors);
    } catch {
      // Non-fatal: fallback to raw IDs if directory lookup fails
    }
  }, []);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {
        page,
        pageSize,
        search,
        status: statusFilter,
        sortBy,
        sortDir,
      };
      if (tab === 'rsvps') {
        const [res] = await Promise.all([listTableRsvps(query), loadLookups()]);
        setRsvps(res.rows);
        setTotalCount(res.totalCount);
      } else if (tab === 'favorites') {
        const [res] = await Promise.all([listFavorites(query), loadLookups()]);
        setFavorites(res.rows);
        setTotalCount(res.totalCount);
      } else {
        const [res] = await Promise.all([listBlockedNeighbors(query), loadLookups()]);
        setBlocked(res.rows);
        setTotalCount(res.totalCount);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load records.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [tab, page, pageSize, search, statusFilter, sortBy, sortDir, onNotify, loadLookups]);

  useEffect(() => {
    void loadRows();
    const unsubscribe = subscribeAdminRealtime({
      onDirectoryChange: () => {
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetIdInput.trim()) {
      onNotify('Error: Target ID is required.', 'info');
      return;
    }

    setSaving(true);
    try {
      if (tab === 'rsvps') {
        await createTableRsvpAdmin({
          tableId: targetIdInput,
          kind: rsvpKindInput,
          userId: userIdInput || undefined,
        });
        onNotify('Created table RSVP record.', 'success');
      } else if (tab === 'favorites') {
        await createFavoriteAdmin({
          targetType: favoriteTypeInput,
          targetId: targetIdInput,
          userId: userIdInput || undefined,
        });
        onNotify('Created favorite record.', 'success');
      } else {
        await createBlockedNeighborAdmin({
          personId: targetIdInput,
          userId: userIdInput || undefined,
        });
        onNotify('Created blocked neighbor record.', 'success');
      }
      setCreateOpen(false);
      setTargetIdInput('');
      setUserIdInput('');
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to create record.'}`, 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteIds || confirmDeleteIds.length === 0) return;
    setDeleting(true);
    try {
      if (tab === 'rsvps') {
        await deleteTableRsvpsAdmin(confirmDeleteIds);
      } else if (tab === 'favorites') {
        await deleteFavoritesAdmin(confirmDeleteIds);
      } else {
        await deleteBlockedNeighborsAdmin(confirmDeleteIds);
      }
      onNotify(`Deleted ${confirmDeleteIds.length} record(s).`, 'info');
      setSelectedIds([]);
      setConfirmDeleteIds(null);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Delete failed.'}`, 'info');
    } finally {
      setDeleting(false);
    }
  };

  const rsvpColumns: DataTableColumn<AdminTableRsvp>[] = useMemo(
    () => [
      {
        key: 'table_id',
        label: 'Open Table',
        sortKey: 'table_id',
        render: (row) => {
          const table = tableLookup[row.tableId];
          return (
            <div className="min-w-0">
              <div className="font-title text-body-md font-semibold text-light-on-surface truncate">
                {table ? table.placeName : row.tableId}
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant truncate">
                {table
                  ? `${table.city} · ${
                      table.entryFeeKes > 0
                        ? `KES ${table.entryFeeKes.toLocaleString('en-KE')}`
                        : 'Free entry'
                    } · ${row.tableId}`
                  : row.tableId}
              </div>
            </div>
          );
        },
      },
      {
        key: 'user_id',
        label: 'User ID',
        render: (row) => (
          <span className="font-mono text-[11px] text-light-on-surface-variant">{row.userId}</span>
        ),
      },
      {
        key: 'kind',
        label: 'Kind',
        sortKey: 'kind',
        render: (row) => (
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[11px] ${
              row.kind === 'joined'
                ? 'bg-light-tertiary/15 text-light-tertiary'
                : 'bg-light-surface-container text-light-primary'
            }`}
          >
            {row.kind}
          </span>
        ),
      },
      {
        key: 'created_at',
        label: 'Created',
        sortKey: 'created_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            {new Date(row.createdAtIso).toLocaleString('en-KE')}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => (
          <button
            type="button"
            onClick={() => setConfirmDeleteIds([row.id])}
            aria-label={`Delete RSVP ${row.id}`}
            className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        ),
      },
    ],
    [tableLookup],
  );

  const favoriteColumns: DataTableColumn<AdminFavorite>[] = useMemo(
    () => [
      {
        key: 'target_type',
        label: 'Target Type',
        sortKey: 'target_type',
        render: (row) => (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EC4899]/10 text-[#EC4899] font-mono text-[11px]">
            <Heart className="w-3 h-3 fill-[#EC4899]" aria-hidden="true" />
            {row.targetType === 'table' ? 'Place / Table' : 'Neighbor'}
          </span>
        ),
      },
      {
        key: 'target_id',
        label: 'Liked Target',
        sortKey: 'target_id',
        render: (row) => {
          const table = row.targetType === 'table' ? tableLookup[row.targetId] : undefined;
          const neighbor = row.targetType === 'person' ? neighborLookup[row.targetId] : undefined;
          const displayName = table?.placeName || neighbor?.name || row.targetId;
          const subtext = table
            ? `${table.city} · ${
                table.entryFeeKes > 0
                  ? `KES ${table.entryFeeKes.toLocaleString('en-KE')}`
                  : 'Free entry'
              } · ${row.targetId}`
            : neighbor
              ? `${neighbor.neighborhood} · ${row.targetId}`
              : row.targetId;
          return (
            <div className="min-w-0">
              <div className="font-title text-body-md font-semibold text-light-on-surface truncate">
                {displayName}
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant truncate">
                {subtext}
              </div>
            </div>
          );
        },
      },
      {
        key: 'user_id',
        label: 'User ID',
        render: (row) => (
          <span className="font-mono text-[11px] text-light-on-surface-variant">{row.userId}</span>
        ),
      },
      {
        key: 'created_at',
        label: 'Created',
        sortKey: 'created_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            {new Date(row.createdAtIso).toLocaleString('en-KE')}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => (
          <button
            type="button"
            onClick={() => setConfirmDeleteIds([row.id])}
            aria-label={`Delete favorite ${row.id}`}
            className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        ),
      },
    ],
    [tableLookup, neighborLookup],
  );

  const blockedColumns: DataTableColumn<AdminBlockedNeighbor>[] = useMemo(
    () => [
      {
        key: 'person_id',
        label: 'Blocked Neighbor',
        sortKey: 'person_id',
        render: (row) => {
          const neighbor = neighborLookup[row.personId];
          return (
            <div className="min-w-0">
              <div className="font-title text-body-md font-semibold text-light-on-surface truncate">
                {neighbor ? neighbor.name : row.personId}
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant truncate">
                {neighbor ? `${neighbor.neighborhood} · ${row.personId}` : row.personId}
              </div>
            </div>
          );
        },
      },
      {
        key: 'user_id',
        label: 'Blocking User ID',
        render: (row) => (
          <span className="font-mono text-[11px] text-light-on-surface-variant">{row.userId}</span>
        ),
      },
      {
        key: 'created_at',
        label: 'Created',
        sortKey: 'created_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            {new Date(row.createdAtIso).toLocaleString('en-KE')}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => (
          <button
            type="button"
            onClick={() => setConfirmDeleteIds([row.id])}
            aria-label={`Unblock link ${row.personId}`}
            className="min-h-[38px] min-w-[38px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        ),
      },
    ],
    [neighborLookup],
  );

  const handleExportCsv = () => {
    if (tab === 'rsvps') {
      exportRowsToCsv(
        'thirdplace-table-rsvps.csv',
        [
          { label: 'ID', getValue: (r) => r.id },
          { label: 'User ID', getValue: (r) => r.userId },
          { label: 'Place Name', getValue: (r) => tableLookup[r.tableId]?.placeName ?? '' },
          { label: 'Table ID', getValue: (r) => r.tableId },
          { label: 'Kind', getValue: (r) => r.kind },
          { label: 'Created At', getValue: (r) => r.createdAtIso },
        ],
        rsvps,
      );
      void logCsvExportAdmin({
        resource: 'table_rsvps',
        filename: 'thirdplace-table-rsvps.csv',
        rowCount: rsvps.length,
      }).catch(() => {});
    } else if (tab === 'favorites') {
      exportRowsToCsv(
        'thirdplace-favorites.csv',
        [
          { label: 'ID', getValue: (r) => r.id },
          { label: 'User ID', getValue: (r) => r.userId },
          { label: 'Type', getValue: (r) => r.targetType },
          {
            label: 'Target Name',
            getValue: (r) =>
              r.targetType === 'table'
                ? (tableLookup[r.targetId]?.placeName ?? '')
                : (neighborLookup[r.targetId]?.name ?? ''),
          },
          { label: 'Target ID', getValue: (r) => r.targetId },
          { label: 'Created At', getValue: (r) => r.createdAtIso },
        ],
        favorites,
      );
      void logCsvExportAdmin({
        resource: 'favorites',
        filename: 'thirdplace-favorites.csv',
        rowCount: favorites.length,
      }).catch(() => {});
    } else {
      exportRowsToCsv(
        'thirdplace-blocked-neighbors.csv',
        [
          { label: 'User ID', getValue: (r) => r.userId },
          { label: 'Blocked Neighbor', getValue: (r) => neighborLookup[r.personId]?.name ?? '' },
          { label: 'Blocked Person ID', getValue: (r) => r.personId },
          { label: 'Created At', getValue: (r) => r.createdAtIso },
        ],
        blocked,
      );
      void logCsvExportAdmin({
        resource: 'blocked_neighbors',
        filename: 'thirdplace-blocked-neighbors.csv',
        rowCount: blocked.length,
      }).catch(() => {});
    }
  };

  const addButton = (
    <button
      type="button"
      onClick={() => setCreateOpen(true)}
      className="min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg inline-flex items-center gap-1.5 cursor-pointer"
    >
      <Plus className="w-4 h-4" aria-hidden="true" />
      <span>
        {tab === 'rsvps' ? 'Add RSVP' : tab === 'favorites' ? 'Add favorite' : 'Add block'}
      </span>
    </button>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          RSVPs, Favorites & Blocks
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Inspect and manage table RSVPs, saved favorites, and user-level neighbor blocks.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3">
        {(
          [
            { key: 'rsvps', label: 'Table RSVPs' },
            { key: 'favorites', label: 'Favorites' },
            { key: 'blocked', label: 'Blocked Neighbors' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => switchTab(item.key)}
            className={`min-h-[42px] px-4 py-2 rounded-lg font-label text-label-lg cursor-pointer transition-colors ${
              tab === item.key
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'rsvps' && (
        <DataTable
          columns={rsvpColumns}
          rows={rsvps}
          totalCount={totalCount}
          page={page}
          pageSize={pageSize}
          loading={loading}
          error={error}
          search={search}
          searchPlaceholder="Search table ID or full user UUID..."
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
          headerActions={addButton}
          bulkActions={[
            {
              id: 'joined',
              label: 'Set joined',
              tone: 'primary',
              onClick: async (ids) => {
                try {
                  await bulkUpdateRsvpKind(ids, 'joined');
                  onNotify(`Updated ${ids.length} RSVP(s) to joined.`, 'success');
                  setSelectedIds([]);
                  await loadRows();
                } catch (err) {
                  onNotify(
                    `Error: ${err instanceof Error ? err.message : 'Bulk update failed.'}`,
                    'info',
                  );
                }
              },
            },
            {
              id: 'waitlist',
              label: 'Set waitlist',
              onClick: async (ids) => {
                try {
                  await bulkUpdateRsvpKind(ids, 'waitlist');
                  onNotify(`Updated ${ids.length} RSVP(s) to waitlist.`, 'success');
                  setSelectedIds([]);
                  await loadRows();
                } catch (err) {
                  onNotify(
                    `Error: ${err instanceof Error ? err.message : 'Bulk update failed.'}`,
                    'info',
                  );
                }
              },
            },
            {
              id: 'delete',
              label: 'Delete selected',
              tone: 'danger',
              onClick: (ids) => setConfirmDeleteIds(ids),
            },
          ]}
          filtersSlot={
            <select
              aria-label="Filter by RSVP kind"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All RSVP kinds</option>
              <option value="joined">Joined</option>
              <option value="waitlist">Waitlist</option>
            </select>
          }
        />
      )}

      {tab === 'favorites' && (
        <DataTable
          columns={favoriteColumns}
          rows={favorites}
          totalCount={totalCount}
          page={page}
          pageSize={pageSize}
          loading={loading}
          error={error}
          search={search}
          searchPlaceholder="Search target ID or full user UUID..."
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
          headerActions={addButton}
          bulkActions={[
            {
              id: 'delete',
              label: 'Delete selected',
              tone: 'danger',
              onClick: (ids) => setConfirmDeleteIds(ids),
            },
          ]}
          filtersSlot={
            <select
              aria-label="Filter by favorite type"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All target types</option>
              <option value="person">Person</option>
              <option value="table">Table</option>
            </select>
          }
        />
      )}

      {tab === 'blocked' && (
        <DataTable
          columns={blockedColumns}
          rows={blocked}
          totalCount={totalCount}
          page={page}
          pageSize={pageSize}
          loading={loading}
          error={error}
          search={search}
          searchPlaceholder="Search blocked person ID or full user UUID..."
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
          headerActions={addButton}
          bulkActions={[
            {
              id: 'delete',
              label: 'Remove selected blocks',
              tone: 'danger',
              onClick: (ids) => setConfirmDeleteIds(ids),
            },
          ]}
        />
      )}

      <SlideOver
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          tab === 'rsvps'
            ? 'Add Table RSVP'
            : tab === 'favorites'
              ? 'Add Favorite'
              : 'Add Blocked Neighbor Link'
        }
        widthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-social-create-form"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Create record'}
            </button>
          </>
        }
      >
        <form id="admin-social-create-form" onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {tab === 'rsvps' && (
            <div>
              <label className="block font-label text-label-md mb-1">RSVP Kind</label>
              <select
                value={rsvpKindInput}
                onChange={(e) => setRsvpKindInput(e.target.value as RsvpKind)}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="joined">joined</option>
                <option value="waitlist">waitlist</option>
              </select>
            </div>
          )}

          {tab === 'favorites' && (
            <div>
              <label className="block font-label text-label-md mb-1">Target Type</label>
              <select
                value={favoriteTypeInput}
                onChange={(e) => setFavoriteTypeInput(e.target.value as FavoriteTargetType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <option value="table">table</option>
                <option value="person">person</option>
              </select>
            </div>
          )}

          <div>
            <label className="block font-label text-label-md mb-1">
              {tab === 'rsvps' ? 'Table ID *' : tab === 'favorites' ? 'Target ID *' : 'Person ID *'}
            </label>
            <input
              type="text"
              required
              value={targetIdInput}
              onChange={(e) => setTargetIdInput(e.target.value)}
              placeholder="e.g. arbor-kilimani or neighbor-1"
              className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
          </div>

          <div>
            <label className="block font-label text-label-md mb-1">
              {isPreviewMode
                ? 'Actor ID (optional)'
                : 'User UUID (leave blank to use your admin UUID)'}
            </label>
            <input
              type="text"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
              placeholder={isPreviewMode ? 'Optional actor label' : 'Optional auth.users UUID'}
              className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
          </div>
        </form>
      </SlideOver>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteIds)}
        onClose={() => setConfirmDeleteIds(null)}
        onConfirm={() => void handleConfirmDelete()}
        busy={deleting}
        title="Delete record(s)?"
        description={
          isPreviewMode
            ? `This removes ${confirmDeleteIds?.length ?? 0} record(s) from local browser storage.`
            : `This removes ${confirmDeleteIds?.length ?? 0} record(s) permanently from Supabase.`
        }
        confirmLabel="Delete permanently"
      />
    </div>
  );
};
