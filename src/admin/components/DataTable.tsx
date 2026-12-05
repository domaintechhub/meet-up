import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { SortDirection } from '../types';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  sortKey?: string;
  className?: string;
  render: (row: T) => React.ReactNode;
}

export interface DataTableBulkAction {
  id: string;
  label: string;
  tone?: 'default' | 'danger' | 'primary';
  onClick: (selectedIds: string[]) => void;
}

interface DataTableProps<T extends { id: string }> {
  columns: DataTableColumn<T>[];
  rows: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
  search: string;
  searchPlaceholder?: string;
  sortBy: string;
  sortDir: SortDirection;
  selectedIds: string[];
  bulkActions?: DataTableBulkAction[];
  filtersSlot?: React.ReactNode;
  headerActions?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  onSearchChange: (next: string) => void;
  onSortChange: (sortKey: string) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  onSelectIds: (nextIds: string[]) => void;
  onRefresh: () => void;
  onExportCsv?: () => void;
  onRowClick?: (row: T) => void;
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  totalCount,
  page,
  pageSize,
  loading,
  error,
  search,
  searchPlaceholder = 'Search records...',
  sortBy,
  sortDir,
  selectedIds,
  bulkActions = [],
  filtersSlot,
  headerActions,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try clearing filters or create a new record.',
  onSearchChange,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onSelectIds,
  onRefresh,
  onExportCsv,
  onRowClick,
}: DataTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const allVisibleSelected = rows.length > 0 && rows.every((row) => selectedIds.includes(row.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(rows.map((r) => r.id));
      onSelectIds(selectedIds.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...rows.map((r) => r.id)]);
      onSelectIds(Array.from(merged));
    }
  };

  const toggleRow = (rowId: string) => {
    if (selectedIds.includes(rowId)) {
      onSelectIds(selectedIds.filter((id) => id !== rowId));
    } else {
      onSelectIds([...selectedIds, rowId]);
    }
  };

  const fromRow = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const toRow = Math.min(totalCount, page * pageSize);

  return (
    <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-3.5 sm:p-4 border-b border-light-outline-variant bg-light-surface-container-low/60 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5 justify-between">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh table data"
              className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {onExportCsv && (
              <button
                type="button"
                onClick={onExportCsv}
                disabled={rows.length === 0}
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}

            {headerActions}
          </div>
        </div>

        {filtersSlot && <div className="flex flex-wrap items-center gap-2">{filtersSlot}</div>}

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-light-surface-container border border-light-outline-variant">
            <div className="flex items-center gap-2">
              <span className="font-mono text-mono-sm text-light-on-surface font-semibold">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => onSelectIds([])}
                className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {bulkActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => action.onClick(selectedIds)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md font-label text-label-md cursor-pointer ${
                    action.tone === 'danger'
                      ? 'bg-light-error text-light-on-error hover:opacity-95'
                      : action.tone === 'primary'
                        ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                        : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="px-4 py-3 bg-light-error-container text-light-on-error-container border-b border-light-outline-variant flex items-center justify-between gap-3"
        >
          <span className="font-body text-body-md">{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[36px] px-3 py-1 rounded-md bg-light-surface-container-lowest text-light-on-error-container font-label text-label-md cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low/80 text-light-on-surface-variant">
              <th className="w-12 px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  aria-label="Select all visible rows"
                  className="w-4 h-4 accent-[#9D3D26] cursor-pointer"
                />
              </th>
              {columns.map((col) => {
                const isSorted = col.sortKey && sortBy === col.sortKey;
                return (
                  <th
                    key={col.key}
                    className={`px-3 py-3 font-label text-label-md uppercase tracking-wide whitespace-nowrap ${
                      col.className ?? ''
                    }`}
                  >
                    {col.sortKey ? (
                      <button
                        type="button"
                        data-no-glass="true"
                        onClick={() => onSortChange(col.sortKey!)}
                        className="inline-flex items-center gap-1 hover:text-light-on-surface cursor-pointer"
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-45" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-light-outline-variant/60">
            {loading && rows.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-3 py-4">
                    <div className="w-4 h-4 rounded bg-light-surface-container mx-auto" />
                  </td>
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-4">
                      <div className="h-4 rounded bg-light-surface-container w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-12 text-center">
                  <p className="font-headline text-headline-sm text-light-on-surface">{emptyTitle}</p>
                  <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
                    {emptyDescription}
                  </p>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isSelected = selectedIds.includes(row.id);
                return (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${
                      isSelected
                        ? 'bg-light-surface-container-low'
                        : 'hover:bg-light-surface-container-low/50'
                    }`}
                  >
                    <td
                      className="px-3 py-3 text-center"
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(row.id)}
                        aria-label={`Select row ${row.id}`}
                        className="w-4 h-4 accent-[#9D3D26] cursor-pointer"
                      />
                    </td>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3 py-3 font-body text-body-md text-light-on-surface align-middle ${
                          col.className ?? ''
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-light-outline-variant bg-light-surface-container-low/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            Showing {fromRow}-{toRow} of {totalCount}
          </span>
          {onPageSizeChange && (
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="min-h-[38px] px-2 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm text-light-on-surface"
            >
              {[15, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="font-mono text-mono-sm text-light-on-surface px-2">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
