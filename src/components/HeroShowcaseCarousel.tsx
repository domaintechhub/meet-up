import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { IMAGES } from '../assets/images';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import type { Neighbor, OpenTable } from '../data/neighbors';
import { isTableEnded } from '../lib/dates';
import { getHonestVenueAlt, isOsmSuggestedPlace, aiIllustrationAlt } from '../lib/placeInfo';
import { isNonVenuePlaceholder, isPrivateHomeNeighbor } from '../lib/validation';
import { SafeImage } from './SafeImage';

interface HeroShowcaseCarouselProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  onSelectNeighbor: (person: Neighbor) => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  slides?: CarouselSlide[];
  kicker?: string;
  titleLine1?: string;
  titleLine2?: string;
  primaryCtaLabel?: string;
  onPrimaryCta?: () => void;
  sectionLabel?: string;
  slideAriaLabel?: string;
}

export interface CarouselSlide {
  id: string;
  headline: string;
  quote: string;
  author: string;
  neighborhood: string;
  meta?: string;
  spotLabel: string;
  imageUrl?: string;
  imageAlt?: string;
  initials?: string;
  ctaLabel: string;
  onAction: () => void;
}

const AUTO_ADVANCE_MS = 4200;

type HeroViewport = 'wide' | 'desktop' | 'tablet' | 'mobile';

function getViewportFromWidth(w: number): HeroViewport {
  if (w >= 1280) return 'wide';
  if (w >= 1024) return 'desktop';
  if (w >= 768) return 'tablet';
  return 'mobile';
}

