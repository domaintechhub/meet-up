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

type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE';

const listeners = new Set<AdminRealtimeCallbacks>();
let stopRealtime: (() => void) | null = null;

function emitReportChange(eventType: RealtimeEventType, report: AdminSafetyReport | null): void {
  for (const listener of [...listeners]) listener.onReportChange?.(eventType, report);
}

function emitRequestChange(eventType: RealtimeEventType, request: AdminMeetupRequest | null): void {
  for (const listener of [...listeners]) listener.onRequestChange?.(eventType, request);
}

function emitDirectoryChange(): void {
  for (const listener of [...listeners]) listener.onDirectoryChange?.();
}

function startRealtime(): void {
  if (stopRealtime) return;

  if (!supabase) {
    stopRealtime = subscribeLocalDataChanges(() => {
      emitReportChange('UPDATE', null);
      emitRequestChange('UPDATE', null);
      emitDirectoryChange();
    });
    return;
  }

  const client = supabase;
  const channel = client
    .channel('admin-live-moderation')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'safety_reports' },
      (payload) => {
        const eventType = payload.eventType as RealtimeEventType;
        const row = (payload.new || payload.old) as DbSafetyReportRow | undefined;
        const mapped = row && row.id ? mapDbRowToAdminSafetyReport(row) : null;
        emitReportChange(eventType, mapped);
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'meetup_requests' },
      (payload) => {
        const eventType = payload.eventType as RealtimeEventType;
        const row = (payload.new || payload.old) as DbMeetupRequestRow | undefined;
        const mapped = row && row.id ? mapDbRowToAdminMeetupRequest(row) : null;
        emitRequestChange(eventType, mapped);
      },
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'neighbors' }, () => {
      emitDirectoryChange();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'open_tables' }, () => {
      emitDirectoryChange();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'table_rsvps' }, () => {
      emitDirectoryChange();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'favorites' }, () => {
      emitDirectoryChange();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'blocked_neighbors' }, () => {
      emitDirectoryChange();
    })
    .subscribe();

  stopRealtime = () => {
    void client.removeChannel(channel);
  };
}

export function subscribeAdminRealtime(callbacks: AdminRealtimeCallbacks): () => void {
  listeners.add(callbacks);
  if (listeners.size === 1) startRealtime();

  let active = true;
  return () => {
    if (!active) return;
    active = false;
    listeners.delete(callbacks);
    if (listeners.size === 0 && stopRealtime) {
      const stop = stopRealtime;
      stopRealtime = null;
      stop();
    }
  };
}
