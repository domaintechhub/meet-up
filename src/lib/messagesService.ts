import { readStorage, writeStorage } from '../hooks/useLocalStorage';
import { STORAGE_KEYS } from './storageKeys';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import { abortable, supabaseRequest } from './supabaseResilient';
import type { ChatConversation, ChatMessage, MeetupRequest } from '../types';

function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase);
}

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_MESSAGES_PER_HOUR = 60;
export const MESSAGES_UPDATED_EVENT = 'thirdplace:messages-updated';

export const QUICK_REPLIES: ReadonlyArray<string> = [
  'On my way',
  'Running 10 min late',
  'Here at the entrance',
];

interface LocalMessagesStore {
  conversations: ChatConversation[];
  messages: ChatMessage[];
}

export function emitMessagesUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(MESSAGES_UPDATED_EVENT));
  }
}

export function getLocalMessagesStore(): LocalMessagesStore {
  const raw = readStorage<LocalMessagesStore>(STORAGE_KEYS.messages, {
    conversations: [],
    messages: [],
  });
  return {
    conversations: Array.isArray(raw?.conversations) ? raw.conversations : [],
    messages: Array.isArray(raw?.messages) ? raw.messages : [],
  };
}

function writeLocalMessagesStore(store: LocalMessagesStore): void {
  writeStorage(STORAGE_KEYS.messages, store);
}

const CONVERSATION_COLUMNS =
  'id, request_id, sender_user_id, recipient_user_id, person_id, person_name, spot, slot_label, status, sender_last_read_at, recipient_last_read_at, created_at, updated_at';

const MESSAGE_COLUMNS =
  'id, conversation_id, sender_user_id, body, is_flagged, flag_reason, created_at';

function mapRowToConversation(row: Record<string, unknown>): ChatConversation {
  return {
    id: String(row.id),
    requestId: String(row.request_id || row.requestId || ''),
    senderUserId: String(row.sender_user_id || row.senderUserId || ''),
    recipientUserId: String(row.recipient_user_id || row.recipientUserId || ''),
    personId: String(row.person_id || row.personId || ''),
    personName: typeof row.person_name === 'string' ? row.person_name : String(row.personName || ''),
    spot: typeof row.spot === 'string' ? row.spot : '',
    slotLabel: typeof row.slot_label === 'string' ? row.slot_label : String(row.slotLabel || ''),
    status: row.status === 'locked' ? 'locked' : 'open',
    senderLastReadAtIso: row.sender_last_read_at ? String(row.sender_last_read_at) : null,
    recipientLastReadAtIso: row.recipient_last_read_at ? String(row.recipient_last_read_at) : null,
    createdAtIso: String(row.created_at || row.createdAtIso || new Date().toISOString()),
    updatedAtIso: String(row.updated_at || row.updatedAtIso || new Date().toISOString()),
  };
}

function mapRowToMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id || row.conversationId || ''),
    senderUserId: String(row.sender_user_id || row.senderUserId || ''),
    senderName: typeof row.senderName === 'string' ? row.senderName : undefined,
    body: typeof row.body === 'string' ? row.body : '',
    isFlagged: Boolean(row.is_flagged ?? row.isFlagged),
    flagReason: row.flag_reason ? String(row.flag_reason) : undefined,
    createdAtIso: String(row.created_at || row.createdAtIso || new Date().toISOString()),
  };
}

