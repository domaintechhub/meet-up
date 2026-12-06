import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const location = useLocation();
  const [checking, setChecking] = useState(Boolean(supabase));
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      setHasSession(false);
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

  if (!supabase) {
    return <>{children}</>;
  }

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
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <>{children}</>;
};
