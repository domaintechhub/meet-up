import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  Bookmark,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coffee,
  Copy,
  Flag,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  MoreVertical,
  Navigation,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  PlusCircle,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { useConversationChat, useConversationSummaries } from '../../hooks/useMessages';
import { getAvailabilityExpiryState } from '../../lib/dates';
import { downloadCalendarIcs } from '../../lib/ics';
import {
  buildInviteUrl,
  CONNECTOR_THRESHOLD,
  createInvite,
  deleteInvite,
} from '../../lib/invitesService';
import { MAX_MESSAGE_LENGTH, QUICK_REPLIES } from '../../lib/messagesService';
import type { PlaceResult } from '../../lib/placesSearch/types';
import { formatHoldTimeRemaining } from '../../lib/retentionService';
import type {
  ChatMessage,
  InviteCode,
  MeetupFollowup,
  MeetupRequest,
  MeetupReview,
  SavedPlaceRecord,
  WaitlistHold,
} from '../../types';
import { MeetupFollowupCard } from '../MeetupFollowupCard';
import { SafeImage } from '../SafeImage';
import { getHonestPlaceDescription, getMemberAvatarAlt, isOsmSuggestedPlace } from '../../lib/placeInfo';

type ChatFilter = 'all' | 'unread' | 'favorites' | 'pending';
type MobileSection = 'chats' | 'tables' | 'posts' | 'invites' | 'saved';

interface ActiveHoldItem {
  hold: WaitlistHold;
  table: OpenTable;
}

