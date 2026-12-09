// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeetupRequest } from '../types';

const channelMock = vi.hoisted(() => vi.fn());
const removeChannelMock = vi.hoisted(() => vi.fn());
const fetchConversationAndMessages = vi.hoisted(() => vi.fn());

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: { channel: channelMock, removeChannel: removeChannelMock },
}));

vi.mock('../lib/messagesService', () => ({
  MESSAGES_UPDATED_EVENT: 'thirdplace:messages-updated',
  computeUnreadMessagesCount: () => 0,
  emitMessagesUpdated: () => {},
  ensureLocalConversationForRequest: () => null,
  fetchConversationAndMessages,
  fetchTotalUnreadMessagesCount: async () => 0,
  flagChatMessage: async () => {},
  getLocalMessagesStore: () => ({ conversations: [], messages: [] }),
  getLocalUnreadMessagesCount: () => 0,
  lockLocalConversationForRequest: () => {},
  markConversationRead: async () => {},
  sendChatMessage: async () => ({}),
}));

import { useConversationChat } from './useMessages';

function makeRequest(): MeetupRequest {
  return {
    id: 'req-1', personId: 'p1', personName: 'P', personAvatarUrl: '',
    neighborhood: 'Kilimani', spot: 'Cafe', slotLabel: 'Today', slotIso: new Date().toISOString(),
    note: '', createdAtIso: new Date().toISOString(), status: 'accepted', direction: 'sent',
  };
}

function makeChain() {
  const chain = { on: vi.fn(() => chain), subscribe: vi.fn(() => chain) };
  return chain;
}

beforeEach(() => {
  channelMock.mockReset();
  removeChannelMock.mockReset();
  fetchConversationAndMessages.mockReset();
  fetchConversationAndMessages.mockResolvedValue({
    conversation: { id: 'conv-1' }, messages: [],
  });
  channelMock.mockImplementation(() => makeChain());
});

afterEach(() => { vi.clearAllMocks(); });

describe('useConversationChat realtime lifecycle', () => {
  it('does not create realtime DB channels while chat is closed; cleans up on unmount', async () => {
    const { unmount } = renderHook(() => useConversationChat({ request: makeRequest(), currentUserId: 'u1', isOpen: false }));
    await waitFor(() => expect(fetchConversationAndMessages).toHaveBeenCalled());
    expect(channelMock).not.toHaveBeenCalled();
    unmount();
  });

  it('creates + removes realtime channel when open', async () => {
    const { unmount } = renderHook(() => useConversationChat({ request: makeRequest(), currentUserId: 'u1', isOpen: true }));
    await waitFor(() => expect(channelMock).toHaveBeenCalled());
    unmount();
    expect(removeChannelMock).toHaveBeenCalled();
  });
});