export function ensureLocalConversationForRequest(
  request: MeetupRequest,
  currentUserId = 'local-demo-user',
  blockedIds: string[] = [],
): ChatConversation | null {
  if (request.status === 'pending') {
    return null;
  }

  const store = getLocalMessagesStore();
  const existingIdx = store.conversations.findIndex((c) => c.requestId === request.id);
  const isBlocked = blockedIds.includes(request.personId);
  const shouldBeLocked =
    isBlocked || request.status === 'cancelled' || request.status === 'declined';

  if (existingIdx >= 0) {
    const existing = store.conversations[existingIdx];
    const nextStatus = shouldBeLocked ? 'locked' : request.status === 'accepted' ? existing.status : 'locked';
    if (nextStatus !== existing.status) {
      const updated = { ...existing, status: nextStatus, updatedAtIso: new Date().toISOString() };
      const nextConvs = store.conversations.map((c, idx) => (idx === existingIdx ? updated : c));
      writeLocalMessagesStore({ ...store, conversations: nextConvs });
      return updated;
    }
    return existing;
  }

  if (request.status !== 'accepted') {
    return null;
  }

  const nowIso = new Date().toISOString();
  const senderUserId =
    request.senderUserId ||
    (request.direction === 'received' ? `peer-${request.personId}` : currentUserId);
  const recipientUserId =
    request.recipientUserId ||
    (request.direction === 'received' ? currentUserId : `peer-${request.personId}`);

  const created: ChatConversation = {
    id: `conv-${request.id}`,
    requestId: request.id,
    senderUserId,
    recipientUserId,
    personId: request.personId,
    personName: request.personName,
    spot: request.spot,
    slotLabel: request.slotLabel,
    status: isBlocked ? 'locked' : 'open',
    senderLastReadAtIso: nowIso,
    recipientLastReadAtIso: nowIso,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
  writeLocalMessagesStore({
    ...store,
    conversations: [created, ...store.conversations],
  });
  return created;
}

export function lockLocalConversationsForPerson(personId: string): void {
  const store = getLocalMessagesStore();
  let changed = false;
  const nextConvs = store.conversations.map((c) => {
    if (c.personId === personId && c.status !== 'locked') {
      changed = true;
      return { ...c, status: 'locked' as const, updatedAtIso: new Date().toISOString() };
    }
    return c;
  });
  if (changed) {
    writeLocalMessagesStore({ ...store, conversations: nextConvs });
    emitMessagesUpdated();
  }
}

export function lockLocalConversationForRequest(requestId: string): void {
  const store = getLocalMessagesStore();
  let changed = false;
  const nextConvs = store.conversations.map((c) => {
    if (c.requestId === requestId && c.status !== 'locked') {
      changed = true;
      return { ...c, status: 'locked' as const, updatedAtIso: new Date().toISOString() };
    }
    return c;
  });
  if (changed) {
    writeLocalMessagesStore({ ...store, conversations: nextConvs });
    emitMessagesUpdated();
  }
}

export function computeUnreadMessagesCount(
  conversations: ChatConversation[],
  messages: ChatMessage[],
  currentUserId = 'local-demo-user',
): number {
  const byId = new Map<string, ChatConversation>();
  for (const conv of conversations) {
    byId.set(conv.id, conv);
  }
  let unread = 0;
  for (const msg of messages) {
    const conv = byId.get(msg.conversationId);
    if (!conv) continue;
    if (msg.senderUserId === currentUserId) continue;
    const lastRead =
      conv.senderUserId === currentUserId
        ? conv.senderLastReadAtIso
        : conv.recipientUserId === currentUserId
          ? conv.recipientLastReadAtIso
          : null;
    if (!lastRead || msg.createdAtIso > lastRead) {
      unread += 1;
    }
  }
  return unread;
}

export function getLocalUnreadMessagesCount(currentUserId = 'local-demo-user'): number {
  const store = getLocalMessagesStore();
  return computeUnreadMessagesCount(store.conversations, store.messages, currentUserId);
}

export async function fetchTotalUnreadMessagesCount(
  currentUserId?: string,
): Promise<number> {
  if (!isBackendEnabled() || !supabase) {
    return getLocalUnreadMessagesCount(currentUserId || 'local-demo-user');
  }
  const sessionRes = await supabaseRequest<{ data: { session: { user?: { id?: string } } | null } }>(
    'fetchTotalUnreadMessagesCount:getSession',
    () => supabase!.auth.getSession(),
  );
  const uid = sessionRes.data.session?.user?.id || currentUserId;
  if (!uid) return 0;

  const convRes = await supabaseRequest<{ data: unknown[] | null; error: unknown }>(
    `unreadConversations:${uid}`,
    (signal) =>
      abortable(
        supabase!
          .from('conversations')
          .select(CONVERSATION_COLUMNS)
          .or(`sender_user_id.eq.${uid},recipient_user_id.eq.${uid}`),
        signal,
      ) as PromiseLike<{ data: unknown[] | null; error: unknown }>,
  );
  if (convRes.error || !Array.isArray(convRes.data) || convRes.data.length === 0) return 0;

  const conversations = convRes.data.map((row) =>
    mapRowToConversation(row as Record<string, unknown>),
  );
  const messages: ChatMessage[] = [];
  const UNREAD_MESSAGES_PAGE_SIZE = 200;
  let offset = 0;

  // Page through all incoming messages before applying per-conversation read
  // watermarks. A single global `.limit(200)` can hide older unread messages.
  while (true) {
    const pageOffset = offset;
    const msgRes = await supabaseRequest<{ data: unknown[] | null; error?: unknown }>(
      `unreadMessages:${uid}:${conversations.map((c) => c.id).join(',')}:${pageOffset}`,
      (signal) =>
        abortable(
          supabase!
            .from('messages')
            .select(MESSAGE_COLUMNS)
            .in(
              'conversation_id',
              conversations.map((c) => c.id),
            )
            .neq('sender_user_id', uid)
            .order('created_at', { ascending: false })
            .range(pageOffset, pageOffset + UNREAD_MESSAGES_PAGE_SIZE - 1),
          signal,
        ) as PromiseLike<{ data: unknown[] | null; error?: unknown }>,
    );

    if (msgRes.error) return 0;

    const page = (msgRes.data ?? []).map((row) => mapRowToMessage(row as Record<string, unknown>));
    messages.push(...page);
    if (page.length < UNREAD_MESSAGES_PAGE_SIZE) break;
    offset += UNREAD_MESSAGES_PAGE_SIZE;
  }

  return computeUnreadMessagesCount(conversations, messages, uid);
}

export interface ConversationSummary {
  requestId: string;
  conversationId: string;
  status: 'open' | 'locked';
  unreadCount: number;
  lastMessageBody?: string;
  lastMessageAtIso?: string;
  lastMessageFromOwn?: boolean;
}

export function getLocalConversationSummaries(
  requestIds: string[],
  currentUserId = 'local-demo-user',
): Record<string, ConversationSummary> {
  const result: Record<string, ConversationSummary> = {};
  if (requestIds.length === 0) return result;
  const wanted = new Set(requestIds);
  const store = getLocalMessagesStore();
  const messagesByConv = new Map<string, ChatMessage[]>();
  for (const msg of store.messages) {
    const list = messagesByConv.get(msg.conversationId);
    if (list) list.push(msg);
    else messagesByConv.set(msg.conversationId, [msg]);
  }
  for (const conv of store.conversations) {
    if (!wanted.has(conv.requestId)) continue;
    const convMessages = (messagesByConv.get(conv.id) ?? []).sort((a, b) =>
      b.createdAtIso.localeCompare(a.createdAtIso),
    );
    const last = convMessages[0];
    result[conv.requestId] = {
      requestId: conv.requestId,
      conversationId: conv.id,
      status: conv.status,
      unreadCount: computeUnreadMessagesCount([conv], convMessages, currentUserId),
      lastMessageBody: last?.body,
      lastMessageAtIso: last?.createdAtIso ?? conv.updatedAtIso,
      lastMessageFromOwn: last ? last.senderUserId === currentUserId : undefined,
    };
  }
  return result;
}

export async function fetchConversationSummaries(
  requestIds: string[],
  currentUserId?: string,
): Promise<Record<string, ConversationSummary>> {
  const uniqueIds = Array.from(new Set(requestIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  if (!isBackendEnabled() || !supabase) {
    return getLocalConversationSummaries(uniqueIds, currentUserId || 'local-demo-user');
  }

  const sessionRes = await supabaseRequest<{ data: { session: { user?: { id?: string } } | null } }>(
    'fetchConversationSummaries:getSession',
    () => supabase!.auth.getSession(),
  );
  const uid = sessionRes.data.session?.user?.id || currentUserId;
  if (!uid) return {};

  const convRes = await supabaseRequest<{ data: unknown[] | null; error: unknown }>(
    `conversationSummaries:${uid}:${uniqueIds.length}`,
    (signal) =>
      abortable(
        supabase!
          .from('conversations')
          .select(CONVERSATION_COLUMNS)
          .in('request_id', uniqueIds),
        signal,
      ) as PromiseLike<{ data: unknown[] | null; error: unknown }>,
  );

  if (convRes.error || !Array.isArray(convRes.data) || convRes.data.length === 0) {
    return {};
  }

  const conversations = convRes.data.map((row) =>
    mapRowToConversation(row as Record<string, unknown>),
  );
  const convIds = conversations.map((c) => c.id);

  const msgRes = await supabaseRequest<{ data: unknown[] | null; error?: unknown }>(
    `conversationSummaryMessages:${uid}:${convIds.length}`,
    (signal) =>
      abortable(
        supabase!
          .from('messages')
          .select(MESSAGE_COLUMNS)
          .in('conversation_id', convIds)
          .order('created_at', { ascending: false })
          .limit(500),
        signal,
      ) as PromiseLike<{ data: unknown[] | null; error?: unknown }>,
  );

  const allMessages = (msgRes.data ?? []).map((row) =>
    mapRowToMessage(row as Record<string, unknown>),
  );
  const byConv = new Map<string, ChatMessage[]>();
  for (const msg of allMessages) {
    const list = byConv.get(msg.conversationId);
    if (list) list.push(msg);
    else byConv.set(msg.conversationId, [msg]);
  }

  const result: Record<string, ConversationSummary> = {};
  for (const conv of conversations) {
    const convMessages = byConv.get(conv.id) ?? [];
    const last = convMessages[0];
    result[conv.requestId] = {
      requestId: conv.requestId,
      conversationId: conv.id,
      status: conv.status,
      unreadCount: computeUnreadMessagesCount([conv], convMessages, uid),
      lastMessageBody: last?.body,
      lastMessageAtIso: last?.createdAtIso ?? conv.updatedAtIso,
      lastMessageFromOwn: last ? last.senderUserId === uid : undefined,
    };
  }
  return result;
}

export async function fetchConversationAndMessages(
  request: MeetupRequest,
  currentUserId = 'local-demo-user',
  blockedIds: string[] = [],
): Promise<{ conversation: ChatConversation | null; messages: ChatMessage[] }> {
  if (!isBackendEnabled() || !supabase) {
    const conversation = ensureLocalConversationForRequest(request, currentUserId, blockedIds);
    if (!conversation) {
      return { conversation: null, messages: [] };
    }
    const store = getLocalMessagesStore();
    const messages = store.messages
      .filter((m) => m.conversationId === conversation.id)
      .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
    return { conversation, messages };
  }

  let convRes = await supabaseRequest<{ data: Record<string, unknown> | null; error: { message?: string } | null }>(
    `conversationByRequest:${request.id}`,
    (signal) =>
      abortable(
        supabase!
          .from('conversations')
          .select(CONVERSATION_COLUMNS)
          .eq('request_id', request.id)
          .maybeSingle(),
        signal,
      ) as PromiseLike<{ data: Record<string, unknown> | null; error: { message?: string } | null }>,
  );

  if (convRes.error) {
    throw new Error(convRes.error.message || 'Could not load this conversation.');
  }

  // Self-heal if an accepted request is missing its conversation row
  // (e.g. accepted before the sync trigger migration was applied).
  if (!convRes.data && request.status === 'accepted') {
    try {
      const { data: ensured, error: ensureErr } = await supabase.rpc(
        'ensure_conversation_for_request',
        { p_request_id: request.id },
      );
      if (!ensureErr && ensured) {
        convRes = { data: ensured as Record<string, unknown>, error: null };
      }
    } catch {
      // RPC may not be deployed yet; fall back cleanly.
    }
  }

  if (!convRes.data) {
    return { conversation: null, messages: [] };
  }

  const conversation = mapRowToConversation(convRes.data);
  if (blockedIds.includes(request.personId) && conversation.status === 'open') {
    conversation.status = 'locked';
  }

  const msgRes = await supabaseRequest<{ data: unknown[] | null; error?: { message?: string } | null }>(
    `messages:${conversation.id}`,
    (signal) =>
      abortable(
        supabase!
          .from('messages')
          .select(MESSAGE_COLUMNS)
          .eq('conversation_id', conversation.id)
          .order('created_at', { ascending: true })
          .limit(200),
        signal,
      ) as PromiseLike<{ data: unknown[] | null; error?: { message?: string } | null }>,
  );
  if (msgRes.error) {
    throw new Error(msgRes.error.message || 'Could not load messages.');
  }

  const messages = (msgRes.data ?? []).map((r) =>
    mapRowToMessage(r as Record<string, unknown>),
  );
  return { conversation, messages };
}

export async function sendChatMessage(params: {
  request: MeetupRequest;
  conversation: ChatConversation | null;
  body: string;
  senderUserId?: string;
  senderName?: string;
  blockedIds?: string[];
}): Promise<ChatMessage> {
  if (params.request.status !== 'accepted') {
    throw new Error('Messaging opens only after a meetup request is accepted.');
  }

  const blockedIds = params.blockedIds ?? [];
  if (blockedIds.includes(params.request.personId)) {
    throw new Error('This conversation is closed.');
  }

  const trimmed = params.body.trim();
  if (!trimmed) {
    throw new Error('Please write a short message first.');
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
  }

  const effectiveUserId = params.senderUserId || 'local-demo-user';

  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('Sign in to send messages.');
    }
    let conv = params.conversation;
    if (!conv) {
      const hydrated = await fetchConversationAndMessages(
        params.request,
        session.user.id,
        blockedIds,
      );
      conv = hydrated.conversation;
    }
    if (!conv) {
      throw new Error('Chat thread is not ready yet. Please try again in a moment.');
    }
    if (conv.status !== 'open') {
      throw new Error('This conversation is closed.');
    }
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const { data, error } = await supabase
      .from('messages')
      .insert({
        id,
        conversation_id: conv.id,
        sender_user_id: session.user.id,
        body: trimmed,
      })
      .select(MESSAGE_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Could not send message.');
    }
    const sent = mapRowToMessage(data as Record<string, unknown>);
    emitMessagesUpdated();
    return sent;
  }

  const conv =
    params.conversation ||
    ensureLocalConversationForRequest(params.request, effectiveUserId, blockedIds);
  if (!conv || conv.status !== 'open') {
    throw new Error('This conversation is closed.');
  }

  const store = getLocalMessagesStore();
  const oneHourAgoMs = Date.now() - 60 * 60 * 1000;
  const recentSent = store.messages.filter(
    (m) =>
      m.senderUserId === effectiveUserId &&
      new Date(m.createdAtIso).getTime() >= oneHourAgoMs,
  ).length;
  if (recentSent >= MAX_MESSAGES_PER_HOUR) {
    throw new Error(
      `Hourly message limit reached (${MAX_MESSAGES_PER_HOUR} per hour). Please wait a bit before sending more.`,
    );
  }

  const nowIso = new Date().toISOString();
  const message: ChatMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    conversationId: conv.id,
    senderUserId: effectiveUserId,
    senderName: params.senderName || 'You',
    body: trimmed,
    isFlagged: false,
    createdAtIso: nowIso,
  };

  const nextConvs = store.conversations.map((c) => {
    if (c.id !== conv.id) return c;
    return {
      ...c,
      updatedAtIso: nowIso,
      senderLastReadAtIso:
        c.senderUserId === effectiveUserId ? nowIso : c.senderLastReadAtIso,
      recipientLastReadAtIso:
        c.recipientUserId === effectiveUserId ? nowIso : c.recipientLastReadAtIso,
    };
  });

  writeLocalMessagesStore({
    conversations: nextConvs,
    messages: [...store.messages, message],
  });
  emitMessagesUpdated();
  return message;
}

