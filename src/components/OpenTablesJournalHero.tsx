import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Armchair,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import { IMAGES } from '../assets/images';
import { OpenTable } from '../data/neighbors';
import { usePreferences } from '../contexts/AppPreferencesContext';
import {
  getHonestPlaceDescription,
  getHonestVenueAlt,
  isOsmSuggestedPlace,
  aiIllustrationAlt,
} from '../lib/placeInfo';
import { SafeImage } from './SafeImage';

function getCategoryFallbackImage(category?: string): string {
  switch (category) {
    case 'Parks & Trails':
      return IMAGES.kenyaKaruraWalk;
    case 'Lakeside & Coast':
      return IMAGES.kenyaCoastDiani;
    case 'Culture & Heritage':
      return IMAGES.kenyaMuseumCourtyard;
    case 'Markets & Music':
      return IMAGES.placeK1Courtyard;
    default:
      return IMAGES.kenyaBaoCoffeeTable;
  }
}

interface OpenTablesJournalHeroProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  favoriteTableIds?: string[];
  onSelectPlace: (place: OpenTable) => void;
  onToggleJoinTable: (tableId: string) => void;
  onToggleFavoriteTable?: (tableId: string) => void;
  onOpenHostModal: () => void;
}

interface FlipState {
  from: number;
  to: number;
  direction: 'next' | 'prev';
}

const LEFT_STACK_OFFSETS = [
  { offset: -20, scale: 0.96, brightness: 'brightness-95', z: 18 },
  { offset: -38, scale: 0.92, brightness: 'brightness-90', z: 16 },
  { offset: -54, scale: 0.88, brightness: 'brightness-85', z: 14 },
  { offset: -68, scale: 0.84, brightness: 'brightness-75', z: 12 },
];

const RIGHT_STACK_OFFSETS = [
  { offset: 20, scale: 0.96, brightness: 'brightness-95', z: 18 },
  { offset: 38, scale: 0.92, brightness: 'brightness-90', z: 16 },
  { offset: 54, scale: 0.88, brightness: 'brightness-85', z: 14 },
  { offset: 68, scale: 0.84, brightness: 'brightness-75', z: 12 },
];

const JournalLeftPage: React.FC<{
  place: OpenTable;
  onSelectPlace: (place: OpenTable) => void;
}> = ({ place, onSelectPlace }) => {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectPlace(place)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectPlace(place);
        }
      }}
      className="relative w-full h-full min-h-[340px] md:min-h-[390px] lg:min-h-[420px] bg-[#FAF4EB] text-[#231917] rounded-l-[16px] md:rounded-l-[22px] overflow-hidden p-4 sm:p-5 md:p-6 lg:p-7 flex flex-col justify-between gap-3 cursor-pointer select-none border-r border-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-light-primary"
    >
      {/* Subtle lined-paper background pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35 bg-[radial-gradient(#8A726C_0.6px,transparent_0.6px)] [background-size:14px_14px]"
      />
      {/* Spine inner shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-black/15 via-black/5 to-transparent z-10"
      />

      {/* Top Metadata & Category Stamp */}
      <div className="relative z-[1] flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="font-mono text-[12px] leading-[16px] uppercase tracking-wider text-light-tertiary text-pretty break-words">
            {place.area}, {place.city}
          </span>
          <span className="font-mono text-[12px] leading-[17px] text-[#6E5A54] tabular-nums text-pretty">
            {isOsmSuggestedPlace(place) ? 'Open public venue' : place.schedule}
          </span>
        </div>

        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border border-[#DDC0BA] bg-white/80 font-mono text-[12px] leading-[16px] text-[#56423D] shrink-0">
          {place.category}
        </span>
      </div>

      {/* Main Journal Note */}
      <div className="relative z-[1] flex flex-col gap-1.5 md:gap-2 my-auto py-1">
        <h2 className="font-headline text-[20px] leading-[24px] sm:text-[23px] sm:leading-[28px] md:text-[26px] md:leading-[31px] lg:text-[28px] lg:leading-[33px] font-medium text-[#231917] text-balance line-clamp-2">
          {place.placeName}
        </h2>
        <p className="font-title text-[12.5px] leading-[17px] md:text-[14px] md:leading-[19px] font-semibold text-light-primary text-pretty">
          {place.title}
        </p>
        <p className="font-body text-[12.5px] leading-[18px] sm:text-[13px] sm:leading-[19px] text-[#56423D] line-clamp-3 md:line-clamp-4 text-pretty">
          {getHonestPlaceDescription(place, place.whyVisit)}
        </p>
      </div>

      {/* Bottom Scrapbook Card Note */}
      <div className="relative z-[1] pt-2.5 border-t border-[#DDC0BA]/80 flex items-end justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-0.5">
          <p className="font-body text-[12px] leading-[17px] text-[#56423D] text-pretty">
            {isOsmSuggestedPlace(place) ? (
              'Suggested public place · not a hosted event'
            ) : (
              <>
                Hosted by <span className="font-semibold text-[#231917]">{place.hostName}</span>
              </>
            )}
          </p>
          <p className="font-mono text-[11.5px] leading-[16px] text-[#755F59] text-pretty">
            {isOsmSuggestedPlace(place) && (!place.entryFeeKes || place.entryFeeKes <= 0)
              ? 'Confirm pricing onsite'
              : place.entryInfo}
          </p>
        </div>
        <span className="hidden md:inline-flex items-center gap-1 font-label text-label-sm text-light-primary shrink-0">
          <span>Details</span>
          <ArrowRight className="w-[14px] h-[14px]" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
};

