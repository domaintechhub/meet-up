import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Registration {
  type: string;
  table: string | undefined;
  callback: (payload: unknown) => void;
}

const realtimeState = vi.hoisted(() => ({
  channels: [] as Array<{
    topic: string;
    registrations: Registration[];
    subscribed: boolean;
    emitSafetyReport: () => void;
    on: (type: string, filter: unknown, callback: (payload: unknown) => void) => unknown;
    subscribe: () => unknown;
  }>,
  removeChannel: vi.fn(async () => 'ok'),
}));

vi.mock('../../supabaseClient', () => ({
  supabase: {
    channel(topic: string) {
      const existing = realtimeState.channels.find((c) => c.topic === `realtime:${topic}`);
      if (existing) return existing;

      const registrations: Registration[] = [];
      const channel = {
        topic: `realtime:${topic}`,
        registrations,
        subscribed: false,
        on(type: string, filter: unknown, callback: (payload: unknown) => void) {
          if (channel.subscribed) {
            throw new Error(`cannot add \`${type}\` callbacks for ${channel.topic} after \`subscribe()\`.`);
          }
          registrations.push({
            type,
            table: typeof filter === 'object' && filter && 'table' in filter
              ? String((filter as { table?: string }).table)
              : undefined,
            callback,
          });
          return channel;
        },
        subscribe() {
          channel.subscribed = true;
          return channel;
        },
        emitSafetyReport() {
          for (const registration of registrations) {
            if (registration.type !== 'postgres_changes' || registration.table !== 'safety_reports') continue;
            registration.callback({
              eventType: 'INSERT',
              new: { id: 'report-1' },
              old: {},
            });
          }
        },
      };
      realtimeState.channels.push(channel);
      return channel;
    },
    removeChannel: realtimeState.removeChannel,
  },
}));

vi.mock('../../lib/dataService', () => ({ subscribeLocalDataChanges: vi.fn(() => () => {}) }));

beforeEach(() => {
  realtimeState.channels.length = 0;
  realtimeState.removeChannel.mockClear();
  vi.resetModules();
});

describe('subscribeAdminRealtime shared channel', () => {
  it('reproduces blank-admin trigger: AdminLayout + page concurrent consumers share one subscribed channel', async () => {
    const { subscribeAdminRealtime } = await import('./realtime');
    const stopPage = subscribeAdminRealtime({ onReportChange: vi.fn() });
    let stopLayout: (() => void) | undefined;
    expect(() => {
      stopLayout = subscribeAdminRealtime({ onRequestChange: vi.fn() });
    }).not.toThrow();
    expect(realtimeState.channels).toHaveLength(1);
    stopPage();
    stopLayout?.();
  });

  it('fans each event out to every active listener + tears down only after last unsubscribe', async () => {
    const { subscribeAdminRealtime } = await import('./realtime');
    const reportA = vi.fn();
    const reportB = vi.fn();

    const unsubscribeA = subscribeAdminRealtime({ onReportChange: reportA });
    const unsubscribeB = subscribeAdminRealtime({ onReportChange: reportB });

    realtimeState.channels[0].emitSafetyReport();
    expect(reportA).toHaveBeenCalledTimes(1);
    expect(reportB).toHaveBeenCalledTimes(1);
    expect(reportA.mock.calls[0][0]).toBe('INSERT');
    expect(reportA.mock.calls[0][1]).toMatchObject({ id: 'report-1' });

    unsubscribeA();
    expect(realtimeState.removeChannel).not.toHaveBeenCalled();
    realtimeState.channels[0].emitSafetyReport();
    expect(reportA).toHaveBeenCalledTimes(1); // removed listener no longer notified
    expect(reportB).toHaveBeenCalledTimes(2);

    unsubscribeA(); // idempotent
    unsubscribeB();
    expect(realtimeState.removeChannel).toHaveBeenCalledTimes(1);
  });
});