export async function markConversationRead(
  conversationId: string,
  userId = 'local-demo-user',
): Promise<void> {
  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId });
    emitMessagesUpdated();
    return;
  }

  const store = getLocalMessagesStore();
  const nowIso = new Date().toISOString();
  let changed = false;
  const nextConvs = store.conversations.map((c) => {
    if (c.id !== conversationId) return c;
    changed = true;
    return {
      ...c,
      senderLastReadAtIso: c.senderUserId === userId ? nowIso : c.senderLastReadAtIso,
      recipientLastReadAtIso: c.recipientUserId === userId ? nowIso : c.recipientLastReadAtIso,
    };
  });
  if (changed) {
    writeLocalMessagesStore({ ...store, conversations: nextConvs });
    emitMessagesUpdated();
  }
}

export async function flagChatMessage(messageId: string, reason = 'Inappropriate message'): Promise<void> {
  const cleanReason = reason.trim().slice(0, 250) || 'Inappropriate message';
  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('Sign in to report a message.');
    }
    const { error } = await supabase.rpc('flag_message', {
      p_message_id: messageId,
      p_reason: cleanReason,
    });
    if (error) {
      throw new Error(error.message || 'Could not report message.');
    }
    emitMessagesUpdated();
    return;
  }

  const store = getLocalMessagesStore();
  const nextMsgs = store.messages.map((m) =>
    m.id === messageId ? { ...m, isFlagged: true, flagReason: cleanReason } : m,
  );
  writeLocalMessagesStore({ ...store, messages: nextMsgs });
  emitMessagesUpdated();
}
