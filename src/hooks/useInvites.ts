import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import {
  fetchConnectorUserIds,
  fetchMyInvites,
  getLocalConnectorUserIds,
  getLocalMyInvites,
  INVITES_UPDATED_EVENT,
} from '../lib/invitesService';
import type { InviteCode } from '../types';

function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase);
}

export function useMyInvites(creatorUserId?: string) {
  const effectiveUserId = creatorUserId || 'local-demo-user';
  const [invites, setInvites] = useState<InviteCode[]>(() =>
    isBackendEnabled() ? [] : getLocalMyInvites(effectiveUserId).invites,
  );
  const [totalRedemptions, setTotalRedemptions] = useState<number>(() =>
    isBackendEnabled() ? 0 : getLocalMyInvites(effectiveUserId).totalRedemptions,
  );
  const [isConnector, setIsConnector] = useState<boolean>(() =>
    isBackendEnabled() ? false : getLocalMyInvites(effectiveUserId).isConnector,
  );
  const [loading, setLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!isBackendEnabled()) {
      const local = getLocalMyInvites(effectiveUserId);
      if (mountedRef.current) {
        setInvites(local.invites);
        setTotalRedemptions(local.totalRedemptions);
        setIsConnector(local.isConnector);
      }
      return;
    }
    if (mountedRef.current) setLoading(true);
    try {
      const res = await fetchMyInvites(effectiveUserId);
      if (!mountedRef.current) return;
      setInvites(res.invites);
      setTotalRedemptions(res.totalRedemptions);
      setIsConnector(res.isConnector);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [effectiveUserId]);

  useEffect(() => {
    if (isBackendEnabled()) {
      void reload();
    } else {
      const local = getLocalMyInvites(effectiveUserId);
      setInvites(local.invites);
      setTotalRedemptions(local.totalRedemptions);
      setIsConnector(local.isConnector);
    }

    const handler = () => {
      void reload();
    };
    window.addEventListener(INVITES_UPDATED_EVENT, handler);
    return () => window.removeEventListener(INVITES_UPDATED_EVENT, handler);
  }, [effectiveUserId, reload]);

  return { invites, totalRedemptions, isConnector, loading, reload };
}

export function useConnectorUserIds(): Set<string> {
  const [connectorIds, setConnectorIds] = useState<Set<string>>(() =>
    isBackendEnabled() ? new Set() : getLocalConnectorUserIds(),
  );
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!isBackendEnabled()) {
        if (mountedRef.current) setConnectorIds(getLocalConnectorUserIds());
        return;
      }
      const next = await fetchConnectorUserIds();
      if (mountedRef.current) setConnectorIds(next);
    };

    if (isBackendEnabled()) {
      void load();
    } else {
      setConnectorIds(getLocalConnectorUserIds());
    }

    const handler = () => {
      void load();
    };
    window.addEventListener(INVITES_UPDATED_EVENT, handler);
    return () => window.removeEventListener(INVITES_UPDATED_EVENT, handler);
  }, []);

  return connectorIds;
}
