import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  BellPlus,
  BellRing,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Heart,
  LocateFixed,
  X,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { useFollowupData } from '../hooks/useFollowupData';
import type { GeolocationStatus } from '../hooks/useGeolocation';
import { useRetentionData } from '../hooks/useRetention';
import { computeStatusBadge, formatRelativeSlot, isSameLocalDay, isTableEnded } from '../lib/dates';
import { computeTrustSummary } from '../lib/followupService';
import { buildInviteUrl, createInvite } from '../lib/invitesService';
import {
  computeNeighborDistanceKm,
  formatDistanceKm,
  getPlaceCoords,
  haversineKm,
} from '../lib/geo';
import { formatKesFee } from '../lib/i18n';
import { downloadCalendarIcs } from '../lib/ics';
import { formatHoldTimeRemaining, isFollowingTarget } from '../lib/retentionService';
import {
  aiIllustrationAlt,
  formatContactMethodDetail,
  formatDomainLabel,
  formatFamilyEnvDetail,
  formatKidsAllowedDetail,
  formatPriceTierLabel,
  formatSafeEnvDetail,
  getHonestPlaceDescription,
  getHonestVenueAlt,
  isOsmSuggestedPlace,
  sanitizeExternalUrl,
  stripNominatimDisplayName,
} from '../lib/placeInfo';
import { dedupeTableCardsForDisplay, getPlaceGalleryImages } from '../lib/tableImages';
import type { Coordinates } from '../types';
import { MeetSafelyCard } from './MeetSafelyCard';
import { Modal } from './Modal';
import { SafeImage } from './SafeImage';
import { ShareButton } from './ShareButton';
import { TrustAndReviewsSection } from './TrustAndReviewsSection';

interface TableDetailPageProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoriteTableIds: string[];
  neighbors: Neighbor[];
  userCoords?: Coordinates | null;
  geoStatus?: GeolocationStatus;
  onRequestLocation?: () => void;
  onToggleJoinTable: (tableId: string) => void;
  onToggleWaitlistTable: (tableId: string) => void;
  onToggleFavoriteTable: (tableId: string) => void;
  onNotify: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

interface LiveNearbyNeighbor {
  person: Neighbor;
  distanceKm: number;
  distanceLabel: string;
  liveStatusLabel: string;
  liveFreeToday: boolean;
  liveNextTime: string;
}

interface LiveNearbyTable {
  table: OpenTable;
  distanceKm: number;
  distanceLabel: string;
  goingCount: number;
  spotsLeft: number;
}

