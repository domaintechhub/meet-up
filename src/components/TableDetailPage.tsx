import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  BellPlus,
  BellRing,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Compass,
  ExternalLink,
  Globe,
  Heart,
  Leaf,
  LocateFixed,
  MapPin,
  ShieldCheck,
  Star,
  User,
  UserPlus,
  Users,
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
  formatContactMethodDetail,
  formatDomainLabel,
  formatFamilyEnvDetail,
  formatKidsAllowedDetail,
  formatPriceTierLabel,
  formatSafeEnvDetail,
  getHonestPlaceDescription,
  getHonestVenueAlt,
  getMemberAvatarAlt,
  aiIllustrationAlt,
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

type DetailTab = 'expect' | 'kids' | 'contact' | 'nearby';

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

  const [activeTab, setActiveTab] = useState<DetailTab>('expect');
  const [heroIdx, setHeroIdx] = useState(0);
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
        (t) => t.id === requestedId || t.id === `seed-${requestedId}` || t.id === requestedId.replace(/^seed-/, ''),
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
    setActiveTab('expect');
    setHeroIdx(0);
    setGalleryOpen(false);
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
      .slice(0, 6);
  }, [place, neighbors, referenceCoords, nowTick]);

  const nearbyTables = useMemo<LiveNearbyTable[]>(() => {
    if (!place || !referenceCoords) return [];
    const candidates = tables
      .filter((t) => t.id !== place.id && t.status !== 'cancelled')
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
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-10 flex flex-col items-center justify-center text-center gap-4 focus:outline-none"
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
  const cleanAddress = stripNominatimDisplayName(place.address, place.placeName) || `${place.area}, ${place.city}`;
  const activeHeroImage = galleryImages[heroIdx] || place.imageUrl || '';
  const previewThumbOne = galleryImages[1] || galleryImages[0] || activeHeroImage;
  const previewThumbTwo = galleryImages[2] || galleryImages[0] || activeHeroImage;
  const kidsCardThumb = galleryImages[2] || galleryImages[0] || activeHeroImage;
  const contactCardThumb = galleryImages[3] || galleryImages[1] || activeHeroImage;
  const promoCardBg = galleryImages[2] || galleryImages[1] || activeHeroImage;

  const nearbyCount = nearbyNeighbors.length + nearbyTables.length;

  const handleCycleHero = () => {
    if (galleryImages.length <= 1) return;
    setHeroIdx((prev) => (prev + 1) % galleryImages.length);
  };

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 w-full focus:outline-none">
      {/* Cinematic Botanical Hero Banner */}
      <section className="relative w-full overflow-hidden bg-[#122115]">
        {activeHeroImage && (
          <SafeImage
            src={activeHeroImage}
            alt={getHonestVenueAlt(place)}
            width={1600}
            height={720}
            eager
            fallbackLabel={place.placeName}
            wrapperClassName="absolute inset-0 w-full h-full overflow-hidden bg-[#122115]"
            className="w-full h-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A170C]/90 via-[#0A170C]/60 to-[#0A170C]/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 to-transparent"
        />

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-page-margin pt-4 pb-14 sm:pt-6 sm:pb-20">
          <div className="mb-4">
            <button
              type="button"
              onClick={() => navigate('/tables')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-sm border border-white/25 text-white font-label text-[13px] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to open tables</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
            <div className="md:col-span-8 flex flex-col items-start gap-3">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#2E7D32] text-white font-label text-[12px] font-semibold shadow-sm">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{place.city}, Kenya</span>
              </span>

              <h1 className="font-headline text-[32px] leading-[1.1] sm:text-[42px] lg:text-[48px] font-semibold text-white tracking-tight text-balance max-w-2xl">
                {place.placeName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] text-white/95 font-medium">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="w-4 h-4 text-[#A3CE91] shrink-0" aria-hidden="true" />
                  <span>
                    {isSuggestedPlace
                      ? 'Suggested public place · not a hosted event'
                      : isEnded
                        ? 'Event ended'
                        : isFull
                          ? `Full (${displayGoing}/${capacity})`
                          : `${displayGoing} going · ${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`}
                  </span>
                </span>
                {!isSuggestedPlace && (
                  <>
                    <span aria-hidden="true" className="text-white/45">
                      |
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#F2C94C] shrink-0" aria-hidden="true" />
                      <span>
                        {place.schedule} · {place.bestTime}
                      </span>
                    </span>
                  </>
                )}
              </div>

              <p className="font-body text-[15px] sm:text-[16px] leading-[1.5] text-white/90 max-w-xl text-pretty">
                {getHonestPlaceDescription(place, place.whyVisit)}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isSuggestedPlace ? (
                  <button
                    type="button"
                    aria-pressed={isFavorite}
                    onClick={() => onToggleFavoriteTable(place.id)}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-label text-[14px] font-semibold shadow-md transition-colors cursor-pointer ${
                      isFavorite
                        ? 'bg-white text-[#1B4D26]'
                        : 'bg-[#2E7D32] hover:bg-[#256629] text-white'
                    }`}
                  >
                    <Heart className={`w-4 h-4 shrink-0 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                    <span>{isFavorite ? 'Place saved' : 'Save place'}</span>
                  </button>
                ) : place.isOwnTable ? (
                  <span className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#1B4D26] font-label text-[14px] font-semibold shadow-md">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>You&apos;re hosting</span>
                  </span>
                ) : isEnded ? (
                  <>
                    <span className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-full bg-white/15 border border-white/30 text-white font-label text-[14px] font-semibold">
                      {place.status === 'cancelled' ? 'Event cancelled' : 'Event ended'}
                    </span>
                    <Link
                      to="/tables"
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#1B4D26] hover:bg-[#F3F8F1] font-label text-[14px] font-semibold shadow-md transition-colors"
                    >
                      <span>Browse upcoming tables</span>
                    </Link>
                  </>
                ) : isFull ? (
                  <button
                    type="button"
                    onClick={() => onToggleWaitlistTable(place.id)}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-label text-[14px] font-semibold shadow-md transition-colors cursor-pointer ${
                      isWaitlisted
                        ? 'bg-white text-[#1B4D26]'
                        : 'bg-[#2E7D32] hover:bg-[#256629] text-white'
                    }`}
                  >
                    <span>{isWaitlisted ? 'On waitlist' : 'Join waitlist'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleJoinTable(place.id)}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-label text-[14px] font-semibold shadow-md transition-colors cursor-pointer ${
                      isJoined
                        ? 'bg-white text-[#1B4D26]'
                        : 'bg-[#2E7D32] hover:bg-[#256629] text-white'
                    }`}
                  >
                    {isJoined ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Armchair className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{isJoined ? 'Seat saved' : 'Save to My Table'}</span>
                  </button>
                )}

                <ShareButton
                  variant="hero"
                  align="left"
                  title={
                    isSuggestedPlace
                      ? `${place.placeName} · ThirdPlace Kenya`
                      : `${place.title} at ${place.placeName} · ThirdPlace Kenya`
                  }
                  text={
                    isSuggestedPlace
                      ? `Check out ${place.placeName} (${place.area}, ${place.city}) · suggested public place on ThirdPlace Kenya.`
                      : `Join "${place.title}" at ${place.placeName} (${place.area}, ${place.city}) · ${place.schedule}.`
                  }
                  onNotify={(msg) => onNotify(msg, 'info')}
                />
              </div>
            </div>

            {galleryImages.length > 1 && (
              <div className="md:col-span-4 hidden sm:flex md:flex-col items-center md:items-end gap-3 relative">
                {[
                  { src: previewThumbOne, idx: 1 % galleryImages.length, label: 'Illustration 1' },
                  { src: previewThumbTwo, idx: 2 % galleryImages.length, label: 'Illustration 2' },
                ].map((thumb) => {
                  const isActiveThumb = heroIdx === thumb.idx;
                  return (
                    <button
                      key={thumb.label}
                      type="button"
                      onClick={() => setHeroIdx(thumb.idx)}
                      aria-label={`Show ${place.placeName} ${thumb.label.toLowerCase()}`}
                      className={`relative w-[170px] md:w-[228px] lg:w-[248px] aspect-[16/9] rounded-xl overflow-hidden border-2 shadow-lg transition-all cursor-pointer ${
                        isActiveThumb
                          ? 'border-[#A3CE91] ring-2 ring-[#A3CE91]/50'
                          : 'border-white/75 hover:border-white'
                      }`}
                    >
                      <SafeImage
                        src={thumb.src}
                        alt={aiIllustrationAlt(`${thumb.label} for ${place.placeName}`)}
                        width={440}
                        height={248}
                        eager
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={handleCycleHero}
                  aria-label="Next illustration"
                  className="w-10 h-10 rounded-full bg-white text-[#172119] shadow-xl border border-black/10 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer md:absolute md:-right-4 md:bottom-5 z-10"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Overlapping Content Card */}
      <div className="relative z-20 max-w-[1280px] mx-auto px-4 md:px-page-margin -mt-8 sm:-mt-12 pb-12 md:pb-16">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl shadow-[0_14px_44px_rgba(20,26,21,0.08)] p-5 sm:p-7 lg:p-8 flex flex-col gap-6">
          {activeHold && !isJoined && (
            <div
              role="status"
              className="rounded-xl border border-[#2E7D32] bg-[#F2F7EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <Clock className="w-5 h-5 text-[#1B4D26] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-title text-title-sm text-[#172119]">
                    {t('retention.waitlistHoldTitle')} ·{' '}
                    <span className="font-mono text-mono-sm text-[#1B4D26]">
                      {formatHoldTimeRemaining(activeHold.holdExpiresAtIso, nowTick)}
                    </span>
                  </p>
                  <p className="font-body text-body-sm text-[#4D594F]">
                    A seat opened up at {place.placeName}. Confirm within 12 hours or pass it to the next neighbor.
                  </p>
                </div>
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
                  className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#16361D] text-white hover:bg-[#1E4727] disabled:opacity-60 font-label text-label-md cursor-pointer"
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
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-white hover:bg-light-surface-container-low disabled:opacity-60 font-label text-label-md text-light-on-surface cursor-pointer"
                >
                  {t('retention.waitlistHoldPass')}
                </button>
              </div>
            </div>
          )}
          {/* Top Breadcrumb, Title, and Action Pills */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <p className="font-label text-[13px] tracking-tight">
                  <span className="text-[#2E7D32] font-semibold">{place.category}</span>
                  <span className="text-light-on-surface-variant mx-1.5" aria-hidden="true">
                    &gt;
                  </span>
                  <span className="text-light-on-surface-variant">
                    {place.area}, {place.city}
                  </span>
                </p>

                <h2 className="font-headline text-[24px] sm:text-[30px] leading-[1.2] font-semibold text-light-on-surface">
                  {place.placeName}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] font-semibold text-light-on-surface pt-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#2E7D32] shrink-0" aria-hidden="true" />
                    <span>{isSuggestedPlace ? 'Suggested public place · not a hosted event' : place.title}</span>
                  </span>
                  {!isSuggestedPlace && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#2E7D32] shrink-0" aria-hidden="true" />
                      <span>{place.schedule}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 font-label text-[13px] font-semibold px-3.5 py-2 rounded-full border tabular-nums ${
                    isFull || isEnded
                      ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
                      : 'bg-[#E4EFDC] text-[#1B4D26] border-[#C6DAB6]'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isSuggestedPlace
                      ? 'Public place · not a hosted event'
                      : isEnded
                        ? 'Event ended'
                        : isFull
                          ? `Full (${displayGoing}/${capacity})`
                          : `${displayGoing} going · ${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`}
                  </span>
                </span>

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
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors font-label text-label-md cursor-pointer disabled:opacity-60 ${
                      isFollowingHost
                        ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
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

                <button
                  type="button"
                  aria-pressed={isFavorite}
                  onClick={() => onToggleFavoriteTable(place.id)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors font-label text-label-md cursor-pointer ${
                    isFavorite
                      ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                  <span>{isFavorite ? 'Saved' : isSuggestedPlace ? 'Save place' : 'Save'}</span>
                </button>

                <ShareButton
                  variant="pill"
                  align="right"
                  title={`${place.placeName} · ThirdPlace Kenya`}
                  text={
                    isSuggestedPlace
                      ? `Check out ${place.placeName} (${place.area}, ${place.city}) · suggested public venue on ThirdPlace Kenya.`
                      : `Join "${place.title}" at ${place.placeName} (${place.area}, ${place.city}) · ${place.schedule}.`
                  }
                  onNotify={(msg) => onNotify(msg, 'info')}
                />

                {!isSuggestedPlace && (
                  place.isOwnTable ? (
                    <span className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full border border-[#2E7D32] bg-[#E4EFDC] text-[#1B4D26] font-label text-[14px] font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>You&apos;re hosting</span>
                    </span>
                  ) : isEnded ? (
                    <span className="min-h-[42px] inline-flex items-center justify-center px-5 py-2 rounded-full border border-light-outline-variant bg-light-surface-container text-light-on-surface-variant font-label text-[14px] font-semibold">
                      Event ended
                    </span>
                  ) : isFull ? (
                    <button
                      type="button"
                      onClick={() => onToggleWaitlistTable(place.id)}
                      className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full border transition-colors duration-state-change cursor-pointer font-label text-[14px] font-semibold ${
                        isWaitlisted
                          ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                          : 'bg-[#16361D] text-white border-[#16361D] hover:bg-[#1E4727]'
                      }`}
                    >
                      <span>{isWaitlisted ? 'On waitlist' : 'Join waitlist'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleJoinTable(place.id)}
                      className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full border transition-colors duration-state-change cursor-pointer font-label text-[14px] font-semibold ${
                        isJoined
                          ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                          : 'bg-[#16361D] text-white border-[#16361D] hover:bg-[#1E4727]'
                      }`}
                    >
                      {isJoined ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <CalendarCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{isJoined ? 'Seat saved' : 'Save my seat at this table'}</span>
                    </button>
                  )
                )}

                {isJoined && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCalendarIcs({
                          id: place.id,
                          title: `${place.title} at ${place.placeName}`,
                          location: place.address,
                          description: isSuggestedPlace
                            ? getHonestPlaceDescription(place)
                            : `${place.description} Hosted by ${place.hostName}.`,
                          startIso: place.scheduleIso,
                          durationMinutes: 90,
                        })
                      }
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors font-label text-label-md cursor-pointer"
                    >
                      <CalendarPlus className="w-4 h-4 text-[#2E7D32]" aria-hidden="true" />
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
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#E4EFDC] text-[#1B4D26] border border-[#C6DAB6] hover:bg-[#D7E8CA] disabled:opacity-60 transition-colors font-label text-label-md cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{invitingFriend ? 'Creating invite...' : 'Invite a friend'}</span>
                    </button>
                  </>
                )}
              </div>
              {isJoined && tableInviteUrl && (
                <div className="mt-2 rounded-xl bg-[#F2F7EE] border border-[#C6DAB6] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[12px] text-[#1B4D26] truncate max-w-full">
                    {tableInviteUrl}
                  </span>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Come join me at ${place.placeName} (${place.schedule}) on ThirdPlace Kenya: ${tableInviteUrl}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-label text-label-sm text-[#1B4D26] underline underline-offset-4 shrink-0"
                  >
                    Share on WhatsApp
                  </a>
                </div>
              )}
            </div>

            <p className="font-body text-[15px] leading-[1.6] text-light-on-surface-variant max-w-4xl text-pretty">
              {getHonestPlaceDescription(place, place.whyVisit)}
            </p>
          </div>

          {/* Warm Sand Quick-Info Bar + View Gallery Tile */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-9 bg-light-surface-container-low border border-[#EFE3D7] rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-light-on-surface shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    Location
                  </span>
                  <span className="font-body text-body-md text-light-on-surface mt-0.5 block">
                    {cleanAddress}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-light-on-surface shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    Best time to go
                  </span>
                  <span className="font-body text-body-md text-light-on-surface mt-0.5 block">
                    {place.bestTime}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Coffee className="w-4 h-4 text-light-on-surface shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    Entry &amp; ordering
                  </span>
                  <span className="font-body text-body-md text-light-on-surface mt-0.5 block">
                    {isSuggestedPlace && (!place.entryFeeKes || place.entryFeeKes <= 0)
                      ? 'Public venue · confirm admission and menu prices onsite'
                      : `${formatKesFee(place.entryFeeKes, locale)}${priceTierLabel ? ` · ${priceTierLabel}` : ''} · ${place.entryInfo}`}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-light-on-surface shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    {isSuggestedPlace ? 'Listing source' : 'Host'}
                  </span>
                  <span className="font-body text-body-md text-light-on-surface mt-0.5 block">
                    {isSuggestedPlace ? 'OpenStreetMap (not a hosted event)' : place.hostName}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="lg:col-span-3 relative rounded-xl overflow-hidden min-h-[112px] h-full border border-light-outline-variant group cursor-pointer w-full text-left"
            >
              {previewThumbOne && (
                <SafeImage
                  src={previewThumbOne}
                  alt={aiIllustrationAlt(`illustration gallery for ${place.placeName}`)}
                  width={480}
                  height={270}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-black/75 group-hover:bg-[#16361D] text-white font-label text-[12px] font-semibold transition-colors">
                <span>View illustrations</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Interactive Tab Bar */}
          <div
            role="tablist"
            aria-label="Table sections"
            className="border-b border-light-outline-variant flex items-center gap-1 sm:gap-2 overflow-x-auto -mx-1 px-1"
          >
            {(
              [
                { id: 'expect' as const, label: 'What to expect', Icon: Star },
                { id: 'kids' as const, label: 'Meetups, friendly & couples', Icon: Users },
                { id: 'contact' as const, label: 'Contact & verification', Icon: ShieldCheck },
                {
                  id: 'nearby' as const,
                  label: nearbyCount > 0 ? `Nearby (${nearbyCount})` : 'Nearby',
                  Icon: MapPin,
                },
              ] as const
            ).map(({ id: tabId, label, Icon }) => {
              const isSelected = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tabId)}
                  className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 border-b-2 font-label text-[14px] whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#2E7D32] text-[#172119] font-semibold'
                      : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#2E7D32]' : 'text-light-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Main 8/4 Two-Column Body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Main Content */}
            <div className="lg:col-span-8 flex flex-col gap-5">
              {activeTab === 'expect' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                    {/* Featured Photo + Table Description Card */}
                    <div className="md:col-span-7 bg-white border border-light-outline-variant rounded-2xl overflow-hidden flex flex-col">
                      {activeHeroImage && (
                        <div className="aspect-[16/10] w-full bg-light-surface-container-low overflow-hidden">
                          <SafeImage
                            src={activeHeroImage}
                            alt={aiIllustrationAlt('a meetup table setting')}
                            width={800}
                            height={500}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-5 flex flex-col gap-3 flex-1">
                        <div className="flex items-center gap-2">
                          <Leaf className="w-5 h-5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                          <h3 className="font-title text-title-md text-light-on-surface">
                            What to expect at the table
                          </h3>
                        </div>
                        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                          {isSuggestedPlace
                            ? getHonestPlaceDescription(place)
                            : `${place.description} Hosted by ${place.hostName}.`}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1 mt-auto">
                          {place.highlights.map((highlight) => (
                            <span
                              key={highlight}
                              className="inline-flex items-center gap-1.5 font-label text-label-sm bg-[#F2F7EE] text-[#1B4D26] border border-[#D4E4C8] px-3 py-1 rounded-full"
                            >
                              <Check className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                              <span>{highlight}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right Stacked Summary Cards */}
                    <div className="md:col-span-5 flex flex-col gap-4">
                      {/* Meetups, Friendly & Couples Card */}
                      <div className="rounded-2xl bg-light-surface-container-low border border-[#EFE3D7] p-4 flex flex-col gap-3">
                        <div className="flex items-center gap-2">
                          <Users className="w-5 h-5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                          <h3 className="font-title text-title-sm text-light-on-surface">
                            Meetups, friendly &amp; couples
                          </h3>
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <ul className="space-y-2 text-[13px] text-light-on-surface flex-1 min-w-0">
                            <li className="flex items-start gap-1.5">
                              <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{formatKidsAllowedDetail(place.kidsAllowed)}</span>
                            </li>
                            <li className="flex items-start gap-1.5">
                              <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{formatFamilyEnvDetail(place.familyFriendly)}</span>
                            </li>
                            <li className="flex items-start gap-1.5">
                              <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{formatSafeEnvDetail(place.safeEnvironment)}</span>
                            </li>
                          </ul>
                          {kidsCardThumb && (
                            <div className="w-24 h-24 rounded-xl overflow-hidden border border-[#E5D7C8] shrink-0">
                              <SafeImage
                                src={kidsCardThumb}
                                alt={aiIllustrationAlt('a meetup, friendly and couples table setting')}
                                width={192}
                                height={192}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>

                        <p className="font-body text-[12px] leading-[1.45] text-light-on-surface-variant">
                          {place.kidsVerifyNote ||
                            'Details are community-compiled. Confirm seating, atmosphere, or opening conditions before travelling.'}
                        </p>
                      </div>

                      {/* Contact & Verification Card */}
                      <div className="rounded-2xl bg-light-surface-container-low border border-[#EFE3D7] p-4 flex flex-col gap-3 flex-1">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                          <h3 className="font-title text-title-sm text-light-on-surface">
                            Contact &amp; verification
                          </h3>
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <ul className="space-y-2 text-[13px] text-light-on-surface flex-1 min-w-0">
                            <li className="flex items-start gap-1.5">
                              <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{formatContactMethodDetail(place.contactMethod)}</span>
                            </li>
                            <li className="flex items-start gap-1.5">
                              <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
                              {officialUrl ? (
                                <a
                                  href={officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#1B4D26] hover:underline underline-offset-4 break-all"
                                >
                                  <span>{formatDomainLabel(officialUrl)}</span>
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                </a>
                              ) : (
                                <span className="text-light-on-surface-variant">
                                  No official website listed yet
                                </span>
                              )}
                            </li>
                            {priceTierLabel && (
                              <li className="flex items-start gap-1.5">
                                <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
                                <span>Budget: {priceTierLabel}</span>
                              </li>
                            )}
                          </ul>
                          {contactCardThumb && (
                            <div className="w-24 h-24 rounded-xl overflow-hidden border border-[#E5D7C8] shrink-0">
                              <SafeImage
                                src={contactCardThumb}
                                alt={aiIllustrationAlt('a venue entrance scene')}
                                width={192}
                                height={192}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>

                        <p className="font-body text-[12px] leading-[1.45] text-light-on-surface-variant">
                          {place.contactVerifyNote ||
                            'Not independently verified. Check the official site or confirm locally before travelling.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <MeetSafelyCard />

                  <TrustAndReviewsSection
                    targetLabel={place.placeName}
                    summary={trustSummary}
                    reviews={tableReviews}
                    onNotify={onNotify}
                  />

                  {nearbyNeighbors.length > 0 && (
                    <div className="pt-2 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-title text-title-md text-light-on-surface">
                          Neighbors who hang out nearby
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('nearby')}
                          className="font-label text-label-md text-[#2E7D32] hover:underline underline-offset-4 cursor-pointer"
                        >
                          View all nearby ({nearbyNeighbors.length})
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {nearbyNeighbors.slice(0, 4).map(({ person, distanceLabel, liveFreeToday }) => (
                          <Link
                            key={person.id}
                            to={`/people/${person.id}`}
                            className="inline-flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-full bg-light-surface-container-low border border-[#EFE3D7] hover:border-[#2E7D32] transition-colors duration-state-change"
                          >
                            <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 border border-[#E5D7C8]">
                              <SafeImage
                                src={person.avatarUrl}
                                alt={getMemberAvatarAlt(person.name)}
                                width={56}
                                height={56}
                                fallbackInitials={
                                  person.initials ||
                                  person.name
                                    .split(/\s+/)
                                    .map((w) => w[0])
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase()
                                }
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                            <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
                              {person.name}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                              {person.neighborhood} · {distanceLabel}
                            </span>
                            {liveFreeToday && (
                              <span className="font-label text-[12px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EFDC] text-[#1B4D26] whitespace-nowrap">
                                Free today
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'kids' && (
                <div className="flex flex-col gap-5">
                  <div className="rounded-2xl bg-light-surface-container-low border border-[#EFE3D7] p-5 sm:p-6 flex flex-col gap-4">
                    <div className="flex items-center gap-2.5">
                      <Users className="w-5 h-5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                      <h3 className="font-title text-title-md text-light-on-surface">
                        Meetups, friendly &amp; couples details
                      </h3>
                    </div>
                    <dl className="divide-y divide-light-outline-variant/70 text-body-md font-body">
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
                    <p className="font-body text-body-sm text-light-on-surface-variant pt-1">
                      {place.kidsVerifyNote ||
                        'Details are community-compiled. Confirm seating, atmosphere, or opening conditions before travelling.'}
                    </p>
                  </div>
                  <MeetSafelyCard />
                </div>
              )}

              {activeTab === 'contact' && (
                <div className="flex flex-col gap-5">
                  <div className="rounded-2xl bg-light-surface-container-low border border-[#EFE3D7] p-5 sm:p-6 flex flex-col gap-4">
                    <div className="flex items-center gap-2.5">
                      <Globe className="w-5 h-5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                      <h3 className="font-title text-title-md text-light-on-surface">
                        Contact &amp; verification details
                      </h3>
                    </div>
                    <dl className="divide-y divide-light-outline-variant/70 text-body-md font-body">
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
                              className="inline-flex items-center gap-1.5 font-label text-label-md text-[#1B4D26] hover:underline underline-offset-4"
                            >
                              <span>{formatDomainLabel(officialUrl)}</span>
                              <ExternalLink className="w-4 h-4" aria-hidden="true" />
                            </a>
                          ) : place.contactMethod === 'Website + Phone' ||
                            place.contactMethod === 'Email + Website + Phone' ? (
                            <span className="text-light-on-surface-variant">
                              Website &amp; phone directory channel (confirm current link locally)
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
                    <p className="font-body text-body-sm text-light-on-surface-variant pt-1">
                      {place.contactVerifyNote ||
                        'Not independently verified. Check the official website or confirm by phone/WhatsApp before travelling.'}
                    </p>
                  </div>
                  <MeetSafelyCard />
                </div>
              )}

              {activeTab === 'nearby' && (
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#F4F8F1] border border-[#D7E6CE] px-4 py-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MapPin className="w-4 h-4 text-[#2E7D32] shrink-0" aria-hidden="true" />
                      <p className="font-body text-body-sm text-[#1B4D26]">
                        {userCoords
                          ? 'Live distances calculated from your current GPS location.'
                          : `Showing real distances & availability near ${place.placeName} (${place.area}, ${place.city}).`}
                      </p>
                    </div>
                    {onRequestLocation && (
                      <button
                        type="button"
                        onClick={onRequestLocation}
                        disabled={geoStatus === 'loading'}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#C6DAB6] hover:border-[#2E7D32] text-[#1B4D26] font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        <LocateFixed className="w-3.5 h-3.5 text-[#2E7D32]" aria-hidden="true" />
                        <span>
                          {geoStatus === 'loading'
                            ? 'Locating...'
                            : userCoords
                              ? 'Update GPS location'
                              : 'Use my live location'}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-3">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Neighbors near {place.area} &amp; {place.city}
                    </h3>
                    {nearbyNeighbors.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {nearbyNeighbors.map(
                          ({
                            person,
                            distanceLabel,
                            liveStatusLabel,
                            liveFreeToday,
                            liveNextTime,
                          }) => (
                            <Link
                              key={person.id}
                              to={`/people/${person.id}`}
                              className="flex items-start gap-3.5 p-4 rounded-2xl bg-light-surface-container-low border border-[#EFE3D7] hover:border-[#2E7D32] transition-colors"
                            >
                              <div className="w-12 h-12 rounded-full overflow-hidden border border-[#E5D7C8] shrink-0">
                                <SafeImage
                                  src={person.avatarUrl}
                                  alt={getMemberAvatarAlt(person.name)}
                                  width={96}
                                  height={96}
                                  fallbackInitials={
                                    person.initials ||
                                    person.name
                                      .split(/\s+/)
                                      .map((w) => w[0])
                                      .join('')
                                      .slice(0, 2)
                                      .toUpperCase()
                                  }
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>

                              <div className="min-w-0 flex-1 flex flex-col gap-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-title text-title-sm text-light-on-surface truncate">
                                    {person.name}
                                  </p>
                                  <span
                                    className={`font-label text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                                      liveFreeToday
                                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                                        : 'bg-white text-light-on-surface-variant border border-light-outline-variant'
                                    }`}
                                  >
                                    {liveStatusLabel}
                                  </span>
                                </div>
                                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                  {person.neighborhood} · {distanceLabel}
                                </p>
                                <p className="font-mono text-[12px] text-[#2E7D32] truncate">
                                  {person.defaultSpot ? `${person.defaultSpot} · ` : ''}{liveNextTime}
                                </p>
                              </div>

                              <ArrowRight
                                className="w-4 h-4 text-[#2E7D32] shrink-0 self-center"
                                aria-hidden="true"
                              />
                            </Link>
                          ),
                        )}
                      </div>
                    ) : (
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        No neighborhood profiles found within 35 km of {place.area} yet. Browse all{' '}
                        <Link
                          to="/browse"
                          className="text-[#2E7D32] font-semibold underline underline-offset-4"
                        >
                          neighbors in Kenya
                        </Link>
                        .
                      </p>
                    )}
                  </div>

                  {nearbyTables.length > 0 && (
                    <div className="flex flex-col gap-3">
                      <h3 className="font-title text-title-md text-light-on-surface">
                        More open tables nearby
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {nearbyTables.map(({ table: other, distanceLabel, goingCount, spotsLeft: otherSpots }) => (
                          <Link
                            key={other.id}
                            to={`/tables/${other.id}`}
                            className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-light-outline-variant hover:border-[#2E7D32] transition-colors"
                          >
                            <div className="w-20 h-16 rounded-xl overflow-hidden border border-light-outline-variant shrink-0">
                              <SafeImage
                                src={other.imageUrl}
                                alt={getHonestVenueAlt(other)}
                                width={160}
                                height={128}
                                fallbackLabel={other.placeName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                              <p className="font-title text-title-sm text-light-on-surface truncate">
                                {other.placeName}
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                                {other.area} · {distanceLabel}
                              </p>
                              <p className="font-mono text-[12px] text-[#2E7D32] truncate tabular-nums">
                                {isOsmSuggestedPlace(other)
                                  ? 'Suggested public place · not a hosted event'
                                  : `${other.schedule} · ${goingCount} going · ${otherSpots} left`}
                              </p>
                            </div>
                            <ChevronRight
                              className="w-4 h-4 text-[#2E7D32] shrink-0"
                              aria-hidden="true"
                            />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Sticky Sidebar */}
            <aside className="lg:col-span-4 flex flex-col gap-5 lg:sticky lg:top-20">
              <div className="rounded-2xl bg-light-surface-container-low border border-[#EFE3D7] p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Leaf className="w-5 h-5 text-[#2E7D32] shrink-0" aria-hidden="true" />
                  <h3 className="font-title text-title-md text-light-on-surface">At a glance</h3>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#E4EFDC] text-[#2E7D32] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Location
                      </span>
                      <span className="font-body text-body-md font-medium text-light-on-surface block">
                        {place.address}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#E4EFDC] text-[#2E7D32] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Best time to go
                      </span>
                      <span className="font-body text-body-md font-medium text-light-on-surface block">
                        {place.bestTime}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#E4EFDC] text-[#2E7D32] flex items-center justify-center shrink-0">
                      <Coffee className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Entry fee
                      </span>
                      <span className="font-body text-body-md font-medium text-light-on-surface block">
                        {isSuggestedPlace && (!place.entryFeeKes || place.entryFeeKes <= 0)
                          ? 'Confirm pricing onsite'
                          : `${formatKesFee(place.entryFeeKes, locale)}${priceTierLabel ? ` · ${priceTierLabel}` : ''}`}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                        {isSuggestedPlace
                          ? 'Public venue imported from OpenStreetMap. Confirm admission, menu prices, and hours directly with the venue.'
                          : 'Entry fee means venue admission. Free entry does not mean free food or drinks. Food, drinks, purchases, parking, transport, and other charges are separate; pricing tier is not an admission fee. Confirm current charges with the venue.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#E4EFDC] text-[#2E7D32] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        {isSuggestedPlace ? 'Listing type' : 'Host'}
                      </span>
                      <span className="font-body text-body-md font-medium text-light-on-surface block">
                        {isSuggestedPlace
                          ? 'Suggested public place · not a hosted event'
                          : place.hostName}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Botanical Explore Promo Card */}
              <div className="relative rounded-2xl overflow-hidden min-h-[240px] flex flex-col items-center justify-center text-center p-6 text-white shadow-md">
                {promoCardBg && (
                  <SafeImage
                    src={promoCardBg}
                    alt={aiIllustrationAlt(`a ${place.city} hangout scene`)}
                    width={600}
                    height={400}
                    wrapperClassName="absolute inset-0 w-full h-full overflow-hidden bg-[#133219]"
                    className="w-full h-full object-cover"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-[#173D1E]/85 via-[#133219]/88 to-[#0B200F]/95"
                />

                <div className="relative z-10 flex flex-col items-center gap-2">
                  <span className="w-10 h-10 rounded-full bg-[#2E7D32]/75 border border-[#A3CE91]/40 flex items-center justify-center mb-1">
                    <Leaf className="w-5 h-5 text-[#A3CE91]" aria-hidden="true" />
                  </span>
                  <h3 className="font-headline text-[22px] leading-[1.2] font-semibold text-white text-balance">
                    Experience {place.category} in {place.city}
                  </h3>
                  <p className="font-body text-[13px] text-white/85 max-w-[240px]">
                    Good places. Warm company. Real-world tables nearby.
                  </p>
                  <Link
                    to={`/tables?city=${encodeURIComponent(place.city)}`}
                    className="mt-3 min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#A3CE91] hover:bg-[#B4DC9F] text-[#112A16] font-label text-[13px] font-semibold transition-colors shadow-sm"
                  >
                    <span>Explore more places</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </article>
      </div>

      {/* Illustration Gallery Modal */}
      <Modal
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        titleId="table-gallery-title"
        maxWidthClass="max-w-3xl"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <h2 id="table-gallery-title" className="font-headline text-headline-sm text-light-on-surface">
            {place.placeName} · Illustration gallery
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
            {activeHeroImage && (
              <SafeImage
                src={activeHeroImage}
                alt={aiIllustrationAlt(`gallery illustration ${heroIdx + 1}`)}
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
                    setHeroIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#172119] shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next illustration"
                  onClick={handleCycleHero}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#172119] shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="grid grid-cols-4 gap-2.5">
              {galleryImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setHeroIdx(idx)}
                  aria-label={`Select illustration ${idx + 1}`}
                  className={`aspect-[16/10] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    heroIdx === idx
                      ? 'border-[#2E7D32] ring-2 ring-[#2E7D32]/35'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={imgUrl}
                    alt={aiIllustrationAlt(`gallery thumbnail ${idx + 1}`)}
                    width={320}
                    height={200}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </main>
  );
};
