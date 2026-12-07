// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MeetupChatPanel } from '../components/MeetupChatPanel';
import { readStorage, writeStorage } from '../hooks/useLocalStorage';
import {
  computeUnreadMessagesCount,
  ensureLocalConversationForRequest,
  fetchConversationAndMessages,
  flagChatMessage,
  getLocalMessagesStore,
  getLocalUnreadMessagesCount,
  lockLocalConversationForRequest,
  lockLocalConversationsForPerson,
  markConversationRead,
  MAX_MESSAGES_PER_HOUR,
  MAX_MESSAGE_LENGTH,
  QUICK_REPLIES,
  sendChatMessage,
} from './messagesService';
import { STORAGE_KEYS } from './storageKeys';
import type { MeetupRequest } from '../types';

function makeRequest(overrides: Partial<MeetupRequest> = {}): MeetupRequest {
  return {
    id: 'req-chat-1',
    personId: 'person-amara',
    personName: 'Amara Ochieng',
    personAvatarUrl: '/avatar.jpg',
    neighborhood: 'Kilimani',
    spot: 'Artcaffe Junction',
    slotLabel: 'Today, 4:00 PM',
    slotIso: new Date(Date.now() + 3600_000).toISOString(),
    note: 'Would love to grab coffee!',
    createdAtIso: new Date().toISOString(),
    status: 'accepted',
    direction: 'sent',
    ...overrides,
  };
}