const JournalRightPage: React.FC<{
  place: OpenTable;
  onSelectPlace: (place: OpenTable) => void;
}> = ({ place, onSelectPlace }) => {
  const displayGoing = place.goingNum;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectPlace(place)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectPlace(place);
        }
      }}
      className="relative w-full h-full bg-[#EFE5DA] rounded-r-[16px] md:rounded-r-[22px] overflow-hidden cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white"
    >
      {/* Spine inner shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-black/25 via-black/5 to-transparent z-10"
      />

      <SafeImage
        src={place.imageUrl || getCategoryFallbackImage(place.category)}
        alt={getHonestVenueAlt(place)}
        width={740}
        height={820}
        eager
        fallbackLabel={place.placeName}
        className="w-full h-full object-cover"
      />

      {/* Subtle corner photo stamp */}
      <div className="absolute top-3 right-3 md:top-4 md:right-4 z-[2] bg-black/45 backdrop-blur-sm text-white px-2.5 py-1 rounded-md">
        <span className="font-mono text-[12px] leading-[16px] tracking-wide">{place.category}</span>
      </div>

      {/* Bottom Scrim Overlay */}
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 md:p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent z-[2] flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <span className="font-mono text-[12px] leading-[16px] md:text-mono-sm text-white/90 tabular-nums shrink-0">
            {isOsmSuggestedPlace(place) ? 'Public place' : `${displayGoing} going`}
          </span>
          <span className="font-body text-[12px] leading-[16px] text-white/85 text-pretty hidden sm:inline">
            {place.bestTime}
          </span>
        </div>
        <p className="font-body text-[12px] leading-[17px] md:text-[13px] text-white/90 line-clamp-2 hidden sm:block">
          {place.highlights.slice(0, 3).join(' · ')}
        </p>
      </div>
    </div>
  );
};

