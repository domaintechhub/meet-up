import { useCallback, useEffect, useState } from 'react';

export const STORAGE_KEYS = {
  neighbors: 'thirdplace_neighbors_v1',
  openTables: 'thirdplace_open_tables_v1',
  deletedNeighborIds: 'thirdplace_deleted_neighbor_ids_v1',
  deletedTableIds: 'thirdplace_deleted_table_ids_v1',
  joinedTables: 'thirdplace_joined_tables_v1',
  waitlistTables: 'thirdplace_waitlist_tables_v1',
  sentRequests: 'thirdplace_sent_requests_v1',
  incomingRequests: 'thirdplace_incoming_requests_v1',
  favoritesPeople: 'thirdplace_fav_people_v1',
  favoritesTables: 'thirdplace_fav_tables_v1',
  blockedIds: 'thirdplace_blocked_ids_v1',
  reports: 'thirdplace_reports_v1',
  localRsvpMeta: 'thirdplace_local_rsvp_meta_v1',
  adminAuditLogs: 'thirdplace_admin_audit_v1',
  adminMedia: 'thirdplace_admin_media_v1',
  locale: 'thirdplace_locale_v1',
  dataSaver: 'thirdplace_data_saver_v1',
  savedPlaces: 'thirdplace_saved_places_v1',
  placeReports: 'thirdplace_place_reports_v1',
  placesPrivacyNoticeSeen: 'thirdplace_places_privacy_notice_v1',
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearAllDemoStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => readStorage<T>(key, initialValue));

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  const setStoredValue = useCallback((updater: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;
      writeStorage(key, next);
      return next;
    });
  }, [key]);

  return [value, setStoredValue] as const;
}
