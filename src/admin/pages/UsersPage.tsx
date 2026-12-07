import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Shield,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { logCsvExportAdmin } from '../api/auditLog';
import {
  grantAdminRole,
  invokeAdminUsersEdge,
  listUsersAdmin,
  revokeAdminRole,
} from '../api/users';
import { useAdminContext } from '../components/AdminRoute';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { exportRowsToCsv } from '../mappers';
import type { AdminUserRecord, SortDirection } from '../types';

type BanDurationOption = '24h' | '168h' | '720h' | '876000h';

type PendingConfirm =
  | { type: 'delete'; user: AdminUserRecord }
  | { type: 'ban'; user: AdminUserRecord; duration: BanDurationOption }
  | { type: 'revoke_admin'; user: AdminUserRecord }
  | { type: 'reset_password'; user: AdminUserRecord };

export const UsersPage: React.FC = () => {
  const { userId: currentAdminId, isPreviewMode, onNotify } = useAdminContext();

  const [allUsers, setAllUsers] = useState<AdminUserRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admins' | 'banned'>('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [banDuration, setBanDuration] = useState<BanDurationOption>('168h');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listUsersAdmin();
      setAllUsers(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to list auth users.';
      setError(msg);
      onNotify(`Error: ${msg}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allUsers.filter((u) => {
      if (roleFilter === 'admins' && !u.isAdmin) return false;
      if (roleFilter === 'banned') {
        const isBanned = Boolean(u.bannedUntilIso && new Date(u.bannedUntilIso).getTime() > Date.now());
        if (!isBanned) return false;
      }
      if (!q) return true;
      return u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'email') {
        cmp = a.email.localeCompare(b.email);
      } else if (sortBy === 'last_sign_in_at') {
        cmp =
          new Date(a.lastSignInAtIso ?? 0).getTime() - new Date(b.lastSignInAtIso ?? 0).getTime();
      } else {
        cmp = new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime();
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [allUsers, search, roleFilter, sortBy, sortDir]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredSorted.slice(start, start + pageSize);
  }, [filteredSorted, page, pageSize]);

  const handleSortChange = (colKey: string) => {
    if (sortBy === colKey) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleGrantAdmin = async (user: AdminUserRecord) => {
    setBusy(true);
    try {
      await grantAdminRole(user.id);
      onNotify(`Granted admin role to ${user.email}.`, 'success');
      await loadUsers();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to grant admin.'}`, 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleUnban = async (user: AdminUserRecord) => {
    setBusy(true);
    try {
      const res = await invokeAdminUsersEdge('unban', user.id);
      onNotify(res.message ?? `Unbanned ${user.email}.`, 'success');
      await loadUsers();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'Failed to unban user.'}`, 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm) return;
    setBusy(true);
    try {
      if (pendingConfirm.type === 'revoke_admin') {
        await revokeAdminRole(pendingConfirm.user.id);
        onNotify(`Revoked admin role from ${pendingConfirm.user.email}.`, 'info');
      } else if (pendingConfirm.type === 'ban') {
        const res = await invokeAdminUsersEdge('ban', pendingConfirm.user.id, pendingConfirm.duration);
        onNotify(res.message ?? `Banned ${pendingConfirm.user.email}.`, 'info');
      } else if (pendingConfirm.type === 'delete') {
        const res = await invokeAdminUsersEdge('delete', pendingConfirm.user.id);
        onNotify(res.message ?? `Deleted ${pendingConfirm.user.email}.`, 'info');
      } else if (pendingConfirm.type === 'reset_password') {
        const res = await invokeAdminUsersEdge('reset_password', pendingConfirm.user.id);
        onNotify(
          res.message ?? `Password reset triggered for ${pendingConfirm.user.email}.`,
          'success',
        );
      }
      setPendingConfirm(null);
      await loadUsers();
    } catch (err) {
      onNotify(`Error: ${err instanceof Error ? err.message : 'User action failed.'}`, 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'thirdplace-auth-users.csv',
      [
        { label: 'UUID', getValue: (u) => u.id },
        { label: 'Email', getValue: (u) => u.email },
        { label: 'Admin', getValue: (u) => u.isAdmin },
        { label: 'Created At', getValue: (u) => u.createdAtIso },
        { label: 'Last Sign In', getValue: (u) => u.lastSignInAtIso ?? '' },
        { label: 'Banned Until', getValue: (u) => u.bannedUntilIso ?? '' },
      ],
      filteredSorted,
    );
    void logCsvExportAdmin({
      resource: 'auth.users',
      filename: 'thirdplace-auth-users.csv',
      rowCount: filteredSorted.length,
    }).catch(() => {});
  };

  const columns: DataTableColumn<AdminUserRecord>[] = useMemo(
    () => [
      {
        key: 'email',
        label: 'User',
        sortKey: 'email',
        render: (row) => {
          const isSelf = row.id === currentAdminId;
          return (
            <div className="min-w-[200px]">
              <div className="font-title font-semibold text-light-on-surface flex items-center gap-1.5">
                <span>{row.email}</span>
                {isSelf && (
                  <span className="px-1.5 py-0.5 rounded bg-light-surface-container font-mono text-[10px] text-light-primary">
                    YOU
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-light-outline">{row.id}</div>
            </div>
          );
        },
      },
      {
        key: 'role',
        label: 'Role & Status',
        render: (row) => {
          const isBanned = Boolean(
            row.bannedUntilIso && new Date(row.bannedUntilIso).getTime() > Date.now(),
          );
          return (
            <div className="flex flex-wrap gap-1.5">
              {row.isAdmin ? (
                <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[11px]">
                  admin
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-mono text-[11px]">
                  member
                </span>
              )}
              {isBanned && (
                <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-mono text-[11px]">
                  banned
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: 'created_at',
        label: 'Joined',
        sortKey: 'created_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
            {new Date(row.createdAtIso).toLocaleDateString('en-KE')}
          </span>
        ),
      },
      {
        key: 'last_sign_in_at',
        label: 'Last Sign In',
        sortKey: 'last_sign_in_at',
        render: (row) => (
          <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
            {row.lastSignInAtIso ? new Date(row.lastSignInAtIso).toLocaleDateString('en-KE') : 'Never'}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (row) => {
          const isSelf = row.id === currentAdminId;
          const isBanned = Boolean(
            row.bannedUntilIso && new Date(row.bannedUntilIso).getTime() > Date.now(),
          );

          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {row.isAdmin ? (
                <button
                  type="button"
                  disabled={busy || isSelf}
                  title={isSelf ? 'You cannot revoke your own admin role' : 'Revoke admin'}
                  onClick={() => setPendingConfirm({ type: 'revoke_admin', user: row })}
                  className="min-h-[36px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Revoke</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGrantAdmin(row)}
                  className="min-h-[36px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Shield className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                  <span>Make admin</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                title="Send password reset email"
                onClick={() => setPendingConfirm({ type: 'reset_password', user: row })}
                className="min-h-[36px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset PW</span>
              </button>

              {isBanned ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleUnban(row)}
                  className="min-h-[36px] px-2.5 rounded-md bg-light-tertiary text-light-on-tertiary font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unban</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || isSelf}
                  title={isSelf ? 'You cannot ban yourself' : 'Ban user'}
                  onClick={() => setPendingConfirm({ type: 'ban', user: row, duration: banDuration })}
                  className="min-h-[36px] px-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-primary hover:bg-light-surface-container font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ban</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy || isSelf}
                title={isSelf ? 'You cannot delete yourself' : 'Delete user'}
                aria-label={`Delete user ${row.email}`}
                onClick={() => setPendingConfirm({ type: 'delete', user: row })}
                className="min-h-[36px] min-w-[36px] rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentAdminId, busy, banDuration],
  );

  const confirmCopy = (() => {
    if (!pendingConfirm) return null;
    if (pendingConfirm.type === 'delete') {
      return {
        title: `Delete ${pendingConfirm.user.email}?`,
        description:
          'This invokes the admin-users Edge Function with the service role key to permanently delete this auth user and cascade their records.',
        confirmLabel: 'Delete user permanently',
        tone: 'danger' as const,
      };
    }
    if (pendingConfirm.type === 'ban') {
      return {
        title: `Ban ${pendingConfirm.user.email}?`,
        description: `This bans the user for ${pendingConfirm.duration} via the admin-users Edge Function.`,
        confirmLabel: 'Ban user',
        tone: 'danger' as const,
      };
    }
    if (pendingConfirm.type === 'revoke_admin') {
      return {
        title: `Revoke admin role from ${pendingConfirm.user.email}?`,
        description: 'They will immediately lose access to /admin/* and admin RPCs.',
        confirmLabel: 'Revoke admin',
        tone: 'danger' as const,
      };
    }
    return {
      title: `Send password reset to ${pendingConfirm.user.email}?`,
      description: 'Triggers a Supabase password recovery email via the admin-users Edge Function.',
      confirmLabel: 'Send recovery email',
      tone: 'primary' as const,
    };
  })();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Users & Admin Roles
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {isPreviewMode
            ? 'No registered accounts exist in Dev Preview Mode. Connect Supabase Auth and deploy the admin-users function to manage user accounts and roles.'
            : (
              <>
                Manage <span className="font-mono">public.admins</span> roles and invoke server-side{' '}
                <span className="font-mono">admin-users</span> Edge Function actions (ban, unban, reset
                password, delete).
              </>
            )}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={pagedRows}
        totalCount={filteredSorted.length}
        page={page}
        pageSize={pageSize}
        loading={loading}
        error={error}
        search={search}
        searchPlaceholder="Search user email or UUID..."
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
        onRefresh={() => void loadUsers()}
        onExportCsv={handleExportCsv}
        filtersSlot={
          <>
            <select
              aria-label="Filter users"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'all' | 'admins' | 'banned');
                setPage(1);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            >
              <option value="all">All users ({allUsers.length})</option>
              <option value="admins">Admins only</option>
              <option value="banned">Banned only</option>
            </select>
            <div className="flex items-center gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Ban duration:
              </span>
              <select
                aria-label="Ban duration for Ban button"
                value={banDuration}
                onChange={(e) => setBanDuration(e.target.value as BanDurationOption)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
              >
                <option value="24h">24 hours</option>
                <option value="168h">7 days</option>
                <option value="720h">30 days</option>
                <option value="876000h">Permanent (100y)</option>
              </select>
            </div>
          </>
        }
      />

      {confirmCopy && (
        <ConfirmDialog
          isOpen={Boolean(pendingConfirm)}
          onClose={() => setPendingConfirm(null)}
          onConfirm={() => void handleConfirmAction()}
          busy={busy}
          title={confirmCopy.title}
          description={confirmCopy.description}
          confirmLabel={confirmCopy.confirmLabel}
          tone={confirmCopy.tone}
        />
      )}
    </div>
  );
};
