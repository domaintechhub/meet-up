import { useCallback, useEffect, useRef, useState } from 'react';
import { isBackendEnabled } from '../lib/dataService';
import {
  computeUnreadMessagesCount,
  type ConversationSummary,
  ensureLocalConversationForRequest,
  fetchConversationAndMessages,
  fetchConversationSummaries,
  fetchTotalUnreadMessagesCount,
  flagChatMessage,
  getLocalConversationSummaries,
  getLocalMessagesStore,
  getLocalUnreadMessagesCount,
  markConversationRead,
  MESSAGES_UPDATED_EVENT,
  sendChatMessage,
} from '../lib/messagesService';
import { supabase } from '../supabaseClient';
import type { ChatConversation, ChatMessage, MeetupRequest } from '../types';

let chatRealtimeChannelCounter = 0;

export function useUnreadMessagesCount(currentUserId?: string): number {
  const effectiveUserId = currentUserId || 'local-demo-user';
  const [unreadCount, setUnreadCount] = useState<number>(() =>
    isBackendEnabled() ? 0 : getLocalUnreadMessagesCount(effectiveUserId),
  );
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!isBackendEnabled()) {
      if (mountedRef.current) {
        setUnreadCount(getLocalUnreadMessagesCount(effectiveUserId));
      }
      return;
    }
    // Signed out: there is no server-side user to count messages for.
    if (!currentUserId) {
      if (mountedRef.current) {
        setUnreadCount(0);
      }
      return;
    }
    const nextCount = await fetchTotalUnreadMessagesCount(effectiveUserId);
    if (mountedRef.current) {
      setUnreadCount(nextCount);
    }
  }, [currentUserId, effectiveUserId]);

  useEffect(() => {
    if (isBackendEnabled()) {
      void refresh();
    } else {
      setUnreadCount(getLocalUnreadMessagesCount(effectiveUserId));
    }

    const onUpdated = () => {
      void refresh();
    };
    window.addEventListener(MESSAGES_UPDATED_EVENT, onUpdated);

    if (!isBackendEnabled() || !supabase || !currentUserId) {
      return () => {
        window.removeEventListener(MESSAGES_UPDATED_EVENT, onUpdated);
      };
    }

    const client = supabase;
    const topic = `unread-messages:${currentUserId}-${++chatRealtimeChannelCounter}`;
    const channel = client
      .channel(topic)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => void refresh(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => void refresh(),
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    const pollId = window.setInterval(() => {
      void refresh();
    }, 15_000);

    return () => {
      window.removeEventListener(MESSAGES_UPDATED_EVENT, onUpdated);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      window.clearInterval(pollId);
      void client.removeChannel(channel);
    };
  }, [currentUserId, effectiveUserId, refresh]);

  return unreadCount;
}

export function useConversationSummaries(
  requestIds: string[],
  currentUserId?: string,
  enabled = true,
): Record<string, ConversationSummary> {
  const effectiveUserId = currentUserId || 'local-demo-user';
  const requestIdsKey = requestIds.join('|');
  const [summaries, setSummaries] = useState<Record<string, ConversationSummary>>(() =>
    !enabled || isBackendEnabled()
      ? {}
      : getLocalConversationSummaries(requestIds, effectiveUserId),
  );
  const mountedRef = useRef(true);
  const idsRef = useRef(requestIds);
  idsRef.current = requestIds;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const ids = idsRef.current;
    if (ids.length === 0) {
      if (mountedRef.current) setSummaries({});
      return;
    }
    if (!isBackendEnabled()) {
      if (mountedRef.current) {
        setSummaries(getLocalConversationSummaries(ids, effectiveUserId));
      }
      return;
    }
    if (!currentUserId) {
      if (mountedRef.current) setSummaries({});
      return;
    }
    const next = await fetchConversationSummaries(ids, effectiveUserId);
    if (mountedRef.current) {
      setSummaries(next);
    }
  }, [currentUserId, effectiveUserId, enabled]);

  useEffect(() => {
    if (!enabled) return;
    void refresh();

    const onUpdated = () => {
      void refresh();
    };
    window.addEventListener(MESSAGES_UPDATED_EVENT, onUpdated);

    if (!isBackendEnabled() || !supabase || !currentUserId) {
      return () => {
        window.removeEventListener(MESSAGES_UPDATED_EVENT, onUpdated);
      };
    }

    const client = supabase;
    const topic = `chat-summaries:${currentUserId}-${++chatRealtimeChannelCounter}`;
    const channel = client
      .channel(topic)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => void refresh(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => void refresh(),
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    const pollId = window.setInterval(() => {
      void refresh();
    }, 15_000);

    return () => {
      window.removeEventListener(MESSAGES_UPDATED_EVENT, onUpdated);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      window.clearInterval(pollId);
      void client.removeChannel(channel);
    };
  }, [currentUserId, enabled, refresh, requestIdsKey]);

  return summaries;
}

const EMPTY_IDS: string[] = [];

