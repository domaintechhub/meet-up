import React, { useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../contexts/AuthContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { useFollowupData } from '../hooks/useFollowupData';
import { useMyInvites } from '../hooks/useInvites';
import { useRetentionData } from '../hooks/useRetention';
import type { PlaceResult } from '../lib/placesSearch/types';
import { MeetupRequest, SavedPlaceRecord } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { DesktopActivityView } from './messages/DesktopActivityView';
import { MobileMessagesView } from './messages/MobileMessagesView';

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
  const currentUserName =
    (typeof auth?.user?.user_metadata?.full_name === 'string' &&
      auth.user.user_metadata.full_name) ||
    auth?.user?.email?.split('@')[0] ||
    undefined;

  const [deleteTargetPost, setDeleteTargetPost] = useState<Neighbor | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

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
      setDeleteModalError(
        err instanceof Error ? err.message : 'Could not remove your neighbor card.',
      );
    } finally {
      setIsDeletingPost(false);
    }
  };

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

  const sharedProps = {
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
    currentUserId: auth?.user?.id,
    currentUserName,
    onCancelRequest,
    onRespondRequest,
    onLeaveTable,
    onTogglePauseOwnPost,
    onRequestDeletePost: (post: Neighbor) => {
      setDeleteModalError(null);
      setDeleteTargetPost(post);
    },
    onToggleFavoritePerson,
    onToggleFavoriteTable,
    onToggleSavePlace,
    onHostAtPlace,
    onClaimHold: claimHold,
    onDeclineHold: declineHold,
    onReloadFollowups: () => void reloadFollowups(),
    onReloadInvites: () => void reloadInvites(),
    onNotify,
  };

  return (
    <>
      {isMobile ? (
        <MobileMessagesView {...sharedProps} />
      ) : (
        <DesktopActivityView {...sharedProps} />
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
    </>
  );
};
