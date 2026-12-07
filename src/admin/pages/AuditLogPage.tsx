import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import { listAuditLogs, logCsvExportAdmin } from '../api/auditLog';
import { useAdminContext } from '../components/AdminRoute';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { SlideOver } from '../components/SlideOver';
import { exportRowsToCsv } from '../mappers';
import type { AdminAuditLogEntry, SortDirection } from '../types';

export const AuditLogPage: React.FC = () => {
  const { onNotify } = useAdminContext();

  const [rows, setRows] = useState<AdminAuditLogEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [tableFilter, setTableFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inspectEntry, setInspectEntry] = useState<AdminAuditLogEntry | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAuditLogs({
        page,
        pageSize,
        search,
        status: actionFilter,
        category: tableFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy,
        sortDir,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load audit logs.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, actionFilter, tableFilter, dateFrom, dateTo, sortBy, sortDir, onNotify]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleSortChange = (colKey: string) => {
    if (sortBy === colKey) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'thirdplace-admin-audit-log.csv',
      [
        { label: 'ID', getValue: (r) => r.id },
        { label: 'Admin UUID', getValue: (r) => r.adminId ?? '' },
        { label: 'Action', getValue: (r) => r.action },
        { label: 'Table', getValue: (r) => r.tableName },
        { label: 'Row ID', getValue: (r) => r.rowId },
        { label: 'Details', getValue: (r) => r.details },
        { label: 'Created At', getValue: (r) => r.createdAtIso },
      ],
      rows,
    );
    void logCsvExportAdmin({
      resource: 'admin_audit_log',
      filename: 'thirdplace-admin-audit-log.csv',
      rowCount: rows.length,
    }).catch(() => {});
  };

  const columns: DataTableColumn<AdminAuditLogEntry>[] = useMemo(
    () => [
      {
        key: 'action',
        label: 'Action',
        sortKey: 'action',
        render: (row) => (
          <span className="px-2 py-0.5 rounded bg-light-surface-container font-mono text-[12px] text-light-primary">
            {row.action}
          </span>
        ),
      },
      {
        key: 'table_name',
        label: 'Table / Resource',
        sortKey: 'table_name',
        render: (row) => <span className="font-mono text-mono-sm">{row.tableName}</span>,
      },
      {
        key: 'row_id',
        label: 'Row ID',
        sortKey: 'row_id',
        render: (row) => (
          <span className="font-mono text-[11px] text-light-on-surface-variant block max-w-[220px] truncate">
            {row.rowId}
          </span>
        ),
      },
      {
        key: 'admin_id',
        label: 'Admin UUID',
        render: (row) => (
          <span className="font-mono text-[11px] text-light-outline block max-w-[160px] truncate">
            {row.adminId ?? 'system'}
          </span>
        ),
      },
      {
        key: 'created_at',
        label: 'Timestamp',
        sortKey: 'created_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
            {new Date(row.createdAtIso).toLocaleString('en-KE')}
          </span>
        ),
      },
      {
        key: 'inspect',
        label: 'Details',
        render: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInspectEntry(row);
            }}
            className="min-h-[36px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>JSON</span>
          </button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Admin Audit Log</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Append-only history of every admin create, update, delete, role change, and user
          moderation event.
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
        searchPlaceholder="Search action, table, or row ID..."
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
        onRefresh={() => void loadLogs()}
        onExportCsv={handleExportCsv}
        onRowClick={setInspectEntry}
        filtersSlot={
          <>
            <select
              aria-label="Filter by action"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            >
              <option value="all">All actions</option>
              <option value="create">create</option>
              <option value="update">update</option>
              <option value="suspend">suspend</option>
              <option value="delete">delete</option>
              <option value="bulk_update">bulk_update</option>
              <option value="bulk_delete">bulk_delete</option>
              <option value="export_csv">export_csv</option>
              <option value="grant_admin">grant_admin</option>
              <option value="revoke_admin">revoke_admin</option>
              <option value="ban_user">ban_user</option>
              <option value="unban_user">unban_user</option>
              <option value="delete_user">delete_user</option>
              <option value="reset_password">reset_password</option>
              <option value="upload_media">upload_media</option>
              <option value="delete_media">delete_media</option>
            </select>

            <select
              aria-label="Filter by table"
              value={tableFilter}
              onChange={(e) => {
                setTableFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            >
              <option value="all">All tables</option>
              <option value="neighbors">neighbors</option>
              <option value="open_tables">open_tables</option>
              <option value="meetup_requests">meetup_requests</option>
              <option value="table_rsvps">table_rsvps</option>
              <option value="favorites">favorites</option>
              <option value="blocked_neighbors">blocked_neighbors</option>
              <option value="safety_reports">safety_reports</option>
              <option value="overview_summary">overview_summary</option>
              <option value="admin_audit_log">admin_audit_log</option>
              <option value="admins">admins</option>
              <option value="auth.users">auth.users</option>
              <option value="storage.objects">storage.objects</option>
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
        isOpen={Boolean(inspectEntry)}
        onClose={() => setInspectEntry(null)}
        title={inspectEntry ? `${inspectEntry.action} · ${inspectEntry.tableName}` : 'Audit entry'}
        subtitle={inspectEntry?.id}
        widthClass="max-w-lg"
      >
        {inspectEntry && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low space-y-1.5 font-mono text-mono-sm">
              <div>Admin UUID: {inspectEntry.adminId ?? 'system'}</div>
              <div>Row ID: {inspectEntry.rowId}</div>
              <div>Time: {new Date(inspectEntry.createdAtIso).toLocaleString('en-KE')}</div>
            </div>
            <div>
              <div className="font-label text-label-md mb-1.5">Details JSON</div>
              <pre className="p-3.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-mono text-[12px] overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(inspectEntry.details, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </SlideOver>
    </div>
  );
};
