import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  animate,
  motion,
  PanInfo,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  Coffee,
  Copy,
  ExternalLink,
  Heart,
  MessageSquareMore,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Neighbor } from '../../data/neighbors';
import { buildWhatsAppShareUrl, canUseNativeShare, copyToClipboard } from '../../lib/share';
import { SafeImage } from '../SafeImage';
import { getMemberAvatarAlt } from '../../lib/placeInfo';
import {
  type AdvancedNeighborFilters,
  countActiveMobileFilters,
  DEFAULT_ADVANCED_FILTERS,
  MobileApplyFiltersSheet,
  type MobileFiltersPayload,
} from './MobileApplyFiltersSheet';
import { EnrichedNeighbor } from './NeighborCard';

function getPersonHeadline(person: EnrichedNeighbor): string {
  if (person.tags.length >= 2) return `${person.tags[0]} & ${person.tags[1]}`;
  if (person.tags.length === 1) return person.tags[0];
  return person.defaultSpot || person.neighborhood;
}

interface SwipeablePersonCardProps {
  person: EnrichedNeighbor;
  isFavorite: boolean;
  canSwipe: boolean;
  prefersReducedMotion: boolean;
  onSwipeLeft: (person: EnrichedNeighbor) => void;
  onSwipeRight: (person: EnrichedNeighbor) => void;
  onSelectNeighbor: (person: EnrichedNeighbor) => void;
  onSayHello: (person: EnrichedNeighbor) => void;
  onToggleFavorite: (personId: string) => void;
  onShare: () => void;
}

