import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Flag, PauseCircle, Plus, Star, Trash2 } from 'lucide-react';
import { validateSafetyReportInput } from '../../lib/validation';
import type { MeetupReview, SafetyReportStatus } from '../../types';
import { logCsvExportAdmin } from '../api/auditLog';
import { subscribeAdminRealtime } from '../api/realtime';
import {
  activateNeighborFromReport,
  bulkUpdateReportStatus,
  createSafetyReportAdmin,
  deleteNeighborFromReport,
  deleteSafetyReportsAdmin,
  fetchReportedNeighborById,
  listFlaggedReviewsAdmin,
  listSafetyReports,
  moderateReviewAdmin,
  pauseNeighborFromReport,
  updateSafetyReportStatus,
} from '../api/reports';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { SlideOver } from '../components/SlideOver';
import { exportRowsToCsv } from '../mappers';
import type { AdminNeighbor, AdminSafetyReport, SortDirection } from '../types';

export const ReportsPage: React.FC = () => {
  const { isPreviewMode, onNotify } = useAdminContext();

  const [rows, setRows] = useState<AdminSafetyReport[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SafetyReportStatus>('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inspectReport, setInspectReport] = useState<AdminSafetyReport | null>(null);
  const [inspectStatus, setInspectStatus] = useState<SafetyReportStatus>('submitted');
  const [inspectNote, setInspectNote] = useState('');
  const [reportedNeighbor, setReportedNeighbor] = useState<AdminNeighbor | null>(null);
  const [loadingNeighbor, setLoadingNeighbor] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newPersonId, setNewPersonId] = useState('');
  const [newPersonName, setNewPersonName] = useState('');
  const [newReason, setNewReason] = useState('Inappropriate behavior');
  const [newNote, setNewNote] = useState('');
  const [creating, setCreating] = useState(false);

  const [confirmDeleteReportIds, setConfirmDeleteReportIds] = useState<string[] | null>(null);
  const [confirmDeleteNeighborId, setConfirmDeleteNeighborId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const [flaggedReviews, setFlaggedReviews] = useState<MeetupReview[]>([]);
  const [loadingFlaggedReviews, setLoadingFlaggedReviews] = useState(true);
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listSafetyReports({
        page,
        pageSize,
        search,
        status: statusFilter,
        sortBy,
        sortDir,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load safety reports.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter, sortBy, sortDir, onNotify]);

  const loadFlaggedReviews = useCallback(async () => {
    setLoadingFlaggedReviews(true);
    try {
      setFlaggedReviews(await listFlaggedReviewsAdmin());
    } catch (err) {
      onNotify(
        `Error: ${err instanceof Error ? err.message : 'Could not load flagged reviews.'}`,
        'info',
      );
    } finally {
      setLoadingFlaggedReviews(false);
    }
  }, [onNotify]);

  const handleModerateReview = async (
    reviewId: string,
    action: 'hide' | 'unhide' | 'dismiss_flag',
  ) => {
    setBusyReviewId(reviewId);
    try {
      await moderateReviewAdmin(reviewId, action);
      onNotify(
        action === 'hide'
          ? 'Review hidden from public profiles.'
          : action === 'unhide'
            ? 'Review restored.'
            : 'Review flag dismissed.',
        'success',
      );
      await loadFlaggedReviews();
    } catch (err) {
      onNotify(
        `Error: ${err instanceof Error ? err.message : 'Could not moderate review.'}`,
        'info',
      );
    } finally {
      setBusyReviewId(null);
    }
  };

  useEffect(() => {
    void loadRows();
    void loadFlaggedReviews();
    const unsubscribe = subscribeAdminRealtime({
      onReportChange: () => {
        void loadRows();
      },
    });
    return unsubscribe;
  }, [loadRows, loadFlaggedReviews]);

  const handleSortChange = (colKey: string) => {
    if (sortBy === colKey) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir('asc');
    }
    setPage(1);
  };

  const openInspect = async (report: AdminSafetyReport) => {
    setInspectReport(report);
    setInspectStatus(report.status);
    setInspectNote(report.note);
    setReportedNeighbor(null);
    setLoadingNeighbor(true);
    try {
      const neighbor = await fetchReportedNeighborById(report.personId);
      setReportedNeighbor(neighbor);
    } catch (err) {
      onNotify(
        `Error: ${err instanceof Error ? err.message : 'Could not fetch neighbor profile.'}`,
        'info',
      );
    } finally {
      setLoadingNeighbor(false);
    }
  };

  const handleSaveReport = async () => {
    if (!inspectReport) return;
    setSavingReport(true);
    try {
      const updated = await updateSafetyReportStatus(inspectReport.id, inspectStatus, inspectNote);
      setInspectReport(updated);
      onNotify(`Report marked ${updated.status}.`, 'success');
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to update report.'}`, 'info');
    } finally {
      setSavingReport(false);
    }
  };

  const handlePauseNeighbor = async () => {
    if (!reportedNeighbor) return;
    setBusyAction(true);
    try {
      const updated = await pauseNeighborFromReport(reportedNeighbor.id);
      setReportedNeighbor(updated);
      onNotify(`${updated.name} has been paused in the directory.`, 'success');
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to pause neighbor.'}`, 'info');
    } finally {
      setBusyAction(false);
    }
  };

  const handleActivateNeighbor = async () => {
    if (!reportedNeighbor) return;
    setBusyAction(true);
    try {
      const updated = await activateNeighborFromReport(reportedNeighbor.id);
      setReportedNeighbor(updated);
      onNotify(`${updated.name} reactivated in the directory.`, 'success');
    } catch (err) {
      onNotify(
        `Error: ${err instanceof Error ? err.message : 'Failed to activate neighbor.'}`,
        'info',
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteNeighborConfirmed = async () => {
    if (!confirmDeleteNeighborId) return;
    setBusyAction(true);
    try {
      await deleteNeighborFromReport(confirmDeleteNeighborId);
      setReportedNeighbor(null);
      setConfirmDeleteNeighborId(null);
      onNotify('Reported neighbor profile deleted permanently.', 'info');
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to delete neighbor.'}`, 'info');
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkStatus = async (ids: string[], status: SafetyReportStatus) => {
    try {
      await bulkUpdateReportStatus(ids, status);
      onNotify(`Updated ${ids.length} report(s) to ${status}.`, 'success');
      setSelectedIds([]);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Bulk update failed.'}`, 'info');
    }
  };

  const handleDeleteReportsConfirmed = async () => {
    if (!confirmDeleteReportIds || confirmDeleteReportIds.length === 0) return;
    setBusyAction(true);
    try {
      await deleteSafetyReportsAdmin(confirmDeleteReportIds);
      onNotify(`Deleted ${confirmDeleteReportIds.length} safety report(s).`, 'info');
      setSelectedIds((prev) => prev.filter((id) => !confirmDeleteReportIds.includes(id)));
      if (inspectReport && confirmDeleteReportIds.includes(inspectReport.id)) {
        setInspectReport(null);
      }
      setConfirmDeleteReportIds(null);
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Delete failed.'}`, 'info');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSafetyReportInput({ reason: newReason, note: newNote });
    if (!check.valid || !newPersonId.trim() || !newPersonName.trim()) {
      onNotify(
        `Error: ${check.error || 'Reported person ID and name are required.'}`,
        'info',
      );
      return;
    }

    setCreating(true);
    try {
      await createSafetyReportAdmin({
        personId: newPersonId,
        personName: newPersonName,
        reason: newReason,
        note: newNote,
        status: 'submitted',
      });
      onNotify('Created safety report.', 'success');
      setCreateOpen(false);
      setNewPersonId('');
      setNewPersonName('');
      setNewNote('');
      await loadRows();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to create report.'}`, 'info');
    } finally {
      setCreating(false);
    }
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'thirdplace-safety-reports.csv',
      [
        { label: 'ID', getValue: (r) => r.id },
        { label: 'Person ID', getValue: (r) => r.personId },
        { label: 'Person Name', getValue: (r) => r.personName },
        { label: 'Reason', getValue: (r) => r.reason },
        { label: 'Note', getValue: (r) => r.note },
        { label: 'Status', getValue: (r) => r.status },
        { label: 'Created At', getValue: (r) => r.createdAtIso },
      ],
      rows,
    );
    void logCsvExportAdmin({
      resource: 'safety_reports',
      filename: 'thirdplace-safety-reports.csv',
      rowCount: rows.length,
    }).catch(() => {});
  };

  const columns: DataTableColumn<AdminSafetyReport>[] = useMemo(
    () => [
      {
        key: 'person_name',
        label: 'Reported Neighbor',
        sortKey: 'person_name',
        render: (row) => (
          <div>
            <div className="font-title font-semibold text-light-on-surface">{row.personName}</div>
            <div className="font-mono text-[11px] text-light-outline">{row.personId}</div>
          </div>
        ),
      },
      {
        key: 'reason',
        label: 'Reason & Note',
        sortKey: 'reason',
        render: (row) => (
          <div className="max-w-[320px]">
            <div className="font-label text-label-md text-light-on-surface">{row.reason}</div>
            <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
              {row.note || 'No additional notes'}
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        label: 'Workflow Status',
        sortKey: 'status',
        render: (row) => (
          <span
            className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] ${
              row.status === 'submitted'
                ? 'bg-light-error-container text-light-on-error-container'
                : row.status === 'reviewed'
                  ? 'bg-light-surface-container text-light-primary'
                  : 'bg-light-tertiary/15 text-light-tertiary'
            }`}
          >
            {row.status}
          </span>
        ),
      },
      {
        key: 'created_at',
        label: 'Reported',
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
              onClick={() => void openInspect(row)}
              aria-label={`Inspect report ${row.id}`}
              className="min-h-[38px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Review</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteReportIds([row.id])}
              aria-label={`Delete report ${row.id}`}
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
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Safety Reports & Moderation
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Review submitted reports, inspect reported neighbor profiles, and pause or remove accounts.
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
        searchPlaceholder="Search person name, ID, reason, note..."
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
        onRowClick={(row) => void openInspect(row)}
        headerActions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Log report</span>
          </button>
        }
        bulkActions={[
          {
            id: 'reviewed',
            label: 'Mark reviewed',
            onClick: (ids) => void handleBulkStatus(ids, 'reviewed'),
          },
          {
            id: 'resolved',
            label: 'Mark resolved',
            tone: 'primary',
            onClick: (ids) => void handleBulkStatus(ids, 'resolved'),
          },
          {
            id: 'delete',
            label: 'Delete selected',
            tone: 'danger',
            onClick: (ids) => setConfirmDeleteReportIds(ids),
          },
        ]}
        filtersSlot={
          <select
            aria-label="Filter by report status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | SafetyReportStatus);
              setPage(1);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
          >
            <option value="all">All report statuses</option>
            <option value="submitted">Submitted</option>
            <option value="reviewed">Reviewed</option>
            <option value="resolved">Resolved</option>
          </select>
        }
      />

      {/* Flagged & Hidden Reviews Moderation */}
      <section
        aria-label="Flagged reviews moderation"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flag className="w-5 h-5 text-light-primary" aria-hidden="true" />
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Flagged &amp; Hidden Reviews ({flaggedReviews.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadFlaggedReviews()}
            className="min-h-[38px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm cursor-pointer"
          >
            Refresh reviews
          </button>
        </div>

        {loadingFlaggedReviews ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Loading flagged reviews...
          </p>
        ) : flaggedReviews.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            No flagged or hidden reviews right now.
          </p>
        ) : (
          <ul className="space-y-3">
            {flaggedReviews.map((rev) => {
              const isBusy = busyReviewId === rev.id;
              return (
                <li
                  key={rev.id}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-amber-800">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                        <span>{rev.rating}/5</span>
                      </span>
                      <span className="font-mono text-[11px] text-light-outline">
                        {rev.targetType}: {rev.targetId}
                      </span>
                      {rev.isHidden && (
                        <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-mono text-[11px]">
                          Hidden
                        </span>
                      )}
                      {rev.isFlagged && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono text-[11px]">
                          Flagged
                        </span>
                      )}
                    </div>
                    <p className="font-body text-body-md text-light-on-surface">&ldquo;{rev.comment}&rdquo;</p>
                    {rev.flagReason && (
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Reason: {rev.flagReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rev.isHidden ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleModerateReview(rev.id, 'unhide')}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary font-label text-label-sm cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Restore review</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleModerateReview(rev.id, 'hide')}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-error text-light-on-error font-label text-label-sm cursor-pointer disabled:opacity-50"
                      >
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hide review</span>
                      </button>
                    )}
                    {rev.isFlagged && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleModerateReview(rev.id, 'dismiss_flag')}
                        className="min-h-[38px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-label text-label-sm cursor-pointer disabled:opacity-50"
                      >
                        Dismiss flag
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Inspect Report & Moderate Reported Neighbor SlideOver */}
      <SlideOver
        isOpen={Boolean(inspectReport)}
        onClose={() => setInspectReport(null)}
        title={inspectReport ? `Report: ${inspectReport.personName}` : 'Inspect report'}
        subtitle={inspectReport?.id}
        footer={
          <>
            <button
              type="button"
              onClick={() => setInspectReport(null)}
              className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={savingReport}
              onClick={() => void handleSaveReport()}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              {savingReport ? 'Saving...' : 'Update report'}
            </button>
          </>
        }
      >
        {inspectReport && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-low space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Reason
                </span>
                <span className="font-mono text-mono-sm text-light-outline">
                  {new Date(inspectReport.createdAtIso).toLocaleString('en-KE')}
                </span>
              </div>
              <p className="font-title text-title-md text-light-on-surface">
                {inspectReport.reason}
              </p>
              <div className="font-mono text-[11px] text-light-outline">
                Reporter user UUID: {inspectReport.userId}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-label text-label-md mb-1">Moderation Status</label>
                <select
                  value={inspectStatus}
                  onChange={(e) => setInspectStatus(e.target.value as SafetyReportStatus)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
                >
                  <option value="submitted">submitted</option>
                  <option value="reviewed">reviewed</option>
                  <option value="resolved">resolved</option>
                </select>
              </div>
              <div>
                <label className="block font-label text-label-md mb-1">Report Note</label>
                <textarea
                  rows={3}
                  value={inspectNote}
                  onChange={(e) => setInspectNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
                />
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-4 space-y-3">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Reported Neighbor Card ({inspectReport.personId})
              </h3>

              {loadingNeighbor ? (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Loading neighbor card...
                </p>
              ) : !reportedNeighbor ? (
                <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-low">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {isPreviewMode
                      ? 'No matching neighbor record found in the directory (may already be deleted).'
                      : 'No matching neighbor record found in Supabase (may already be deleted).'}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {reportedNeighbor.avatarUrl ? (
                        <img
                          src={reportedNeighbor.avatarUrl}
                          alt={reportedNeighbor.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-light-outline-variant shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-light-surface-container text-light-primary font-label text-label-lg flex items-center justify-center shrink-0">
                          {reportedNeighbor.initials || reportedNeighbor.name.slice(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-title font-semibold text-light-on-surface truncate">
                          {reportedNeighbor.name}
                        </div>
                        <div className="font-body text-body-sm text-light-on-surface-variant">
                          {reportedNeighbor.neighborhood} · {reportedNeighbor.defaultSpot}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] shrink-0 ${
                        reportedNeighbor.status === 'active'
                          ? 'bg-light-tertiary/15 text-light-tertiary'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {reportedNeighbor.status}
                    </span>
                  </div>

                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {reportedNeighbor.cardBio}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {reportedNeighbor.status === 'active' ? (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handlePauseNeighbor()}
                        className="min-h-[42px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container text-light-primary hover:bg-light-surface-container-high font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <PauseCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Pause neighbor</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleActivateNeighbor()}
                        className="min-h-[42px] px-3.5 py-2 rounded-md bg-light-tertiary text-light-on-tertiary font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Activate neighbor</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => setConfirmDeleteNeighborId(reportedNeighbor.id)}
                      className="min-h-[42px] px-3.5 py-2 rounded-md bg-light-error text-light-on-error font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Delete neighbor</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOver>

      {/* Manual Report Creation */}
      <SlideOver
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Safety Report"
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
              form="admin-create-report-form"
              disabled={creating}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Saving...' : 'Create report'}
            </button>
          </>
        }
      >
        <form id="admin-create-report-form" onSubmit={(e) => void handleCreateReport(e)} className="space-y-4">
          <div>
            <label className="block font-label text-label-md mb-1">Reported Person ID *</label>
            <input
              type="text"
              required
              value={newPersonId}
              onChange={(e) => setNewPersonId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
          </div>
          <div>
            <label className="block font-label text-label-md mb-1">Reported Person Name *</label>
            <input
              type="text"
              required
              value={newPersonName}
              onChange={(e) => setNewPersonName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>
          <div>
            <label className="block font-label text-label-md mb-1">Reason *</label>
            <input
              type="text"
              required
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>
          <div>
            <label className="block font-label text-label-md mb-1">Moderation Note</label>
            <textarea
              rows={3}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
            />
          </div>
        </form>
      </SlideOver>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteReportIds)}
        onClose={() => setConfirmDeleteReportIds(null)}
        onConfirm={() => void handleDeleteReportsConfirmed()}
        busy={busyAction}
        title="Delete safety report(s)?"
        description={
          isPreviewMode
            ? `This removes ${confirmDeleteReportIds?.length ?? 0} safety report(s) from local browser storage.`
            : `This permanently removes ${confirmDeleteReportIds?.length ?? 0} safety report(s) from Supabase.`
        }
        confirmLabel="Delete report(s)"
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteNeighborId)}
        onClose={() => setConfirmDeleteNeighborId(null)}
        onConfirm={() => void handleDeleteNeighborConfirmed()}
        busy={busyAction}
        title="Delete reported neighbor permanently?"
        description={`This permanently deletes neighbor "${confirmDeleteNeighborId}" from the directory. Consider pausing instead if temporary.`}
        confirmLabel="Delete neighbor"
      />
    </div>
  );
};
