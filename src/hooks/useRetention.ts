import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  claimWaitlistHold,
  declineWaitlistHold,
  DEFAULT_NOTIFICATION_PREFERENCES,
  fetchFollows,
  fetchNotificationPreferences,
  fetchNotifications,
  fetchWaitlistHolds,
  getLocalFollows,
  getLocalNotificationPreferences,
  getLocalNotifications,
  getLocalWaitlistHolds,
  markAllNotificationsRead,
  markNotificationRead,
  RETENTION_UPDATED_EVENT,
  saveNotificationPreferences,
  toggleFollow,
} from '../lib/retentionService';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import type {
  AppNotification,
  FollowTargetType,
  NotificationPreferences,
  UserFollow,
  WaitlistHold,
} from '../types';

function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase);
}

export function useRetentionData(userId?: string) {
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    isBackendEnabled() ? [] : getLocalNotifications(),
  );
  const [prefs, setPrefs] = useState<NotificationPreferences>(() =>
    isBackendEnabled() ? DEFAULT_NOTIFICATION_PREFERENCES : getLocalNotificationPreferences(),
  );
  const [follows, setFollows] = useState<UserFollow[]>(() =>
    isBackendEnabled() ? [] : getLocalFollows(),
  );
  const [waitlistHolds, setWaitlistHolds] = useState<WaitlistHold[]>(() =>
    isBackendEnabled() ? [] : getLocalWaitlistHolds(),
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
    if (mountedRef.current) setLoading(true);
    try {
      const [nextNotifs, nextPrefs, nextFollows, nextHolds] = await Promise.all([
        fetchNotifications(userId),
        fetchNotificationPreferences(userId),
        fetchFollows(userId),
        fetchWaitlistHolds(userId),
      ]);
      if (!mountedRef.current) return;
      setNotifications(nextNotifs);
      setPrefs(nextPrefs);
      setFollows(nextFollows);
      setWaitlistHolds(nextHolds);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void reload();
    const handler = () => {
      void reload();
    };
    window.addEventListener(RETENTION_UPDATED_EVENT, handler);
    return () => window.removeEventListener(RETENTION_UPDATED_EVENT, handler);
  }, [reload]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.readAtIso).length,
    [notifications],
  );

  const markRead = useCallback(
    async (notificationId: string) => {
      await markNotificationRead(notificationId, userId);
      await reload();
    },
    [reload, userId],
  );

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead(userId);
    await reload();
  }, [reload, userId]);

  const updatePrefs = useCallback(
    async (next: NotificationPreferences) => {
      const saved = await saveNotificationPreferences(next, userId);
      if (mountedRef.current) setPrefs(saved);
      return saved;
    },
    [userId],
  );

  const toggleFollowTarget = useCallback(
    async (targetType: FollowTargetType, targetValue: string) => {
      const res = await toggleFollow(targetType, targetValue, userId);
      if (mountedRef.current) setFollows(res.follows);
      return res;
    },
    [userId],
  );

  const claimHold = useCallback(
    async (tableId: string) => {
      const res = await claimWaitlistHold(tableId, userId);
      await reload();
      return res;
    },
    [reload, userId],
  );

  const declineHold = useCallback(
    async (tableId: string) => {
      await declineWaitlistHold(tableId, userId);
      await reload();
    },
    [reload, userId],
  );

  return {
    notifications,
    unreadCount,
    prefs,
    follows,
    waitlistHolds,
    loading,
    reload,
    markRead,
    markAllRead,
    updatePrefs,
    toggleFollowTarget,
    claimHold,
    declineHold,
  };
}
