import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

export const PREVIEW_AUTH_SESSION_KEY = 'tp_preview_auth_started';

export function hasPreviewAuthSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(PREVIEW_AUTH_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function grantPreviewAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PREVIEW_AUTH_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const location = useLocation();
  const [checking, setChecking] = useState(Boolean(supabase));
  const [hasSession, setHasSession] = useState(() => (supabase ? false : hasPreviewAuthSession()));

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      setHasSession(hasPreviewAuthSession());
      return;
    }

    let isMounted = true;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        setHasSession(Boolean(data.session));
        setChecking(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setHasSession(false);
        setChecking(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setHasSession(Boolean(session));
      setChecking(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (checking) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-16 flex items-center justify-center focus:outline-none"
      >
        <p className="font-body text-body-md text-light-on-surface-variant">
          Checking session...
        </p>
      </main>
    );
  }

  if (!hasSession) {
    const requestedPath = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: requestedPath }}
      />
    );
  }

  return <>{children}</>;
};
