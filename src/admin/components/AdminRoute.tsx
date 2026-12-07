import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { allowDemoInProd, isDemoMode, isProduction } from '../../lib/appMode';
import {
  type AdminSessionStatus,
  fetchAdminSessionStatus,
  signOutAdmin,
  subscribeAdminAuthState,
} from '../api/auth';

export function isAdminPreviewAllowed(isDevEnv = import.meta.env.DEV, demoMode = isDemoMode): boolean {
  return Boolean(isDevEnv && demoMode);
}

interface AdminAuthContextValue {
  userId: string;
  email: string;
  isPreviewMode: boolean;
  onNotify: (message: string, variant?: 'success' | 'info') => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminContext(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminContext must be used inside AdminRoute.');
  }
  return ctx;
}

interface AdminRouteProps {
  onNotify: (message: string, variant?: 'success' | 'info') => void;
  children: React.ReactNode;
}

export const AdminRoute: React.FC<AdminRouteProps> = ({ onNotify, children }) => {
  const location = useLocation();
  const [status, setStatus] = useState<AdminSessionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextStatus = await fetchAdminSessionStatus();
      setStatus(nextStatus);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not verify admin session.';
      setError(message);
      onNotify(`Error: ${message}`, 'info');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void verify();
    const unsubscribe = subscribeAdminAuthState(() => {
      void verify();
    });
    return unsubscribe;
  }, [verify]);

  if (loading && !status) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-6 text-center gap-3 focus:outline-none"
      >
        <Loader2 className="w-8 h-8 text-light-primary animate-spin" aria-hidden="true" />
        <p className="font-body text-body-md text-light-on-surface-variant">
          Verifying admin access...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-6 text-center gap-4 focus:outline-none"
      >
        <ShieldAlert className="w-10 h-10 text-light-error" aria-hidden="true" />
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Admin check failed
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">{error}</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void verify()}
            className="min-h-[44px] px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
          >
            Try again
          </button>
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg"
          >
            Back to site
          </Link>
        </div>
      </main>
    );
  }

  if (!status || !status.configured) {
    if (!isAdminPreviewAllowed()) {
      return (
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-6 text-center gap-4 focus:outline-none"
        >
          <div className="w-12 h-12 rounded-xl bg-light-surface-container text-light-on-surface-variant flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {isProduction && allowDemoInProd ? 'Production demo mode is enabled' : 'Not available'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            {isProduction && allowDemoInProd
              ? 'VITE_ALLOW_DEMO_IN_PROD=true is exposing seeded demo mode, but Supabase/admin are not configured. Remove this flag or configure real Supabase admin before launch.'
              : 'This area is not available right now.'}
          </p>
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to public site</span>
          </Link>
        </main>
      );
    }

    return (
      <AdminAuthContext.Provider
        value={{
          userId: 'local-browser',
          email: 'Local Admin',
          isPreviewMode: true,
          onNotify,
        }}
      >
        {children}
      </AdminAuthContext.Provider>
    );
  }

  if (!status.hasSession) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!status.isAdmin) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-6 text-center gap-4 focus:outline-none"
      >
        <div className="w-12 h-12 rounded-xl bg-light-error-container text-light-on-error-container flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="font-mono text-mono-sm uppercase tracking-wider text-light-error">
          403 Forbidden
        </div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Admin access required
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Signed in as <span className="font-mono text-light-on-surface">{status.email}</span>,
          which does not have admin privileges in <span className="font-mono">public.admins</span>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to public site</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              void signOutAdmin().catch((err) => {
                onNotify(
                  `Error: ${err instanceof Error ? err.message : 'Sign out failed.'}`,
                  'info',
                );
              });
            }}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <AdminAuthContext.Provider
      value={{
        userId: status.userId ?? '',
        email: status.email ?? 'Admin',
        isPreviewMode: false,
        onNotify,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};
