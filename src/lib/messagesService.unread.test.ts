// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  conversations: [] as Record<string, unknown>[],
  messages: [] as Record<string, unknown>[],
  conversationError: null as unknown,
  messageError: null as unknown,
  rangeCalls: [] as Array<{ from: number; to: number }>,
  inConversationIds: [] as string[],
}));

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { user: { id: 'me' } } } })),
    },
    from(table: string) {
      if (table === 'conversations') {
        const query = {
          select() { return query; },
          or() {
            return Promise.resolve({ data: state.conversations, error: state.conversationError });
          },
        };
        return query;
      }

      const query = {
        select() { return query; },
        in(_column: string, ids: string[]) { state.inConversationIds = ids; return query; },
        neq(_column: string, _value: string) { return query; },
        order() { return query; },
        range(from: number, to: number) {
          state.rangeCalls.push({ from, to });
          const ordered = state.messages
            .filter((m) => m.sender_user_id !== 'me')
            .filter((m) => state.inConversationIds.includes(String(m.conversation_id)))
            .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
          return Promise.resolve({
            data: ordered.slice(from, to + 1),
            error: state.messageError,
          });
        },
      };
      return query;
    },
  },
}));

vi.mock('./supabaseResilient', () => ({
  abortable: (query: unknown) => query,
  supabaseRequest: async (_key: string, run: (signal: AbortSignal) => unknown) => {
    return await run(new AbortController().signal);
  },
}));

import { fetchTotalUnreadMessagesCount } from './messagesService';

function conversation(id: string, senderUserId = 'me', senderLastReadAt: string | null = null) {
  return {
    id,
    request_id: `req-${id}`,
    sender_user_id: senderUserId,
    recipient_user_id: senderUserId === 'me' ? 'peer' : 'me',
    person_id: 'peer',
    person_name: 'Peer',
    spot: '',
    slot_label: '',
    status: 'open',
    sender_last_read_at: senderLastReadAt,
    recipient_last_read_at: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  };
}

function message(id: string, conversationId: string, createdAt: string, senderUserId = 'peer') {
  return {
    id,
    conversation_id: conversationId,
    sender_user_id: senderUserId,
    body: id,
    created_at: createdAt,
  };
}

beforeEach(() => {
  state.conversations = [];
  state.messages = [];
  state.conversationError = null;
  state.messageError = null;
  state.rangeCalls = [];
  state.inConversationIds = [];
});

describe('fetchTotalUnreadMessagesCount pagination + read/own filtering', () => {
  it('returns 0 for no conversations / no unread / empty pages', async () => {
    expect(await fetchTotalUnreadMessagesCount('me')).toBe(0);
    state.conversations = [conversation('a'), conversation('b')];
    expect(await fetchTotalUnreadMessagesCount('me')).toBe(0);
  });

  it('counts more than 200 unread messages in one conversation by paging', async () => {
    state.conversations = [conversation('a')];
    state.messages = Array.from({ length: 241 }, (_, i) =>
      message(`m${i}`, 'a', new Date(Date.UTC(2026, 11, 2, 0, 0, i)).toISOString()),
    );

    expect(await fetchTotalUnreadMessagesCount('me')).toBe(241);
    expect(state.rangeCalls).toEqual([
      { from: 0, to: 199 },
      { from: 200, to: 399 },
    ]);
  });

  it('counts more than 200 across conversations, inactive conversations, read watermarks + own messages correctly', async () => {
    state.conversations = [
      conversation('a', 'me', '2026-12-02T00:00:00.000Z'),
      conversation('b', 'peer'),
      conversation('c', 'me', '2999-01-01T00:00:00.000Z'), // everything read
    ];
    const aMessages = Array.from({ length: 201 }, (_, i) =>
      message(`a${i}`, 'a', new Date(Date.UTC(2026, 11, 3, 0, 0, i)).toISOString()),
    );
    const bMessages = Array.from({ length: 201 }, (_, i) =>
      message(`b${i}`, 'b', new Date(Date.UTC(2026, 11, 1, 12, 0, i)).toISOString()),
    );
    const cMessages = Array.from({ length: 30 }, (_, i) =>
      message(`c${i}`, 'c', new Date(Date.UTC(2026, 11, 3, 1, 0, i)).toISOString()),
    );
    const readA = message('a-read', 'a', '2026-12-01T00:00:00.000Z'); // before read watermark
    const ownA = message('a-own', 'a', '2026-12-04T00:00:00.000Z', 'me'); // own
    state.messages = [...aMessages, ...bMessages, ...cMessages, readA, ownA];
    // `readA` is older than A's read watermark; `ownA` excluded server + client.
    expect(await fetchTotalUnreadMessagesCount('me')).toBe(402);
    expect(state.rangeCalls.length).toBeGreaterThanOrEqual(3);
  });

  it('excludes messages before read watermarks and keeps messages after; recipient + sender both work', async () => {
    state.conversations = [
      conversation('sender-side', 'me', '2026-12-02T00:00:00.000Z'),
      conversation('recipient-side', 'peer'), // I'm recipient
    ];
    const recipientConversation = state.conversations[1];
    recipientConversation.recipient_last_read_at = '2026-12-02T00:00:00.000Z';
    state.messages = [
      message('sender-old', 'sender-side', '2026-12-01T00:00:00.000Z'),
      message('sender-new', 'sender-side', '2026-12-03T00:00:00.000Z'),
      message('recipient-old', 'recipient-side', '2026-12-01T00:00:00.000Z'),
      message('recipient-new', 'recipient-side', '2026-12-03T00:00:00.000Z'),
      message('recipient-own', 'recipient-side', '2026-12-04T00:00:00.000Z', 'me'),
    ];
    expect(await fetchTotalUnreadMessagesCount('me')).toBe(2);
  });

  it('permission denied / query error returns no proven unread rather than partial undercount claims', async () => {
    state.conversations = [conversation('a')];
    state.conversationError = { message: 'permission denied' };
    expect(await fetchTotalUnreadMessagesCount('me')).toBe(0);
    state.conversationError = null;
    state.messageError = { message: 'permission denied' };
    expect(await fetchTotalUnreadMessagesCount('me')).toBe(0);
  });
});
