import type { AdminUserRecord } from '../types';
import { supabase } from '../../supabaseClient';
import {
  assertAdminPreviewAllowed,
  formatSupabaseError,
  getAuthenticatedUserIdOrThrow,
  requireAdminOrThrow,
  writeAuditLog,
} from './client';
import {
  previewEdgeUserAction,
  previewGrantAdmin,
  previewListUsers,
  previewRevokeAdmin,
} from './previewStore';

interface RawRpcUserRow {
  id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  banned_until: string | null;
}

export type AdminUserEdgeAction = 'ban' | 'unban' | 'delete' | 'reset_password';

export async function listUsersAdmin(): Promise<AdminUserRecord[]> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewListUsers();
  }
  const client = await requireAdminOrThrow();

  const [usersRes, adminsRes] = await Promise.all([
    client.rpc('admin_list_users'),
    client.from('admins').select('user_id'),
  ]);

  if (usersRes.error) {
    throw new Error(formatSupabaseError(usersRes.error, 'Failed to list auth users.'));
  }
  if (adminsRes.error) {
    throw new Error(formatSupabaseError(adminsRes.error, 'Failed to load admin role list.'));
  }

  const adminIds = new Set(
    ((adminsRes.data ?? []) as Array<{ user_id: string }>).map((row) => row.user_id),
  );

  return ((usersRes.data ?? []) as RawRpcUserRow[]).map((row) => ({
    id: row.id,
    email: row.email ?? '(no email)',
    createdAtIso: row.created_at,
    lastSignInAtIso: row.last_sign_in_at,
    bannedUntilIso: row.banned_until,
    isAdmin: adminIds.has(row.id),
  }));
}

export async function grantAdminRole(userId: string): Promise<void> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewGrantAdmin(userId);
    return;
  }
  const client = await requireAdminOrThrow();
  const { error } = await client.from('admins').insert({ user_id: userId });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to grant admin role.'));
  }

  await writeAuditLog({
    action: 'grant_admin',
    tableName: 'admins',
    rowId: userId,
    details: { targetUserId: userId },
  });
}

export async function revokeAdminRole(userId: string): Promise<void> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    previewRevokeAdmin(userId);
    return;
  }
  const client = await requireAdminOrThrow();
  const currentAdminId = await getAuthenticatedUserIdOrThrow();

  if (userId === currentAdminId) {
    throw new Error('You cannot revoke your own admin role.');
  }

  const { error } = await client.from('admins').delete().eq('user_id', userId);
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to revoke admin role.'));
  }

  await writeAuditLog({
    action: 'revoke_admin',
    tableName: 'admins',
    rowId: userId,
    details: { targetUserId: userId },
  });
}

export async function invokeAdminUsersEdge(
  action: AdminUserEdgeAction,
  targetUserId: string,
  banDuration?: '24h' | '168h' | '720h' | '876000h',
): Promise<{ message?: string }> {
  if (!supabase) {
    assertAdminPreviewAllowed();
    return previewEdgeUserAction(action, targetUserId, banDuration);
  }
  const client = await requireAdminOrThrow();
  const currentAdminId = await getAuthenticatedUserIdOrThrow();

  if ((action === 'ban' || action === 'delete') && targetUserId === currentAdminId) {
    throw new Error(
      action === 'ban'
        ? 'You cannot ban your own account.'
        : 'You cannot delete your own account.',
    );
  }

  const { data, error } = await client.functions.invoke('admin-users', {
    body: {
      action,
      targetUserId,
      ...(banDuration ? { banDuration } : {}),
    },
  });

  if (error) {
    throw new Error(formatSupabaseError(error, `Edge function action "${action}" failed.`));
  }

  const payload = (data ?? {}) as { ok?: boolean; error?: string; message?: string };
  if (payload.error) {
    throw new Error(payload.error);
  }

  return { message: payload.message };
}