function getInitialViewport(): HeroViewport {
  if (typeof window === 'undefined') return 'wide';
  return getViewportFromWidth(window.innerWidth);
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const HeroShowcaseCarousel: React.FC<HeroShowcaseCarouselProps> = ({
  neighbors,
  openTables,
  onSelectNeighbor,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  slides: customSlides,
  kicker,
  titleLine1,
  titleLine2,
  primaryCtaLabel,
  onPrimaryCta,
  sectionLabel,
  slideAriaLabel,
}) => {
  const { dataSaver } = usePreferences();
  const t = useT();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(getInitialReducedMotion);
  const [viewport, setViewport] = useState<HeroViewport>(getInitialViewport);

  const prevActiveIndexRef = useRef<number>(0);

  // Build slides from live safe neighbors and upcoming hosted tables only
  const safeNeighbors = neighbors.filter((person) => !isPrivateHomeNeighbor(person));
  const hostedUpcomingTables = openTables.filter(
    (table) =>
      !isOsmSuggestedPlace(table) &&
      !isTableEnded(table) &&
      !isNonVenuePlaceholder(table.placeName),
  );

  const neighborSlides: CarouselSlide[] = safeNeighbors.slice(0, 6).map((person) => {
    const firstName = person.name.split(' ')[0];
    return {
      id: person.id,
      headline: `${person.statusLabel} · ${person.nextTime}`,
      quote: person.cardBio,
      author: person.name,
      neighborhood: person.neighborhood,
      spotLabel: person.defaultSpot,
      imageUrl: person.avatarUrl,
      initials: person.initials || person.name.slice(0, 2).toUpperCase(),
      ctaLabel: `View ${firstName}'s schedule`,
      onAction: () => onSelectNeighbor(person),
    };
  });

  const openTableSlides: CarouselSlide[] = hostedUpcomingTables.slice(0, 3).map((table) => ({
    id: `open-table-${table.id}`,
    headline: table.title.trim() || table.placeName.trim(),
    quote:
      table.description.trim() ||
      table.whyVisit.trim() ||
      table.schedule.trim() ||
      table.locationAndTime.trim(),
    author:
      table.hostName.trim() && table.hostName.trim().toLowerCase() !== 'local open table'
        ? `Open table · ${table.hostName.trim()}`
        : 'Hosted open table',
    neighborhood: [table.area, table.city].filter(Boolean).join(', '),
    spotLabel: table.placeName.trim() || table.title.trim(),
    imageUrl: table.imageUrl,
    initials: 'OT',
    ctaLabel: 'See open tables',
    onAction: onNavigateOpenTables,
  }));

  const activeSlides: CarouselSlide[] = [...neighborSlides, ...openTableSlides];

  const invitationSlide: CarouselSlide = {
    id: 'invitation',
    headline: 'Share a neighborhood table',
    quote: 'Start the conversation nearby. Post when you are free for coffee, walks, or a quiet table.',
    author: 'ThirdPlace Kenya',
    neighborhood: 'Nairobi · Mombasa · Kisumu',
    spotLabel: 'Warm courtyard coffee table (illustration)',
    imageUrl: IMAGES.heroNairobiThirdplace,
    initials: 'TP',
    ctaLabel: 'Share free hours',
    onAction: onNavigatePost,
  };

  const slides: CarouselSlide[] =
    customSlides !== undefined
      ? customSlides.length > 0
        ? customSlides
        : [invitationSlide]
      : activeSlides.length
        ? activeSlides
        : [invitationSlide];
  const total = slides.length;
  const safeActiveIndex = activeIndex < total ? activeIndex : 0;

  useEffect(() => {
    if (activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(motionQuery.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    motionQuery.addEventListener('change', onMotionChange);

    const updateViewport = () => {
      setViewport(getViewportFromWidth(window.innerWidth));
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);

    return () => {
      motionQuery.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion || dataSaver || total <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, dataSaver, total, safeActiveIndex]);

  useEffect(() => {
    prevActiveIndexRef.current = safeActiveIndex;
  }, [safeActiveIndex]);

  const handlePrev = () => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const getRelativeOffset = (index: number, baseActive = safeActiveIndex): number => {
    let diff = (index - baseActive + total) % total;
    const half = Math.floor(total / 2);
    if (diff > half) diff -= total;
    return diff;
  };

  const activeSlide = slides[safeActiveIndex] || slides[0];
  const isWide = viewport === 'wide';
  const isDesktop = viewport === 'desktop';

  return (
    <section
      aria-label={sectionLabel ?? 'Featured neighborhood meetups'}
      className="relative w-full min-h-0 md:min-h-[690px] lg:min-h-[736px] overflow-hidden bg-gradient-to-b from-[#1B4D26] via-[#2B6334] via-50% to-light-surface pt-6 pb-10 md:pt-14 md:pb-16 flex flex-col justify-center"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Luminous atmospheric mesh glows matching the warm Kenyan hero palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/3 h-80 w-96 rounded-full bg-[#F2C39B]/45 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/4 h-80 w-96 rounded-full bg-[#E5A97C]/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-light-surface via-light-surface/75 to-transparent"
      />

      <div className="relative z-10 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin flex flex-col items-center">
        {/* Centered Kicker + Headline */}
        <div className="flex flex-col items-center text-center gap-2 max-w-2xl mb-6 md:mb-10">
          <p
            className="font-mono text-mono-sm text-white/95 tracking-wide"
            data-design-text-token="mono-sm"
          >
            {kicker ?? t('hero.kicker')}
          </p>
          <h1
            className="font-headline text-[30px] leading-[36px] sm:text-[36px] sm:leading-[42px] md:text-[52px] md:leading-[58px] font-medium tracking-tight text-white text-balance"
            data-design-text-token="display-lg"
          >
            {titleLine1 ?? t('hero.titleLine1')}
            <br />
            {titleLine2 ?? t('hero.titleLine2')}
          </h1>
        </div>

        {/* Static single-feature hero when <= 1 slide (no carousel track, swipe, or tablist) */}
        {total <= 1 ? (
          <article
            data-testid="hero-static-feature"
            className="w-full max-w-[860px] rounded-2xl bg-white p-2.5 shadow-[0_24px_60px_rgba(35,25,23,0.16)] grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-0 items-stretch"
          >
            <div className="md:col-span-6 order-2 md:order-1 flex flex-col justify-between p-4 lg:p-6 xl:p-7 text-left gap-4">
              <h2 className="font-headline text-[24px] leading-[30px] lg:text-[28px] lg:leading-[34px] font-medium text-[#231917] text-balance">
                {activeSlide.headline}
              </h2>

              <div className="flex flex-col gap-3">
                <p className="font-body text-body-md text-[#56423D] text-pretty">
                  &ldquo;{activeSlide.quote}&rdquo;
                </p>
                <div className="flex flex-col gap-2">
                  <p className="font-body text-body-sm text-[#755F59] truncate">
                    {activeSlide.meta ?? `${activeSlide.author} · ${activeSlide.neighborhood}`}
                  </p>
                  <button
                    type="button"
                    onClick={activeSlide.onAction}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 -ml-3 font-label text-label-md text-light-primary hover:text-light-primary-container transition-colors duration-state-change w-fit whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-full"
                  >
                    <span>{activeSlide.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="md:col-span-6 order-1 md:order-2 aspect-[16/10] md:aspect-auto md:min-h-[320px] rounded-xl overflow-hidden relative bg-light-surface-container">
              <SafeImage
                src={activeSlide.imageUrl}
                alt={
                  activeSlide.imageAlt ??
                  (activeSlide.id.startsWith('open-table-')
                    ? getHonestVenueAlt({ placeName: activeSlide.spotLabel })
                    : aiIllustrationAlt(`${activeSlide.spotLabel} scene for ${activeSlide.author}`))
                }
                width={860}
                height={640}
                eager
                fallbackInitials={activeSlide.initials}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none">
                <span className="font-label text-label-md text-white tracking-tight">
                  {activeSlide.spotLabel}
                </span>
              </div>
            </div>
          </article>
        ) : viewport !== 'mobile' ? (
          <div
            data-testid="hero-carousel-stage"
            className="relative w-full h-[346px] lg:h-[386px] shrink-0 flex items-center justify-center"
          >
            {/* Centered Absolute Stage Track */}
            <div className="relative w-full h-full flex items-center justify-center">
              {slides.map((slide, idx) => {
                const rel = getRelativeOffset(idx, safeActiveIndex);
                const prevRel = getRelativeOffset(idx, prevActiveIndexRef.current);
                const isWrapping = Math.abs(rel - prevRel) > 2;

                const isActive = rel === 0;
                const absRel = Math.abs(rel);

                // Responsive slot geometry (wide desktop fills up to 1440px cleanly)
                let width = 48;
                let height = 140;
                let x = rel * 680;
                let opacity = 0;
                let zIndex = 1;

                if (isWide) {
                  if (rel === 0) {
                    width = 860;
                    height = 376;
                    x = 0;
                    opacity = 1;
                    zIndex = 30;
                  } else if (absRel === 1) {
                    width = 128;
                    height = 280;
                    x = rel * 518;
                    opacity = 1;
                    zIndex = 20;
                  } else if (absRel === 2) {
                    width = 88;
                    height = 204;
                    x = rel > 0 ? 648 : -648;
                    opacity = 0.72;
                    zIndex = 10;
                  } else {
                    width = 56;
                    height = 150;
                    x = rel > 0 ? 730 : -730;
                    opacity = 0;
                    zIndex = 0;
                  }
                } else if (isDesktop) {
                  if (rel === 0) {
                    width = 720;
                    height = 366;
                    x = 0;
                    opacity = 1;
                    zIndex = 30;
                  } else if (absRel === 1) {
                    width = 106;
                    height = 264;
                    x = rel * 432;
                    opacity = 1;
                    zIndex = 20;
                  } else if (absRel === 2) {
                    width = 70;
                    height = 190;
                    x = rel > 0 ? 536 : -536;
                    opacity = 0.65;
                    zIndex = 10;
                  } else {
                    width = 48;
                    height = 140;
                    x = rel > 0 ? 610 : -610;
                    opacity = 0;
                    zIndex = 0;
                  }
                } else {
                  // Tablet layout: balanced center card + 1 inner thumbnail on each side within 768px+
                  if (rel === 0) {
                    width = 524;
                    height = 332;
                    x = 0;
                    opacity = 1;
                    zIndex = 30;
                  } else if (absRel === 1) {
                    width = 74;
                    height = 232;
                    x = rel * 314;
                    opacity = 0.95;
                    zIndex = 20;
                  } else {
                    width = 52;
                    height = 160;
                    x = rel > 0 ? 390 : -390;
                    opacity = 0;
                    zIndex = 0;
                  }
                }

                const textPaneWidth = isWide ? 430 : isDesktop ? 360 : 258;
                const transitionDuration = prefersReducedMotion || isWrapping ? 0 : 0.52;

                return (
                  <motion.div
                    key={slide.id}
                    initial={false}
                    animate={{
                      x,
                      width,
                      height,
                      opacity,
                    }}
                    transition={{
                      duration: transitionDuration,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ zIndex }}
                    className={`absolute rounded-2xl bg-white overflow-hidden flex items-stretch select-none ${
                      isActive
                        ? 'p-2.5 shadow-[0_24px_60px_rgba(35,25,23,0.16)]'
                        : 'p-1.5 shadow-[0_12px_30px_rgba(35,25,23,0.12)] cursor-pointer'
                    } ${opacity === 0 ? 'pointer-events-none' : ''}`}
                    onClick={() => {
                      if (!isActive) {
                        setActiveIndex(idx);
                      }
                    }}
                    role={isActive ? undefined : 'button'}
                    aria-hidden={opacity === 0 ? true : undefined}
                    tabIndex={isActive || opacity === 0 ? -1 : 0}
                    aria-label={
                      isActive
                        ? undefined
                        : `Show ${slide.headline} · ${slide.author} · ${slide.neighborhood}`
                    }
                    onKeyDown={(e) => {
                      if (!isActive && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setActiveIndex(idx);
                      }
                    }}
                  >
                    {/* Left Text Pane (expands smoothly with fixed inner width to prevent text reflow) */}
                    <motion.div
                      aria-hidden={!isActive}
                      ref={(el) => {
                        if (el) {
                          el.inert = !isActive;
                        }
                      }}
                      initial={false}
                      animate={{
                        width: isActive ? textPaneWidth : 0,
                        opacity: isActive ? 1 : 0,
                      }}
                      transition={{
                        width: {
                          duration: transitionDuration,
                          ease: [0.22, 1, 0.36, 1],
                        },
                        opacity: {
                          duration: prefersReducedMotion ? 0 : isActive ? 0.24 : 0.12,
                          delay: prefersReducedMotion ? 0 : isActive ? 0.16 : 0,
                        },
                      }}
                      className="shrink-0 overflow-hidden h-full"
                    >
                      <div
                        className={`h-full flex flex-col justify-between p-4 lg:p-6 xl:p-7 text-left ${
                          isWide ? 'w-[430px]' : isDesktop ? 'w-[360px]' : 'w-[258px]'
                        }`}
                      >
                        <h2 className="font-headline text-[24px] leading-[30px] lg:text-[28px] lg:leading-[34px] font-medium text-[#231917] text-balance">
                          {slide.headline}
                        </h2>

                        <div className="flex flex-col gap-3">
                          <p className="font-body text-body-md text-[#56423D] text-pretty line-clamp-4">
                            &ldquo;{slide.quote}&rdquo;
                          </p>
                          <div className="flex flex-col gap-2">
                            <p className="font-body text-body-sm text-[#755F59] truncate">
                              {slide.meta ?? `${slide.author} · ${slide.neighborhood}`}
                            </p>
                            {isActive && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  slide.onAction();
                                }}
                                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 -ml-3 font-label text-label-md text-light-primary hover:text-light-primary-container transition-colors duration-state-change w-fit whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-full"
                              >
                                <span>{slide.ctaLabel}</span>
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>

                    {/* Right Photo Pane (fills 100% when collapsed, right half when expanded) */}
                    <div className="flex-1 min-w-0 h-full rounded-xl overflow-hidden relative bg-light-surface-container">
                      <SafeImage
                        src={slide.imageUrl}
                        alt={
                          slide.imageAlt ??
                          (slide.id.startsWith('open-table-')
                            ? getHonestVenueAlt({
                                placeName: slide.spotLabel,
                              })
                            : aiIllustrationAlt(`${slide.spotLabel} scene for ${slide.author}`))
                        }
                        width={860}
                        height={640}
                        eager={isActive}
                        fallbackInitials={slide.initials}
                        className="w-full h-full object-cover object-top"
                      />

                      {isActive && (
                        <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none">
                          <span className="font-label text-label-md text-white tracking-tight">
                            {slide.spotLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Mobile Responsive Card View */
          <div className="w-full max-w-[360px] sm:max-w-[400px] min-w-0">
            <motion.article
              key={activeSlide.id}
              initial={prefersReducedMotion ? false : { opacity: 0.85, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              onPanEnd={
                total > 1
                  ? (_e, info) => {
                      if (info.offset.x < -40 || info.velocity.x < -300) {
                        handleNext();
                      } else if (info.offset.x > 40 || info.velocity.x > 300) {
                        handlePrev();
                      }
                    }
                  : undefined
              }
              className="w-full min-w-0 bg-white rounded-2xl p-2 shadow-[0_18px_45px_rgba(35,25,23,0.14)] flex flex-col justify-between gap-3 touch-pan-y select-none overflow-hidden"
            >
              <div className="aspect-[16/9] w-full rounded-xl overflow-hidden relative bg-light-surface-container shrink-0">
                <SafeImage
                  src={activeSlide.imageUrl}
                  alt={
                    activeSlide.imageAlt ??
                    (activeSlide.id.startsWith('open-table-')
                      ? getHonestVenueAlt({ placeName: activeSlide.spotLabel })
                      : aiIllustrationAlt(`${activeSlide.spotLabel} scene for ${activeSlide.author}`))
                  }
                  width={640}
                  height={360}
                  eager
                  fallbackInitials={activeSlide.initials}
                  className="w-full h-full object-cover object-top pointer-events-none"
                />
                <div className="absolute inset-x-0 bottom-0 px-3 py-2.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                  <span className="block font-label text-[12px] leading-[16px] text-white truncate">
                    {activeSlide.spotLabel}
                  </span>
                </div>
              </div>

              <div className="px-2.5 pb-1.5 flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h2 className="font-headline text-[19px] leading-[25px] sm:text-[21px] sm:leading-[27px] font-medium text-[#231917] text-balance line-clamp-2 break-words">
                    {activeSlide.headline}
                  </h2>
                  <p className="font-body text-[13.5px] leading-[19px] text-[#56423D] text-pretty line-clamp-3 break-words">
                    &ldquo;{activeSlide.quote}&rdquo;
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant min-w-0">
                  <span className="min-w-0 flex-1 font-body text-[12px] leading-[16px] text-[#755F59] truncate">
                    {activeSlide.meta ?? `${activeSlide.author} · ${activeSlide.neighborhood}`}
                  </span>
                  <button
                    type="button"
                    onClick={activeSlide.onAction}
                    className="min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 -mr-1 rounded-full font-label text-[13px] font-semibold text-light-primary hover:bg-light-surface-container-low whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>View</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.article>
          </div>
        )}

        {/* Pagination Dots (touch-friendly & safe on narrow phones), hidden when only 1 slide */}
        {total > 1 && (
          <div
            className="mt-3 w-full max-w-full flex flex-wrap items-center justify-center gap-0.5"
            role="tablist"
            aria-label={slideAriaLabel ?? 'Choose featured neighbor slide'}
          >
            {slides.map((slide, idx) => {
              const isCurrent = idx === safeActiveIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  data-no-glass="true"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Show slide ${idx + 1}: ${slide.author}`}
                  onClick={() => setActiveIndex(idx)}
                  className="min-w-[30px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center p-1.5 sm:p-2 rounded-full cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-2 rounded-full transition-all duration-200 ${
                      isCurrent
                        ? 'w-6 sm:w-7 bg-[#231917]'
                        : 'w-2 bg-[#231917]/35 hover:bg-[#231917]/55'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Single Clear Primary Above-Fold CTA */}
        <div className="mt-4 flex items-center justify-center">
          <button
            type="button"
            onClick={onPrimaryCta ?? (() => onNavigateBrowse())}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            <span className="font-label text-label-lg" data-design-text-token="label-lg">
              {primaryCtaLabel ?? t('hero.findMeetup')}
            </span>
            <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
