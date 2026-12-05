import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '../../supabaseClient';

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use the Admin Dashboard.',
    );
  }
  return supabase;
}

export function formatSupabaseError(error: unknown, fallback = 'Operation failed.'): string {
  if (error instanceof Error) {
    return error.message || fallback;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
}

export async function getAuthenticatedUserIdOrThrow(): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error(error?.message || 'Active admin session is required.');
  }
  return data.user.id;
}

export async function writeAuditLog(params: {
  action: string;
  tableName: string;
  rowId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const client = requireSupabase();
  const adminId = await getAuthenticatedUserIdOrThrow();
  const { error } = await client.from('admin_audit_log').insert({
    admin_id: adminId,
    action: params.action,
    table_name: params.tableName,
    row_id: params.rowId,
    details: params.details ?? {},
  });
  if (error) {
    throw new Error(`Audit log insert failed: ${error.message}`);
  }
}

export function generateAdminId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${raw}`;
}

export function sanitizePostgrestSearch(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[,%()]/g, ' ').trim();
}