export const OpenTablesJournalHero: React.FC<OpenTablesJournalHeroProps> = ({
  tables,
  joinedTableIds,
  favoriteTableIds = [],
  onSelectPlace,
  onToggleJoinTable,
  onToggleFavoriteTable,
  onOpenHostModal,
}) => {
  const { dataSaver } = usePreferences();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipState, setFlipState] = useState<FlipState | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const hasDoneInitialFlipRef = useRef(false);

  const total = tables.length;
  const safeIndex = total > 0 ? currentIndex % total : 0;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const triggerFlip = (targetIdx: number, direction: 'next' | 'prev') => {
    if (total <= 1 || flipState !== null) return;
    const normalized = ((targetIdx % total) + total) % total;
    if (normalized === safeIndex) return;

    if (prefersReducedMotion) {
      setCurrentIndex(normalized);
      return;
    }

    setFlipState({
      from: safeIndex,
      to: normalized,
      direction,
    });
  };

  const handleNext = () => triggerFlip(safeIndex + 1, 'next');
  const handlePrev = () => triggerFlip(safeIndex - 1, 'prev');

  // Auto-flip pages when active; pause on hover, focus, reduced motion, data saver, or explicit Pause button.
  useEffect(() => {
    if (isPaused || userPaused || prefersReducedMotion || dataSaver || total <= 1 || flipState !== null) return;
    const delayMs = hasDoneInitialFlipRef.current ? 4500 : 2800;
    const timer = window.setTimeout(() => {
      hasDoneInitialFlipRef.current = true;
      setFlipState({
        from: safeIndex,
        to: (safeIndex + 1) % total,
        direction: 'next',
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isPaused, userPaused, prefersReducedMotion, dataSaver, total, flipState, safeIndex]);

  useEffect(() => {
    if (total <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      if (e.key === 'ArrowRight') {
        triggerFlip(safeIndex + 1, 'next');
      } else if (e.key === 'ArrowLeft') {
        triggerFlip(safeIndex - 1, 'prev');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [safeIndex, total, flipState, prefersReducedMotion]);

  if (total === 0) {
    return (
      <section
        aria-label="Open tables journal showcase"
        className="relative w-full overflow-hidden bg-gradient-to-b from-[#231917] via-[#3A2823] to-[#231917] text-white py-10 md:py-14"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.08)_0%,transparent_70%)]"
        />
        <div className="relative z-10 max-w-[1280px] mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 flex flex-col items-start gap-3">
            <h1
              className="font-headline text-[34px] leading-[40px] md:text-[46px] md:leading-[52px] font-medium text-white tracking-tight"
              data-design-text-token="display-lg"
            >
              Open Tables
            </h1>
            <p className="font-body text-body-lg text-white/90 max-w-xl text-pretty">
              Explore welcoming cafes, forest walks, book tables, and neighborhood hangouts across Kenya, or share a table of your own.
            </p>
            <button
              type="button"
              onClick={onOpenHostModal}
              className="mt-1 min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Share a place or table</span>
            </button>
          </div>
          <div className="md:col-span-5">
            <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-white/20 shadow-xl bg-black/25">
              <SafeImage
                src={IMAGES.kenyaBaoCoffeeTable}
                alt={aiIllustrationAlt('a community cafe table with coffee and a bao board')}
                width={640}
                height={400}
                eager
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  const currentPlace = tables[safeIndex];
  const isCurrentSuggested = isOsmSuggestedPlace(currentPlace);
  const isCurrentJoined = isCurrentSuggested
    ? favoriteTableIds.includes(currentPlace.id)
    : joinedTableIds.includes(currentPlace.id);
  const isCurrentOwnTable = Boolean(currentPlace.isOwnTable && !isCurrentSuggested);

  const staticLeftIndex = flipState
    ? flipState.direction === 'next'
      ? flipState.from
      : flipState.to
    : safeIndex;

  const staticRightIndex = flipState
    ? flipState.direction === 'next'
      ? flipState.to
      : flipState.from
    : safeIndex;

  const staticLeftPlace = tables[staticLeftIndex];
  const staticRightPlace = tables[staticRightIndex];

  return (
    <section
      aria-label="Open tables journal showcase"
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#231917] via-[#3A2823] to-[#231917] text-white pt-6 pb-7 md:pt-8 md:pb-8"
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Ambient backdrop vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.08)_0%,transparent_70%)]"
      />

      <div className="relative z-10 max-w-[1280px] mx-auto px-gutter-md md:px-page-margin flex flex-col items-center">
        {/* Centered Header Title & Page Counter */}
        <div className="flex flex-col items-center text-center gap-1.5 mb-7 md:mb-9">
          <h1
            className="font-headline text-[34px] leading-[40px] md:text-[46px] md:leading-[52px] font-medium text-white tracking-tight"
            data-design-text-token="display-lg"
          >
            Open Tables
          </h1>
          <div className="flex items-center gap-2 font-mono text-mono-sm text-white/75 tabular-nums">
            <BookOpen className="w-[15px] h-[15px]" aria-hidden="true" />
            <span>
              {total > 1 ? `Page ${safeIndex + 1} of ${total} · ${currentPlace.city}` : currentPlace.city}
            </span>
          </div>
        </div>

        {/* Mobile Single-Card Flip View (< 640px) */}
        <div className="sm:hidden w-full max-w-[360px] mx-auto">
          <AnimatePresence mode="wait">
            <motion.article
              key={currentPlace.id}
              role="button"
              tabIndex={0}
              initial={prefersReducedMotion ? false : { opacity: 0, rotateY: flipState?.direction === 'prev' ? -18 : 18, scale: 0.97 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, rotateY: flipState?.direction === 'prev' ? 18 : -18, scale: 0.97 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => onSelectPlace(currentPlace)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPlace(currentPlace);
                }
              }}
              className="w-full rounded-2xl overflow-hidden bg-[#FAF4EB] text-[#231917] shadow-[0_22px_50px_rgba(18,12,10,0.5)] cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <div className="relative aspect-[16/10] w-full bg-[#EFE5DA] overflow-hidden">
                <SafeImage
                  src={currentPlace.imageUrl || getCategoryFallbackImage(currentPlace.category)}
                  alt={getHonestVenueAlt(currentPlace)}
                  width={640}
                  height={400}
                  eager
                  fallbackLabel={currentPlace.placeName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3 bg-black/55 backdrop-blur-sm text-white px-2.5 py-1 rounded-md">
                  <span className="font-mono text-[12px] leading-[16px] tracking-wide">{currentPlace.category}</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <span className="font-mono text-[12px] leading-[16px] text-white/95 tabular-nums shrink-0">
                    {isOsmSuggestedPlace(currentPlace) ? 'Public place' : `${currentPlace.goingNum} going`}
                  </span>
                  <span className="font-mono text-[12px] leading-[16px] text-white/85 text-pretty">
                    {currentPlace.bestTime}
                  </span>
                </div>
              </div>

              <div className="p-4 flex flex-col gap-2">
                <span className="font-mono text-[12px] leading-[17px] text-light-tertiary text-pretty">
                  {currentPlace.area}, {currentPlace.city} ·{' '}
                  {isOsmSuggestedPlace(currentPlace) ? 'Open public venue' : currentPlace.schedule}
                </span>
                <h2 className="font-headline text-[22px] leading-[27px] font-medium text-[#231917] text-balance">
                  {currentPlace.placeName}
                </h2>
                <p className="font-title text-[13px] leading-[18px] font-semibold text-light-primary text-pretty">
                  {currentPlace.title}
                </p>
                <p className="font-body text-body-md text-[#56423D] line-clamp-3 text-pretty">
                  {getHonestPlaceDescription(currentPlace, currentPlace.whyVisit)}
                </p>
                <div className="pt-2.5 mt-1 border-t border-[#DDC0BA]/80 flex items-end justify-between gap-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-body text-[12px] leading-[17px] text-[#56423D] text-pretty">
                      {isOsmSuggestedPlace(currentPlace) ? (
                        'Suggested public place · not a hosted event'
                      ) : (
                        <>
                          Hosted by <strong className="text-[#231917]">{currentPlace.hostName}</strong>
                        </>
                      )}
                    </span>
                    <span className="font-mono text-[11.5px] leading-[16px] text-[#755F59] text-pretty">
                      {isOsmSuggestedPlace(currentPlace) &&
                      (!currentPlace.entryFeeKes || currentPlace.entryFeeKes <= 0)
                        ? 'Confirm pricing onsite'
                        : currentPlace.entryInfo}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-label text-label-md text-light-primary shrink-0">
                    <span>Details</span>
                    <ArrowRight className="w-[15px] h-[15px]" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>

        {/* Tablet & Desktop 3D Open Book + Fanned Page Stacks (>= 640px) */}
        <div className="hidden sm:flex relative w-full items-center justify-center py-2">
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className="relative w-full max-w-[600px] md:max-w-[700px] lg:max-w-[820px] min-h-[340px] md:min-h-[390px] lg:min-h-[420px]"
          >
            {/* Left Fanned Page Stack (Click to flip backward) */}
            {total > 1 && LEFT_STACK_OFFSETS.map((layer, idx) => {
              const stackPlace = tables[((safeIndex - (idx + 1)) % total + total) % total];
              return (
                <button
                  key={`left-stack-${idx}`}
                  type="button"
                  data-no-glass="true"
                  onClick={handlePrev}
                  aria-label={`Previous page: ${stackPlace.placeName}`}
                  style={{
                    transform: `translateX(${layer.offset}px) scale(${layer.scale})`,
                    zIndex: layer.z,
                  }}
                  className={`hidden sm:block absolute inset-y-0 left-0 w-1/2 rounded-l-[20px] overflow-hidden border border-black/15 shadow-lg transition-transform duration-200 hover:-translate-x-1 cursor-pointer bg-[#ECE3D6] ${layer.brightness}`}
                >
                  {stackPlace.imageUrl ? (
                    <img
                      src={stackPlace.imageUrl}
                      alt=""
                      width={370}
                      height={410}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-80"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#ECE3D6]" />
                  )}
                </button>
              );
            })}

            {/* Right Fanned Page Stack (Click to flip forward) */}
            {total > 1 && RIGHT_STACK_OFFSETS.map((layer, idx) => {
              const stackPlace = tables[(safeIndex + idx + 1) % total];
              return (
                <button
                  key={`right-stack-${idx}`}
                  type="button"
                  data-no-glass="true"
                  onClick={handleNext}
                  aria-label={`Next page: ${stackPlace.placeName}`}
                  style={{
                    transform: `translateX(${layer.offset}px) scale(${layer.scale})`,
                    zIndex: layer.z,
                  }}
                  className={`hidden sm:block absolute inset-y-0 right-0 w-1/2 rounded-r-[20px] overflow-hidden border border-black/15 shadow-lg transition-transform duration-200 hover:translate-x-1 cursor-pointer bg-[#ECE3D6] ${layer.brightness}`}
                >
                  {stackPlace.imageUrl ? (
                    <img
                      src={stackPlace.imageUrl}
                      alt=""
                      width={370}
                      height={410}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#ECE3D6]" />
                  )}
                </button>
              );
            })}

            {/* Center Open Book Spread Stage with 3D Perspective */}
            <div className="relative z-30 w-full h-full [perspective:1800px] shadow-[0_28px_60px_rgba(18,12,10,0.55)] rounded-[16px] md:rounded-[22px]">
              {/* Static Base Spread */}
              <div className="w-full h-full grid grid-cols-2 items-stretch rounded-[16px] md:rounded-[22px] overflow-hidden">
                <div className="w-full h-full overflow-hidden">
                  <JournalLeftPage place={staticLeftPlace} onSelectPlace={onSelectPlace} />
                </div>
                <div className="relative w-full h-full min-h-[340px] md:min-h-[390px] lg:min-h-[420px] overflow-hidden">
                  <JournalRightPage
                    place={staticRightPlace}
                    onSelectPlace={onSelectPlace}
                  />
                </div>
              </div>

              {/* Center Book Spine Shadow Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-black/25 z-30"
              />

              {/* Animated 3D Flipping Leaf */}
              {flipState && flipState.direction === 'next' && (
                <motion.div
                  key={`flip-next-${flipState.from}-${flipState.to}`}
                  initial={{ rotateY: 0 }}
                  animate={{ rotateY: -180 }}
                  transition={{
                    duration: 0.62,
                    ease: [0.36, 0.04, 0.22, 1],
                  }}
                  onAnimationComplete={() => {
                    setCurrentIndex(flipState.to);
                    setFlipState(null);
                  }}
                  style={{
                    transformOrigin: 'left center',
                    transformStyle: 'preserve-3d',
                  }}
                  className="absolute inset-y-0 right-0 w-1/2 z-40 pointer-events-none"
                >
                  {/* Front of leaf: Outgoing Right Page */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 rounded-r-[16px] md:rounded-r-[22px] overflow-hidden shadow-xl"
                  >
                    <JournalRightPage
                      place={tables[flipState.from]}
                      onSelectPlace={onSelectPlace}
                    />
                  </div>
                  {/* Back of leaf: Incoming Left Page */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="absolute inset-0 rounded-l-[16px] md:rounded-l-[22px] overflow-hidden shadow-xl"
                  >
                    <JournalLeftPage
                      place={tables[flipState.to]}
                      onSelectPlace={onSelectPlace}
                    />
                  </div>
                </motion.div>
              )}

              {flipState && flipState.direction === 'prev' && (
                <motion.div
                  key={`flip-prev-${flipState.from}-${flipState.to}`}
                  initial={{ rotateY: 0 }}
                  animate={{ rotateY: 180 }}
                  transition={{
                    duration: 0.62,
                    ease: [0.36, 0.04, 0.22, 1],
                  }}
                  onAnimationComplete={() => {
                    setCurrentIndex(flipState.to);
                    setFlipState(null);
                  }}
                  style={{
                    transformOrigin: 'right center',
                    transformStyle: 'preserve-3d',
                  }}
                  className="absolute inset-y-0 left-0 w-1/2 z-40 pointer-events-none"
                >
                  {/* Front of leaf: Outgoing Left Page */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 rounded-l-[16px] md:rounded-l-[22px] overflow-hidden shadow-xl"
                  >
                    <JournalLeftPage
                      place={tables[flipState.from]}
                      onSelectPlace={onSelectPlace}
                    />
                  </div>
                  {/* Back of leaf: Incoming Right Page */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="absolute inset-0 rounded-r-[16px] md:rounded-r-[22px] overflow-hidden shadow-xl"
                  >
                    <JournalRightPage
                      place={tables[flipState.to]}
                      onSelectPlace={onSelectPlace}
                    />
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Circular Action Dock (matching the video's bottom icon dock) */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="mt-7 md:mt-9 flex items-center justify-center gap-3"
        >
          {total > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              disabled={flipState !== null}
              aria-label="Previous open table page"
              title="Previous page"
              className="w-11 h-11 rounded-full bg-white/95 hover:bg-white text-[#231917] shadow-lg flex items-center justify-center transition-transform duration-state-change hover:scale-105 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectPlace(currentPlace)}
            aria-label={`View visitor details for ${currentPlace.placeName}`}
            title="Visitor info"
            className="w-11 h-11 rounded-full bg-white/95 hover:bg-white text-[#231917] shadow-lg flex items-center justify-center transition-transform duration-state-change hover:scale-105 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </button>

          {isCurrentOwnTable ? (
            <span
              title="You're hosting this table"
              className="min-h-[44px] px-4 rounded-full bg-white/95 text-[#1B4D26] shadow-lg inline-flex items-center gap-1.5 font-label text-label-md"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Hosting</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() =>
                isCurrentSuggested && onToggleFavoriteTable
                  ? onToggleFavoriteTable(currentPlace.id)
                  : onToggleJoinTable(currentPlace.id)
              }
              aria-label={
                isCurrentSuggested
                  ? isCurrentJoined
                    ? `Place saved: ${currentPlace.placeName}`
                    : `Save place: ${currentPlace.placeName}`
                  : isCurrentJoined
                    ? `Seat saved at ${currentPlace.placeName}`
                    : `Save seat at ${currentPlace.placeName}`
              }
              aria-pressed={isCurrentJoined}
              title={
                isCurrentSuggested
                  ? isCurrentJoined
                    ? 'Place saved'
                    : 'Save place'
                  : isCurrentJoined
                    ? 'Seat saved'
                    : 'Save my seat'
              }
              className={`w-11 h-11 rounded-full shadow-lg flex items-center justify-center transition-all duration-state-change hover:scale-105 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                isCurrentJoined
                  ? 'bg-light-tertiary text-white'
                  : 'bg-white/95 hover:bg-white text-[#231917]'
              }`}
            >
              {isCurrentSuggested ? (
                <Heart className={`w-5 h-5 ${isCurrentJoined ? 'fill-current' : ''}`} aria-hidden="true" />
              ) : isCurrentJoined ? (
                <Check className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Armchair className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHostModal}
            aria-label="Share a place or open table"
            title="Share a place or table"
            className="w-11 h-11 rounded-full bg-white/95 hover:bg-white text-[#231917] shadow-lg flex items-center justify-center transition-transform duration-state-change hover:scale-105 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>

          {total > 1 && (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-pressed={userPaused}
              aria-label={userPaused ? 'Play carousel rotation' : 'Pause carousel rotation'}
              title={userPaused ? 'Play rotation' : 'Pause rotation'}
              className="min-h-[44px] px-4 rounded-full bg-white/95 hover:bg-white text-[#231917] shadow-lg inline-flex items-center gap-1.5 font-label text-label-md transition-transform duration-state-change hover:scale-105 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {userPaused ? (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}

          {total > 1 && (
            <button
              type="button"
              onClick={handleNext}
              disabled={flipState !== null}
              aria-label="Next open table page"
              title="Next page"
              className="w-11 h-11 rounded-full bg-white/95 hover:bg-white text-[#231917] shadow-lg flex items-center justify-center transition-transform duration-state-change hover:scale-105 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
