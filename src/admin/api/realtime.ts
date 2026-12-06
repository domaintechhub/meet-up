import { subscribeLocalDataChanges } from '../../lib/dataService';
import { supabase } from '../../supabaseClient';
import { mapDbRowToAdminMeetupRequest, mapDbRowToAdminSafetyReport } from '../mappers';
import type {
  AdminMeetupRequest,
  AdminSafetyReport,
  DbMeetupRequestRow,
  DbSafetyReportRow,
} from '../types';

export interface AdminRealtimeCallbacks {
  onReportChange?: (eventType: 'INSERT' | 'UPDATE' | 'DELETE', report: AdminSafetyReport | null) => void;
  onRequestChange?: (
    eventType: 'INSERT' | 'UPDATE' | 'DELETE',
    request: AdminMeetupRequest | null,
  ) => void;
  onDirectoryChange?: () => void;
}

export function subscribeAdminRealtime(callbacks: AdminRealtimeCallbacks): () => void {
  if (!supabase) {
    return subscribeLocalDataChanges(() => {
      callbacks.onReportChange?.('UPDATE', null);
      callbacks.onRequestChange?.('UPDATE', null);
      callbacks.onDirectoryChange?.();
    });
  }

  const channel = supabase
    .channel('admin-live-moderation')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'safety_reports' },
      (payload) => {
        const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
        const row = (payload.new || payload.old) as DbSafetyReportRow | undefined;
        const mapped = row && row.id ? mapDbRowToAdminSafetyReport(row) : null;
        callbacks.onReportChange?.(eventType, mapped);
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'meetup_requests' },
      (payload) => {
        const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
        const row = (payload.new || payload.old) as DbMeetupRequestRow | undefined;
        const mapped = row && row.id ? mapDbRowToAdminMeetupRequest(row) : null;
        callbacks.onRequestChange?.(eventType, mapped);
      },
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'neighbors' }, () => {
      callbacks.onDirectoryChange?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'open_tables' }, () => {
      callbacks.onDirectoryChange?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'table_rsvps' }, () => {
      callbacks.onDirectoryChange?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'favorites' }, () => {
      callbacks.onDirectoryChange?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'blocked_neighbors' }, () => {
      callbacks.onDirectoryChange?.();
    })
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