interface MobileMessagesViewProps {
  requests: MeetupRequest[];
  incomingRequests: MeetupRequest[];
  tables: OpenTable[];
  joinedTableIds: string[];
  neighbors: Neighbor[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  blockedIds: string[];
  savedPlaces: SavedPlaceRecord[];
  activeHoldItems: ActiveHoldItem[];
  followups: MeetupFollowup[];
  reviews: MeetupReview[];
  invites: InviteCode[];
  totalRedemptions: number;
  isConnector: boolean;
  currentUserId?: string;
  currentUserName?: string;
  onCancelRequest: (requestId: string) => Promise<boolean> | boolean | void;
  onRespondRequest: (
    requestId: string,
    decision: 'accepted' | 'declined',
  ) => Promise<boolean> | boolean | void;
  onLeaveTable: (tableId: string) => Promise<boolean> | boolean | void;
  onTogglePauseOwnPost?: (person: Neighbor) => Promise<boolean> | boolean | void;
  onRequestDeletePost: (post: Neighbor) => void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleSavePlace?: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onHostAtPlace?: (place: PlaceResult) => void;
  onClaimHold: (tableId: string) => Promise<unknown>;
  onDeclineHold: (tableId: string) => Promise<unknown>;
  onReloadFollowups: () => void;
  onReloadInvites: () => void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'TP';
}

function formatListTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateDivider(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Today';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatBubbleTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function getDateKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

interface MobileChatThreadProps {
  request: MeetupRequest;
  isFavorite: boolean;
  currentUserId?: string;
  currentUserName?: string;
  blockedIds: string[];
  followups: MeetupFollowup[];
  reviews: MeetupReview[];
  onBack: () => void;
  onRespondRequest: (
    requestId: string,
    decision: 'accepted' | 'declined',
  ) => Promise<boolean> | boolean | void;
  onCancelRequest: (requestId: string) => Promise<boolean> | boolean | void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onReloadFollowups: () => void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

const MobileChatThread: React.FC<MobileChatThreadProps> = ({
  request,
  isFavorite,
  currentUserId,
  currentUserName,
  blockedIds,
  followups,
  reviews,
  onBack,
  onRespondRequest,
  onCancelRequest,
  onToggleFavoritePerson,
  onReloadFollowups,
  onNotify,
}) => {
  const effectiveUserId = currentUserId || 'local-demo-user';
  const [draft, setDraft] = useState('');
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [followupOpen, setFollowupOpen] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const {
    messages,
    isLocked,
    loading,
    sending,
    error,
    sendMessage,
    reportMessage,
  } = useConversationChat({
    request,
    currentUserId: effectiveUserId,
    senderName: currentUserName,
    blockedIds,
    isOpen: true,
  });

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [messages.length, request.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else if (followupOpen) setFollowupOpen(false);
        else if (quickOpen) setQuickOpen(false);
        else onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [followupOpen, menuOpen, onBack, quickOpen]);

  const groupedMessages = useMemo(() => {
    const groups: Array<{ dateKey: string; label: string; items: ChatMessage[] }> = [];
    for (const msg of messages) {
      const dateKey = getDateKey(msg.createdAtIso);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.dateKey === dateKey) {
        lastGroup.items.push(msg);
      } else {
        groups.push({
          dateKey,
          label: formatDateDivider(msg.createdAtIso),
          items: [msg],
        });
      }
    }
    return groups;
  }, [messages]);

  const isIncoming = request.direction === 'received';
  const isAccepted = request.status === 'accepted';
  const isPending = request.status === 'pending';
  const statusSubtitle = isPending
    ? isIncoming
      ? 'Pending your reply'
      : 'Waiting for reply'
    : isLocked
      ? 'Conversation closed'
      : `${request.spot} · ${request.slotLabel}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending || isLocked || !isAccepted) return;
    try {
      await sendMessage(draft);
      setDraft('');
      setQuickOpen(false);
    } catch {
      // surfaced via hook error state
    }
  };

  const handleQuickReply = async (text: string) => {
    if (sending || isLocked || !isAccepted) return;
    try {
      await sendMessage(text);
      setQuickOpen(false);
    } catch {
      // surfaced via hook error state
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

  const handleDecision = async (decision: 'accepted' | 'declined') => {
    if (decisionBusy) return;
    setDecisionBusy(true);
    try {
      await onRespondRequest(request.id, decision);
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleCalendar = () => {
    downloadCalendarIcs({
      id: request.id,
      title: isIncoming
        ? `ThirdPlace meetup at ${request.spot}`
        : `Meetup with ${request.personName}`,
      location: `${request.spot}, ${request.neighborhood}`,
      description: request.note,
      startIso: request.slotIso,
    });
    setMenuOpen(false);
    setQuickOpen(false);
  };

  const canAddCalendar = request.status !== 'declined' && request.status !== 'cancelled';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${request.personName}`}
      className="fixed inset-0 z-[50] bg-white flex flex-col"
    >
      {/* Top Thread Header */}
      <header className="relative px-1.5 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] border-b border-[#EFEFEF] bg-white flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-no-glass="true"
          onClick={onBack}
          aria-label="Back to chats"
          className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#111827] hover:bg-[#F2F3F5] active:bg-[#E5E7EB] transition-colors cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-6 h-6" strokeWidth={2} aria-hidden="true" />
        </button>

        <Link
          to={`/people/${request.personId}`}
          className="flex items-center gap-2.5 flex-1 min-w-0 py-0.5"
        >
          <div className="w-[38px] h-[38px] rounded-full overflow-hidden shrink-0 bg-[#E8ECE9]">
            <SafeImage
              src={request.personAvatarUrl}
              alt={getMemberAvatarAlt(request.personName)}
              width={76}
              height={76}
              fallbackInitials={getInitials(request.personName)}
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] leading-[20px] font-semibold text-[#111827] truncate">
              {request.personName}
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-[#6B7280] truncate">
              {statusSubtitle}
            </p>
          </div>
        </Link>

        {canAddCalendar && (
          <button
            type="button"
            data-no-glass="true"
            onClick={handleCalendar}
            aria-label="Add meetup to calendar"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#374151] hover:bg-[#F2F3F5] active:bg-[#E5E7EB] transition-colors cursor-pointer shrink-0"
          >
            <CalendarPlus className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          data-no-glass="true"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Conversation options"
          aria-expanded={menuOpen}
          className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#374151] hover:bg-[#F2F3F5] active:bg-[#E5E7EB] transition-colors cursor-pointer shrink-0"
        >
          <MoreVertical className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        </button>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
            />
            <div
              role="menu"
              className="absolute right-3 top-[calc(100%-2px)] z-20 w-56 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_12px_36px_rgba(0,0,0,0.14)] py-1.5 overflow-hidden"
            >
              <Link
                to={`/people/${request.personId}`}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8]"
              >
                <Users className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                <span>{isAccepted ? 'View contact & card' : 'View neighbor card'}</span>
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  void onToggleFavoritePerson(request.personId);
                }}
                className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8] cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${isFavorite ? 'fill-[#16A34A] text-[#16A34A]' : 'text-[#6B7280]'}`}
                  aria-hidden="true"
                />
                <span>{isFavorite ? 'Remove favorite' : 'Add to favorites'}</span>
              </button>
              {isAccepted && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setFollowupOpen(true);
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8] cursor-pointer"
                >
                  <Star className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                  <span>Follow up &amp; review</span>
                </button>
              )}
              {canAddCalendar && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCalendar}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8] cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 text-[#6B7280]" aria-hidden="true" />
                  <span>Add to calendar</span>
                </button>
              )}
              {isPending && !isIncoming && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void onCancelRequest(request.id);
                    onBack();
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 text-[14px] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Cancel request</span>
                </button>
              )}
            </div>
          </>
        )}
      </header>

      {/* Scrollable Messages Body */}
      <div
        aria-label={`Conversation with ${request.personName}`}
        className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2.5 bg-white"
      >
        {/* Meetup Request Context */}
        <div className="self-center max-w-[92%] my-1 rounded-2xl bg-[#F5F6F8] px-3.5 py-2.5 text-center">
          <p className="font-body text-[12px] text-[#6B7280]">
            {request.spot} · {request.slotLabel} ({request.neighborhood})
          </p>
          {request.note && (
            <p className="font-body text-[13px] text-[#374151] mt-1">
              &ldquo;{request.note}&rdquo;
            </p>
          )}
        </div>

        {/* Pending Controls */}
        {isPending && isIncoming && (
          <div className="rounded-2xl border border-[#DCFCE7] bg-[#F0FDF4] p-4 flex flex-col gap-3 my-1">
            <p className="font-body text-[14px] text-[#14532D]">
              Accept this meetup request to share contact details and open messaging.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('declined')}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-full border border-[#E5E7EB] bg-white text-[#DC2626] font-label text-[14px] disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-4 h-4" aria-hidden="true" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('accepted')}
                className="flex-[1.5] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-full bg-[#16A34A] text-white font-label text-[14px] disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{decisionBusy ? 'Saving...' : 'Accept & share'}</span>
              </button>
            </div>
          </div>
        )}

        {isPending && !isIncoming && (
          <div className="rounded-2xl bg-[#F5F6F8] p-4 text-center flex flex-col items-center gap-2.5 my-1">
            <Clock className="w-5 h-5 text-[#6B7280]" aria-hidden="true" />
            <p className="font-body text-[14px] text-[#4B5563]">
              Messaging opens as soon as {request.personName.split(' ')[0]} accepts your request.
            </p>
            <button
              type="button"
              onClick={() => {
                void onCancelRequest(request.id);
                onBack();
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-full bg-white border border-[#E5E7EB] text-[#DC2626] font-label text-[13px] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel request</span>
            </button>
          </div>
        )}

        {/* Messages */}
        {!isPending && loading && messages.length === 0 && (
          <p className="text-center font-body text-[13px] text-[#8E8E93] py-6">
            Loading messages...
          </p>
        )}

        {!isPending && !loading && messages.length === 0 && (
          <div className="self-center flex flex-col items-center gap-2 py-5 px-4 text-center max-w-[290px]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2F3F5] text-[#4B5563] text-[12px]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
              <span>Coordinate at {request.spot} safely</span>
            </span>
            <p className="font-body text-[13px] text-[#6B7280]">
              Say hello or tap a quick reply below without sharing your phone number.
            </p>
          </div>
        )}

        {groupedMessages.map((group) => (
          <div key={group.dateKey} className="flex flex-col gap-2">
            <div className="self-center my-1.5">
              <span className="inline-block px-3 py-1 rounded-full bg-[#F2F3F5] text-[#6B7280] font-label text-[12px] font-medium">
                {group.label}
              </span>
            </div>

            {group.items.map((msg) => {
              const isOwn = msg.senderUserId === effectiveUserId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 max-w-[82%] ${
                    isOwn ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div
                    className={`px-3.5 py-2.5 text-[15px] leading-[21px] break-words whitespace-pre-wrap ${
                      isOwn
                        ? 'bg-[#16A34A] text-white rounded-[20px] rounded-tr-[6px]'
                        : 'bg-[#F2F3F5] text-[#111827] rounded-[20px] rounded-tl-[6px]'
                    }`}
                  >
                    {msg.body}
                  </div>
                  <div className="flex items-center gap-2 px-1 text-[11px] text-[#8E8E93] tabular-nums">
                    <span>{formatBubbleTime(msg.createdAtIso)}</span>
                    {!isOwn && (
                      <button
                        type="button"
                        disabled={flaggingId === msg.id || msg.isFlagged}
                        onClick={() => void handleReport(msg.id)}
                        aria-label={`Report message from ${request.personName}`}
                        className="inline-flex items-center gap-0.5 hover:text-[#DC2626] disabled:opacity-60 cursor-pointer"
                      >
                        <Flag className="w-3 h-3" aria-hidden="true" />
                        <span>{msg.isFlagged ? 'Reported' : 'Report'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {/* Quick Reply Pills when thread is empty & open */}
        {isAccepted && !isLocked && messages.length === 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-2" aria-label="Quick replies">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={sending}
                onClick={() => void handleQuickReply(reply)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] text-[13px] font-medium cursor-pointer active:scale-[0.98] disabled:opacity-50"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Follow-up Sheet */}
      {followupOpen && isAccepted && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/40"
            aria-hidden="true"
            onClick={() => setFollowupOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Meetup follow-up and review"
            className="relative z-10 bg-white rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-h-[82dvh] overflow-y-auto shadow-[0_-12px_40px_rgba(0,0,0,0.18)]"
          >
            <div className="flex items-center justify-between gap-2 pb-2">
              <h3 className="font-title text-[17px] font-semibold text-[#111827]">
                Follow up &amp; review
              </h3>
              <button
                type="button"
                onClick={() => setFollowupOpen(false)}
                aria-label="Close follow-up"
                className="w-9 h-9 rounded-full bg-[#F2F3F5] text-[#374151] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <MeetupFollowupCard
              request={request}
              followups={followups}
              reviews={reviews}
              currentUserId={currentUserId}
              currentUserName={currentUserName}
              onUpdated={() => void onReloadFollowups()}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}

      {/* Composer / Locked Footer */}
      {!isPending && (
        <div className="border-t border-[#EFEFEF] bg-white px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0">
          {error && (
            <p role="alert" className="text-[12px] text-[#DC2626] px-2 pb-1.5">
              {error}
            </p>
          )}

          {isLocked ? (
            <div className="min-h-[42px] rounded-full bg-[#F2F3F5] px-4 py-2 flex items-center justify-center gap-2 text-[#6B7280] text-[14px]">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>This conversation is closed.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {quickOpen && (
                <div className="flex flex-col gap-2 pb-1.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {QUICK_REPLIES.map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        disabled={sending}
                        onClick={() => void handleQuickReply(reply)}
                        className="min-h-[34px] px-3 py-1 rounded-full bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setQuickOpen(false);
                        setFollowupOpen(true);
                      }}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-full bg-[#F2F3F5] text-[#374151] text-[12px] font-medium cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                      <span>Follow up</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCalendar}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-full bg-[#F2F3F5] text-[#374151] text-[12px] font-medium cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                      <span>Calendar</span>
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => setQuickOpen((prev) => !prev)}
                  aria-label={quickOpen ? 'Close quick actions' : 'Quick replies and actions'}
                  aria-expanded={quickOpen}
                  className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                    quickOpen
                      ? 'bg-[#E3F6E8] text-[#15803D] rotate-45'
                      : 'text-[#374151] hover:bg-[#F2F3F5]'
                  }`}
                >
                  <Plus className="w-6 h-6" strokeWidth={1.9} aria-hidden="true" />
                </button>

                <label className="sr-only" htmlFor={`mobile-chat-input-${request.id}`}>
                  Message {request.personName}
                </label>
                <input
                  ref={inputRef}
                  id={`mobile-chat-input-${request.id}`}
                  type="text"
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Message"
                  className="flex-1 min-w-0 h-[42px] px-4 rounded-full bg-[#F2F3F5] text-[15px] text-[#111827] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/25"
                />

                <button
                  type="submit"
                  data-no-glass="true"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer bg-[#16A34A] text-white disabled:bg-[#F2F3F5] disabled:text-[#9CA3AF]"
                >
                  <Send className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const MobileMessagesView: React.FC<MobileMessagesViewProps> = ({
  requests,
  incomingRequests,
  tables,
  joinedTableIds,
  neighbors,
  favoritePersonIds,
  favoriteTableIds,
  blockedIds,
  savedPlaces,
  activeHoldItems,
  followups,
  reviews,
  invites,
  totalRedemptions,
  isConnector,
  currentUserId,
  currentUserName,
  onCancelRequest,
  onRespondRequest,
  onLeaveTable,
  onTogglePauseOwnPost,
  onRequestDeletePost,
  onToggleFavoritePerson,
  onToggleFavoriteTable,
  onToggleSavePlace,
  onHostAtPlace,
  onClaimHold,
  onDeclineHold,
  onReloadFollowups,
  onReloadInvites,
  onNotify,
}) => {
  const t = useT();
  const [section, setSection] = useState<MobileSection>('chats');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [actionsSheetOpen, setActionsSheetOpen] = useState(false);
  const [holdBusyTableId, setHoldBusyTableId] = useState<string | null>(null);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [selectedInviteTableId, setSelectedInviteTableId] = useState<string>('');
  const [creatingInvite, setCreatingInvite] = useState(false);

  const allThreads = useMemo(() => {
    const seen = new Set<string>();
    const combined: MeetupRequest[] = [];
    for (const req of [...incomingRequests, ...requests]) {
      if (seen.has(req.id)) continue;
      seen.add(req.id);
      combined.push(req);
    }
    return combined;
  }, [incomingRequests, requests]);

  const requestIds = useMemo(() => allThreads.map((r) => r.id), [allThreads]);
  const summaries = useConversationSummaries(requestIds, currentUserId, true);

  const sortedThreads = useMemo(() => {
    return [...allThreads].sort((a, b) => {
      const aTime = summaries[a.id]?.lastMessageAtIso ?? a.createdAtIso;
      const bTime = summaries[b.id]?.lastMessageAtIso ?? b.createdAtIso;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });
  }, [allThreads, summaries]);

  const unreadThreadCount = useMemo(
    () =>
      allThreads.filter((r) => (summaries[r.id]?.unreadCount ?? 0) > 0).length,
    [allThreads, summaries],
  );

  const pendingCount = useMemo(
    () => allThreads.filter((r) => r.status === 'pending').length,
    [allThreads],
  );

  const favoriteThreadCount = useMemo(
    () => allThreads.filter((r) => favoritePersonIds.includes(r.personId)).length,
    [allThreads, favoritePersonIds],
  );

  const favoriteCount = favoriteThreadCount > 0 ? favoriteThreadCount : favoritePersonIds.length;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredThreads = useMemo(() => {
    return sortedThreads.filter((req) => {
      const summary = summaries[req.id];
      if (filter === 'unread' && (summary?.unreadCount ?? 0) === 0) return false;
      if (filter === 'favorites' && !favoritePersonIds.includes(req.personId)) return false;
      if (filter === 'pending' && req.status !== 'pending') return false;
      if (!normalizedQuery) return true;
      const haystack = [
        req.personName,
        req.spot,
        req.neighborhood,
        req.note,
        summary?.lastMessageBody ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [favoritePersonIds, filter, normalizedQuery, sortedThreads, summaries]);

  const selectedRequest = useMemo(
    () => allThreads.find((r) => r.id === selectedRequestId) ?? null,
    [allThreads, selectedRequestId],
  );

  const joinedTables = useMemo(
    () => tables.filter((tbl) => joinedTableIds.includes(tbl.id)),
    [joinedTableIds, tables],
  );
  const ownPosts = useMemo(() => neighbors.filter((n) => n.isOwnPost), [neighbors]);
  const savedPeople = useMemo(
    () => neighbors.filter((n) => favoritePersonIds.includes(n.id)),
    [favoritePersonIds, neighbors],
  );
  const savedTables = useMemo(
    () => tables.filter((tbl) => favoriteTableIds.includes(tbl.id)),
    [favoriteTableIds, tables],
  );

  const handleTogglePause = async (post: Neighbor) => {
    if (!onTogglePauseOwnPost || busyPostId) return;
    setBusyPostId(post.id);
    try {
      const ok = await onTogglePauseOwnPost(post);
      if (ok === false) {
        onNotify?.('Could not update card visibility right now.', 'error');
      }
    } finally {
      setBusyPostId(null);
    }
  };

  const sectionMeta: Record<Exclude<MobileSection, 'chats'>, { title: string; subtitle: string }> = {
    tables: { title: 'Tables', subtitle: 'Open tables where you saved a seat' },
    posts: { title: 'My Posts', subtitle: 'Manage your neighbor availability cards' },
    invites: { title: 'Invites', subtitle: 'Invite friends & earn the Connector badge' },
    saved: { title: 'Saved', subtitle: 'Your shortlisted neighbors, tables & places' },
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full min-h-[100dvh] bg-white text-[#111827] pb-[calc(5.75rem+env(safe-area-inset-bottom))] flex flex-col focus:outline-none"
    >
      {/* Top Header */}
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-3">
        {section === 'chats' ? (
          <h1 className="font-sans text-[30px] leading-[36px] font-bold tracking-[-0.03em] text-[#111827]">
            Chats
          </h1>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-no-glass="true"
              onClick={() => setSection('chats')}
              aria-label="Back to chats"
              className="w-9 h-9 -ml-1 rounded-full bg-[#F2F3F5] text-[#111827] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-sans text-[26px] leading-[32px] font-bold tracking-[-0.02em] text-[#111827] truncate">
              {sectionMeta[section].title}
            </h1>
          </div>
        )}

        <button
          type="button"
          data-no-glass="true"
          onClick={() => setActionsSheetOpen(true)}
          aria-label="More actions and sections"
          className="w-9 h-9 rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center shadow-[0_2px_8px_rgba(22,163,74,0.28)] active:scale-95 transition-transform cursor-pointer shrink-0"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </header>

      {/* Search Bar */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-2.5 h-[42px] px-3.5 rounded-full bg-[#F2F3F5]">
          <Search className="w-[18px] h-[18px] text-[#8E8E93] shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={section === 'chats' ? 'Search' : `Search ${sectionMeta[section].title.toLowerCase()}`}
            aria-label="Search messages and activity"
            className="flex-1 min-w-0 bg-transparent text-[15px] text-[#111827] placeholder:text-[#8E8E93] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="w-6 h-6 rounded-full bg-[#D1D5DB] text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills Row (matches reference screenshot) */}
      {section === 'chats' && (
        <div
          role="tablist"
          aria-label="Filter chats"
          className="px-4 pb-2 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {(
            [
              { id: 'all', label: 'All', count: 0 },
              { id: 'unread', label: 'Unread', count: unreadThreadCount },
              { id: 'favorites', label: 'Favorites', count: favoriteCount },
              ...(pendingCount > 0
                ? [{ id: 'pending' as const, label: 'Pending', count: pendingCount }]
                : []),
            ] as Array<{ id: ChatFilter; label: string; count: number }>
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                data-no-glass="true"
                aria-selected={active}
                onClick={() => setFilter(pill.id)}
                className={`h-[34px] px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#F2F3F5] text-[#4B5563] active:bg-[#E5E7EB]'
                }`}
              >
                <span>{pill.label}</span>
                {pill.count > 0 && (
                  <span className="tabular-nums opacity-85">{pill.count}</span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            data-no-glass="true"
            onClick={() => setActionsSheetOpen(true)}
            aria-label="Open activity sections"
            className="w-[34px] h-[34px] rounded-full bg-[#F2F3F5] text-[#4B5563] inline-flex items-center justify-center shrink-0 active:bg-[#E5E7EB] cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 12-hour Waitlist Holds Banner */}
      {activeHoldItems.length > 0 && (
        <section aria-label="12-hour waitlist seat holds" className="px-4 py-2 flex flex-col gap-2">
          {activeHoldItems.map(({ hold, table }) => {
            const busy = holdBusyTableId === table.id;
            return (
              <div
                key={table.id}
                role="status"
                className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <Bell className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#14532D]">
                      {t('retention.waitlistHoldTitle')}:{' '}
                      <Link to={`/tables/${table.id}`} className="underline">
                        {table.placeName}
                      </Link>
                    </p>
                    <p className="text-[12px] text-[#166534]">
                      {formatHoldTimeRemaining(hold.holdExpiresAtIso)} · {table.schedule}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (busy) return;
                      setHoldBusyTableId(table.id);
                      try {
                        await onClaimHold(table.id);
                        onNotify?.(`Seat claimed at ${table.placeName}!`, 'success');
                      } catch (err) {
                        onNotify?.(
                          err instanceof Error ? err.message : 'Could not claim your waitlist seat.',
                          'error',
                        );
                      } finally {
                        setHoldBusyTableId(null);
                      }
                    }}
                    className="flex-1 min-h-[36px] rounded-full bg-[#16A34A] text-white text-[13px] font-medium disabled:opacity-60 cursor-pointer"
                  >
                    {t('retention.waitlistHoldClaim')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (busy) return;
                      setHoldBusyTableId(table.id);
                      try {
                        await onDeclineHold(table.id);
                        onNotify?.(`Passed seat hold at ${table.placeName} to waitlist.`, 'info');
                      } catch (err) {
                        onNotify?.(
                          err instanceof Error ? err.message : 'Could not release your seat hold.',
                          'error',
                        );
                      } finally {
                        setHoldBusyTableId(null);
                      }
                    }}
                    className="min-h-[36px] px-4 rounded-full bg-white border border-[#D1D5DB] text-[#374151] text-[13px] font-medium disabled:opacity-60 cursor-pointer"
                  >
                    {t('retention.waitlistHoldPass')}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* CHATS LIST */}
      {section === 'chats' && (
        <section aria-label="Conversations" className="flex-1 flex flex-col pt-1">
          {filteredThreads.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-14 gap-3">
              <div className="w-14 h-14 rounded-full bg-[#F2F3F5] inline-flex items-center justify-center">
                <MessageCircle className="w-7 h-7 text-[#8E8E93]" aria-hidden="true" />
              </div>
              <h2 className="text-[18px] font-semibold text-[#111827]">
                {normalizedQuery
                  ? 'No matching chats'
                  : filter === 'unread'
                    ? 'You are all caught up'
                    : filter === 'favorites'
                      ? 'No favorite chats yet'
                      : filter === 'pending'
                        ? 'No pending requests'
                        : 'No conversations yet'}
              </h2>
              <p className="text-[14px] text-[#6B7280] max-w-[260px]">
                {normalizedQuery
                  ? 'Try searching a different name, neighborhood, or coffee spot.'
                  : filter !== 'all'
                    ? 'Switch back to All to see your meetup requests and conversations.'
                    : 'Send a hello to a neighbor or accept an incoming request to start chatting.'}
              </p>
              {filter !== 'all' || normalizedQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-1 min-h-[40px] px-5 rounded-full bg-[#F2F3F5] text-[#111827] text-[14px] font-medium cursor-pointer"
                >
                  Show all chats
                </button>
              ) : (
                <Link
                  to="/browse"
                  className="mt-1 min-h-[42px] px-6 rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center text-[14px] font-semibold"
                >
                  Browse neighbors
                </Link>
              )}

              {/* In Favorites filter, still let users jump to saved neighbors */}
              {filter === 'favorites' && savedPeople.length > 0 && (
                <div className="w-full max-w-sm mt-4 text-left flex flex-col gap-2">
                  <p className="text-[12px] font-medium text-[#6B7280] px-1">
                    Saved neighbors
                  </p>
                  {savedPeople.map((person) => (
                    <Link
                      key={person.id}
                      to={`/people/${person.id}`}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F5F6F8]"
                    >
                      <div className="w-11 h-11 rounded-full overflow-hidden shrink-0">
                        <SafeImage
                          src={person.avatarUrl}
                          alt={getMemberAvatarAlt(person.name)}
                          width={88}
                          height={88}
                          fallbackInitials={person.initials || getInitials(person.name)}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold text-[#111827] truncate">
                          {person.name}
                        </p>
                        <p className="text-[13px] text-[#6B7280] truncate">
                          {person.neighborhood} · {person.nextTime}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col">
              {filteredThreads.map((req) => {
                const summary = summaries[req.id];
                const unread = summary?.unreadCount ?? 0;
                const displayTime = formatListTimestamp(
                  summary?.lastMessageAtIso ?? req.createdAtIso,
                );
                const isIncomingPending = req.status === 'pending' && req.direction === 'received';
                const preview = summary?.lastMessageBody
                  ? `${summary.lastMessageFromOwn ? 'You: ' : ''}${summary.lastMessageBody}`
                  : req.status === 'accepted'
                    ? `${req.spot} · ${req.slotLabel}`
                    : req.status === 'pending'
                      ? isIncomingPending
                        ? `New request: ${req.note}`
                        : `Waiting for reply · ${req.spot}`
                      : req.status === 'declined'
                        ? `Declined · ${req.spot}`
                        : `Cancelled · ${req.spot}`;

                return (
                  <button
                    key={req.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => setSelectedRequestId(req.id)}
                    className="w-full min-h-[76px] px-4 py-2.5 flex items-center gap-3.5 text-left hover:bg-[#F9FAFB] active:bg-[#F2F3F5] transition-colors cursor-pointer"
                  >
                    <div className="relative w-[54px] h-[54px] rounded-full overflow-hidden shrink-0 bg-[#E8ECE9]">
                      <SafeImage
                        src={req.personAvatarUrl}
                        alt={getMemberAvatarAlt(req.personName)}
                        width={108}
                        height={108}
                        fallbackInitials={getInitials(req.personName)}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>

                    <div className="flex-1 min-w-0 py-1.5 border-b border-[#F1F2F4]">
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="text-[16px] leading-[22px] font-semibold text-[#111827] truncate">
                          {req.personName}
                        </h2>
                        <span
                          className={`text-[12px] leading-[16px] shrink-0 tabular-nums ${
                            unread > 0 || isIncomingPending
                              ? 'text-[#16A34A] font-medium'
                              : 'text-[#8E8E93]'
                          }`}
                        >
                          {displayTime}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-[14px] leading-[19px] text-[#6B7280] truncate">
                          {preview}
                        </p>

                        {unread > 0 ? (
                          <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#16A34A] text-white text-[12px] font-semibold leading-[22px] text-center tabular-nums shrink-0">
                            {unread > 99 ? '99+' : unread}
                          </span>
                        ) : isIncomingPending ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-semibold shrink-0">
                            Reply
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TABLES SECTION */}
      {section === 'tables' && (
        <section aria-label="Tables joined" className="px-4 py-2 flex flex-col gap-3">
          {joinedTables.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F6F8] p-8 text-center flex flex-col items-center gap-3">
              <Coffee className="w-8 h-8 text-[#8E8E93]" aria-hidden="true" />
              <p className="text-[16px] font-semibold text-[#111827]">No open tables joined yet</p>
              <p className="text-[14px] text-[#6B7280]">
                Save a seat at a cafe table, walk, or game night to keep track of it here.
              </p>
              <Link
                to="/tables"
                className="min-h-[42px] px-5 rounded-full bg-[#16A34A] text-white inline-flex items-center text-[14px] font-semibold"
              >
                Explore open tables
              </Link>
            </div>
          ) : (
            joinedTables
              .filter(
                (tbl) =>
                  !normalizedQuery ||
                  `${tbl.placeName} ${tbl.title} ${tbl.area} ${tbl.city}`
                    .toLowerCase()
                    .includes(normalizedQuery),
              )
              .map((table) => (
                <article
                  key={table.id}
                  className="rounded-2xl border border-[#ECEEF0] bg-white p-4 flex flex-col gap-3"
                >
                  <div>
                    <p className="text-[12px] font-medium text-[#16A34A]">
                      {table.area}, {table.city} · {table.schedule}
                    </p>
                    <Link to={`/tables/${table.id}`}>
                      <h2 className="text-[16px] font-semibold text-[#111827] mt-0.5">
                        {table.placeName}
                      </h2>
                    </Link>
                    <p className="text-[14px] text-[#6B7280]">
                      {isOsmSuggestedPlace(table)
                        ? 'Suggested public place · not a hosted event'
                        : `${table.title} · Hosted by ${table.hostName}`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F2F4]">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCalendarIcs({
                          id: table.id,
                          title: `${table.title} at ${table.placeName}`,
                          location: table.address,
                          description: isOsmSuggestedPlace(table)
                            ? getHonestPlaceDescription(table)
                            : `${table.description} Hosted by ${table.hostName}.`,
                          startIso: table.scheduleIso,
                          durationMinutes: 90,
                        })
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-full bg-[#F2F3F5] text-[#111827] text-[13px] font-medium cursor-pointer"
                    >
                      <CalendarPlus className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                      <span>Calendar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLeaveTable(table.id)}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 rounded-full text-[#DC2626] text-[13px] font-medium cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Leave</span>
                    </button>
                  </div>
                </article>
              ))
          )}
        </section>
      )}

      {/* MY POSTS SECTION */}
      {section === 'posts' && (
        <section aria-label="My posts" className="px-4 py-2 flex flex-col gap-3">
          {ownPosts.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F6F8] p-8 text-center flex flex-col items-center gap-3">
              <Users className="w-8 h-8 text-[#8E8E93]" aria-hidden="true" />
              <p className="text-[16px] font-semibold text-[#111827]">
                No neighbor card posted yet
              </p>
              <p className="text-[14px] text-[#6B7280]">
                Share when you are free for coffee, chai, walks, or games so neighbors can reach out.
              </p>
              <Link
                to="/post"
                className="min-h-[42px] px-5 rounded-full bg-[#16A34A] text-white inline-flex items-center text-[14px] font-semibold"
              >
                {t('nav.postDetails')}
              </Link>
            </div>
          ) : (
            ownPosts
              .filter(
                (post) =>
                  !normalizedQuery ||
                  `${post.name} ${post.neighborhood} ${post.cardBio}`
                    .toLowerCase()
                    .includes(normalizedQuery),
              )
              .map((post) => {
                const isPaused = post.status === 'paused';
                const isBusy = busyPostId === post.id;
                const expiry = getAvailabilityExpiryState(post);
                return (
                  <article
                    key={post.id}
                    className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                      isPaused ? 'border-dashed border-[#D1D5DB] bg-[#F9FAFB]' : 'border-[#ECEEF0] bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/people/${post.id}`}
                          className="text-[16px] font-semibold text-[#111827]"
                        >
                          {post.name}
                        </Link>
                        <p className="text-[12px] text-[#16A34A] mt-0.5">
                          {post.neighborhood} · {post.nextTime}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                          isPaused
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-[#DCFCE7] text-[#15803D]'
                        }`}
                      >
                        {isPaused ? 'Paused' : 'Active'}
                      </span>
                    </div>

                    <p className="text-[14px] text-[#4B5563]">{post.cardBio}</p>

                    {expiry.status !== 'active' && expiry.message && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2 text-[12px] text-amber-900">
                        <span>{expiry.message}</span>
                        <Link
                          to={`/post?edit=${encodeURIComponent(post.id)}`}
                          className="font-semibold underline shrink-0"
                        >
                          Refresh
                        </Link>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F2F4]">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/post?edit=${encodeURIComponent(post.id)}`}
                          className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F2F3F5] text-[#111827] text-[13px] font-medium"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Link>
                        {onTogglePauseOwnPost && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTogglePause(post)}
                            className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F2F3F5] text-[#111827] text-[13px] font-medium disabled:opacity-60 cursor-pointer"
                          >
                            {isPaused ? (
                              <PlayCircle className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                            ) : (
                              <PauseCircle className="w-4 h-4 text-[#6B7280]" aria-hidden="true" />
                            )}
                            <span>{isBusy ? 'Saving...' : isPaused ? 'Resume' : 'Pause'}</span>
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRequestDeletePost(post)}
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-full text-[#DC2626] text-[13px] font-medium cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                );
              })
          )}
        </section>
      )}

      {/* INVITES SECTION */}
      {section === 'invites' && (
        <section aria-label="Invites and referrals" className="px-4 py-2 flex flex-col gap-3">
          <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-[#14532D]">
                  {isConnector
                    ? 'Connector badge unlocked'
                    : `Connector badge (${totalRedemptions}/${CONNECTOR_THRESHOLD})`}
                </h2>
                <p className="text-[13px] text-[#166534] mt-0.5">
                  Share an invite link with friends to welcome more neighbors.
                </p>
              </div>
            </div>

            <select
              value={selectedInviteTableId}
              onChange={(e) => setSelectedInviteTableId(e.target.value)}
              aria-label="Choose optional open table for invite"
              className="h-[42px] px-3 rounded-xl border border-[#BBF7D0] bg-white text-[14px] text-[#111827]"
            >
              <option value="">General community invite</option>
              {tables
                .filter((tbl) => tbl.status !== 'cancelled')
                .slice(0, 30)
                .map((tbl) => (
                  <option key={tbl.id} value={tbl.id}>
                    {tbl.placeName} · {tbl.area}
                  </option>
                ))}
            </select>

            <button
              type="button"
              disabled={creatingInvite}
              onClick={async () => {
                if (creatingInvite) return;
                setCreatingInvite(true);
                try {
                  const selectedTbl = tables.find((tbl) => tbl.id === selectedInviteTableId);
                  const created = await createInvite({
                    creatorUserId: currentUserId,
                    creatorName: currentUserName,
                    tableId: selectedTbl?.id || null,
                    tableTitle: selectedTbl?.placeName || null,
                  });
                  const url = buildInviteUrl(created.code);
                  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(url).catch(() => {});
                  }
                  await onReloadInvites();
                  onNotify?.(`Invite ${created.code} created and copied!`, 'success');
                } catch (err) {
                  onNotify?.(
                    err instanceof Error ? err.message : 'Could not create invite link.',
                    'error',
                  );
                } finally {
                  setCreatingInvite(false);
                }
              }}
              className="min-h-[42px] rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center gap-2 text-[14px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{creatingInvite ? 'Creating...' : 'Create invite link'}</span>
            </button>
          </div>

          {invites.map((inv) => {
            const url = buildInviteUrl(inv.code);
            return (
              <article
                key={inv.id}
                className="rounded-2xl border border-[#ECEEF0] bg-white p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[14px] font-semibold text-[#16A34A]">
                    {inv.code}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F2F3F5] text-[#4B5563] text-[11px] font-medium tabular-nums">
                    {inv.usesCount}/{inv.maxUses} used
                  </span>
                </div>
                <p className="text-[13px] text-[#4B5563]">
                  {inv.tableTitle ? `Open table: ${inv.tableTitle}` : 'Community invite'}
                </p>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F2F4]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                          await navigator.clipboard.writeText(url).catch(() => {});
                        }
                        onNotify?.(`Copied invite link (${inv.code}).`, 'info');
                      }}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-full bg-[#F2F3F5] text-[#111827] text-[13px] font-medium cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        inv.tableTitle
                          ? `Join me at ${inv.tableTitle} on ThirdPlace Kenya: ${url}`
                          : `Join me on ThirdPlace Kenya: ${url}`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-full bg-[#16A34A] text-white text-[13px] font-medium"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteInvite(inv.id);
                        await onReloadInvites();
                        onNotify?.(`Invite ${inv.code} removed.`, 'info');
                      } catch (err) {
                        onNotify?.(
                          err instanceof Error ? err.message : 'Could not remove invite.',
                          'error',
                        );
                      }
                    }}
                    className="min-h-[36px] px-2.5 text-[#DC2626] text-[13px] font-medium cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* SAVED SECTION */}
      {section === 'saved' && (
        <section aria-label="Saved favorites" className="px-4 py-2 flex flex-col gap-4">
          {savedPeople.length === 0 && savedTables.length === 0 && savedPlaces.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F6F8] p-8 text-center flex flex-col items-center gap-3">
              <Heart className="w-8 h-8 text-[#8E8E93]" aria-hidden="true" />
              <p className="text-[16px] font-semibold text-[#111827]">Nothing saved yet</p>
              <p className="text-[14px] text-[#6B7280]">
                Tap the heart icon on any neighbor or open table to keep them here.
              </p>
              <Link
                to="/browse"
                className="min-h-[42px] px-5 rounded-full bg-[#16A34A] text-white inline-flex items-center text-[14px] font-semibold"
              >
                Browse neighbors
              </Link>
            </div>
          ) : (
            <>
              {savedPeople.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-[13px] font-semibold text-[#6B7280] px-1">
                    Neighbors ({savedPeople.length})
                  </h2>
                  {savedPeople.map((person) => (
                    <div
                      key={person.id}
                      className="flex items-center gap-3 p-3 rounded-2xl border border-[#ECEEF0] bg-white"
                    >
                      <Link to={`/people/${person.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden shrink-0">
                          <SafeImage
                            src={person.avatarUrl}
                            alt={getMemberAvatarAlt(person.name)}
                            width={88}
                            height={88}
                            fallbackInitials={person.initials || getInitials(person.name)}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#111827] truncate">
                            {person.name}
                          </p>
                          <p className="text-[12px] text-[#6B7280] truncate">
                            {person.neighborhood} · {person.nextTime}
                          </p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void onToggleFavoritePerson(person.id)}
                        aria-label={`Remove ${person.name} from saved`}
                        className="w-9 h-9 rounded-full bg-[#F0FDF4] text-[#16A34A] inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {savedTables.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-[13px] font-semibold text-[#6B7280] px-1">
                    Open tables ({savedTables.length})
                  </h2>
                  {savedTables.map((table) => (
                    <div
                      key={table.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-[#ECEEF0] bg-white"
                    >
                      <Link to={`/tables/${table.id}`} className="min-w-0 flex-1">
                        <p className="text-[12px] text-[#16A34A] truncate">
                          {table.area}, {table.city} · {table.schedule}
                        </p>
                        <p className="text-[15px] font-semibold text-[#111827] truncate">
                          {table.placeName}
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void onToggleFavoriteTable(table.id)}
                        aria-label={`Remove ${table.placeName} from saved`}
                        className="w-9 h-9 rounded-full bg-[#F0FDF4] text-[#16A34A] inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {savedPlaces.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-[13px] font-semibold text-[#6B7280] px-1">
                    Places ({savedPlaces.length})
                  </h2>
                  {savedPlaces.map((saved) => {
                    const asPlaceResult: PlaceResult = {
                      id: saved.placeId,
                      source: saved.source,
                      name: saved.name,
                      category: saved.category,
                      address: saved.address,
                      city: saved.city,
                      area: saved.area,
                      coords: saved.coords,
                      website: saved.website,
                      phone: saved.phone,
                      openingHours: saved.openingHours,
                      attribution: saved.attribution,
                    };
                    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${saved.coords.lat},${saved.coords.lng}`,
                    )}`;
                    return (
                      <article
                        key={`${saved.source}:${saved.placeId}`}
                        className="p-3.5 rounded-2xl border border-[#ECEEF0] bg-white flex flex-col gap-2.5"
                      >
                        <div>
                          <p className="text-[15px] font-semibold text-[#111827]">{saved.name}</p>
                          <p className="text-[12px] text-[#6B7280] flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
                            <span>
                              {saved.area}, {saved.city}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {onHostAtPlace && (
                              <button
                                type="button"
                                onClick={() => onHostAtPlace(asPlaceResult)}
                                className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#16A34A] text-white text-[12px] font-medium cursor-pointer"
                              >
                                <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t('places.hostHere')}</span>
                              </button>
                            )}
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F2F3F5] text-[#374151] text-[12px] font-medium"
                            >
                              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('places.directions')}</span>
                            </a>
                          </div>
                          {onToggleSavePlace && (
                            <button
                              type="button"
                              onClick={() => void onToggleSavePlace(asPlaceResult)}
                              aria-label={`Remove ${saved.name} from saved places`}
                              className="w-9 h-9 rounded-full bg-[#F0FDF4] text-[#16A34A] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Bookmark className="w-4 h-4 fill-current" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* '+' Actions & Sections Bottom Sheet */}
      {actionsSheetOpen && (
        <div className="fixed inset-0 z-[55] flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/40"
            aria-hidden="true"
            onClick={() => setActionsSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chats actions and activity sections"
            className="relative z-10 bg-white rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3 shadow-[0_-12px_40px_rgba(0,0,0,0.18)]"
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[18px] font-semibold text-[#111827]">Activity &amp; Actions</h2>
              <button
                type="button"
                onClick={() => setActionsSheetOpen(false)}
                aria-label="Close actions menu"
                className="w-9 h-9 rounded-full bg-[#F2F3F5] text-[#374151] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/browse"
                onClick={() => setActionsSheetOpen(false)}
                className="min-h-[52px] px-3.5 py-2.5 rounded-2xl bg-[#F0FDF4] text-[#14532D] flex items-center gap-2.5 text-[14px] font-semibold"
              >
                <Users className="w-5 h-5 text-[#16A34A] shrink-0" aria-hidden="true" />
                <span>New chat</span>
              </Link>
              <Link
                to="/post"
                onClick={() => setActionsSheetOpen(false)}
                className="min-h-[52px] px-3.5 py-2.5 rounded-2xl bg-[#16A34A] text-white flex items-center gap-2.5 text-[14px] font-semibold"
              >
                <PlusCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Post card</span>
              </Link>
            </div>

            <div className="flex flex-col rounded-2xl border border-[#ECEEF0] overflow-hidden divide-y divide-[#F1F2F4]">
              {(
                [
                  { id: 'chats', label: 'Chats', count: allThreads.length, Icon: MessageCircle },
                  { id: 'tables', label: 'Tables joined', count: joinedTables.length, Icon: Coffee },
                  { id: 'posts', label: 'My posts', count: ownPosts.length, Icon: Users },
                  { id: 'invites', label: 'Invites & referrals', count: invites.length, Icon: UserPlus },
                  {
                    id: 'saved',
                    label: 'Saved favorites',
                    count: savedPeople.length + savedTables.length + savedPlaces.length,
                    Icon: Heart,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.Icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setActionsSheetOpen(false);
                    }}
                    className={`min-h-[48px] px-4 py-2.5 flex items-center justify-between text-left cursor-pointer ${
                      active ? 'bg-[#F0FDF4] text-[#15803D]' : 'bg-white text-[#111827] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3 text-[15px] font-medium">
                      <Icon className="w-[18px] h-[18px] text-[#16A34A]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F2F3F5] text-[#4B5563] text-[12px] font-medium tabular-nums">
                      {item.count}
                    </span>
                  </button>
                );
              })}

              <Link
                to="/settings"
                onClick={() => setActionsSheetOpen(false)}
                className="min-h-[48px] px-4 py-2.5 flex items-center justify-between bg-white text-[#111827] hover:bg-[#F9FAFB]"
              >
                <span className="inline-flex items-center gap-3 text-[15px] font-medium">
                  <Settings className="w-[18px] h-[18px] text-[#6B7280]" aria-hidden="true" />
                  <span>{t('retention.openSettings')}</span>
                </span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE CHAT THREAD (Full-screen overlay matching Phone 2 in screenshot) */}
      {selectedRequest && (
        <MobileChatThread
          request={selectedRequest}
          isFavorite={favoritePersonIds.includes(selectedRequest.personId)}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          blockedIds={blockedIds}
          followups={followups}
          reviews={reviews}
          onBack={() => setSelectedRequestId(null)}
          onRespondRequest={onRespondRequest}
          onCancelRequest={onCancelRequest}
          onToggleFavoritePerson={onToggleFavoritePerson}
          onReloadFollowups={onReloadFollowups}
          onNotify={onNotify}
        />
      )}
    </main>
  );
};
