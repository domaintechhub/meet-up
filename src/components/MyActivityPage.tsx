import React, { useEffect, useMemo, useState } from 'react';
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
  Heart,
  Inbox,
  MapPin,
  MessageCircle,
  Navigation,
  PauseCircle,
  Pencil,
  PlayCircle,
  PlusCircle,
  Settings,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { useFollowupData } from '../hooks/useFollowupData';
import { useMyInvites } from '../hooks/useInvites';
import { useRetentionData } from '../hooks/useRetention';
import { getAvailabilityExpiryState } from '../lib/dates';
import { downloadCalendarIcs } from '../lib/ics';
import {
  buildInviteUrl,
  CONNECTOR_THRESHOLD,
  createInvite,
  deleteInvite,
} from '../lib/invitesService';
import type { PlaceResult } from '../lib/placesSearch/types';
import { formatHoldTimeRemaining } from '../lib/retentionService';
import { MeetupRequest, SavedPlaceRecord } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { MeetupChatPanel } from './MeetupChatPanel';
import { MeetupFollowupCard } from './MeetupFollowupCard';
import { MobileMessagesView } from './messages/MobileMessagesView';
import { SafeImage } from './SafeImage';

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    setIsMobile(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

type ActivityTab = 'incoming' | 'requests' | 'tables' | 'posts' | 'invites' | 'saved';

interface MyActivityPageProps {
  requests: MeetupRequest[];
  incomingRequests: MeetupRequest[];
  tables: OpenTable[];
  joinedTableIds: string[];
  neighbors: Neighbor[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  blockedIds?: string[];
  savedPlaces?: SavedPlaceRecord[];
  onCancelRequest: (requestId: string) => Promise<boolean> | boolean | void;
  onRespondRequest: (
    requestId: string,
    decision: 'accepted' | 'declined',
  ) => Promise<boolean> | boolean | void;
  onLeaveTable: (tableId: string) => Promise<boolean> | boolean | void;
  onTogglePauseOwnPost?: (person: Neighbor) => Promise<boolean> | boolean | void;
  onDeleteOwnPost: (personId: string) => Promise<boolean> | boolean | void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleSavePlace?: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onHostAtPlace?: (place: PlaceResult) => void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const MyActivityPage: React.FC<MyActivityPageProps> = ({
  requests,
  incomingRequests,
  tables,
  joinedTableIds,
  neighbors,
  favoritePersonIds,
  favoriteTableIds,
  blockedIds = [],
  savedPlaces = [],
  onCancelRequest,
  onRespondRequest,
  onLeaveTable,
  onTogglePauseOwnPost,
  onDeleteOwnPost,
  onToggleFavoritePerson,
  onToggleFavoriteTable,
  onToggleSavePlace,
  onHostAtPlace,
  onNotify,
}) => {
  const t = useT();
  const isMobile = useIsMobileViewport();
  const auth = useOptionalAuth();
  const { followups, reviews, reload: reloadFollowups } = useFollowupData();
  const {
    invites,
    totalRedemptions,
    isConnector,
    reload: reloadInvites,
  } = useMyInvites(auth?.user?.id);
  const { waitlistHolds, claimHold, declineHold } = useRetentionData(auth?.user?.id);
  const [holdBusyTableId, setHoldBusyTableId] = useState<string | null>(null);
  const currentUserName =
    (typeof auth?.user?.user_metadata?.full_name === 'string' &&
      auth.user.user_metadata.full_name) ||
    auth?.user?.email?.split('@')[0] ||
    undefined;
  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r) => r.status === 'pending').length,
    [incomingRequests],
  );
  const [activeTab, setActiveTab] = useState<ActivityTab>(() =>
    incomingRequests.some((r) => r.status === 'pending') ? 'incoming' : 'requests',
  );
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);
  const [deleteTargetPost, setDeleteTargetPost] = useState<Neighbor | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [selectedInviteTableId, setSelectedInviteTableId] = useState<string>('');
  const [creatingInvite, setCreatingInvite] = useState(false);

  const sortedIncoming = useMemo(() => {
    const rank = (status: MeetupRequest['status']) =>
      status === 'pending' ? 0 : status === 'accepted' ? 1 : 2;
    return [...incomingRequests].sort((a, b) => {
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime();
    });
  }, [incomingRequests]);

  const handleDecision = async (requestId: string, decision: 'accepted' | 'declined') => {
    if (busyRequestId) return;
    setBusyRequestId(requestId);
    try {
      await onRespondRequest(requestId, decision);
    } finally {
      setBusyRequestId(null);
    }
  };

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

  const handleConfirmDeletePost = async () => {
    if (!deleteTargetPost || isDeletingPost) return;
    setIsDeletingPost(true);
    setDeleteModalError(null);
    try {
      const ok = await onDeleteOwnPost(deleteTargetPost.id);
      if (ok === false) {
        setDeleteModalError('Could not remove your neighbor card right now. Please try again.');
        return;
      }
      setDeleteTargetPost(null);
    } catch (err) {
      setDeleteModalError(err instanceof Error ? err.message : 'Could not remove your neighbor card.');
    } finally {
      setIsDeletingPost(false);
    }
  };

  const joinedTables = tables.filter((t) => joinedTableIds.includes(t.id));
  const ownPosts = neighbors.filter((n) => n.isOwnPost);
  const savedPeople = neighbors.filter((n) => favoritePersonIds.includes(n.id));
  const savedTables = tables.filter((t) => favoriteTableIds.includes(t.id));

  const activeHoldItems = useMemo(
    () =>
      waitlistHolds
        .filter((h) => !joinedTableIds.includes(h.tableId))
        .map((hold) => ({
          hold,
          table: tables.find((tbl) => tbl.id === hold.tableId) ?? null,
        }))
        .filter((item): item is { hold: (typeof waitlistHolds)[number]; table: OpenTable } =>
          Boolean(item.table),
        ),
    [waitlistHolds, joinedTableIds, tables],
  );

  const tabs: Array<{ id: ActivityTab; label: string; count: number; highlight?: boolean }> = [
    {
      id: 'incoming',
      label: t('activity.incomingRequests'),
      count: pendingIncomingCount > 0 ? pendingIncomingCount : incomingRequests.length,
      highlight: pendingIncomingCount > 0,
    },
    { id: 'requests', label: t('activity.requestsSent'), count: requests.length },
    { id: 'tables', label: t('activity.tablesJoined'), count: joinedTables.length },
    { id: 'posts', label: t('activity.myPosts'), count: ownPosts.length },
    { id: 'invites', label: t('activity.invites'), count: invites.length },
    {
      id: 'saved',
      label: t('activity.saved'),
      count: savedPeople.length + savedTables.length + savedPlaces.length,
    },
  ];

  if (isMobile) {
    return (
      <>
        <MobileMessagesView
          requests={requests}
          incomingRequests={incomingRequests}
          tables={tables}
          joinedTableIds={joinedTableIds}
          neighbors={neighbors}
          favoritePersonIds={favoritePersonIds}
          favoriteTableIds={favoriteTableIds}
          blockedIds={blockedIds}
          savedPlaces={savedPlaces}
          activeHoldItems={activeHoldItems}
          followups={followups}
          reviews={reviews}
          invites={invites}
          totalRedemptions={totalRedemptions}
          isConnector={isConnector}
          currentUserId={auth?.user?.id}
          currentUserName={currentUserName}
          onCancelRequest={onCancelRequest}
          onRespondRequest={onRespondRequest}
          onLeaveTable={onLeaveTable}
          onTogglePauseOwnPost={onTogglePauseOwnPost}
          onRequestDeletePost={(post) => {
            setDeleteModalError(null);
            setDeleteTargetPost(post);
          }}
          onToggleFavoritePerson={onToggleFavoritePerson}
          onToggleFavoriteTable={onToggleFavoriteTable}
          onToggleSavePlace={onToggleSavePlace}
          onHostAtPlace={onHostAtPlace}
          onClaimHold={claimHold}
          onDeclineHold={declineHold}
          onReloadFollowups={() => void reloadFollowups()}
          onReloadInvites={() => void reloadInvites()}
          onNotify={onNotify}
        />
        <ConfirmActionModal
          isOpen={Boolean(deleteTargetPost)}
          onClose={() => {
            setDeleteTargetPost(null);
            setDeleteModalError(null);
          }}
          onConfirm={handleConfirmDeletePost}
          title="Delete this neighbor card?"
          description={
            deleteTargetPost
              ? `Removing ${deleteTargetPost.name}'s card permanently deletes it and its private contact info, revokes shared contact access, and politely cancels any pending requests tied to this card.`
              : ''
          }
          confirmLabel="Delete card"
          busy={isDeletingPost}
          errorMessage={deleteModalError}
        />
      </>
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pt-10 md:pb-16 flex flex-col gap-gutter-lg focus:outline-none"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1 max-w-2xl">
          <p className="font-mono text-mono-sm text-light-tertiary">Activity</p>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t('activity.title')}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Manage incoming and sent meetup requests, saved seats at open tables, and your neighbor cards.
          </p>
        </div>

        <Link
          to="/settings"
          className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-md text-light-on-surface shrink-0"
        >
          <Settings className="w-4 h-4 text-light-primary" aria-hidden="true" />
          <span>{t('retention.openSettings')}</span>
        </Link>
      </div>

      {activeHoldItems.length > 0 && (
        <section aria-label="12-hour waitlist seat holds" className="flex flex-col gap-3">
          {activeHoldItems.map(({ hold, table }) => {
            const busy = holdBusyTableId === table.id;
            return (
              <div
                key={table.id}
                role="status"
                className="rounded-xl border border-[#2E7D32] bg-[#F2F7EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <Bell className="w-5 h-5 text-[#1B4D26] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-title text-title-sm text-[#172119]">
                      {t('retention.waitlistHoldTitle')}:{' '}
                      <Link to={`/tables/${table.id}`} className="underline underline-offset-4">
                        {table.placeName}
                      </Link>{' '}
                      ·{' '}
                      <span className="font-mono text-mono-sm text-[#1B4D26]">
                        {formatHoldTimeRemaining(hold.holdExpiresAtIso)}
                      </span>
                    </p>
                    <p className="font-body text-body-sm text-[#4D594F]">
                      {table.schedule} · Confirm your seat within 12 hours or pass it to the next neighbor.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (busy) return;
                      setHoldBusyTableId(table.id);
                      try {
                        await claimHold(table.id);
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
                    className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#16361D] text-white hover:bg-[#1E4727] disabled:opacity-60 font-label text-label-md cursor-pointer"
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
                        await declineHold(table.id);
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
                    className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-white hover:bg-light-surface-container-low disabled:opacity-60 font-label text-label-md text-light-on-surface cursor-pointer"
                  >
                    {t('retention.waitlistHoldPass')}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Activity sections"
        className="flex items-center gap-2 border-b border-light-outline-variant pb-3 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer font-label text-label-md ${
                isSelected
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-mono-sm px-1.5 py-0.5 rounded-full tabular-nums ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : tab.highlight
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 0: Incoming Requests */}
      {activeTab === 'incoming' && (
        <section aria-label="Incoming requests" className="flex flex-col gap-4">
          {sortedIncoming.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Inbox className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                No incoming meetup requests yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                When a neighbor responds to your neighbor card, their request will appear here for you to accept or decline.
              </p>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                {t('nav.postDetails')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {sortedIncoming.map((req) => {
                const isBusy = busyRequestId === req.id;
                return (
                  <article
                    key={req.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="font-title text-title-md text-light-on-surface truncate">
                            Request for {req.personName}
                          </h2>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {req.spot} · {req.slotLabel} ({req.neighborhood})
                          </p>
                        </div>

                        <span
                          className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                            req.status === 'accepted'
                              ? 'bg-light-surface-container-low text-light-tertiary border border-light-tertiary/30'
                              : req.status === 'declined'
                                ? 'bg-red-50 text-light-error border border-light-error/30'
                                : req.status === 'cancelled'
                                  ? 'bg-light-surface-container-low text-light-outline border border-light-outline-variant'
                                  : 'bg-light-surface-container text-light-primary border border-light-primary/30'
                          }`}
                        >
                          {req.status === 'accepted'
                            ? 'Accepted · contact shared'
                            : req.status === 'declined'
                              ? 'Declined'
                              : req.status === 'cancelled'
                                ? 'Cancelled'
                                : 'Pending your reply'}
                        </span>
                      </div>

                      <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md p-3 border border-light-outline-variant">
                        &ldquo;{req.note}&rdquo;
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                      {req.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-2 w-full justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDecision(req.id, 'declined')}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-error hover:bg-light-surface-container disabled:opacity-60 font-label text-label-md cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Decline</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDecision(req.id, 'accepted')}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 disabled:opacity-60 font-label text-label-md cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>{isBusy ? 'Saving...' : 'Accept & share contact'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                          <Link
                            to={`/people/${req.personId}`}
                            className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
                          >
                            View card
                          </Link>
                          {req.status === 'accepted' && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadCalendarIcs({
                                  id: req.id,
                                  title: `ThirdPlace meetup at ${req.spot}`,
                                  location: `${req.spot}, ${req.neighborhood}`,
                                  description: req.note,
                                  startIso: req.slotIso,
                                })
                              }
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                            >
                              <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                              <span>Add to calendar</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {req.status !== 'pending' && (
                      <MeetupChatPanel
                        request={req}
                        currentUserId={auth?.user?.id}
                        senderName={currentUserName}
                        blockedIds={blockedIds}
                        onNotify={onNotify}
                      />
                    )}

                    {req.status === 'accepted' && (
                      <MeetupFollowupCard
                        request={req}
                        followups={followups}
                        reviews={reviews}
                        currentUserId={auth?.user?.id}
                        currentUserName={currentUserName}
                        onUpdated={() => void reloadFollowups()}
                        onNotify={onNotify}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 1: Requests Sent */}
      {activeTab === 'requests' && (
        <section aria-label="Requests sent" className="flex flex-col gap-4">
          {requests.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Clock className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                No meetup requests sent yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Browse neighbors nearby, choose an open time slot, and send a friendly meetup request.
              </p>
              <Link
                to="/browse"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                Browse neighbors
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {requests.map((req) => (
                <article
                  key={req.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/people/${req.personId}`} className="flex items-center gap-3 group min-w-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                          <SafeImage
                            src={req.personAvatarUrl}
                            alt={req.personName}
                            width={88}
                            height={88}
                            fallbackInitials={req.personName.slice(0, 2).toUpperCase()}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary truncate">
                            {req.personName}
                          </h2>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {req.spot} · {req.slotLabel}
                          </p>
                        </div>
                      </Link>

                      <span
                        className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                          req.status === 'accepted'
                            ? 'bg-light-surface-container-low text-light-tertiary border border-light-tertiary/30'
                            : req.status === 'declined'
                              ? 'bg-red-50 text-light-error border border-light-error/30'
                              : req.status === 'cancelled'
                                ? 'bg-light-surface-container-low text-light-outline border border-light-outline-variant'
                                : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {req.status === 'accepted'
                          ? 'Accepted'
                          : req.status === 'declined'
                            ? 'Declined'
                            : req.status === 'cancelled'
                              ? 'Cancelled'
                              : 'Pending'}
                      </span>
                    </div>

                    <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md p-3 border border-light-outline-variant">
                      &ldquo;{req.note}&rdquo;
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status !== 'declined' && req.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadCalendarIcs({
                              id: req.id,
                              title: `Meetup with ${req.personName}`,
                              location: `${req.spot}, ${req.neighborhood}`,
                              description: req.note,
                              startIso: req.slotIso,
                            })
                          }
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                        >
                          <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                          <span>Add to calendar</span>
                        </button>
                      )}
                      {req.status === 'accepted' && (
                        <Link
                          to={`/people/${req.personId}`}
                          className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 font-label text-label-md"
                        >
                          View contact
                        </Link>
                      )}
                    </div>

                    {req.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void onCancelRequest(req.id)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Cancel request</span>
                      </button>
                    )}
                  </div>

                  {req.status !== 'pending' && (
                    <MeetupChatPanel
                      request={req}
                      currentUserId={auth?.user?.id}
                      senderName={currentUserName}
                      blockedIds={blockedIds}
                      onNotify={onNotify}
                    />
                  )}

                  {req.status === 'accepted' && (
                    <MeetupFollowupCard
                      request={req}
                      followups={followups}
                      reviews={reviews}
                      currentUserId={auth?.user?.id}
                      currentUserName={currentUserName}
                      onUpdated={() => void reloadFollowups()}
                      onNotify={onNotify}
                    />
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Tables Joined */}
      {activeTab === 'tables' && (
        <section aria-label="Tables joined" className="flex flex-col gap-4">
          {joinedTables.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Coffee className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                No open tables joined yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Save a seat at a Kenyan cafe table, forest walk, or board game evening to keep track of it here.
              </p>
              <Link
                to="/tables"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                Explore open tables
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {joinedTables.map((table) => (
                <article
                  key={table.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <p className="font-mono text-mono-sm text-light-tertiary">
                      {table.area}, {table.city} · {table.schedule}
                    </p>
                    <Link to={`/tables/${table.id}`} className="group">
                      <h2 className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary">
                        {table.placeName}
                      </h2>
                    </Link>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {table.title} · Hosted by {table.hostName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCalendarIcs({
                          id: table.id,
                          title: `${table.title} at ${table.placeName}`,
                          location: table.address,
                          description: `${table.description} Hosted by ${table.hostName}.`,
                          startIso: table.scheduleIso,
                          durationMinutes: 90,
                        })
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                    >
                      <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                      <span>Add to calendar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLeaveTable(table.id)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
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

      {/* Tab 3: My Posts */}
      {activeTab === 'posts' && (
        <section aria-label="My posts" className="flex flex-col gap-4">
          {postError && (
            <div
              role="alert"
              className="rounded-md bg-light-error-container/50 border border-light-error/40 px-4 py-3 text-light-error font-body text-body-sm"
            >
              {postError}
            </div>
          )}
          {ownPosts.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Users className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                You haven&rsquo;t posted a neighbor card yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Share when you are free for coffee, chai, walks, or board games so nearby neighbors can reach out.
              </p>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
              >
                {t('nav.postDetails')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {ownPosts.map((post) => {
                const isPaused = post.status === 'paused';
                const isBusy = busyPostId === post.id;
                const expiry = getAvailabilityExpiryState(post);
                return (
                  <article
                    key={post.id}
                    className={`bg-light-surface-container-lowest border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                      isPaused ? 'border-dashed border-light-outline' : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/people/${post.id}`}
                            className="font-title text-title-lg text-light-on-surface hover:text-light-primary"
                          >
                            {post.name}
                          </Link>
                          <p className="font-mono text-mono-sm text-light-tertiary">
                            {post.neighborhood} · {post.nextTime}
                          </p>
                        </div>
                        <span
                          className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                            isPaused
                              ? 'bg-amber-50 text-amber-900 border border-amber-300'
                              : 'bg-light-surface-container-low text-light-tertiary border border-light-tertiary/30'
                          }`}
                        >
                          {isPaused ? 'Paused' : 'Active'}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {post.cardBio}
                      </p>
                      {isPaused && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Hidden from the public directory until you resume it.
                        </p>
                      )}
                      {expiry.status !== 'active' && expiry.message && (
                        <div
                          role="status"
                          className="rounded-md bg-amber-50/90 border border-amber-300 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-amber-950"
                        >
                          <span className="font-body text-body-sm">{expiry.message}</span>
                          <Link
                            to={`/post?edit=${encodeURIComponent(post.id)}`}
                            className="font-label text-label-sm underline"
                          >
                            Refresh hours
                          </Link>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/people/${post.id}`}
                          className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
                        >
                          View card
                        </Link>
                        <Link
                          to={`/post?edit=${encodeURIComponent(post.id)}`}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Link>
                        {onTogglePauseOwnPost && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTogglePausePost(post)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container disabled:opacity-60 font-label text-label-md cursor-pointer"
                          >
                            {isPaused ? (
                              <PlayCircle className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
                            ) : (
                              <PauseCircle className="w-4 h-4 text-light-primary" aria-hidden="true" />
                            )}
                            <span>{isBusy ? 'Saving...' : isPaused ? 'Resume' : 'Pause'}</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteModalError(null);
                          setDeleteTargetPost(post);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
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
      {/* Tab 4: Invites & Referrals */}
      {activeTab === 'invites' && (
        <section aria-label="Invites and referrals" className="flex flex-col gap-5">
          <div className="rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-full bg-[#E4EFDC] text-[#1B4D26] flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    {isConnector
                      ? 'Connector badge unlocked'
                      : 'Invite friends & unlock the Connector badge'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {isConnector
                      ? `You have welcomed ${totalRedemptions} neighbors to ThirdPlace. Your Connector badge shows on your neighbor card.`
                      : `Share a personal invite link. When ${CONNECTOR_THRESHOLD} friends join with your links (${totalRedemptions}/${CONNECTOR_THRESHOLD} so far), you earn the Connector badge.`}
                  </p>
                </div>
              </div>
              <span className="font-mono text-mono-sm px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface shrink-0">
                {totalRedemptions} / {CONNECTOR_THRESHOLD} joined
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pt-2 border-t border-light-outline-variant">
              <label className="flex-1 flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Optional: invite directly to an open table
                </span>
                <select
                  value={selectedInviteTableId}
                  onChange={(e) => setSelectedInviteTableId(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface"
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
                      creatorUserId: auth?.user?.id,
                      creatorName: currentUserName,
                      tableId: selectedTbl?.id || null,
                      tableTitle: selectedTbl?.placeName || null,
                    });
                    const url = buildInviteUrl(created.code);
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                      await navigator.clipboard.writeText(url).catch(() => {});
                    }
                    await reloadInvites();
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
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-md cursor-pointer shrink-0"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{creatingInvite ? 'Creating...' : 'Create invite link'}</span>
              </button>
            </div>
          </div>

          {invites.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-8 text-center flex flex-col items-center gap-2">
              <p className="font-title text-title-md text-light-on-surface">
                No invite links created yet
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant max-w-md">
                Create a link above to invite neighbors via WhatsApp or copy-paste.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {invites.map((inv) => {
                const url = buildInviteUrl(inv.code);
                return (
                  <article
                    key={inv.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm font-semibold text-light-primary">
                          {inv.code}
                        </span>
                        <span className="font-mono text-[12px] px-2 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant tabular-nums">
                          {inv.usesCount} / {inv.maxUses} used
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface">
                        {inv.tableTitle ? `Open table: ${inv.tableTitle}` : 'Community invite'}
                      </p>
                      <p className="font-mono text-[12px] text-light-on-surface-variant truncate">
                        {url}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                              await navigator.clipboard.writeText(url).catch(() => {});
                            }
                            onNotify?.(`Copied invite link (${inv.code}).`, 'info');
                          }}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy link</span>
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            inv.tableTitle
                              ? `Join me at ${inv.tableTitle} on ThirdPlace Kenya: ${url}`
                              : `Join me on ThirdPlace Kenya to meet neighbors for coffee, walks, and open tables: ${url}`,
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 font-label text-label-sm"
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
                            await reloadInvites();
                            onNotify?.(`Invite ${inv.code} removed.`, 'info');
                          } catch (err) {
                            onNotify?.(
                              err instanceof Error ? err.message : 'Could not remove invite.',
                              'error',
                            );
                          }
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-sm cursor-pointer"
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
      {/* Tab 5: Saved Favorites */}
      {activeTab === 'saved' && (
        <section aria-label="Saved neighbors, open tables, and places" className="flex flex-col gap-6">
          {savedPeople.length === 0 && savedTables.length === 0 && savedPlaces.length === 0 ? (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
              <Heart className="w-9 h-9 text-light-outline" aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">
                Nothing saved yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Tap the heart icon on any neighbor card or open table to keep a shortlist here.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link
                  to="/browse"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
                >
                  Browse neighbors
                </Link>
                <Link
                  to="/tables"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors font-label text-label-lg"
                >
                  Explore open tables
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {savedPeople.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Saved neighbors ({savedPeople.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                    {savedPeople.map((person) => (
                      <article
                        key={person.id}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex items-center justify-between gap-3"
                      >
                        <Link to={`/people/${person.id}`} className="flex items-center gap-3 min-w-0 group">
                          <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                            <SafeImage
                              src={person.avatarUrl}
                              alt={person.name}
                              width={88}
                              height={88}
                              fallbackInitials={person.initials || person.name.slice(0, 2).toUpperCase()}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-light-on-surface group-hover:text-light-primary truncate">
                              {person.name}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                              {person.neighborhood} · {person.nextTime}
                            </p>
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => onToggleFavoritePerson(person.id)}
                          aria-label={`Remove ${person.name} from saved`}
                          className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm cursor-pointer shrink-0"
                        >
                          <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {savedTables.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Saved open tables ({savedTables.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                    {savedTables.map((table) => (
                      <article
                        key={table.id}
                        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 flex items-center justify-between gap-3"
                      >
                        <Link to={`/tables/${table.id}`} className="min-w-0 group">
                          <p className="font-mono text-mono-sm text-light-tertiary truncate">
                            {table.area}, {table.city} · {table.schedule}
                          </p>
                          <p className="font-title text-title-md text-light-on-surface group-hover:text-light-primary truncate">
                            {table.placeName}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                            {table.title}
                          </p>
                        </Link>
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteTable(table.id)}
                          aria-label={`Remove ${table.placeName} from saved`}
                          className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm cursor-pointer shrink-0"
                        >
                          <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {savedPlaces.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {t('places.savedPlacesTitle')} ({savedPlaces.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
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
                          className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-xl p-4 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-label text-label-sm text-light-primary">
                                {saved.category}
                              </span>
                              <span className="font-body text-[12px] text-light-outline">
                                {saved.attribution}
                              </span>
                            </div>
                            <p className="font-title text-title-md text-light-on-surface mt-0.5">
                              {saved.name}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                              <span>
                                {saved.area}, {saved.city}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/60">
                            <div className="flex flex-wrap items-center gap-2">
                              {onHostAtPlace && (
                                <button
                                  type="button"
                                  onClick={() => onHostAtPlace(asPlaceResult)}
                                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                                >
                                  <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{t('places.hostHere')}</span>
                                </button>
                              )}
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary font-label text-label-sm"
                              >
                                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t('places.directions')}</span>
                              </a>
                            </div>

                            {onToggleSavePlace && (
                              <button
                                type="button"
                                onClick={() => onToggleSavePlace(asPlaceResult)}
                                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant font-label text-label-sm cursor-pointer"
                              >
                                <Bookmark className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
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
      <ConfirmActionModal
        isOpen={Boolean(deleteTargetPost)}
        onClose={() => {
          setDeleteTargetPost(null);
          setDeleteModalError(null);
        }}
        onConfirm={handleConfirmDeletePost}
        title="Delete this neighbor card?"
        description={
          deleteTargetPost
            ? `Removing ${deleteTargetPost.name}'s card permanently deletes it and its private contact info, revokes shared contact access, and politely cancels any pending requests tied to this card.`
            : ''
        }
        confirmLabel="Delete card"
        busy={isDeletingPost}
        errorMessage={deleteModalError}
      />
    </main>
  );
};