const SwipeablePersonCard: React.FC<SwipeablePersonCardProps> = ({
  person,
  isFavorite,
  canSwipe,
  prefersReducedMotion,
  onSwipeLeft,
  onSwipeRight,
  onSelectNeighbor,
  onSayHello,
  onToggleFavorite,
  onShare,
}) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], prefersReducedMotion ? [0, 0, 0] : [-8, 0, 8]);
  const hangOutOpacity = useTransform(x, [20, 95], [0, 1]);
  const passOpacity = useTransform(x, [-95, -20], [1, 0]);
  const rightGlowOpacity = useTransform(x, [12, 130], [0, 0.35]);
  const leftGlowOpacity = useTransform(x, [-130, -12], [0.35, 0]);
  const isExitingRef = useRef(false);

  const triggerSwipeExit = useCallback(
    (dir: 'left' | 'right') => {
      if (isExitingRef.current) return;
      isExitingRef.current = true;
      const targetX = dir === 'right' ? 420 : -420;
      const finish = () => {
        if (dir === 'right') {
          onSwipeRight(person);
        } else {
          onSwipeLeft(person);
        }
      };

      if (prefersReducedMotion) {
        finish();
        return;
      }

      animate(x, targetX, {
        duration: 0.22,
        ease: [0.22, 1, 0.36, 1],
        onComplete: finish,
      });
    },
    [onSwipeLeft, onSwipeRight, person, prefersReducedMotion, x],
  );

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (isExitingRef.current) return;
    const swipedRight = info.offset.x > 90 || info.velocity.x > 460;
    const swipedLeft = info.offset.x < -90 || info.velocity.x < -460;

    if (swipedRight) {
      triggerSwipeExit('right');
    } else if (swipedLeft) {
      triggerSwipeExit('left');
    } else {
      animate(x, 0, { type: 'spring', stiffness: 420, damping: 32 });
    }
  };

  return (
    <motion.div
      style={{ x, rotate, touchAction: 'pan-y' }}
      drag={canSwipe ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      initial={prefersReducedMotion ? false : { opacity: 0.9, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0 z-10 rounded-[28px] overflow-hidden bg-[#2F2320] cursor-grab active:cursor-grabbing"
    >
      <SafeImage
        src={person.avatarUrl}
        alt={getMemberAvatarAlt(person.name)}
        width={900}
        height={1400}
        eager
        fallbackInitials={person.name.slice(0, 2).toUpperCase()}
        wrapperClassName="w-full h-full relative bg-[#2F2320] pointer-events-none"
        className="w-full h-full object-cover object-top pointer-events-none"
      />

      {/* Directional drag color wash */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: rightGlowOpacity }}
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#9D3D26]/70 via-transparent to-[#9D3D26]/35"
      />
      <motion.div
        aria-hidden="true"
        style={{ opacity: leftGlowOpacity }}
        className="pointer-events-none absolute inset-0 bg-gradient-to-tl from-[#231917]/80 via-transparent to-[#56423D]/40"
      />

      {/* Drag Stamp: Hang Out (Right) */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: hangOutOpacity }}
        className="pointer-events-none absolute top-5 left-5 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-light-primary text-light-on-primary border border-white/25 shadow-xl"
      >
        <Coffee className="w-4 h-4" />
        <span className="font-label text-label-lg">Hang out</span>
      </motion.div>

      {/* Drag Stamp: Pass (Left) */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: passOpacity }}
        className="pointer-events-none absolute top-5 right-5 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#231917]/90 text-[#FFF8F6] border border-[#DDC0BA]/40 shadow-xl"
      >
        <X className="w-4 h-4" />
        <span className="font-label text-label-lg">Pass</span>
      </motion.div>

      {/* Soft atmospheric bottom blur + warm espresso scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] backdrop-blur-xl bg-[#231917]/30 [mask-image:linear-gradient(to_top,black_45%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_top,black_45%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#1E1412]/90 via-[#1E1412]/45 to-transparent"
      />

      {/* Bottom Floating Identity Row + 3 Action Circles */}
      <div
        onPointerDownCapture={(e) => e.stopPropagation()}
        className="absolute inset-x-0 bottom-0 z-20 px-4 pb-5 pt-6 flex flex-col items-center gap-4"
      >
        {/* Brand Terracotta arrow + Warm cream identity pill */}
        <div className="flex items-center justify-center gap-3 w-full max-w-[332px]">
          <button
            type="button"
            data-no-glass="true"
            onClick={() => onSelectNeighbor(person)}
            aria-label={`View ${person.name}'s profile`}
            className="w-12 h-12 rounded-full bg-light-primary hover:bg-light-primary-container text-light-on-primary inline-flex items-center justify-center shadow-[0_8px_24px_rgba(35,25,23,0.45)] active:scale-95 transition-transform shrink-0 cursor-pointer"
          >
            <ArrowUpRight className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-no-glass="true"
            onClick={() => onSelectNeighbor(person)}
            className="flex-1 min-w-0 max-w-[232px] bg-[#FFF8F6] text-[#231917] rounded-[18px] p-2 pr-3.5 flex items-center gap-2.5 shadow-[0_10px_28px_rgba(35,25,23,0.45)] active:scale-[0.98] transition-transform cursor-pointer text-left"
          >
            <div className="w-10 h-10 rounded-[12px] overflow-hidden shrink-0 bg-[#FEEAE5]">
              <SafeImage
                src={person.avatarUrl}
                alt=""
                width={80}
                height={80}
                eager
                fallbackInitials={person.name.slice(0, 2).toUpperCase()}
                wrapperClassName="w-full h-full bg-[#FEEAE5]"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-title text-[14px] leading-[18px] font-semibold text-[#231917] truncate">
                {person.name}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="font-body text-[12px] leading-[15px] text-[#56423D] truncate">
                  {person.neighborhood} · approx.
                </span>
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full bg-light-tertiary text-light-on-tertiary inline-flex items-center justify-center shrink-0"
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* 3 Circular Bottom Action Buttons */}
        <div className="flex items-center justify-center gap-5">
          <button
            type="button"
            data-no-glass="true"
            onClick={() => onSayHello(person)}
            aria-label={`Say hello to ${person.name}`}
            className="w-14 h-14 rounded-full bg-[#231917]/65 backdrop-blur-md border border-[#FFF8F6]/20 text-[#FFF8F6] inline-flex items-center justify-center shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            <MessageSquareMore className="w-6 h-6" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-no-glass="true"
            aria-pressed={isFavorite}
            onClick={() => onToggleFavorite(person.id)}
            aria-label={
              isFavorite ? `Remove ${person.name} from saved` : `Save ${person.name}`
            }
            className="w-14 h-14 inline-flex items-center justify-center bg-transparent border-0 shadow-none hover:scale-110 active:scale-95 transition-transform cursor-pointer"
          >
            <Heart
              className={`w-8 h-8 stroke-[2] transition-colors ${
                isFavorite
                  ? 'fill-[#EC4899] text-[#EC4899] drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]'
                  : 'text-white fill-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]'
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            data-no-glass="true"
            onClick={onShare}
            aria-label={`Share ${person.name}'s profile`}
            className="w-14 h-14 rounded-full bg-[#231917]/65 backdrop-blur-md border border-[#FFF8F6]/20 text-[#FFF8F6] inline-flex items-center justify-center shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            <Send className="w-5 h-5 -translate-x-[1px] translate-y-[1px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

interface MobilePeopleViewProps {
  neighbors: EnrichedNeighbor[];
  allNeighborsCount: number;
  syncLoading?: boolean;
  syncIssue?: boolean;
  onRetrySync?: () => void;
  selectedNeighborhood: string;
  freeTodayOnly: boolean;
  selectedTopics?: string[];
  radiusKm?: number | null;
  hasExplicitRadius?: boolean;
  hasReferenceLocation?: boolean;
  advancedFilters?: AdvancedNeighborFilters;
  favoritePersonIds: string[];
  onBack: () => void;
  onSelectNeighbor: (neighbor: Neighbor) => void;
  onToggleFavorite: (personId: string) => void;
  onSayHello: (person: EnrichedNeighbor) => void;
  onChangeNeighborhood: (neighborhood: string) => void;
  onToggleFreeToday: () => void;
  onRequestLocation?: () => void;
  onApplyFilters?: (payload: MobileFiltersPayload) => void;
  onResetFilters: () => void;
  hasFilters?: boolean;
  onOpenPostModal: () => void;
  onNotify?: (message: string, variant?: 'success' | 'info') => void;
}

export const MobilePeopleView: React.FC<MobilePeopleViewProps> = ({
  neighbors,
  allNeighborsCount,
  syncLoading = false,
  syncIssue = false,
  onRetrySync,
  selectedNeighborhood,
  freeTodayOnly,
  selectedTopics = [],
  radiusKm = null,
  hasExplicitRadius = false,
  hasReferenceLocation = false,
  advancedFilters = DEFAULT_ADVANCED_FILTERS,
  favoritePersonIds,
  onBack,
  onSelectNeighbor,
  onToggleFavorite,
  onSayHello,
  onChangeNeighborhood,
  onToggleFreeToday,
  onRequestLocation,
  onApplyFilters,
  onResetFilters,
  hasFilters = false,
  onOpenPostModal,
  onNotify,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeIndex, setActiveIndex] = useState(0);
  const [cardNonce, setCardNonce] = useState(0);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const activeFilterCount = useMemo(
    () =>
      countActiveMobileFilters({
        selectedNeighborhood,
        freeTodayOnly,
        selectedTopics,
        radiusKm,
        hasExplicitRadius,
        advanced: advancedFilters,
      }),
    [selectedNeighborhood, freeTodayOnly, selectedTopics, radiusKm, hasExplicitRadius, advancedFilters],
  );
  const hasAnyActiveFilter = hasFilters || activeFilterCount > 0;

  const deckNeighbors = useMemo(
    () => neighbors.filter((person) => !skippedIds.includes(person.id)),
    [neighbors, skippedIds],
  );

  useEffect(() => {
    if (activeIndex >= deckNeighbors.length) {
      setActiveIndex(0);
    }
  }, [deckNeighbors.length, activeIndex]);

  useEffect(() => {
    if (!isSwitcherOpen && !isShareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSwitcherOpen(false);
        setIsShareOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSwitcherOpen, isShareOpen]);

  const currentPerson = deckNeighbors[activeIndex] ?? null;
  const nextPerson =
    deckNeighbors.length > 1
      ? deckNeighbors[(activeIndex + 1) % deckNeighbors.length]
      : null;

  const handleSwipeLeft = useCallback(
    (person: EnrichedNeighbor) => {
      setSkippedIds((prev) => (prev.includes(person.id) ? prev : [...prev, person.id]));
      setCardNonce((n) => n + 1);
      onNotify?.(`Skipped ${person.name} for now.`, 'info');
    },
    [onNotify],
  );

  const handleSwipeRight = useCallback(
    (person: EnrichedNeighbor) => {
      if (!favoritePersonIds.includes(person.id)) {
        onToggleFavorite(person.id);
      }
      if (deckNeighbors.length > 1) {
        setActiveIndex((prev) => (prev + 1) % deckNeighbors.length);
      }
      setCardNonce((n) => n + 1);
      onSayHello(person);
    },
    [deckNeighbors.length, favoritePersonIds, onSayHello, onToggleFavorite],
  );

  const handleResetSkipped = () => {
    setSkippedIds([]);
    setActiveIndex(0);
  };

  const handleShareClick = async () => {
    if (!currentPerson) return;
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/people/${currentPerson.id}`
        : `https://thirdplace.ke/people/${currentPerson.id}`;
    const payload = {
      title: `Meet ${currentPerson.name} · ThirdPlace Kenya`,
      text: `${currentPerson.name} is free for ${getPersonHeadline(currentPerson)} (${currentPerson.nextTime}) in ${currentPerson.neighborhood}.`,
      url: shareUrl,
    };

    if (canUseNativeShare()) {
      try {
        await navigator.share(payload);
        onNotify?.('Shared profile.', 'info');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    setCopiedLink(false);
    setIsShareOpen(true);
  };

  const handleCopyShareLink = async () => {
    if (!currentPerson) return;
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/people/${currentPerson.id}`
        : `https://thirdplace.ke/people/${currentPerson.id}`;
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      onNotify?.('Profile link copied.', 'info');
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const isFavorite = currentPerson ? favoritePersonIds.includes(currentPerson.id) : false;
  const headerAvatarPerson = nextPerson ?? currentPerson ?? neighbors[0] ?? null;

  return (
    <div className="md:hidden fixed inset-0 pb-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 bg-[#231917] text-[#FFF8F6] flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <header className="min-h-14 px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-3 shrink-0 bg-[#231917]">
        <button
          type="button"
          data-no-glass="true"
          onClick={onBack}
          aria-label="Go back"
          className="w-11 h-11 rounded-full bg-[#362825] border border-[#DDC0BA]/30 text-[#FFF8F6] inline-flex items-center justify-center active:scale-95 transition-transform cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <h2 className="font-title text-[17px] leading-[22px] font-medium text-[#FFF8F6] truncate text-center flex-1 px-1">
          {currentPerson ? getPersonHeadline(currentPerson) : 'Neighbors Nearby'}
        </h2>

        <button
          type="button"
          data-no-glass="true"
          onClick={() => setIsSwitcherOpen(true)}
          aria-label="Browse all neighbors and filter"
          className="w-11 h-11 rounded-full p-[1.5px] border border-[#DDC0BA]/55 overflow-hidden shrink-0 cursor-pointer active:scale-95 transition-transform bg-[#362825]"
        >
          {headerAvatarPerson ? (
            <SafeImage
              src={headerAvatarPerson.avatarUrl}
              alt={getMemberAvatarAlt(headerAvatarPerson.name)}
              width={88}
              height={88}
              eager
              fallbackInitials={headerAvatarPerson.name.slice(0, 2).toUpperCase()}
              wrapperClassName="w-full h-full rounded-full overflow-hidden bg-[#3D2E2A]"
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <span className="w-full h-full rounded-full flex items-center justify-center font-label text-xs text-[#FFF8F6]">
              {allNeighborsCount}
            </span>
          )}
        </button>
      </header>

      {/* Main Rounded Portrait Deck */}
      <div className="relative flex-1 min-h-0 mx-1.5 mb-1.5 rounded-[28px] overflow-hidden bg-[#2F2320]">
        {currentPerson ? (
          <>
            {/* Next card peeking underneath during drag */}
            {nextPerson && nextPerson.id !== currentPerson.id && (
              <div
                aria-hidden="true"
                className="absolute inset-0 z-0 rounded-[28px] overflow-hidden bg-[#2F2320] scale-[0.97] opacity-80"
              >
                <SafeImage
                  src={nextPerson.avatarUrl}
                  alt=""
                  width={900}
                  height={1400}
                  eager
                  fallbackInitials={nextPerson.name.slice(0, 2).toUpperCase()}
                  wrapperClassName="w-full h-full bg-[#2F2320]"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-[#231917]/35" />
              </div>
            )}

            <SwipeablePersonCard
              key={`${currentPerson.id}-${cardNonce}`}
              person={currentPerson}
              isFavorite={isFavorite}
              canSwipe={deckNeighbors.length > 0}
              prefersReducedMotion={prefersReducedMotion}
              onSwipeLeft={handleSwipeLeft}
              onSwipeRight={handleSwipeRight}
              onSelectNeighbor={onSelectNeighbor}
              onSayHello={onSayHello}
              onToggleFavorite={onToggleFavorite}
              onShare={handleShareClick}
            />
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 gap-4 bg-[#2C201D]">
            {allNeighborsCount === 0 && syncIssue ? (
              <>
                <p className="font-headline text-headline-md text-[#FFF8F6]">
                  Having trouble loading neighbors
                </p>
                <p className="font-body text-body-md text-[#FADCD5]/80 max-w-xs">
                  We couldn&apos;t reach ThirdPlace right now. Please retry.
                </p>
                {onRetrySync && (
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={onRetrySync}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
              </>
            ) : allNeighborsCount === 0 && syncLoading ? (
              <>
                <p className="font-headline text-headline-md text-[#FFF8F6]">
                  Loading neighbors…
                </p>
                <p className="font-body text-body-md text-[#FADCD5]/80 max-w-xs">
                  Fetching the latest neighbor cards nearby.
                </p>
              </>
            ) : allNeighborsCount === 0 ? (
              <>
                <p className="font-headline text-headline-md text-[#FFF8F6]">
                  No neighbors yet
                </p>
                <p className="font-body text-body-md text-[#FADCD5]/80 max-w-xs">
                  Be the first neighbor to share when you are free for coffee, walks, or conversation.
                </p>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={onOpenPostModal}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Post your card</span>
                </button>
              </>
            ) : neighbors.length > 0 ? (
              <>
                <p className="font-headline text-headline-md text-[#FFF8F6]">
                  You&apos;ve seen everyone nearby
                </p>
                <p className="font-body text-body-md text-[#FADCD5]/80 max-w-xs">
                  Bring back skipped neighbors to browse again, or check Open Tables.
                </p>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={handleResetSkipped}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Review skipped neighbors</span>
                </button>
              </>
            ) : hasAnyActiveFilter ? (
              <>
                <p className="font-headline text-headline-md text-[#FFF8F6]">
                  No neighbors match
                </p>
                <p className="font-body text-body-md text-[#FADCD5]/80 max-w-xs">
                  Try clearing your neighborhood or availability filter to see everyone nearby.
                </p>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => {
                    setSkippedIds([]);
                    setActiveIndex(0);
                    onResetFilters();
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                >
                  Show all neighbors
                </button>
              </>
            ) : (
              <>
                <p className="font-headline text-headline-md text-[#FFF8F6]">
                  No neighbors visible right now
                </p>
                <p className="font-body text-body-md text-[#FADCD5]/80 max-w-xs">
                  Refresh to load the latest neighbor cards nearby, or post your own card.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => {
                      setSkippedIds([]);
                      setActiveIndex(0);
                      onResetFilters();
                      onRetrySync?.();
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Show all neighbors</span>
                  </button>
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={onOpenPostModal}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#DDC0BA]/35 text-[#FFF8F6] font-label text-label-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Post your card</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Neighbor Switcher & Filter Bottom Sheet */}
      {isSwitcherOpen &&
        (typeof document !== 'undefined' ? (
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Browse neighbors and filter"
              data-testid="mobile-browse-filter-sheet"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setIsSwitcherOpen(false);
              }}
              className="fixed inset-0 z-[70] bg-[#231917]/75 backdrop-blur-sm flex items-end"
            >
              <div className="w-full max-h-[85dvh] bg-[#231917] text-[#FFF8F6] border-t border-[#DDC0BA]/20 rounded-t-3xl flex flex-col overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="w-10 h-1 rounded-full bg-[#DDC0BA]/35 mx-auto mt-3 shrink-0" />
                <div className="px-5 py-3 flex items-center justify-between border-b border-[#DDC0BA]/15 shrink-0">
                  <div>
                    <h2 className="font-title text-title-md text-[#FFF8F6]">Neighbors nearby</h2>
                    <p className="font-mono text-mono-sm text-[#FADCD5]/70 tabular-nums">
                      {neighbors.length} {neighbors.length === 1 ? 'person' : 'people'} showing
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {skippedIds.length > 0 && (
                      <button
                        type="button"
                        data-no-glass="true"
                        onClick={handleResetSkipped}
                        className="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#362825] text-[#FFF8F6] border border-[#DDC0BA]/25 font-label text-label-sm cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset ({skippedIds.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        setIsSwitcherOpen(false);
                        onOpenPostModal();
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Post card</span>
                    </button>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => setIsSwitcherOpen(false)}
                      aria-label="Close neighbors list"
                      className="w-11 h-11 rounded-full bg-[#362825] text-[#FFF8F6] inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Single Apply Filters Button */}
                <div className="px-5 py-3 border-b border-[#DDC0BA]/15 shrink-0">
                  <button
                    type="button"
                    data-no-glass="true"
                    data-testid="open-apply-filters-btn"
                    onClick={() => setIsFiltersOpen(true)}
                    className={`w-full min-h-[46px] px-4 py-2.5 rounded-full border inline-flex items-center justify-center gap-2 font-label text-[14px] font-medium cursor-pointer transition-colors ${
                      activeFilterCount > 0
                        ? 'bg-[#FFF8F6] text-[#231917] border-[#FFF8F6]'
                        : 'bg-[#362825] text-[#FFF8F6] border-[#DDC0BA]/25'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Apply filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </span>
                  </button>
                </div>

            {/* Neighbors List */}
            <div className="overflow-y-auto px-4 py-3 flex flex-col gap-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {neighbors.map((person) => {
                const isSelected = currentPerson?.id === person.id;
                const isSkipped = skippedIds.includes(person.id);
                return (
                  <button
                    key={person.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => {
                      const nextSkipped = skippedIds.filter((id) => id !== person.id);
                      const nextDeck = neighbors.filter((n) => !nextSkipped.includes(n.id));
                      const targetIndex = nextDeck.findIndex((n) => n.id === person.id);
                      setSkippedIds(nextSkipped);
                      setActiveIndex(targetIndex >= 0 ? targetIndex : 0);
                      setIsSwitcherOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#3D2E2A] border border-light-primary'
                        : 'bg-[#2F2320] border border-transparent'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[#362825]">
                      <SafeImage
                        src={person.avatarUrl}
                        alt={getMemberAvatarAlt(person.name)}
                        width={96}
                        height={96}
                        fallbackInitials={person.name.slice(0, 2).toUpperCase()}
                        wrapperClassName="w-full h-full bg-[#362825]"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-title text-[15px] font-semibold text-[#FFF8F6] truncate">
                          {person.name}
                        </p>
                        {isSkipped && (
                          <span className="font-mono text-[12px] text-[#DDC0BA]">Skipped</span>
                        )}
                      </div>
                      <p className="font-body text-[12px] text-[#FADCD5]/75 truncate">
                        {getPersonHeadline(person)} · {person.neighborhood}
                      </p>
                      <p className="font-mono text-[12px] text-[#FFB4A2] mt-0.5 truncate">
                        {person.nextTime}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            </div>
          </div>,
          document.body,
          )
        ) : null)}

      {/* Share Bottom Sheet (Fallback when navigator.share unavailable) */}
      {isShareOpen &&
        currentPerson &&
        (typeof document !== 'undefined' ? (
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Share ${currentPerson.name}`}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setIsShareOpen(false);
              }}
              className="fixed inset-0 z-[70] bg-[#231917]/75 backdrop-blur-sm flex items-end"
            >
              <div className="w-full bg-[#231917] text-[#FFF8F6] border-t border-[#DDC0BA]/20 rounded-t-3xl p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-title text-title-md text-[#FFF8F6]">
                      Share {currentPerson.name}
                    </h2>
                    <p className="font-body text-body-sm text-[#FADCD5]/75">
                      {getPersonHeadline(currentPerson)} · {currentPerson.neighborhood}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => setIsShareOpen(false)}
                    aria-label="Close share sheet"
                    className="w-11 h-11 rounded-full bg-[#362825] text-[#FFF8F6] inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-col gap-2.5">
                  <a
                    href={buildWhatsAppShareUrl({
                      title: `Meet ${currentPerson.name} · ThirdPlace Kenya`,
                      text: `${currentPerson.name} is free for ${getPersonHeadline(currentPerson)} (${currentPerson.nextTime}) in ${currentPerson.neighborhood}.`,
                      url:
                        typeof window !== 'undefined'
                          ? `${window.location.origin}/people/${currentPerson.id}`
                          : `https://thirdplace.ke/people/${currentPerson.id}`,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsShareOpen(false)}
                    className="min-h-[48px] w-full rounded-2xl bg-light-tertiary text-light-on-tertiary font-label text-label-lg inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Share via WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={handleCopyShareLink}
                    className="min-h-[48px] w-full rounded-2xl bg-[#362825] text-[#FFF8F6] border border-[#DDC0BA]/20 font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-4 h-4 text-[#6CE5D6]" aria-hidden="true" />
                        <span>Link copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copy profile link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        ) : null)}
      <MobileApplyFiltersSheet
        isOpen={isFiltersOpen}
        initialNeighborhood={selectedNeighborhood}
        initialFreeToday={freeTodayOnly}
        initialTopics={selectedTopics}
        initialRadiusKm={hasExplicitRadius ? radiusKm : null}
        initialAdvanced={advancedFilters}
        hasReferenceLocation={hasReferenceLocation}
        onRequestLocation={onRequestLocation}
        onApply={(payload) => {
          if (onApplyFilters) {
            onApplyFilters(payload);
          } else {
            onChangeNeighborhood(payload.neighborhood);
            if (payload.freeTodayOnly !== freeTodayOnly) {
              onToggleFreeToday();
            }
          }
        }}
        onClose={() => setIsFiltersOpen(false)}
      />
    </div>
  );
};
