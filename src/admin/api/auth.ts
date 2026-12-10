import { supabase } from '../../supabaseClient';
import { supabaseRequest } from '../../lib/supabaseResilient';
import { formatSupabaseError, requireSupabase } from './client';

export interface AdminSessionStatus {
  configured: boolean;
  hasSession: boolean;
  userId: string | null;
  email: string | null;
  isAdmin: boolean;
}

export async function checkIsAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data: sessionData } = await supabaseRequest<{ data: { session: unknown } }>(
    'checkIsAdmin:getSession',
    () => supabase!.auth.getSession(),
  );
  if (!sessionData.session) return false;

  const { data, error } = await supabaseRequest<{ data: unknown; error: unknown }>(
    'checkIsAdmin',
    () => supabase!.rpc('is_admin'),
  );
  if (error) {
    // Error verifying admin != proven non-admin; caller keeps last known.
    const message = typeof error === 'object' && error && 'message' in error
      ? String((error as { message?: string }).message || 'Could not verify admin.')
      : String(error || 'Could not verify admin.');
    throw new Error(message);
  }
  return Boolean(data);
}

export async function fetchAdminSessionStatus(): Promise<AdminSessionStatus> {
  if (!supabase) {
    return {
      configured: false,
      hasSession: false,
      userId: null,
      email: null,
      isAdmin: false,
    };
  }

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) {
    throw new Error(formatSupabaseError(sessionErr, 'Failed to read auth session.'));
  }

  const session = sessionData.session;
  if (!session?.user) {
    return {
      configured: true,
      hasSession: false,
      userId: null,
      email: null,
      isAdmin: false,
    };
  }

  const { data: isAdminData, error: rpcError } = await supabaseRequest<{ data: unknown; error: unknown }>(
    'fetchAdminSessionStatus:is_admin',
    () => supabase!.rpc('is_admin'),
  );
  if (rpcError) {
    const msg = typeof rpcError === 'object' && rpcError && 'message' in rpcError ? String((rpcError as { message?: string }).message || '') : String(rpcError);
    throw new Error(formatSupabaseError({ message: msg }, 'Failed to verify admin permissions.'));
  }

  return {
    configured: true,
    hasSession: true,
    userId: session.user.id,
    email: session.user.email ?? null,
    isAdmin: Boolean(isAdminData),
  };
}

export async function signOutAdmin(): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to sign out.'));
  }
}

export function subscribeAdminAuthState(onAuthChange: () => void): () => void {
  if (!supabase) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(() => {
    onAuthChange();
  });
  return () => {
    subscription.unsubscribe();
  };
}
