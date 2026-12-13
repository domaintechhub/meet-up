import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getRequiredSiteUrl } from '../lib/appMode';
import {
  cooldownRemainingMs,
  cooldownSeconds,
  formatAuthEmailError,
  isEmailRateLimitError,
  startAuthEmailCooldown,
} from '../lib/authEmailCooldown';
import { clearPlacesMemoryCache } from '../lib/placesSearch/cache';
import type { PlaceReportInput, PlaceResult } from '../lib/placesSearch/types';
import { clearUserSessionStorage, STORAGE_KEYS } from '../lib/storageKeys';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import type { MeetupRequest, Neighbor, OpenTable } from '../types';

const PENDING_ACTION_KEY = STORAGE_KEYS.pendingAction;
const PENDING_ACTION_TTL_MS = 30 * 60 * 1000;

export type PendingAuthAction =
  | { type: 'send_request'; request: MeetupRequest }
  | { type: 'toggle_join_table'; tableId: string }
  | { type: 'toggle_waitlist_table'; tableId: string }
  | { type: 'toggle_favorite_person'; personId: string }
  | { type: 'toggle_favorite_table'; tableId: string }
  | { type: 'toggle_save_place'; place: PlaceResult }
  | { type: 'host_at_place'; place: PlaceResult }
  | { type: 'report_place'; report: PlaceReportInput }
  | { type: 'add_neighbor'; neighbor: Neighbor }
  | { type: 'add_table'; table: OpenTable }
  | { type: 'update_own_post'; personId: string; updates: Partial<Neighbor> }
  | { type: 'delete_own_post'; personId: string }
  | { type: 'block_person'; personId: string; personName: string }
  | { type: 'unblock_person'; personId: string; personName: string }
  | {
      type: 'report_person';
      personId: string;
      personName: string;
      reason: string;
      note: string;
      alsoBlock: boolean;
    }
  | { type: 'respond_request'; requestId: string; decision: 'accepted' | 'declined' }
  | { type: 'cancel_request'; requestId: string }
  | { type: 'clear_cart' };

interface StoredPendingAction {
  action: PendingAuthAction;
  returnTo: string;
  savedAt: number;
}

export interface AuthGateState {
  isOpen: boolean;
  mode: 'signin' | 'verify';
  actionLabel: string;
  returnTo: string;
}

export interface RequireAuthOptions {
  actionLabel: string;
  requireVerified?: boolean;
  pendingAction?: PendingAuthAction;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isBackendActive: boolean;
  isEmailVerified: boolean;
  authGate: AuthGateState | null;
  closeAuthGate: () => void;
  requireAuth: (options: RequireAuthOptions) => boolean;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string }>;
  refreshAuthSession: () => Promise<boolean>;
  peekPendingAction: () => StoredPendingAction | null;
  consumePendingAction: () => PendingAuthAction | null;
  clearPendingAction: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredPendingAction(): StoredPendingAction | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_ACTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPendingAction;
    if (!parsed?.action || typeof parsed.savedAt !== 'number') {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY);
      return null;
    }
    if (Date.now() - parsed.savedAt > PENDING_ACTION_TTL_MS) {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredPendingAction(payload: StoredPendingAction): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues for transient pending action replay.
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isBackendActive = Boolean(isSupabaseConfigured && supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isBackendActive);
  const [authGate, setAuthGate] = useState<AuthGateState | null>(null);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setSession(null);
      setLoading(false);
      return;
    }

    let mounted = true;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        clearUserSessionStorage();
        clearPlacesMemoryCache();
      }
      setSession(nextSession ?? null);
      setLoading(false);
      if (nextSession?.user?.email_confirmed_at) {
        setAuthGate(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const user = session?.user ?? null;
  const isEmailVerified = Boolean(user?.email_confirmed_at);

  const closeAuthGate = useCallback(() => {
    setAuthGate(null);
  }, []);

  const clearPendingAction = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY);
    }
  }, []);

  const peekPendingAction = useCallback(() => readStoredPendingAction(), []);

  const consumePendingAction = useCallback(() => {
    const stored = readStoredPendingAction();
    clearPendingAction();
    return stored ? stored.action : null;
  }, [clearPendingAction]);

  const requireAuth = useCallback(
    (options: RequireAuthOptions): boolean => {
      if (!isBackendActive) {
        return true;
      }

      const returnTo =
        typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';

      if (!session || !user) {
        if (options.pendingAction) {
          writeStoredPendingAction({
            action: options.pendingAction,
            returnTo,
            savedAt: Date.now(),
          });
        }
        setAuthGate({
          isOpen: true,
          mode: 'signin',
          actionLabel: options.actionLabel,
          returnTo,
        });
        return false;
      }

      if (options.requireVerified && !user.email_confirmed_at) {
        if (options.pendingAction) {
          writeStoredPendingAction({
            action: options.pendingAction,
            returnTo,
            savedAt: Date.now(),
          });
        }
        setAuthGate({
          isOpen: true,
          mode: 'verify',
          actionLabel: options.actionLabel,
          returnTo,
        });
        return false;
      }

      return true;
    },
    [isBackendActive, session, user],
  );

  const resendVerificationEmail = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    if (!supabase || !user?.email) {
      return { ok: false, message: 'No email address is attached to your current session.' };
    }
    const waitMs = cooldownRemainingMs('verification');
    if (waitMs > 0) {
      return {
        ok: false,
        message: `Please wait ${cooldownSeconds(waitMs)}s before resending the confirmation email.`,
      };
    }
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: user.email,
        options: {
          emailRedirectTo: `${getRequiredSiteUrl('email verification')}/login`,
        },
      });
      if (error) {
        if (isEmailRateLimitError(error.message)) {
          startAuthEmailCooldown('verification');
        }
        return { ok: false, message: formatAuthEmailError(error.message) };
      }
      startAuthEmailCooldown('verification');
      return {
        ok: true,
        message: `Verification email sent to ${user.email}. Check your inbox and spam folder.`,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send verification email.';
      if (isEmailRateLimitError(message)) startAuthEmailCooldown('verification');
      return { ok: false, message: formatAuthEmailError(message) };
    }
  }, [user]);

  const refreshAuthSession = useCallback(async (): Promise<boolean> => {
    if (!supabase) return false;
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) return false;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      return Boolean(nextSession?.user?.email_confirmed_at);
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      loading,
      isBackendActive,
      isEmailVerified,
      authGate,
      closeAuthGate,
      requireAuth,
      resendVerificationEmail,
      refreshAuthSession,
      peekPendingAction,
      consumePendingAction,
      clearPendingAction,
    }),
    [
      session,
      user,
      loading,
      isBackendActive,
      isEmailVerified,
      authGate,
      closeAuthGate,
      requireAuth,
      resendVerificationEmail,
      refreshAuthSession,
      peekPendingAction,
      consumePendingAction,
      clearPendingAction,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useRequireAuth() {
  const { requireAuth, authGate, closeAuthGate, isEmailVerified, session, isBackendActive } =
    useAuth();
  return {
    requireAuth,
    authGate,
    closeAuthGate,
    isAuthenticated: Boolean(session),
    isEmailVerified,
    isBackendActive,
  };
}
