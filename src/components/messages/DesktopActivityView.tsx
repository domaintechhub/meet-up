import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  Bookmark,
  CalendarPlus,
  CheckCircle2,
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

type DesktopSection = 'chats' | 'tables' | 'posts' | 'invites' | 'saved';
type ChatFilter = 'all' | 'unread' | 'favorites' | 'pending';

interface ActiveHoldItem {
  hold: WaitlistHold;
  table: OpenTable;
}

interface DesktopActivityViewProps {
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

interface DesktopChatThreadProps {
  request: MeetupRequest;
  isFavorite: boolean;
  currentUserId?: string;
  currentUserName?: string;
  blockedIds: string[];
  followups: MeetupFollowup[];
  reviews: MeetupReview[];
  onRespondRequest: (
    requestId: string,
    decision: 'accepted' | 'declined',
  ) => Promise<boolean> | boolean | void;
  onCancelRequest: (requestId: string) => Promise<boolean> | boolean | void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onReloadFollowups: () => void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

const DesktopChatThread: React.FC<DesktopChatThreadProps> = ({
  request,
  isFavorite,
  currentUserId,
  currentUserName,
  blockedIds,
  followups,
  reviews,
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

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

  // Reset UI overlays when switching threads.
  useEffect(() => {
    setMenuOpen(false);
    setQuickOpen(false);
    setFollowupOpen(false);
    setDraft('');
  }, [request.id]);

  // Keep latest message in view without scrolling the entire document.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length, request.id]);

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
  const canAddCalendar = request.status !== 'declined' && request.status !== 'cancelled';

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
      // Error surfaced via hook state.
    }
  };