export const TableDetailPage: React.FC<TableDetailPageProps> = ({
  tables,
  joinedTableIds,
  waitlistTableIds,
  favoriteTableIds,
  neighbors,
  userCoords = null,
  geoStatus = 'idle',
  onRequestLocation,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onNotify,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale } = usePreferences();
  const t = useT();
  const auth = useOptionalAuth();
  const { followups, reviews } = useFollowupData();
  const {
    follows,
    waitlistHolds,
    toggleFollowTarget,
    claimHold,
    declineHold,
  } = useRetentionData(auth?.user?.id);

  const [galleryIdx, setGalleryIdx] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [invitingFriend, setInvitingFriend] = useState(false);
  const [tableInviteUrl, setTableInviteUrl] = useState<string | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [holdBusy, setHoldBusy] = useState(false);

  const requestedId = id ?? '';
  const place = useMemo(
    () =>
      tables.find(
        (item) =>
          item.id === requestedId ||
          item.id === `seed-${requestedId}` ||
          item.id === requestedId.replace(/^seed-/, ''),
      ),
    [tables, requestedId],
  );
  const isFollowingHost = place ? isFollowingTarget(follows, 'host', place.hostName) : false;
  const activeHold = place ? waitlistHolds.find((h) => h.tableId === place.id) ?? null : null;
  const trustSummary = useMemo(
    () =>
      place
        ? computeTrustSummary('table', place.id, reviews, followups)
        : { metCount: 0, reviewCount: 0, avgRating: null },
    [place, reviews, followups],
  );
  const tableReviews = useMemo(
    () =>
      place
        ? reviews.filter((r) => !r.isHidden && r.targetType === 'table' && r.targetId === place.id)
        : [],
    [place, reviews],
  );

  useEffect(() => {
    setGalleryIdx(0);
    setGalleryOpen(false);
    setTableInviteUrl(null);
  }, [place?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const galleryImages = useMemo(() => {
    if (!place) return [];
    return getPlaceGalleryImages(place, 4);
  }, [place]);

  // Strictly at most two pictures shown on the page itself
  const visibleImages = useMemo(() => galleryImages.slice(0, 2), [galleryImages]);

  const placeCoords = useMemo(() => {
    if (!place) return null;
    return getPlaceCoords(place.city, place.area, place.coords);
  }, [place]);

  const referenceCoords = userCoords || placeCoords;

  const nearbyNeighbors = useMemo<LiveNearbyNeighbor[]>(() => {
    if (!place || !referenceCoords) return [];
    const cityLower = place.city.toLowerCase();
    const areaLower = place.area.toLowerCase();

    return neighbors
      .filter((n) => n.status === 'active')
      .map((person) => {
        const distKm = computeNeighborDistanceKm(person.neighborhood, person.coords, referenceCoords);
        const liveFreeToday = person.nextTimeIso
          ? isSameLocalDay(person.nextTimeIso)
          : person.freeToday;
        const liveStatusLabel = person.nextTimeIso
          ? computeStatusBadge(person.nextTimeIso)
          : person.statusLabel;
        const liveNextTime = person.nextTimeIso
          ? formatRelativeSlot(person.nextTimeIso, person.nextTime)
          : person.nextTime;

        return {
          person,
          distanceKm: distKm,
          distanceLabel: formatDistanceKm(distKm, person.neighborhood),
          liveStatusLabel,
          liveFreeToday,
          liveNextTime,
        };
      })
      .filter(({ person, distanceKm }) => {
        const nbLower = person.neighborhood.toLowerCase();
        return (
          distanceKm <= 35 ||
          nbLower.includes(areaLower) ||
          nbLower.includes(cityLower) ||
          person.name === place.hostName
        );
      })
      .sort((a, b) => {
        if (a.person.name === place.hostName && b.person.name !== place.hostName) return -1;
        if (b.person.name === place.hostName && a.person.name !== place.hostName) return 1;
        if (a.liveFreeToday !== b.liveFreeToday) return a.liveFreeToday ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      })
      .slice(0, 4);
  }, [place, neighbors, referenceCoords, nowTick]);

  const nearbyTables = useMemo<LiveNearbyTable[]>(() => {
    if (!place || !referenceCoords) return [];
    const candidates = tables
      .filter((item) => item.id !== place.id && item.status !== 'cancelled')
      .map((table) => {
        const targetCoords = getPlaceCoords(table.city, table.area, table.coords);
        const distanceKm = haversineKm(referenceCoords, targetCoords);
        return { table, distanceKm };
      })
      .filter(
        ({ table, distanceKm }) =>
          distanceKm <= 35 ||
          table.city.toLowerCase() === place.city.toLowerCase() ||
          table.area.toLowerCase() === place.area.toLowerCase(),
      )
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);

    const dedupedTables = dedupeTableCardsForDisplay(candidates.map((c) => c.table));

    return candidates.map((item, idx) => {
      const table = dedupedTables[idx] || item.table;
      const joinedByMe = joinedTableIds.includes(table.id);
      const goingCount = table.goingNum + (joinedByMe ? 1 : 0);
      const cap = table.capacity ?? 10;
      return {
        table,
        distanceKm: item.distanceKm,
        distanceLabel: formatDistanceKm(item.distanceKm, table.city),
        goingCount,
        spotsLeft: Math.max(0, cap - goingCount),
      };
    });
  }, [tables, place, referenceCoords, joinedTableIds]);

  if (!place) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1160px] mx-auto px-4 md:px-8 py-14 flex flex-col items-center justify-center text-center gap-4 focus:outline-none"
      >
        <Compass className="w-10 h-10 text-light-outline" aria-hidden="true" />
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          We couldn&rsquo;t find that open table
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          This hangout spot may have wrapped up or the link may be out of date.
        </p>
        <Link
          to="/tables"
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to all open tables</span>
        </Link>
      </main>
    );
  }

  const isJoined = joinedTableIds.includes(place.id);
  const isWaitlisted = waitlistTableIds.includes(place.id);
  const isFavorite = favoriteTableIds.includes(place.id);
  const isSuggestedPlace = isOsmSuggestedPlace(place);
  const isEnded = !isSuggestedPlace && isTableEnded(place);
  const displayGoing = place.goingNum;
  const capacity = place.capacity ?? 10;
  const spotsLeft = Math.max(0, capacity - displayGoing);
  const isFull = !isSuggestedPlace && spotsLeft === 0 && !isJoined;
  const priceTierLabel = formatPriceTierLabel(place.priceTier);
  const officialUrl = sanitizeExternalUrl(place.contactDetail);
  const cleanArea = stripNominatimDisplayName(place.area, place.placeName) || place.area;
  const cleanAddress =
    stripNominatimDisplayName(place.address, place.placeName) ||
    [cleanArea, place.city].filter(Boolean).join(', ');
  const activeModalImage = galleryImages[galleryIdx] || place.imageUrl || '';

  const openGalleryAt = (index: number) => {
    setGalleryIdx(index);
    setGalleryOpen(true);
  };

  const handleCycleModalImage = () => {
    if (galleryImages.length <= 1) return;
    setGalleryIdx((prev) => (prev + 1) % galleryImages.length);
  };

  const statusLine = isSuggestedPlace
    ? 'Suggested public place · not a hosted event'
    : isEnded
      ? place.status === 'cancelled'
        ? 'Event cancelled'
        : 'Event ended'
      : isFull
        ? `Full (${displayGoing}/${capacity})`
        : `${displayGoing} going · ${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`;

  const entryDisplay =
    isSuggestedPlace && (!place.entryFeeKes || place.entryFeeKes <= 0)
      ? 'Confirm admission and menu prices onsite'
      : `${formatKesFee(place.entryFeeKes, locale)}${priceTierLabel ? ` · ${priceTierLabel}` : ''}`;

  const summaryText = getHonestPlaceDescription(place, place.whyVisit);
  const expectBody = isSuggestedPlace
    ? getHonestPlaceDescription(place)
    : `${place.description} Hosted by ${place.hostName}.`;

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 w-full bg-light-surface focus:outline-none">
      <div className="max-w-[1160px] mx-auto px-4 md:px-8 pt-6 pb-16 sm:pt-8 sm:pb-20">
        {/* Quiet Back Link */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/tables')}
            className="min-h-[40px] inline-flex items-center gap-1.5 font-label text-[13px] font-medium text-light-on-surface-variant hover:text-light-on-surface transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Back to open tables</span>
          </button>

          <p className="font-body text-[13px] text-light-on-surface-variant">
            <span>{place.category}</span>
            <span aria-hidden="true" className="mx-2 text-light-outline">
              ·
            </span>
            <span>{place.city}, Kenya</span>
          </p>
        </div>

        {/* Waitlist Hold Alert (only when user has an active seat hold) */}
        {activeHold && !isJoined && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-[#2E7D32]/40 bg-[#F2F7EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-title text-[15px] font-semibold text-[#172119]">
                {t('retention.waitlistHoldTitle')} ·{' '}
                <span className="font-mono text-[13px] text-[#1B4D26] tabular-nums">
                  {formatHoldTimeRemaining(activeHold.holdExpiresAtIso, nowTick)}
                </span>
              </p>
              <p className="font-body text-[13.5px] text-[#4D594F] mt-0.5">
                A seat opened up at {place.placeName}. Confirm within 12 hours or pass it to the next neighbor.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={holdBusy}
                onClick={async () => {
                  if (holdBusy) return;
                  setHoldBusy(true);
                  try {
                    await claimHold(place.id);
                    onNotify(`Seat claimed at ${place.placeName}!`, 'success');
                  } catch (err) {
                    onNotify(
                      err instanceof Error ? err.message : 'Could not claim your waitlist seat.',
                      'error',
                    );
                  } finally {
                    setHoldBusy(false);
                  }
                }}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#16361D] text-white hover:bg-[#1E4727] disabled:opacity-60 font-label text-[13px] font-medium whitespace-nowrap cursor-pointer"
              >
                {t('retention.waitlistHoldClaim')}
              </button>
              <button
                type="button"
                disabled={holdBusy}
                onClick={async () => {
                  if (holdBusy) return;
                  setHoldBusy(true);
                  try {
                    await declineHold(place.id);
                    onNotify(`Passed your seat hold at ${place.placeName} to the waitlist.`, 'info');
                  } catch (err) {
                    onNotify(
                      err instanceof Error ? err.message : 'Could not release your seat hold.',
                      'error',
                    );
                  } finally {
                    setHoldBusy(false);
                  }
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-light-outline-variant bg-white hover:bg-light-surface-container-low disabled:opacity-60 font-label text-[13px] font-medium text-light-on-surface whitespace-nowrap cursor-pointer"
              >
                {t('retention.waitlistHoldPass')}
              </button>
            </div>
          </div>
        )}

        {/* Unified Header + Two Pictures Max */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pb-8 border-b border-light-outline-variant/80">
          <div className="lg:col-span-6 flex flex-col items-start gap-4">
            <div className="flex flex-col gap-2">
              <p className="font-body text-[13px] font-medium text-[#1B4D26] tabular-nums">
                {statusLine}
                {!isSuggestedPlace && (
                  <>
                    <span aria-hidden="true" className="mx-2 text-light-outline">
                      ·
                    </span>
                    <span className="text-light-on-surface-variant">{place.schedule}</span>
                  </>
                )}
              </p>

              <h1 className="font-headline text-[clamp(2.1rem,4vw,3.15rem)] leading-[1.08] font-medium text-light-on-surface tracking-tight text-balance">
                {place.placeName}
              </h1>

              {!isSuggestedPlace && (
                <p className="font-body text-[15px] font-medium text-light-on-surface">
                  {place.title}
                </p>
              )}
            </div>

            <p className="font-body text-[15.5px] leading-[1.6] text-light-on-surface-variant max-w-[54ch] text-pretty">
              {summaryText}
            </p>

            {/* Single Primary Action Row */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {isSuggestedPlace ? (
                <button
                  type="button"
                  aria-pressed={isFavorite}
                  onClick={() => onToggleFavoriteTable(place.id)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-label text-[14px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isFavorite
                      ? 'bg-[#E4EFDC] text-[#1B4D26] border border-[#2E7D32]'
                      : 'bg-[#16361D] hover:bg-[#1E4727] text-white'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 shrink-0 ${isFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isFavorite ? 'Place saved' : 'Save place'}</span>
                </button>
              ) : place.isOwnTable ? (
                <span className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E4EFDC] text-[#1B4D26] border border-[#C6DAB6] font-label text-[14px] font-semibold whitespace-nowrap">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>You&apos;re hosting</span>
                </span>
              ) : isEnded ? (
                <Link
                  to="/tables"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#16361D] hover:bg-[#1E4727] text-white font-label text-[14px] font-semibold whitespace-nowrap transition-colors"
                >
                  <span>Browse upcoming tables</span>
                </Link>
              ) : isFull ? (
                <button
                  type="button"
                  onClick={() => onToggleWaitlistTable(place.id)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-label text-[14px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isWaitlisted
                      ? 'bg-[#E4EFDC] text-[#1B4D26] border border-[#2E7D32]'
                      : 'bg-[#16361D] hover:bg-[#1E4727] text-white'
                  }`}
                >
                  <span>{isWaitlisted ? 'On waitlist' : 'Join waitlist'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleJoinTable(place.id)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-label text-[14px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isJoined
                      ? 'bg-[#E4EFDC] text-[#1B4D26] border border-[#2E7D32]'
                      : 'bg-[#16361D] hover:bg-[#1E4727] text-white'
                  }`}
                >
                  {isJoined ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Armchair className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isJoined ? 'Seat saved' : 'Save my seat'}</span>
                </button>
              )}

              {!isSuggestedPlace && (
                <button
                  type="button"
                  aria-pressed={isFavorite}
                  onClick={() => onToggleFavoriteTable(place.id)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border font-label text-[14px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isFavorite
                      ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                  <span>{isFavorite ? 'Saved' : 'Save'}</span>
                </button>
              )}

              <ShareButton
                variant="pill"
                align="left"
                title={
                  isSuggestedPlace
                    ? `${place.placeName} · ThirdPlace Kenya`
                    : `${place.title} at ${place.placeName} · ThirdPlace Kenya`
                }
                text={
                  isSuggestedPlace
                    ? `Check out ${place.placeName} (${cleanArea}, ${place.city}) · suggested public place on ThirdPlace Kenya.`
                    : `Join "${place.title}" at ${place.placeName} (${cleanArea}, ${place.city}) · ${place.schedule}.`
                }
                onNotify={(msg) => onNotify(msg, 'info')}
              />

              {!isSuggestedPlace && (
                <button
                  type="button"
                  aria-pressed={isFollowingHost}
                  disabled={followBusy}
                  onClick={async () => {
                    if (followBusy) return;
                    setFollowBusy(true);
                    try {
                      const res = await toggleFollowTarget('host', place.hostName);
                      onNotify(
                        res.following
                          ? `Following ${place.hostName} for upcoming tables.`
                          : `Unfollowed ${place.hostName}.`,
                        res.following ? 'success' : 'info',
                      );
                    } catch (err) {
                      onNotify(
                        err instanceof Error ? err.message : 'Could not update follow status.',
                        'error',
                      );
                    } finally {
                      setFollowBusy(false);
                    }
                  }}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border font-label text-[14px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
                    isFollowingHost
                      ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {isFollowingHost ? (
                    <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <BellPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {isFollowingHost ? t('retention.followingHost') : t('retention.followHost')}
                  </span>
                </button>
              )}

              {isJoined && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCalendarIcs({
                        id: place.id,
                        title: `${place.title} at ${place.placeName}`,
                        location: cleanAddress,
                        description: isSuggestedPlace
                          ? getHonestPlaceDescription(place)
                          : `${place.description} Hosted by ${place.hostName}.`,
                        startIso: place.scheduleIso,
                        durationMinutes: 90,
                      })
                    }
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-[14px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="w-4 h-4 text-[#2E7D32] shrink-0" aria-hidden="true" />
                    <span>Add to calendar</span>
                  </button>

                  <button
                    type="button"
                    disabled={invitingFriend}
                    onClick={async () => {
                      if (invitingFriend) return;
                      setInvitingFriend(true);
                      try {
                        const creatorName =
                          (typeof auth?.user?.user_metadata?.full_name === 'string' &&
                            auth.user.user_metadata.full_name) ||
                          auth?.user?.email?.split('@')[0] ||
                          'A ThirdPlace neighbor';
                        const created = await createInvite({
                          creatorUserId: auth?.user?.id,
                          creatorName,
                          tableId: place.id,
                          tableTitle: place.placeName,
                        });
                        const url = buildInviteUrl(created.code);
                        setTableInviteUrl(url);
                        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                          await navigator.clipboard.writeText(url).catch(() => {});
                        }
                        onNotify(
                          `Invite link copied! Share it so friends can join you at ${place.placeName}.`,
                          'success',
                        );
                      } catch (err) {
                        onNotify(
                          err instanceof Error ? err.message : 'Could not create invite link.',
                          'error',
                        );
                      } finally {
                        setInvitingFriend(false);
                      }
                    }}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C6DAB6] bg-[#F2F7EE] hover:bg-[#E4EFDC] text-[#1B4D26] font-label text-[14px] font-medium whitespace-nowrap disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <span>{invitingFriend ? 'Creating invite...' : 'Invite a friend'}</span>
                  </button>
                </>
              )}
            </div>

            {isJoined && tableInviteUrl && (
              <div className="w-full rounded-lg bg-[#F2F7EE] border border-[#C6DAB6] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[12px] text-[#1B4D26] truncate max-w-full">
                  {tableInviteUrl}
                </span>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Come join me at ${place.placeName} (${place.schedule}) on ThirdPlace Kenya: ${tableInviteUrl}`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-label text-[12px] font-semibold text-[#1B4D26] underline underline-offset-4 shrink-0"
                >
                  Share on WhatsApp
                </a>
              </div>
            )}
          </div>

          {/* Media: Strictly at most 2 pictures */}
          <div className="lg:col-span-6 flex flex-col gap-2">
            {visibleImages.length >= 2 ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                <button
                  type="button"
                  onClick={() => openGalleryAt(0)}
                  aria-label={`Open illustration 1 for ${place.placeName}`}
                  className="sm:col-span-7 relative aspect-[4/3] sm:aspect-auto sm:min-h-[290px] w-full overflow-hidden rounded-xl border border-light-outline-variant/80 bg-light-surface-container-low group cursor-pointer"
                >
                  <SafeImage
                    src={visibleImages[0]}
                    alt={getHonestVenueAlt(place)}
                    width={960}
                    height={720}
                    eager
                    fallbackLabel={place.placeName}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => openGalleryAt(1)}
                  aria-label={`Open illustration 2 for ${place.placeName}`}
                  className="sm:col-span-5 relative aspect-[4/3] sm:aspect-auto sm:min-h-[290px] w-full overflow-hidden rounded-xl border border-light-outline-variant/80 bg-light-surface-container-low group cursor-pointer"
                >
                  <SafeImage
                    src={visibleImages[1]}
                    alt={aiIllustrationAlt(`second scene for ${place.placeName}`)}
                    width={640}
                    height={720}
                    eager
                    fallbackLabel={place.placeName}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openGalleryAt(0)}
                aria-label={`Open illustration for ${place.placeName}`}
                className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-light-outline-variant/80 bg-light-surface-container-low group cursor-pointer"
              >
                <SafeImage
                  src={visibleImages[0] || ''}
                  alt={getHonestVenueAlt(place)}
                  width={1200}
                  height={750}
                  eager
                  fallbackLabel={place.placeName}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </button>
            )}

            <div className="flex items-center justify-between gap-3">
              <p className="font-body text-[12px] text-light-on-surface-variant">
                AI-generated illustrations, not photographs of {place.placeName}.
              </p>
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  onClick={() => openGalleryAt(0)}
                  className="font-label text-[12px] font-medium text-[#1B4D26] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View all ({galleryImages.length})
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Single Horizontal Key Facts Strip (replaces duplicate summary bar & At a glance sidebar) */}
        <section
          aria-label="Key place facts"
          className="py-6 border-b border-light-outline-variant/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          <div>
            <p className="font-label text-[12px] text-light-on-surface-variant">Location</p>
            <p className="font-body text-[14.5px] font-medium text-light-on-surface mt-1">
              {cleanAddress}
            </p>
          </div>
          <div>
            <p className="font-label text-[12px] text-light-on-surface-variant">Best time to go</p>
            <p className="font-body text-[14.5px] font-medium text-light-on-surface mt-1">
              {place.bestTime}
            </p>
          </div>
          <div>
            <p className="font-label text-[12px] text-light-on-surface-variant">Entry &amp; pricing</p>
            <p className="font-body text-[14.5px] font-medium text-light-on-surface mt-1">
              {entryDisplay}
            </p>
          </div>
          <div>
            <p className="font-label text-[12px] text-light-on-surface-variant">
              {isSuggestedPlace ? 'Listing source' : 'Host'}
            </p>
            <p className="font-body text-[14.5px] font-medium text-light-on-surface mt-1">
              {isSuggestedPlace ? 'OpenStreetMap (not a hosted event)' : place.hostName}
            </p>
          </div>
        </section>

        {/* Single-Page Two-Column Details (Zero extra tabs, zero extra venue images) */}
        <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Primary Column */}
          <div className="lg:col-span-7 flex flex-col gap-9">
            <section aria-labelledby="expect-heading" className="flex flex-col gap-3">
              <h2
                id="expect-heading"
                className="font-headline text-[22px] leading-[1.25] font-medium text-light-on-surface"
              >
                What to expect
              </h2>
              <p className="font-body text-[15px] leading-[1.65] text-light-on-surface-variant text-pretty">
                {expectBody}
              </p>
              {place.highlights.length > 0 && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-1 font-body text-[14px] text-light-on-surface">
                  {place.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-start gap-2">
                      <Check
                        className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!isSuggestedPlace && (
                <p className="font-body text-[12.5px] text-light-on-surface-variant pt-1">
                  Entry fee means venue admission. Food, drinks, parking, and transport are separate. Confirm current charges with the venue.
                </p>
              )}
            </section>

            <section
              aria-labelledby="vibe-heading"
              className="pt-7 border-t border-light-outline-variant/80 flex flex-col gap-3"
            >
              <h2
                id="vibe-heading"
                className="font-headline text-[22px] leading-[1.25] font-medium text-light-on-surface"
              >
                Meetups, friendly &amp; couples
              </h2>
              <dl className="divide-y divide-light-outline-variant/60 font-body text-[14.5px]">
                <div className="py-3 first:pt-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt className="text-light-on-surface-variant">Meetups welcome</dt>
                  <dd className="text-light-on-surface font-medium sm:text-right">
                    {formatKidsAllowedDetail(place.kidsAllowed)}
                  </dd>
                </div>
                <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt className="text-light-on-surface-variant">Friendly &amp; couples setting</dt>
                  <dd className="text-light-on-surface font-medium sm:text-right">
                    {formatFamilyEnvDetail(place.familyFriendly)}
                  </dd>
                </div>
                <div className="py-3 last:pb-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt className="text-light-on-surface-variant">Safety &amp; rules</dt>
                  <dd className="text-light-on-surface font-medium sm:text-right">
                    {formatSafeEnvDetail(place.safeEnvironment)}
                  </dd>
                </div>
              </dl>
              <p className="font-body text-[12.5px] text-light-on-surface-variant">
                {place.kidsVerifyNote ||
                  'Details are community-compiled. Confirm seating, atmosphere, or opening conditions before travelling.'}
              </p>
            </section>

            <section
              aria-labelledby="contact-heading"
              className="pt-7 border-t border-light-outline-variant/80 flex flex-col gap-3"
            >
              <h2
                id="contact-heading"
                className="font-headline text-[22px] leading-[1.25] font-medium text-light-on-surface"
              >
                Contact &amp; verification
              </h2>
              <dl className="divide-y divide-light-outline-variant/60 font-body text-[14.5px]">
                <div className="py-3 first:pt-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt className="text-light-on-surface-variant">Contact method</dt>
                  <dd className="text-light-on-surface font-medium sm:text-right">
                    {formatContactMethodDetail(place.contactMethod)}
                  </dd>
                </div>
                <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <dt className="text-light-on-surface-variant">Official link</dt>
                  <dd className="sm:text-right">
                    {officialUrl ? (
                      <a
                        href={officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-medium text-[#1B4D26] hover:underline underline-offset-4"
                      >
                        <span>{formatDomainLabel(officialUrl)}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    ) : place.contactMethod === 'Website + Phone' ||
                      place.contactMethod === 'Email + Website + Phone' ? (
                      <span className="text-light-on-surface-variant">
                        Website &amp; phone channel (confirm locally)
                      </span>
                    ) : (
                      <span className="text-light-on-surface-variant">
                        No official website listed yet
                      </span>
                    )}
                  </dd>
                </div>
                {priceTierLabel && (
                  <div className="py-3 last:pb-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-light-on-surface-variant">Budget tier</dt>
                    <dd className="text-light-on-surface font-medium sm:text-right">
                      {priceTierLabel}
                    </dd>
                  </div>
                )}
              </dl>
              <p className="font-body text-[12.5px] text-light-on-surface-variant">
                {place.contactVerifyNote ||
                  'Not independently verified. Check the official website or confirm locally before travelling.'}
              </p>
            </section>

            <MeetSafelyCard compact />
          </div>

          {/* Secondary Text-Led Nearby Column (Zero extra venue photos) */}
          <aside className="lg:col-span-5 flex flex-col gap-8">
            <section aria-labelledby="nearby-neighbors-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="nearby-neighbors-heading"
                  className="font-headline text-[20px] leading-[1.25] font-medium text-light-on-surface"
                >
                  Neighbors nearby
                </h2>
                {onRequestLocation && (
                  <button
                    type="button"
                    onClick={onRequestLocation}
                    disabled={geoStatus === 'loading'}
                    className="min-h-[36px] inline-flex items-center gap-1.5 font-label text-[12.5px] font-medium text-[#1B4D26] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {geoStatus === 'loading'
                        ? 'Locating...'
                        : userCoords
                          ? 'Update GPS'
                          : 'Use my location'}
                    </span>
                  </button>
                )}
              </div>

              {nearbyNeighbors.length > 0 ? (
                <ul className="divide-y divide-light-outline-variant/60 border-y border-light-outline-variant/60">
                  {nearbyNeighbors.map(({ person, distanceLabel, liveFreeToday, liveStatusLabel }) => {
                    const initials =
                      person.initials ||
                      person.name
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase();
                    return (
                      <li key={person.id}>
                        <Link
                          to={`/people/${person.id}`}
                          className="py-3 flex items-center justify-between gap-3 group hover:bg-light-surface-container-low/60 -mx-2 px-2 rounded-lg transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-9 h-9 rounded-full bg-[#E4EFDC] text-[#1B4D26] font-label text-[12px] font-semibold flex items-center justify-center shrink-0"
                            >
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <p className="font-body text-[14.5px] font-medium text-light-on-surface truncate group-hover:text-[#1B4D26]">
                                {person.name}
                              </p>
                              <p className="font-body text-[12.5px] text-light-on-surface-variant truncate tabular-nums">
                                {person.neighborhood} · {distanceLabel}
                                {liveFreeToday ? ` · ${liveStatusLabel}` : ''}
                              </p>
                            </div>
                          </div>
                          <ArrowRight
                            className="w-4 h-4 text-light-outline group-hover:text-[#1B4D26] shrink-0"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  No neighbor profiles within 35 km yet.{' '}
                  <Link
                    to="/browse"
                    className="text-[#1B4D26] font-medium underline underline-offset-4"
                  >
                    Browse all neighbors
                  </Link>
                  .
                </p>
              )}
            </section>

            {nearbyTables.length > 0 && (
              <section aria-labelledby="nearby-tables-heading" className="flex flex-col gap-3">
                <h2
                  id="nearby-tables-heading"
                  className="font-headline text-[20px] leading-[1.25] font-medium text-light-on-surface"
                >
                  More places nearby
                </h2>
                <ul className="divide-y divide-light-outline-variant/60 border-y border-light-outline-variant/60">
                  {nearbyTables.map(({ table: other, distanceLabel, goingCount, spotsLeft: otherSpots }) => (
                    <li key={other.id}>
                      <Link
                        to={`/tables/${other.id}`}
                        className="py-3 flex items-center justify-between gap-3 group hover:bg-light-surface-container-low/60 -mx-2 px-2 rounded-lg transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-body text-[14.5px] font-medium text-light-on-surface truncate group-hover:text-[#1B4D26]">
                            {other.placeName}
                          </p>
                          <p className="font-body text-[12.5px] text-light-on-surface-variant truncate tabular-nums">
                            {other.area} · {distanceLabel} ·{' '}
                            {isOsmSuggestedPlace(other)
                              ? 'Suggested public place'
                              : `${goingCount} going · ${otherSpots} left`}
                          </p>
                        </div>
                        <ChevronRight
                          className="w-4 h-4 text-light-outline group-hover:text-[#1B4D26] shrink-0"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <Link
              to={`/tables?city=${encodeURIComponent(place.city)}`}
              className="min-h-[44px] inline-flex items-center justify-between gap-2 px-4 py-2.5 rounded-lg border border-light-outline-variant hover:border-[#2E7D32] text-light-on-surface hover:text-[#1B4D26] font-label text-[14px] font-medium transition-colors"
            >
              <span>Explore more in {place.city}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </aside>
        </div>

        {/* Community Reviews & Notes */}
        <div className="mt-10 pt-8 border-t border-light-outline-variant/80">
          <TrustAndReviewsSection
            targetLabel={place.placeName}
            summary={trustSummary}
            reviews={tableReviews}
            onNotify={onNotify}
          />
        </div>
      </div>

      {/* Illustration Gallery Modal (opened on demand by clicking either picture) */}
      <Modal
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        titleId="table-gallery-title"
        maxWidthClass="max-w-3xl"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <h2 id="table-gallery-title" className="font-headline text-headline-sm text-light-on-surface">
            {place.placeName} · Illustrations
          </h2>
          <button
            type="button"
            onClick={() => setGalleryOpen(false)}
            aria-label="Close illustration gallery"
            className="w-10 h-10 rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <p className="pt-3 font-body text-body-sm text-light-on-surface-variant">
          These images are AI-generated illustrations. They are not photographs of {place.placeName} or any real venue.
        </p>

        <div className="pt-4 flex flex-col gap-4">
          <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-light-surface-container-low">
            {activeModalImage && (
              <SafeImage
                src={activeModalImage}
                alt={aiIllustrationAlt(`gallery illustration ${galleryIdx + 1}`)}
                width={1200}
                height={750}
                className="w-full h-full object-cover"
              />
            )}
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous illustration"
                  onClick={() =>
                    setGalleryIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#172119] shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next illustration"
                  onClick={handleCycleModalImage}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#172119] shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </Modal>
    </main>
  );
};