describe('I10 in-app meetup messaging', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.restoreAllMocks();
  });

  it('does not open chat while pending, opens on accept, and sends without phone/email', async () => {
    const pendingReq = makeRequest({ status: 'pending' });
    expect(ensureLocalConversationForRequest(pendingReq, 'user-1')).toBeNull();

    const acceptedReq = makeRequest({ status: 'accepted' });
    const conv = ensureLocalConversationForRequest(acceptedReq, 'user-1');
    expect(conv).not.toBeNull();
    expect(conv?.status).toBe('open');

    const sent = await sendChatMessage({
      request: acceptedReq,
      conversation: conv,
      body: QUICK_REPLIES[0],
      senderUserId: 'user-1',
      senderName: 'Sam',
    });
    expect(sent.body).toBe('On my way');

    const loaded = await fetchConversationAndMessages(acceptedReq, 'user-1');
    expect(loaded.messages).toHaveLength(1);
    expect(loaded.messages[0].body).toBe('On my way');
  });

  it('enforces 1000-char limit and 60 messages/hour rate limit', async () => {
    const acceptedReq = makeRequest({ status: 'accepted' });
    const conv = ensureLocalConversationForRequest(acceptedReq, 'user-1');

    await expect(
      sendChatMessage({
        request: acceptedReq,
        conversation: conv,
        body: 'x'.repeat(MAX_MESSAGE_LENGTH + 1),
        senderUserId: 'user-1',
      }),
    ).rejects.toThrow(`${MAX_MESSAGE_LENGTH}`);

    const nowIso = new Date().toISOString();
    writeStorage(STORAGE_KEYS.messages, {
      conversations: conv ? [conv] : [],
      messages: Array.from({ length: MAX_MESSAGES_PER_HOUR }, (_, idx) => ({
        id: `m-seed-${idx}`,
        conversationId: conv!.id,
        senderUserId: 'user-1',
        body: `msg ${idx}`,
        isFlagged: false,
        createdAtIso: nowIso,
      })),
    });

    await expect(
      sendChatMessage({
        request: acceptedReq,
        conversation: conv,
        body: 'One too many',
        senderUserId: 'user-1',
      }),
    ).rejects.toThrow(/limit reached/i);
  });

  it('locks conversation on cancel, decline, or block and rejects new messages', async () => {
    const acceptedReq = makeRequest({ status: 'accepted' });
    const conv = ensureLocalConversationForRequest(acceptedReq, 'user-1')!;
    expect(conv.status).toBe('open');

    lockLocalConversationForRequest(acceptedReq.id);
    const afterCancel = getLocalMessagesStore().conversations.find((c) => c.id === conv.id)!;
    expect(afterCancel.status).toBe('locked');

    await expect(
      sendChatMessage({
        request: acceptedReq,
        conversation: afterCancel,
        body: 'Still going?',
        senderUserId: 'user-1',
      }),
    ).rejects.toThrow(/closed/i);

    const req2 = makeRequest({ id: 'req-chat-2', personId: 'person-brian', status: 'accepted' });
    const conv2 = ensureLocalConversationForRequest(req2, 'user-1')!;
    lockLocalConversationsForPerson('person-brian');
    const afterBlock = getLocalMessagesStore().conversations.find((c) => c.id === conv2.id)!;
    expect(afterBlock.status).toBe('locked');
  });

  it('tracks unread messages from peer, clears on markConversationRead, and flags messages', async () => {
    const acceptedReq = makeRequest({ status: 'accepted' });
    const conv = ensureLocalConversationForRequest(acceptedReq, 'user-1')!;
    const futureIso = new Date(Date.now() + 10_000).toISOString();

    const store = getLocalMessagesStore();
    writeStorage(STORAGE_KEYS.messages, {
      conversations: store.conversations,
      messages: [
        {
          id: 'msg-peer-1',
          conversationId: conv.id,
          senderUserId: 'peer-person-amara',
          senderName: 'Amara',
          body: 'See you near the patio!',
          isFlagged: false,
          createdAtIso: futureIso,
        },
      ],
    });

    expect(getLocalUnreadMessagesCount('user-1')).toBe(1);
    expect(
      computeUnreadMessagesCount(getLocalMessagesStore().conversations, getLocalMessagesStore().messages, 'user-1'),
    ).toBe(1);

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 20_000));
    await markConversationRead(conv.id, 'user-1');
    expect(getLocalUnreadMessagesCount('user-1')).toBe(0);
    vi.useRealTimers();

    await flagChatMessage('msg-peer-1', 'Spam link');
    const flagged = readStorage<{ messages: Array<{ id: string; isFlagged: boolean }> }>(
      STORAGE_KEYS.messages,
      { messages: [] },
    ).messages.find((m) => m.id === 'msg-peer-1');
    expect(flagged?.isFlagged).toBe(true);
  });

  it('renders MeetupChatPanel only when accepted or closed with history, and sends quick replies', async () => {
    const pendingReq = makeRequest({ status: 'pending' });
    const { container } = render(
      <MeetupChatPanel request={pendingReq} currentUserId="user-1" />,
    );
    expect(container.firstChild).toBeNull();
    cleanup();

    const acceptedReq = makeRequest({ status: 'accepted' });
    const onNotify = vi.fn();
    render(
      <MeetupChatPanel
        request={acceptedReq}
        currentUserId="user-1"
        senderName="Sam"
        onNotify={onNotify}
      />,
    );

    const toggle = screen.getByRole('button', { name: /Messages/i });
    fireEvent.click(toggle);

    expect(
      screen.getByText(/Coordinate at Artcaffe Junction without sharing your phone number\./i),
    ).toBeInTheDocument();

    const quickReplyBtn = screen.getByRole('button', { name: 'On my way' });
    await act(async () => {
      fireEvent.click(quickReplyBtn);
    });

    await waitFor(() => {
      const thread = screen.getByLabelText(/Conversation with Amara Ochieng/i);
      expect(within(thread).getByText('On my way')).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Message Amara/i);
    fireEvent.change(input, { target: { value: 'Wearing a green jacket.' } });
    await act(async () => {
      fireEvent.submit(input.closest('form')!);
    });

    await waitFor(() => {
      expect(screen.getByText('Wearing a green jacket.')).toBeInTheDocument();
    });

    cleanup();
    render(
      <MeetupChatPanel
        request={acceptedReq}
        currentUserId="user-1"
        blockedIds={[acceptedReq.personId]}
        defaultOpen
      />,
    );
    expect(screen.getByText('This conversation is closed.')).toBeInTheDocument();
  });
});
