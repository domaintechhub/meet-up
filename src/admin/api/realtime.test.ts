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
  removeChannel: vi.fn(async (_channel: unknown) => 'ok'),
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

  it('resets when the last unsubscribe + immediate remount races async removeChannel', async () => {
    const { subscribeAdminRealtime } = await import('./realtime');

    let releaseRemove!: () => void;
    const removeGate = new Promise<void>((resolve) => { releaseRemove = resolve; });
    realtimeState.removeChannel.mockImplementationOnce(async (channel: unknown) => {
      await removeGate;
      const index = realtimeState.channels.indexOf(channel as (typeof realtimeState.channels)[number]);
      if (index >= 0) realtimeState.channels.splice(index, 1);
      return 'ok';
    });

    const stopOne = subscribeAdminRealtime({ onDirectoryChange: () => {} });
    const oldChannel = realtimeState.channels[0];
    stopOne();

    let stopTwo!: () => void;
    expect(() => {
      stopTwo = subscribeAdminRealtime({ onDirectoryChange: () => {} });
    }).not.toThrow();

    expect(realtimeState.channels.some((channel) => channel.topic !== oldChannel.topic)).toBe(true);

    releaseRemove();
    await Promise.resolve();
    await Promise.resolve();
    stopTwo();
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

  it('setup error removes partial channel, logs, returns no-op; does not rethrow', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { subscribeAdminRealtime } = await import('./realtime');
    const partialChannel = {
      topic: 'realtime:admin-live-moderation-1',
      registrations: [],
      subscribed: true,
      emitSafetyReport() {},
      on() {
        throw new Error('registration failed');
      },
      subscribe() {
        return this;
      },
    };
    realtimeState.channels.push(partialChannel);

    let unsubscribe!: () => void;
    expect(() => {
      unsubscribe = subscribeAdminRealtime({ onDirectoryChange: () => {} });
    }).not.toThrow();
    expect(unsubscribe).toBeTypeOf('function');
    expect(() => unsubscribe()).not.toThrow();
    expect(realtimeState.removeChannel).toHaveBeenCalledWith(partialChannel);
    expect(
      consoleSpy.mock.calls.some(
        (call) => call[0] === '[subscribeAdminRealtime] failed to set up realtime channel'
          && String((call[1] as Error)?.message ?? call[1]).includes('registration failed'),
      ),
    ).toBe(true);
    consoleSpy.mockRestore();
  });
});