export function useConversationChat(params: {
  request: MeetupRequest;
  currentUserId?: string;
  senderName?: string;
  blockedIds?: string[];
  isOpen?: boolean;
}) {
  const { request, currentUserId, senderName, blockedIds = EMPTY_IDS, isOpen = false } = params;
  const effectiveUserId = currentUserId || 'local-demo-user';
  const blockedKey = blockedIds.join('|');
  const blockedIdsRef = useRef(blockedIds);
  blockedIdsRef.current = blockedIds;
  const requestRef = useRef(request);
  requestRef.current = request;

  const getSyncSnapshot = useCallback(() => {
    const req = requestRef.current;
    const conv = ensureLocalConversationForRequest(req, effectiveUserId, blockedIdsRef.current);
    if (!conv) return { conversation: null, messages: [] as ChatMessage[] };
    const store = getLocalMessagesStore();
    return {
      conversation: conv,
      messages: store.messages
        .filter((m) => m.conversationId === conv.id)
        .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso)),
    };
  }, [effectiveUserId, request.id, request.status, request.personId, blockedKey]);

  const [conversation, setConversation] = useState<ChatConversation | null>(() =>
    isBackendEnabled() ? null : getSyncSnapshot().conversation,
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    isBackendEnabled() ? [] : getSyncSnapshot().messages,
  );
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const loadInFlightRef = useRef<Promise<void> | null>(null);
  const loadQueuedRef = useRef(false);
  const loadSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadInner = useCallback(async () => {
    if (!isBackendEnabled()) {
      const snap = getSyncSnapshot();
      if (mountedRef.current) {
        setConversation(snap.conversation);
        setMessages(snap.messages);
        setError(null);
      }
      return;
    }
    if (mountedRef.current) setLoading(true);
    const requestId = ++loadSeqRef.current;
    const requestKey = requestRef.current.id;
    try {
      const res = await fetchConversationAndMessages(
        requestRef.current,
        effectiveUserId,
        blockedIdsRef.current,
      );
      // Drop stale results if screens or session changed while awaiting.
      if (!mountedRef.current || requestId !== loadSeqRef.current) return;
      if (requestKey !== requestRef.current.id) return; // conversation/request switched
      setConversation(res.conversation);
      setMessages(res.messages);
      setError(null);
    } catch (err) {
      if (mountedRef.current && requestId === loadSeqRef.current) {
        setError(err instanceof Error ? err.message : 'Could not load messages.');
      }
    } finally {
      if (mountedRef.current && requestId === loadSeqRef.current) setLoading(false);
    }
  }, [effectiveUserId, getSyncSnapshot]);

  const load = useCallback((): Promise<void> => {
    if (loadInFlightRef.current) {
      loadQueuedRef.current = true; // trailing reload for screens/session/request changes
      return loadInFlightRef.current;
    }
    let promise!: Promise<void>;
    promise = loadInner().finally(() => {
      loadInFlightRef.current = null;
      if (mountedRef.current && loadQueuedRef.current) {
        loadQueuedRef.current = false;
        void load(); // run trailing reload
      }
    });
    loadInFlightRef.current = promise;
    return promise;
  }, [loadInner]);

  useEffect(() => {
    if (isBackendEnabled()) {
      void load();
    } else {
      const snap = getSyncSnapshot();
      setConversation(snap.conversation);
      setMessages(snap.messages);
    }

    const handler = () => {
      void load();
    };
    window.addEventListener(MESSAGES_UPDATED_EVENT, handler);

    if (!isBackendEnabled() || !supabase || !isOpen) {
      // Keep local event listener; create realtime DB channels/polls only while chat is open.
      return () => window.removeEventListener(MESSAGES_UPDATED_EVENT, handler);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    // Keep polling even while conversation?.id is still null so newly accepted
    // threads recover automatically once the DB conversation row exists.
    const pollId = window.setInterval(() => {
      void load();
    }, 10_000);

    const convId = conversation?.id;
    if (!convId) {
      return () => {
        window.removeEventListener(MESSAGES_UPDATED_EVENT, handler);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibility);
        }
        window.clearInterval(pollId);
      };
    }

    const client = supabase;
    const topic = `chat:${convId}-${++chatRealtimeChannelCounter}`;
    const channel = client
      .channel(topic)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${convId}`,
        },
        () => void load(),
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
          filter: `id=eq.${convId}`,
        },
        () => void load(),
      )
      .subscribe();

    return () => {
      window.removeEventListener(MESSAGES_UPDATED_EVENT, handler);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      window.clearInterval(pollId);
      void client.removeChannel(channel);
    };
  }, [conversation?.id, getSyncSnapshot, isOpen, load]);

  const unreadCount = conversation
    ? computeUnreadMessagesCount([conversation], messages, effectiveUserId)
    : 0;

  const conversationId = conversation?.id;
  useEffect(() => {
    if (isOpen && conversationId && unreadCount > 0) {
      void markConversationRead(conversationId, effectiveUserId);
    }
  }, [conversationId, effectiveUserId, isOpen, unreadCount]);

  const sendMessage = useCallback(
    async (body: string) => {
      setSending(true);
      setError(null);
      try {
        const msg = await sendChatMessage({
          request,
          conversation,
          body,
          senderUserId: effectiveUserId,
          senderName,
          blockedIds,
        });
        if (mountedRef.current && msg?.id) {
          setMessages((prev) =>
            prev.some((existing) => existing.id === msg.id) ? prev : [...prev, msg],
          );
        }
        void load();
        return msg;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not send message.';
        setError(msg);
        throw err;
      } finally {
        setSending(false);
      }
    },
    [blockedIds, conversation, effectiveUserId, load, request, senderName],
  );

  const reportMessage = useCallback(
    async (messageId: string) => {
      await flagChatMessage(messageId, `Reported in conversation ${request.id}`);
      await load();
    },
    [load, request.id],
  );

  const isLocked =
    request.status !== 'accepted' ||
    blockedIds.includes(request.personId) ||
    conversation?.status === 'locked';

  return {
    conversation,
    messages,
    unreadCount,
    isLocked,
    loading,
    sending,
    error,
    sendMessage,
    reportMessage,
    reload: load,
  };
}
