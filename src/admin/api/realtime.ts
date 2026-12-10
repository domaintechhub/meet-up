import { subscribeLocalDataChanges } from '../../lib/dataService';
import { supabase } from '../../supabaseClient';
import type { RealtimeChannel } from '@supabase/supabase-js';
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

type RealtimeClient = NonNullable<typeof supabase>;

function removeRealtimeChannelSafely(
  client: RealtimeClient,
  channel: RealtimeChannel,
  prefix: string,
): void {
  try {
    void Promise.resolve(client.removeChannel(channel)).catch((error: unknown) => {
      console.error(`${prefix} failed to remove realtime channel`, error);
    });
  } catch (error) {
    console.error(`${prefix} failed to remove realtime channel`, error);
  }
}

let channelGeneration = 0;

function startRealtime(): boolean {
  const prefix = '[subscribeAdminRealtime]';
  if (stopRealtime) return true;

  if (!supabase) {
    try {
      stopRealtime = subscribeLocalDataChanges(() => {
        emitReportChange('UPDATE', null);
        emitRequestChange('UPDATE', null);
        emitDirectoryChange();
      });
      return true;
    } catch (error) {
      stopRealtime = null;
      console.error(`${prefix} failed to set up local realtime`, error);
      return false;
    }
  }

  const client = supabase;
  let channel: RealtimeChannel | null = null;

  try {
    // A new topic per generation avoids reusing an old channel while async
    // removeChannel from the previous shared subscription is still finishing.
    const topic = `admin-live-moderation-${++channelGeneration}`;
    channel = client.channel(topic);
    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'safety_reports' },
        (payload) => {
          const eventType = payload.eventType as RealtimeEventType;
          const row = (payload.new || payload.old) as DbSafetyReportRow | undefined;
          const mapped = row && row.id ? mapDbRowToAdminSafetyReport(row) : null;
          emitReportChange(eventType, mapped);
        },
      );
    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'meetup_requests' },
        (payload) => {
          const eventType = payload.eventType as RealtimeEventType;
          const row = (payload.new || payload.old) as DbMeetupRequestRow | undefined;
          const mapped = row && row.id ? mapDbRowToAdminMeetupRequest(row) : null;
          emitRequestChange(eventType, mapped);
        },
      );
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'neighbors' }, () => {
      emitDirectoryChange();
    });
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'open_tables' }, () => {
      emitDirectoryChange();
    });
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'table_rsvps' }, () => {
      emitDirectoryChange();
    });
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'favorites' }, () => {
      emitDirectoryChange();
    });
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'blocked_neighbors' }, () => {
      emitDirectoryChange();
    });
    channel.subscribe();

    const activeChannel = channel;
    stopRealtime = () => {
      removeRealtimeChannelSafely(client, activeChannel, prefix);
    };
    return true;
  } catch (error) {
    console.error(`${prefix} failed to set up realtime channel`, error);
    if (channel) removeRealtimeChannelSafely(client, channel, `${prefix} partial-cleanup`);
    stopRealtime = null;
    return false;
  }
}

export function subscribeAdminRealtime(callbacks: AdminRealtimeCallbacks): () => void {
  listeners.add(callbacks);
  if (listeners.size === 1) {
    if (!startRealtime()) {
      listeners.delete(callbacks);
      return () => {};
    }
  }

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
