// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const realtimeState = vi.hoisted(() => ({
  channels: [] as Array<{
    topic: string;
    subscribed: boolean;
    on: (type: string, filter: unknown, callback: () => void) => unknown;
    subscribe: () => unknown;
  }>,
  removeChannel: vi.fn(async (_channel: unknown) => 'ok'),
}));

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    channel(topic: string) {
      const existing = realtimeState.channels.find((c) => c.topic === `realtime:${topic}`);
      if (existing) return existing;
      const channel = {
        topic: `realtime:${topic}`,
        subscribed: false,
        on(type: string, _filter: unknown, _callback: () => void) {
          if (channel.subscribed) {
            throw new Error(`cannot add \`${type}\` callbacks for ${channel.topic} after \`subscribe()\`.`);
          }
          return channel;
        },
        subscribe() {
          channel.subscribed = true;
          return channel;
        },
      };
      realtimeState.channels.push(channel);
      return channel;
    },
    removeChannel: realtimeState.removeChannel,
  },
}));

vi.mock('./messagesService', () => ({
  lockLocalConversationForRequest: vi.fn(),
  lockLocalConversationsForPerson: vi.fn(),
}));

import { subscribePublicRealtime } from './dataService';

beforeEach(() => {
  realtimeState.channels.length = 0;
  realtimeState.removeChannel.mockClear();
});

describe('subscribePublicRealtime channel collisions', () => {
  it('supports concurrent subscribers on public-directory-live', () => {
    const stopOne = subscribePublicRealtime(() => {});
    let stopTwo: (() => void) | undefined;
    expect(() => { stopTwo = subscribePublicRealtime(() => {}); }).not.toThrow();
    stopOne();
    stopTwo?.();
  });

  it('last unsubscribe + immediate remount before removeChannel resolves', async () => {
    let releaseRemove!: () => void;
    const removeGate = new Promise<void>((resolve) => { releaseRemove = resolve; });
    realtimeState.removeChannel.mockImplementationOnce(async (channel: unknown) => {
      await removeGate;
      const index = realtimeState.channels.indexOf(channel as (typeof realtimeState.channels)[number]);
      if (index >= 0) realtimeState.channels.splice(index, 1);
      return 'ok';
    });

    const stopOne = subscribePublicRealtime(() => {});
    stopOne();
    let stopTwo!: () => void;
    expect(() => { stopTwo = subscribePublicRealtime(() => {}); }).not.toThrow();
    stopTwo();
    releaseRemove();
    await Promise.resolve();
  });
});