  const handleQuickReply = async (text: string) => {
    if (sending || isLocked || !isAccepted) return;
    try {
      await sendMessage(text);
      setQuickOpen(false);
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

  return (
    <div className="relative flex-1 flex flex-col min-w-0 h-full bg-white">
      {/* Thread Header */}
      <header className="relative px-5 py-3 border-b border-[#EFEFEF] bg-white flex items-center gap-3 shrink-0">
        <Link
          to={`/people/${request.personId}`}
          className="flex items-center gap-3 flex-1 min-w-0 group"
        >
          <div className="w-[42px] h-[42px] rounded-full overflow-hidden shrink-0 bg-[#E8ECE9] ring-1 ring-black/5">
            <SafeImage
              src={request.personAvatarUrl}
              alt={getMemberAvatarAlt(request.personName)}
              width={84}
              height={84}
              fallbackInitials={getInitials(request.personName)}
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] leading-[21px] font-semibold text-[#111827] group-hover:text-[#16A34A] transition-colors truncate">
              {request.personName}
            </h2>
            <p className="font-body text-[12px] leading-[16px] text-[#6B7280] truncate">
              {statusSubtitle}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-no-glass="true"
            onClick={() => void onToggleFavoritePerson(request.personId)}
            aria-label={isFavorite ? 'Remove favorite' : 'Add to favorites'}
            title={isFavorite ? 'Remove favorite' : 'Add to favorites'}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#374151] hover:bg-[#F2F3F5] transition-colors cursor-pointer"
          >
            <Heart
              className={`w-[19px] h-[19px] ${isFavorite ? 'fill-[#16A34A] text-[#16A34A]' : ''}`}
              strokeWidth={1.85}
              aria-hidden="true"
            />
          </button>

          {canAddCalendar && (
            <button
              type="button"
              data-no-glass="true"
              onClick={handleCalendar}
              aria-label="Add meetup to calendar"
              title="Add to calendar"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#374151] hover:bg-[#F2F3F5] transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-[19px] h-[19px]" strokeWidth={1.85} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            data-no-glass="true"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Conversation options"
            aria-expanded={menuOpen}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#374151] hover:bg-[#F2F3F5] transition-colors cursor-pointer"
          >
            <MoreVertical className="w-[19px] h-[19px]" strokeWidth={1.85} aria-hidden="true" />
          </button>
        </div>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
            />
            <div
              role="menu"
              className="absolute right-4 top-[calc(100%-2px)] z-20 w-56 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_12px_36px_rgba(0,0,0,0.14)] py-1.5 overflow-hidden"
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
        ref={scrollContainerRef}
        aria-label={`Conversation with ${request.personName}`}
        className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-2.5 bg-white"
      >
        {/* Meetup Request Context */}
        <div className="self-center max-w-[78%] my-1 rounded-2xl bg-[#F5F6F8] px-4 py-2.5 text-center">
          <p className="font-body text-[12px] text-[#6B7280]">
            {request.spot} · {request.slotLabel} ({request.neighborhood})
          </p>
          {request.note && (
            <p className="font-body text-[13px] text-[#374151] mt-1">
              &ldquo;{request.note}&rdquo;
            </p>
          )}
        </div>

        {/* Pending Request Actions */}
        {isPending && isIncoming && (
          <div className="self-center w-full max-w-md rounded-2xl border border-[#DCFCE7] bg-[#F0FDF4] p-4 flex flex-col gap-3 my-2">
            <p className="font-body text-[14px] text-[#14532D] text-center">
              Accept this meetup request to share contact details and open messaging.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('declined')}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-full border border-[#E5E7EB] bg-white text-[#DC2626] hover:bg-[#FEF2F2] font-label text-[14px] disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-4 h-4" aria-hidden="true" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                disabled={decisionBusy}
                onClick={() => void handleDecision('accepted')}
                className="flex-[1.5] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-label text-[14px] disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{decisionBusy ? 'Saving...' : 'Accept & share'}</span>
              </button>
            </div>
          </div>
        )}

        {isPending && !isIncoming && (
          <div className="self-center w-full max-w-md rounded-2xl bg-[#F5F6F8] p-5 text-center flex flex-col items-center gap-2.5 my-2">
            <Clock className="w-5 h-5 text-[#6B7280]" aria-hidden="true" />
            <p className="font-body text-[14px] text-[#4B5563]">
              Messaging opens as soon as {request.personName.split(' ')[0]} accepts your request.
            </p>
            <button
              type="button"
              onClick={() => void onCancelRequest(request.id)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-full bg-white border border-[#E5E7EB] text-[#DC2626] hover:bg-[#FEF2F2] font-label text-[13px] cursor-pointer"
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
          <div className="self-center flex flex-col items-center gap-2 py-6 px-4 text-center max-w-[340px]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2F3F5] text-[#4B5563] text-[12px]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
              <span>Coordinate at {request.spot} safely</span>
            </span>
            <p className="font-body text-[13px] text-[#6B7280]">
              Say hello or click a quick reply below without sharing your phone number.
            </p>
          </div>
        )}

        {groupedMessages.map((group) => (
          <div key={group.dateKey} className="flex flex-col gap-2">
            <div className="self-center my-2">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#F2F3F5] text-[#6B7280] font-label text-[12px] font-medium">
                {group.label}
              </span>
            </div>

            {group.items.map((msg) => {
              const isOwn = msg.senderUserId === effectiveUserId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 max-w-[70%] ${
                    isOwn ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div
                    className={`px-4 py-2.5 text-[15px] leading-[21px] break-words whitespace-pre-wrap ${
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

        {/* Quick Reply Pills when accepted & empty */}
        {isAccepted && !isLocked && messages.length === 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-2" aria-label="Quick replies">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={sending}
                onClick={() => void handleQuickReply(reply)}
                className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] text-[13px] font-medium cursor-pointer disabled:opacity-50 transition-colors"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Follow-up & Review Drawer inside right pane */}
      {followupOpen && isAccepted && (
        <div
          role="dialog"
          aria-label="Meetup follow-up and review"
          className="border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-4 max-h-[320px] overflow-y-auto shrink-0"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-title text-[15px] font-semibold text-[#111827]">
              Follow up &amp; review
            </h3>
            <button
              type="button"
              onClick={() => setFollowupOpen(false)}
              aria-label="Close follow-up"
              className="w-8 h-8 rounded-full bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F2F3F5] inline-flex items-center justify-center cursor-pointer"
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
      )}

      {/* Composer Footer */}
      {!isPending && (
        <div className="border-t border-[#EFEFEF] bg-white px-4 py-3 shrink-0">
          {error && (
            <p role="alert" className="text-[12px] text-[#DC2626] px-2 pb-1.5">
              {error}
            </p>
          )}

          {isLocked ? (
            <div className="min-h-[44px] rounded-full bg-[#F2F3F5] px-4 py-2 flex items-center justify-center gap-2 text-[#6B7280] text-[14px]">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>This conversation is closed.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {quickOpen && (
                <div className="flex flex-wrap items-center gap-2 pb-1">
                  {QUICK_REPLIES.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleQuickReply(reply)}
                      className="min-h-[34px] px-3.5 py-1 rounded-full bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] text-[13px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      {reply}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      setFollowupOpen((prev) => !prev);
                    }}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-3.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#374151] text-[12px] font-medium cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                    <span>Follow up</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCalendar}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-3.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#374151] text-[12px] font-medium cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                    <span>Calendar</span>
                  </button>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2.5">
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => setQuickOpen((prev) => !prev)}
                  aria-label={quickOpen ? 'Close quick actions' : 'Quick replies and actions'}
                  aria-expanded={quickOpen}
                  className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                    quickOpen
                      ? 'bg-[#DCFCE7] text-[#15803D] rotate-45'
                      : 'text-[#374151] hover:bg-[#F2F3F5]'
                  }`}
                >
                  <Plus className="w-6 h-6" strokeWidth={1.9} aria-hidden="true" />
                </button>

                <label className="sr-only" htmlFor={`desktop-chat-input-${request.id}`}>
                  Message {request.personName}
                </label>
                <input
                  id={`desktop-chat-input-${request.id}`}
                  type="text"
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Message"
                  className="flex-1 min-w-0 h-[44px] px-4 rounded-full bg-[#F2F3F5] text-[15px] text-[#111827] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/25"
                />

                <button
                  type="submit"
                  data-no-glass="true"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer bg-[#16A34A] hover:bg-[#15803D] text-white disabled:bg-[#F2F3F5] disabled:text-[#9CA3AF]"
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

export const DesktopActivityView: React.FC<DesktopActivityViewProps> = ({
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
  const [section, setSection] = useState<DesktopSection>('chats');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [holdBusyTableId, setHoldBusyTableId] = useState<string | null>(null);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);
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
    () => allThreads.filter((r) => (summaries[r.id]?.unreadCount ?? 0) > 0).length,
    [allThreads, summaries],
  );
  const pendingCount = useMemo(
    () => allThreads.filter((r) => r.status === 'pending').length,
    [allThreads],
  );
  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r) => r.status === 'pending').length,
    [incomingRequests],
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

  // Auto-select the first visible conversation on desktop so the split-pane feels alive immediately.
  useEffect(() => {
    if (section !== 'chats') return;
    if (filteredThreads.length === 0) {
      if (selectedRequestId !== null) setSelectedRequestId(null);
      return;
    }
    const stillExists = allThreads.some((r) => r.id === selectedRequestId);
    if (!selectedRequestId || !stillExists) {
      setSelectedRequestId(filteredThreads[0].id);
    }
  }, [allThreads, filteredThreads, section, selectedRequestId]);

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

  const handleTogglePausePost = async (post: Neighbor) => {
    if (!onTogglePauseOwnPost || busyPostId) return;
    setBusyPostId(post.id);
    setPostError(null);
    try {
      const ok = await onTogglePauseOwnPost(post);
      if (ok === false) {
        setPostError('Could not update card visibility right now. Please try again.');
      }
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Could not update card visibility.');
    } finally {
      setBusyPostId(null);
    }
  };

  const sectionTabs: Array<{
    id: DesktopSection;
    label: string;
    count: number;
    highlight?: boolean;
  }> = [
    {
      id: 'chats',
      label: 'Chats',
      count:
        unreadThreadCount + pendingIncomingCount > 0
          ? unreadThreadCount + pendingIncomingCount
          : allThreads.length,
      highlight: unreadThreadCount + pendingIncomingCount > 0,
    },
    { id: 'tables', label: t('activity.tablesJoined'), count: joinedTables.length },
    { id: 'posts', label: t('activity.myPosts'), count: ownPosts.length },
    { id: 'invites', label: t('activity.invites'), count: invites.length },
    {
      id: 'saved',
      label: t('activity.saved'),
      count: savedPeople.length + savedTables.length + savedPlaces.length,
    },
  ];

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-4 pb-10 flex flex-col gap-4 focus:outline-none"
    >
      {/* 12-hour Waitlist Holds Banner */}
      {activeHoldItems.length > 0 && (
        <section aria-label="12-hour waitlist seat holds" className="flex flex-col gap-2.5">
          {activeHoldItems.map(({ hold, table }) => {
            const busy = holdBusyTableId === table.id;
            return (
              <div
                key={table.id}
                role="status"
                className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Bell className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-title text-[14px] font-semibold text-[#14532D] truncate">
                      {t('retention.waitlistHoldTitle')}:{' '}
                      <Link to={`/tables/${table.id}`} className="underline underline-offset-4">
                        {table.placeName}
                      </Link>{' '}
                      ·{' '}
                      <span className="font-mono text-[12px] text-[#15803D]">
                        {formatHoldTimeRemaining(hold.holdExpiresAtIso)}
                      </span>
                    </p>
                    <p className="font-body text-[13px] text-[#166534]">
                      {table.schedule} · Confirm your seat within 12 hours or pass it to the next neighbor.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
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
                    className="min-h-[38px] px-4 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white disabled:opacity-60 font-label text-[13px] font-semibold cursor-pointer"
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
                    className="min-h-[38px] px-4 rounded-full border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] disabled:opacity-60 font-label text-[13px] text-[#374151] cursor-pointer"
                  >
                    {t('retention.waitlistHoldPass')}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Main White Desktop Messaging & Activity Shell */}
      <div className="w-full rounded-[28px] border border-[#E5E7EB] bg-white shadow-[0_14px_40px_rgba(17,24,39,0.06)] overflow-hidden flex flex-col h-[calc(100dvh-7.5rem)] min-h-[600px] max-h-[880px]">
        {/* Top Bar with Section Tabs + Quick Actions */}
        <div className="px-5 py-3 border-b border-[#EFEFEF] flex items-center justify-between gap-4 shrink-0 bg-white">
          <div className="flex items-center gap-4 min-w-0">
            <h1 className="font-sans text-[24px] leading-[30px] font-bold tracking-[-0.025em] text-[#111827] shrink-0">
              {section === 'chats' ? t('activity.chats') : t('activity.title')}
            </h1>

            <div
              role="tablist"
              aria-label="Activity sections"
              className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {sectionTabs.map((tab) => {
                const isSelected = section === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-no-glass="true"
                    aria-selected={isSelected}
                    onClick={() => setSection(tab.id)}
                    className={`h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#F2F3F5] text-[#4B5563] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span
                        className={`min-w-[20px] h-[20px] px-1.5 rounded-full text-[11px] font-semibold leading-[20px] text-center tabular-nums ${
                          tab.highlight
                            ? 'bg-[#16A34A] text-white'
                            : isSelected
                              ? 'bg-[#15803D]/15 text-[#15803D]'
                              : 'bg-black/5 text-[#4B5563]'
                        }`}
                      >
                        {tab.count > 99 ? '99+' : tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/settings"
              aria-label={t('retention.openSettings')}
              title={t('retention.openSettings')}
              className="w-9 h-9 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#374151] inline-flex items-center justify-center transition-colors"
            >
              <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
            </Link>
            <Link
              to="/post"
              aria-label={t('nav.postDetails')}
              title={t('nav.postDetails')}
              className="h-9 pl-3 pr-3.5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white inline-flex items-center gap-1.5 text-[13px] font-semibold shadow-[0_2px_8px_rgba(22,163,74,0.28)] transition-colors"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
              <span>Post card</span>
            </Link>
          </div>
        </div>

        {/* CHATS: Two-Pane Inbox + Active Thread */}
        {section === 'chats' && (
          <div className="flex-1 flex min-h-0">
            {/* Left Sidebar: Search + Filter Pills + Thread List */}
            <aside
              aria-label="Conversations"
              className="w-[340px] lg:w-[390px] border-r border-[#EFEFEF] flex flex-col min-h-0 shrink-0 bg-white"
            >
              <div className="px-4 pt-3.5 pb-2.5 flex flex-col gap-2.5 shrink-0">
                <div className="flex items-center gap-2.5 h-[40px] px-3.5 rounded-full bg-[#F2F3F5]">
                  <Search className="w-[17px] h-[17px] text-[#8E8E93] shrink-0" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search chats"
                    aria-label="Search messages and activity"
                    className="flex-1 min-w-0 bg-transparent text-[14px] text-[#111827] placeholder:text-[#8E8E93] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="w-5 h-5 rounded-full bg-[#D1D5DB] text-white inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div
                  role="tablist"
                  aria-label="Filter chats"
                  className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                        className={`h-[32px] px-3 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#F2F3F5] text-[#4B5563] hover:bg-[#E5E7EB]'
                        }`}
                      >
                        <span>{pill.label}</span>
                        {pill.count > 0 && (
                          <span className="tabular-nums opacity-85">{pill.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-2 pb-3 flex flex-col gap-0.5">
                {filteredThreads.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 gap-2.5">
                    <div className="w-12 h-12 rounded-full bg-[#F2F3F5] inline-flex items-center justify-center">
                      <MessageCircle className="w-6 h-6 text-[#8E8E93]" aria-hidden="true" />
                    </div>
                    <h2 className="text-[16px] font-semibold text-[#111827]">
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
                    <p className="text-[13px] text-[#6B7280] max-w-[240px]">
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
                        className="mt-1 min-h-[36px] px-4 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[13px] font-medium cursor-pointer"
                      >
                        Show all chats
                      </button>
                    ) : (
                      <Link
                        to="/browse"
                        className="mt-1 min-h-[38px] px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white inline-flex items-center justify-center text-[13px] font-semibold"
                      >
                        Browse neighbors
                      </Link>
                    )}

                    {filter === 'favorites' && savedPeople.length > 0 && (
                      <div className="w-full mt-3 text-left flex flex-col gap-1.5">
                        <p className="text-[12px] font-medium text-[#6B7280] px-1">
                          Saved neighbors
                        </p>
                        {savedPeople.map((person) => (
                          <Link
                            key={person.id}
                            to={`/people/${person.id}`}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-[#F5F6F8] hover:bg-[#ECEEF0]"
                          >
                            <div className="w-9 h-9 rounded-full overflow-hidden shrink-0">
                              <SafeImage
                                src={person.avatarUrl}
                                alt={getMemberAvatarAlt(person.name)}
                                width={72}
                                height={72}
                                fallbackInitials={person.initials || getInitials(person.name)}
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[14px] font-semibold text-[#111827] truncate">
                                {person.name}
                              </p>
                              <p className="text-[12px] text-[#6B7280] truncate">
                                {person.neighborhood} · {person.nextTime}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  filteredThreads.map((req) => {
                    const summary = summaries[req.id];
                    const unread = summary?.unreadCount ?? 0;
                    const displayTime = formatListTimestamp(
                      summary?.lastMessageAtIso ?? req.createdAtIso,
                    );
                    const isSelected = selectedRequestId === req.id;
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
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => setSelectedRequestId(req.id)}
                        className={`w-full min-h-[72px] px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#F0FDF4]' : 'hover:bg-[#F5F6F8]'
                        }`}
                      >
                        <div className="relative w-[50px] h-[50px] rounded-full overflow-hidden shrink-0 bg-[#E8ECE9]">
                          <SafeImage
                            src={req.personAvatarUrl}
                            alt={getMemberAvatarAlt(req.personName)}
                            width={100}
                            height={100}
                            fallbackInitials={getInitials(req.personName)}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <h2 className="text-[15px] leading-[20px] font-semibold text-[#111827] truncate">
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
                            <p className="text-[13px] leading-[18px] text-[#6B7280] truncate">
                              {preview}
                            </p>

                            {unread > 0 ? (
                              <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#16A34A] text-white text-[11px] font-semibold leading-[20px] text-center tabular-nums shrink-0">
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
                  })
                )}
              </div>
            </aside>

            {/* Right Main Pane: Active Thread or Empty State */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white">
              {selectedRequest ? (
                <DesktopChatThread
                  request={selectedRequest}
                  isFavorite={favoritePersonIds.includes(selectedRequest.personId)}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  blockedIds={blockedIds}
                  followups={followups}
                  reviews={reviews}
                  onRespondRequest={onRespondRequest}
                  onCancelRequest={onCancelRequest}
                  onToggleFavoritePerson={onToggleFavoritePerson}
                  onReloadFollowups={onReloadFollowups}
                  onNotify={onNotify}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-3 bg-[#FAFAFB]">
                  <div className="w-16 h-16 rounded-full bg-[#F2F3F5] inline-flex items-center justify-center">
                    <MessageCircle className="w-8 h-8 text-[#8E8E93]" aria-hidden="true" />
                  </div>
                  <h2 className="font-title text-[20px] font-semibold text-[#111827]">
                    {allThreads.length === 0 ? 'Your chats live here' : 'Select a conversation'}
                  </h2>
                  <p className="font-body text-[14px] text-[#6B7280] max-w-sm">
                    {allThreads.length === 0
                      ? 'Send a friendly meetup request to a neighbor or post your availability card to start connecting.'
                      : 'Choose a neighbor from the list on the left to read messages, reply, or coordinate a coffee spot.'}
                  </p>
                  <div className="flex items-center gap-2.5 mt-1">
                    <Link
                      to="/browse"
                      className="min-h-[40px] px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white inline-flex items-center text-[14px] font-semibold"
                    >
                      Browse neighbors
                    </Link>
                    <Link
                      to="/tables"
                      className="min-h-[40px] px-5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] inline-flex items-center text-[14px] font-medium"
                    >
                      Open tables
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECONDARY SECTIONS (Tables, My posts, Invites, Saved) */}
        {section !== 'chats' && (
          <div className="flex-1 overflow-y-auto px-6 py-5 bg-[#FAFAFB] flex flex-col gap-5">
            {/* Compact Pill Search Bar for secondary sections */}
            <div className="flex items-center justify-between gap-4">
              <div className="w-full max-w-sm flex items-center gap-2.5 h-[40px] px-3.5 rounded-full bg-[#F2F3F5]">
                <Search className="w-[17px] h-[17px] text-[#8E8E93] shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${section === 'posts' ? 'my posts' : section}`}
                  aria-label="Search messages and activity"
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-[#111827] placeholder:text-[#8E8E93] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="w-5 h-5 rounded-full bg-[#D1D5DB] text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Tables Joined */}
            {section === 'tables' && (
              <section aria-label="Tables joined" className="flex flex-col gap-4">
                {joinedTables.length === 0 ? (
                  <div className="rounded-2xl border border-[#ECEEF0] bg-white p-10 text-center flex flex-col items-center gap-3">
                    <Coffee className="w-9 h-9 text-[#8E8E93]" aria-hidden="true" />
                    <h2 className="text-[18px] font-semibold text-[#111827]">
                      No open tables joined yet
                    </h2>
                    <p className="text-[14px] text-[#6B7280] max-w-md">
                      Save a seat at a Kenyan cafe table, forest walk, or board game evening to keep track of it here.
                    </p>
                    <Link
                      to="/tables"
                      className="min-h-[40px] inline-flex items-center px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[14px] font-semibold"
                    >
                      Explore open tables
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    {joinedTables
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
                          className="rounded-2xl border border-[#ECEEF0] bg-white p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="flex flex-col gap-1">
                            <p className="text-[12px] font-medium text-[#16A34A]">
                              {table.area}, {table.city} · {table.schedule}
                            </p>
                            <Link to={`/tables/${table.id}`} className="group">
                              <h2 className="text-[17px] font-semibold text-[#111827] group-hover:text-[#16A34A] transition-colors">
                                {table.placeName}
                              </h2>
                            </Link>
                            <p className="text-[14px] text-[#6B7280]">
                              {isOsmSuggestedPlace(table)
                                ? 'Suggested public place · not a hosted event'
                                : `${table.title} · Hosted by ${table.hostName}`}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F1F2F4]">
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
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[13px] font-medium cursor-pointer"
                            >
                              <CalendarPlus className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                              <span>Add to calendar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onLeaveTable(table.id)}
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-full text-[#DC2626] hover:bg-[#FEF2F2] text-[13px] font-medium cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                              <span>Leave table</span>
                            </button>
                          </div>
                        </article>
                      ))}
                  </div>
                )}
              </section>
            )}

            {/* My Posts */}
            {section === 'posts' && (
              <section aria-label="My posts" className="flex flex-col gap-4">
                {postError && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-[#DC2626] text-[14px]"
                  >
                    {postError}
                  </div>
                )}
                {ownPosts.length === 0 ? (
                  <div className="rounded-2xl border border-[#ECEEF0] bg-white p-10 text-center flex flex-col items-center gap-3">
                    <Users className="w-9 h-9 text-[#8E8E93]" aria-hidden="true" />
                    <h2 className="text-[18px] font-semibold text-[#111827]">
                      You haven&rsquo;t posted a neighbor card yet
                    </h2>
                    <p className="text-[14px] text-[#6B7280] max-w-md">
                      Share when you are free for coffee, chai, walks, or board games so nearby neighbors can reach out.
                    </p>
                    <Link
                      to="/post"
                      className="min-h-[40px] inline-flex items-center px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[14px] font-semibold"
                    >
                      {t('nav.postDetails')}
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    {ownPosts
                      .filter(
                        (p) =>
                          !normalizedQuery ||
                          `${p.name} ${p.neighborhood} ${p.cardBio}`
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
                            className={`rounded-2xl border bg-white p-5 flex flex-col justify-between gap-4 ${
                              isPaused ? 'border-dashed border-[#D1D5DB]' : 'border-[#ECEEF0]'
                            }`}
                          >
                            <div className="flex flex-col gap-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <Link
                                    to={`/people/${post.id}`}
                                    className="text-[17px] font-semibold text-[#111827] hover:text-[#16A34A] transition-colors"
                                  >
                                    {post.name}
                                  </Link>
                                  <p className="text-[12px] font-medium text-[#16A34A]">
                                    {post.neighborhood} · {post.nextTime}
                                  </p>
                                </div>
                                <span
                                  className={`text-[12px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                                    isPaused
                                      ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                      : 'bg-[#DCFCE7] text-[#15803D]'
                                  }`}
                                >
                                  {isPaused ? 'Paused' : 'Active'}
                                </span>
                              </div>
                              <p className="text-[14px] text-[#4B5563]">{post.cardBio}</p>
                              {isPaused && (
                                <p className="text-[12px] text-[#6B7280]">
                                  Hidden from the public directory until you resume it.
                                </p>
                              )}
                              {expiry.status !== 'active' && expiry.message && (
                                <div
                                  role="status"
                                  className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-amber-950"
                                >
                                  <span className="text-[12px]">{expiry.message}</span>
                                  <Link
                                    to={`/post?edit=${encodeURIComponent(post.id)}`}
                                    className="text-[12px] font-semibold underline"
                                  >
                                    Refresh hours
                                  </Link>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F1F2F4]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  to={`/people/${post.id}`}
                                  className="min-h-[36px] inline-flex items-center px-3 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[13px] font-medium"
                                >
                                  View card
                                </Link>
                                <Link
                                  to={`/post?edit=${encodeURIComponent(post.id)}`}
                                  className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[13px] font-medium"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Edit</span>
                                </Link>
                                {onTogglePauseOwnPost && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleTogglePausePost(post)}
                                    className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] disabled:opacity-60 text-[13px] font-medium cursor-pointer"
                                  >
                                    {isPaused ? (
                                      <PlayCircle className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                                    ) : (
                                      <PauseCircle className="w-3.5 h-3.5 text-[#6B7280]" aria-hidden="true" />
                                    )}
                                    <span>{isBusy ? 'Saving...' : isPaused ? 'Resume' : 'Pause'}</span>
                                  </button>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => onRequestDeletePost(post)}
                                className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-full text-[#DC2626] hover:bg-[#FEF2F2] text-[13px] font-medium cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                  </div>
                )}
              </section>
            )}

            {/* Invites */}
            {section === 'invites' && (
              <section aria-label="Invites and referrals" className="flex flex-col gap-5">
                <div className="rounded-2xl border border-[#ECEEF0] bg-white p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="w-10 h-10 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-[17px] font-semibold text-[#111827]">
                          {isConnector
                            ? 'Connector badge unlocked'
                            : 'Invite friends & unlock the Connector badge'}
                        </h2>
                        <p className="text-[13px] text-[#6B7280]">
                          {isConnector
                            ? `You have welcomed ${totalRedemptions} neighbors to ThirdPlace. Your Connector badge shows on your neighbor card.`
                            : `Share a personal invite link. When ${CONNECTOR_THRESHOLD} friends join with your links (${totalRedemptions}/${CONNECTOR_THRESHOLD} so far), you earn the Connector badge.`}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[12px] px-3 py-1 rounded-full bg-[#F2F3F5] text-[#111827] shrink-0 tabular-nums">
                      {totalRedemptions} / {CONNECTOR_THRESHOLD} joined
                    </span>
                  </div>

                  <div className="flex items-end gap-3 pt-3 border-t border-[#F1F2F4]">
                    <label className="flex-1 flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-[#6B7280]">
                        Optional: invite directly to an open table
                      </span>
                      <select
                        value={selectedInviteTableId}
                        onChange={(e) => setSelectedInviteTableId(e.target.value)}
                        className="h-[42px] px-3.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] text-[14px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/25"
                      >
                        <option value="">General ThirdPlace community invite</option>
                        {tables
                          .filter((tbl) => tbl.status !== 'cancelled')
                          .slice(0, 30)
                          .map((tbl) => (
                            <option key={tbl.id} value={tbl.id}>
                              {tbl.placeName} · {tbl.area}
                            </option>
                          ))}
                      </select>
                    </label>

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
                      className="h-[42px] inline-flex items-center justify-center gap-2 px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white disabled:opacity-60 text-[14px] font-semibold cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      <span>{creatingInvite ? 'Creating...' : 'Create invite link'}</span>
                    </button>
                  </div>
                </div>

                {invites.length === 0 ? (
                  <div className="rounded-2xl border border-[#ECEEF0] bg-white p-8 text-center flex flex-col items-center gap-2">
                    <p className="text-[16px] font-semibold text-[#111827]">
                      No invite links created yet
                    </p>
                    <p className="text-[13px] text-[#6B7280] max-w-md">
                      Create a link above to invite neighbors via WhatsApp or copy-paste.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    {invites
                      .filter(
                        (inv) =>
                          !normalizedQuery ||
                          `${inv.code} ${inv.tableTitle ?? ''}`
                            .toLowerCase()
                            .includes(normalizedQuery),
                      )
                      .map((inv) => {
                        const url = buildInviteUrl(inv.code);
                        return (
                          <article
                            key={inv.id}
                            className="rounded-2xl border border-[#ECEEF0] bg-white p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[13px] font-semibold text-[#15803D]">
                                  {inv.code}
                                </span>
                                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-[#F2F3F5] text-[#4B5563] tabular-nums">
                                  {inv.usesCount} / {inv.maxUses} used
                                </span>
                              </div>
                              <p className="text-[14px] text-[#111827]">
                                {inv.tableTitle ? `Open table: ${inv.tableTitle}` : 'Community invite'}
                              </p>
                              <p className="font-mono text-[12px] text-[#6B7280] truncate">{url}</p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F1F2F4]">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (
                                      typeof navigator !== 'undefined' &&
                                      navigator.clipboard?.writeText
                                    ) {
                                      await navigator.clipboard.writeText(url).catch(() => {});
                                    }
                                    onNotify?.(`Copied invite link (${inv.code}).`, 'info');
                                  }}
                                  className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[12px] font-medium cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copy</span>
                                </button>
                                <a
                                  href={`https://wa.me/?text=${encodeURIComponent(
                                    inv.tableTitle
                                      ? `Join me at ${inv.tableTitle} on ThirdPlace Kenya: ${url}`
                                      : `Join me on ThirdPlace Kenya to meet neighbors for coffee, walks, and open tables: ${url}`,
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[12px] font-medium"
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
                                      err instanceof Error
                                        ? err.message
                                        : 'Could not remove invite.',
                                      'error',
                                    );
                                  }
                                }}
                                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-full text-[#DC2626] hover:bg-[#FEF2F2] text-[12px] font-medium cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Revoke</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                  </div>
                )}
              </section>
            )}

            {/* Saved */}
            {section === 'saved' && (
              <section
                aria-label="Saved neighbors, open tables, and places"
                className="flex flex-col gap-6"
              >
                {savedPeople.length === 0 && savedTables.length === 0 && savedPlaces.length === 0 ? (
                  <div className="rounded-2xl border border-[#ECEEF0] bg-white p-10 text-center flex flex-col items-center gap-3">
                    <Heart className="w-9 h-9 text-[#8E8E93]" aria-hidden="true" />
                    <h2 className="text-[18px] font-semibold text-[#111827]">Nothing saved yet</h2>
                    <p className="text-[14px] text-[#6B7280] max-w-md">
                      Tap the heart icon on any neighbor card or open table to keep a shortlist here.
                    </p>
                    <div className="flex items-center gap-2.5">
                      <Link
                        to="/browse"
                        className="min-h-[40px] inline-flex items-center px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[14px] font-semibold"
                      >
                        Browse neighbors
                      </Link>
                      <Link
                        to="/tables"
                        className="min-h-[40px] inline-flex items-center px-5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[14px] font-medium"
                      >
                        Explore open tables
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-6">
                    {savedPeople.length > 0 && (
                      <div className="flex flex-col gap-3">
                        <h2 className="text-[15px] font-semibold text-[#111827]">
                          Saved neighbors ({savedPeople.length})
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
                          {savedPeople
                            .filter(
                              (p) =>
                                !normalizedQuery ||
                                `${p.name} ${p.neighborhood}`
                                  .toLowerCase()
                                  .includes(normalizedQuery),
                            )
                            .map((person) => (
                              <article
                                key={person.id}
                                className="rounded-2xl border border-[#ECEEF0] bg-white p-4 flex items-center justify-between gap-3"
                              >
                                <Link
                                  to={`/people/${person.id}`}
                                  className="flex items-center gap-3 min-w-0 group"
                                >
                                  <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 bg-[#E8ECE9]">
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
                                    <p className="text-[15px] font-semibold text-[#111827] group-hover:text-[#16A34A] truncate">
                                      {person.name}
                                    </p>
                                    <p className="text-[12px] text-[#6B7280] truncate">
                                      {person.neighborhood} · {person.nextTime}
                                    </p>
                                  </div>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => onToggleFavoritePerson(person.id)}
                                  aria-label={`Remove ${person.name} from saved`}
                                  className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F0FDF4] text-[#15803D] text-[12px] font-medium cursor-pointer shrink-0"
                                >
                                  <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                  <span>Remove</span>
                                </button>
                              </article>
                            ))}
                        </div>
                      </div>
                    )}

                    {savedTables.length > 0 && (
                      <div className="flex flex-col gap-3">
                        <h2 className="text-[15px] font-semibold text-[#111827]">
                          Saved open tables ({savedTables.length})
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
                          {savedTables
                            .filter(
                              (tbl) =>
                                !normalizedQuery ||
                                `${tbl.placeName} ${tbl.title} ${tbl.area}`
                                  .toLowerCase()
                                  .includes(normalizedQuery),
                            )
                            .map((table) => (
                              <article
                                key={table.id}
                                className="rounded-2xl border border-[#ECEEF0] bg-white p-4 flex items-center justify-between gap-3"
                              >
                                <Link to={`/tables/${table.id}`} className="min-w-0 group">
                                  <p className="text-[12px] font-medium text-[#16A34A] truncate">
                                    {table.area}, {table.city} · {table.schedule}
                                  </p>
                                  <p className="text-[15px] font-semibold text-[#111827] group-hover:text-[#16A34A] truncate">
                                    {table.placeName}
                                  </p>
                                  <p className="text-[13px] text-[#6B7280] truncate">{table.title}</p>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => onToggleFavoriteTable(table.id)}
                                  aria-label={`Remove ${table.placeName} from saved`}
                                  className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F0FDF4] text-[#15803D] text-[12px] font-medium cursor-pointer shrink-0"
                                >
                                  <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                  <span>Remove</span>
                                </button>
                              </article>
                            ))}
                        </div>
                      </div>
                    )}

                    {savedPlaces.length > 0 && (
                      <div className="flex flex-col gap-3">
                        <h2 className="text-[15px] font-semibold text-[#111827]">
                          {t('places.savedPlacesTitle')} ({savedPlaces.length})
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
                          {savedPlaces
                            .filter(
                              (saved) =>
                                !normalizedQuery ||
                                `${saved.name} ${saved.area} ${saved.city}`
                                  .toLowerCase()
                                  .includes(normalizedQuery),
                            )
                            .map((saved) => {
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
                                  className="rounded-2xl border border-[#ECEEF0] bg-white p-4 flex flex-col justify-between gap-3"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[12px] font-medium text-[#16A34A]">
                                        {saved.category}
                                      </span>
                                      <span className="text-[11px] text-[#8E8E93]">
                                        {saved.attribution}
                                      </span>
                                    </div>
                                    <p className="text-[15px] font-semibold text-[#111827] mt-0.5">
                                      {saved.name}
                                    </p>
                                    <p className="text-[13px] text-[#6B7280] flex items-center gap-1 mt-0.5">
                                      <MapPin
                                        className="w-3.5 h-3.5 text-[#16A34A] shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {saved.area}, {saved.city}
                                      </span>
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F1F2F4]">
                                    <div className="flex items-center gap-1.5">
                                      {onHostAtPlace && (
                                        <button
                                          type="button"
                                          onClick={() => onHostAtPlace(asPlaceResult)}
                                          className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-[12px] font-medium cursor-pointer"
                                        >
                                          <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>{t('places.hostHere')}</span>
                                        </button>
                                      )}
                                      <a
                                        href={mapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[12px] font-medium"
                                      >
                                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>{t('places.directions')}</span>
                                      </a>
                                    </div>

                                    {onToggleSavePlace && (
                                      <button
                                        type="button"
                                        onClick={() => onToggleSavePlace(asPlaceResult)}
                                        className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full bg-[#F0FDF4] text-[#15803D] text-[12px] font-medium cursor-pointer"
                                      >
                                        <Bookmark
                                          className="w-3.5 h-3.5 fill-current"
                                          aria-hidden="true"
                                        />
                                        <span>Remove</span>
                                      </button>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
};
