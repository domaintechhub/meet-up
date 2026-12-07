import React, { useState } from 'react';
import { ChevronDown, Flag, Lock, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { useConversationChat } from '../hooks/useMessages';
import { MAX_MESSAGE_LENGTH, QUICK_REPLIES } from '../lib/messagesService';
import type { MeetupRequest } from '../types';

interface MeetupChatPanelProps {
  request: MeetupRequest;
  currentUserId?: string;
  senderName?: string;
  blockedIds?: string[];
  defaultOpen?: boolean;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

const EMPTY_IDS: string[] = [];

export const MeetupChatPanel: React.FC<MeetupChatPanelProps> = ({
  request,
  currentUserId,
  senderName,
  blockedIds = EMPTY_IDS,
  defaultOpen = false,
  onNotify,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [draft, setDraft] = useState('');
  const [flaggingId, setFlaggingId] = useState<string | null>(null);

  const effectiveUserId = currentUserId || 'local-demo-user';
  const {
    messages,
    unreadCount,
    isLocked,
    loading,
    sending,
    error,
    sendMessage,
    reportMessage,
  } = useConversationChat({
    request,
    currentUserId: effectiveUserId,
    senderName,
    blockedIds,
    isOpen,
  });

  if (request.status !== 'accepted' && messages.length === 0) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending || isLocked) return;
    try {
      await sendMessage(draft);
      setDraft('');
    } catch {
      // Error surfaced via hook state.
    }
  };

  const handleQuickReply = async (text: string) => {
    if (sending || isLocked) return;
    try {
      await sendMessage(text);
    } catch {
      // Error surfaced via hook state.
    }
  };

  const handleReport = async (messageId: string) => {
    setFlaggingId(messageId);
    try {
      await reportMessage(messageId);
      onNotify?.('Message reported to moderators.', 'info');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Could not report this message.',
        'error',
      );
    } finally {
      setFlaggingId(null);
    }
  };

  return (
    <div className="mt-1 rounded-lg border border-light-outline-variant bg-light-surface-container-low overflow-hidden">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-light-surface-container transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 font-label text-label-md text-light-on-surface">
          <MessageSquare className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
          <span>Messages ({messages.length})</span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[11px] tabular-nums">
              {unreadCount} new
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-light-on-surface-variant transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-light-outline-variant flex flex-col gap-3 bg-light-surface-container-lowest">
          <div className="flex items-center gap-2 text-light-on-surface-variant font-body text-[12px]">
            <ShieldCheck className="w-3.5 h-3.5 text-light-tertiary shrink-0" aria-hidden="true" />
            <span>
              Coordinate at {request.spot} without sharing your phone number.
            </span>
          </div>

          <div
            aria-label={`Conversation with ${request.personName}`}
            className="max-h-60 overflow-y-auto flex flex-col gap-2 pr-1"
          >
            {loading && messages.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant py-2">
                Loading messages...
              </p>
            ) : messages.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant py-2">
                Say hello or tap a quick update below to coordinate your meetup.
              </p>
            ) : (
              messages.map((msg) => {
                const isOwn = msg.senderUserId === effectiveUserId;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1 max-w-[88%] ${
                      isOwn ? 'self-end items-end' : 'self-start items-start'
                    }`}
                  >
                    <div
                      className={`rounded-lg px-3 py-2 font-body text-body-sm ${
                        isOwn
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-light-outline">
                      <span>
                        {new Date(msg.createdAtIso).toLocaleTimeString('en-KE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {!isOwn && (
                        <button
                          type="button"
                          disabled={flaggingId === msg.id || msg.isFlagged}
                          onClick={() => void handleReport(msg.id)}
                          aria-label={`Report message from ${request.personName}`}
                          className="inline-flex items-center gap-0.5 hover:text-light-error disabled:opacity-50 cursor-pointer"
                        >
                          <Flag className="w-3 h-3" aria-hidden="true" />
                          <span>{msg.isFlagged ? 'Reported' : 'Report'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {isLocked ? (
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 flex items-center gap-2 text-light-on-surface-variant font-body text-body-sm">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>This conversation is closed.</span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5" aria-label="Quick replies">
                {QUICK_REPLIES.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleQuickReply(reply)}
                    className="min-h-[34px] px-2.5 py-1 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-sm cursor-pointer disabled:opacity-50"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="flex items-end gap-2">
                <div className="flex-1 flex flex-col gap-1">
                  <label className="sr-only" htmlFor={`chat-input-${request.id}`}>
                    Message {request.personName}
                  </label>
                  <input
                    id={`chat-input-${request.id}`}
                    type="text"
                    maxLength={MAX_MESSAGE_LENGTH}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${request.personName.split(' ')[0]}...`}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-sm focus:border-light-primary focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="min-h-[42px] min-w-[42px] px-3.5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 inline-flex items-center justify-center gap-1.5 font-label text-label-sm cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
                </button>
              </form>
            </>
          )}

          {error && (
            <p role="alert" className="font-body text-body-sm text-light-error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
