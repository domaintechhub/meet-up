import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Neighbor } from '../data/neighbors';

interface HeroShowcaseCarouselProps {
  neighbors: Neighbor[];
  onSelectNeighbor: (person: Neighbor) => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
}

interface CarouselSlide {
  id: string;
  headline: string;
  quote: string;
  author: string;
  neighborhood: string;
  spotLabel: string;
  imageUrl?: string;
  initials?: string;
  ctaLabel: string;
  onAction: () => void;
}

const SLIDE_META: Record<string, { headline: string; spotLabel: string }> = {
  'wanjiku-kamau': {
    headline: 'Free today · 3:30 PM pour-over',
    spotLabel: 'The Arbor · Kilimani',
  },
  'otieno-ochieng': {
    headline: '4-person Bao & board game table',
    spotLabel: 'Artcaffe · Westlands',
  },
  'amina-hassan': {
    headline: '2 hrs co-working & kahawa tungu',
    spotLabel: 'Cafesserie · Nyali',
  },
  'kamau-njoroge': {
    headline: 'Saturday bookshop & espresso',
    spotLabel: 'Tin Roof Cafe · Karen',
  },
  'zawadi-mutua': {
    headline: '5 km Karura trail & mandazi',
    spotLabel: 'Karura Gate A · Lavington',
  },
  'kiprop-tanui': {
    headline: 'Friday patio chess & lakeside walk',
    spotLabel: 'Dunga Hill · Kisumu',
  },
};

const AUTO_ADVANCE_MS = 4200;

export const HeroShowcaseCarousel: React.FC<HeroShowcaseCarouselProps> = ({
  neighbors,
  onSelectNeighbor,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  const prevRelMapRef = useRef<Record<string, number>>({});

  // Build 7 curated slides (odd count ensures clean symmetric wrapping: -3,-2,-1,0,+1,+2,+3)
  const neighborSlides: CarouselSlide[] = neighbors.slice(0, 6).map((person) => {
    const meta = SLIDE_META[person.id];
    const firstName = person.name.split(' ')[0];
    return {
      id: person.id,
      headline: meta ? meta.headline : `${person.statusLabel} · ${person.nextTime}`,
      quote: person.cardBio,
      author: person.name,
      neighborhood: person.neighborhood,
      spotLabel: meta ? meta.spotLabel : person.defaultSpot,
      imageUrl: person.avatarUrl,
      initials: person.initials || person.name.slice(0, 2).toUpperCase(),
      ctaLabel: `View ${firstName}'s schedule`,
      onAction: () => onSelectNeighbor(person),
    };
  });

  const openTableSlide: CarouselSlide = {
    id: 'featured-open-tables',
    headline: '6 Kenyan spots open this week',
    quote:
      'Pull up a chair at The Arbor Courtyard, Karura River Cafe, K1 Flea Market, or Dunga Hill Camp with zero awkward intros.',
    author: 'Open Tables',
    neighborhood: 'Nairobi, Mombasa & Kisumu',
    spotLabel: 'The Arbor Courtyard · Kilimani',
    imageUrl: '/src/assets/images/hero_nairobi_thirdplace_1796143846877.jpg',
    initials: 'OT',
    ctaLabel: 'Explore open tables',
    onAction: onNavigateOpenTables,
  };

  const slides: CarouselSlide[] = [...neighborSlides, openTableSlide];
  const total = slides.length;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(motionQuery.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    motionQuery.addEventListener('change', onMotionChange);

    const updateViewport = () => {
      const w = window.innerWidth;
      if (w >= 1024) setViewport('desktop');
      else if (w >= 768) setViewport('tablet');
      else setViewport('mobile');
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);

    return () => {
      motionQuery.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion || total <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, total, activeIndex]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const getRelativeOffset = (index: number): number => {
    let diff = (index - activeIndex + total) % total;
    const half = Math.floor(total / 2);
    if (diff > half) diff -= total;
    return diff;
  };

  const activeSlide = slides[activeIndex] || slides[0];
  const isDesktop = viewport === 'desktop';

  return (
    <section
      aria-label="Featured neighborhood meetups"
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#2356D8] via-[#6D7AE6] via-50% to-light-surface pt-10 pb-12 md:pt-14 md:pb-16"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Luminous atmospheric mesh glows matching the hero backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/3 h-80 w-96 rounded-full bg-[#F7C7A3]/65 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/4 h-80 w-96 rounded-full bg-[#CFA2E8]/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-light-surface via-light-surface/75 to-transparent"
      />

      <div className="relative z-10 max-w-[1280px] mx-auto px-gutter-md md:px-page-margin flex flex-col items-center">
        {/* Centered Kicker + Headline */}
        <div className="flex flex-col items-center text-center gap-2.5 max-w-2xl mb-8 md:mb-10">
          <p
            className="font-mono text-mono-sm text-white/80 tracking-wide"
            data-design-text-token="mono-sm"
          >
            Nairobi · Mombasa · Kisumu
          </p>
          <h1
            className="font-headline text-[36px] leading-[42px] md:text-[52px] md:leading-[58px] font-medium tracking-tight text-white text-balance"
            data-design-text-token="display-lg"
          >
            Real neighbors.
            <br />
            Real meetups.
          </h1>
        </div>

        {/* Desktop & Tablet: Expanding Accordion Stage */}
        {viewport !== 'mobile' ? (
          <div className="relative w-full h-[336px] lg:h-[372px] flex items-center justify-center">
            {/* Left Arrow */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous neighbor story"
              className="absolute left-0 lg:left-4 z-40 w-11 h-11 rounded-full bg-white/20 hover:bg-white/35 text-white border border-white/30 backdrop-blur-md flex items-center justify-center shadow-sm transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                chevron_left
              </span>
            </button>

            {/* Right Arrow */}
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next neighbor story"
              className="absolute right-0 lg:right-4 z-40 w-11 h-11 rounded-full bg-white/20 hover:bg-white/35 text-white border border-white/30 backdrop-blur-md flex items-center justify-center shadow-sm transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                chevron_right
              </span>
            </button>

            {/* Centered Absolute Stage Track */}
            <div className="relative w-full h-full flex items-center justify-center">
              {slides.map((slide, idx) => {
                const rel = getRelativeOffset(idx);
                const prevRel = prevRelMapRef.current[slide.id] ?? rel;
                const isWrapping = Math.abs(rel - prevRel) > 2;
                prevRelMapRef.current[slide.id] = rel;

                const isActive = rel === 0;
                const absRel = Math.abs(rel);

                // Responsive slot geometry
                let width = 48;
                let height = 140;
                let x = rel * 580;
                let opacity = 0;
                let zIndex = 1;

                if (isDesktop) {
                  if (rel === 0) {
                    width = 680;
                    height = 356;
                    x = 0;
                    opacity = 1;
                    zIndex = 30;
                  } else if (absRel === 1) {
                    width = 104;
                    height = 256;
                    x = rel * 412;
                    opacity = 1;
                    zIndex = 20;
                  } else if (absRel === 2) {
                    width = 68;
                    height = 184;
                    x = rel > 0 ? 516 : -516;
                    opacity = 0.65;
                    zIndex = 10;
                  } else {
                    width = 48;
                    height = 140;
                    x = rel > 0 ? 596 : -596;
                    opacity = 0;
                    zIndex = 0;
                  }
                } else {
                  // Tablet layout: center card + 1 inner thumbnail on each side
                  if (rel === 0) {
                    width = 520;
                    height = 320;
                    x = 0;
                    opacity = 1;
                    zIndex = 30;
                  } else if (absRel === 1) {
                    width = 84;
                    height = 224;
                    x = rel * 318;
                    opacity = 0.95;
                    zIndex = 20;
                  } else {
                    width = 56;
                    height = 160;
                    x = rel > 0 ? 410 : -410;
                    opacity = 0;
                    zIndex = 0;
                  }
                }

                const textPaneWidth = isDesktop ? 344 : 256;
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
                        ? 'p-2.5 shadow-[0_24px_60px_rgba(24,24,48,0.16)]'
                        : 'p-1.5 shadow-[0_12px_30px_rgba(24,24,48,0.12)] cursor-pointer'
                    } ${opacity === 0 ? 'pointer-events-none' : ''}`}
                    onClick={() => {
                      if (!isActive) {
                        setActiveIndex(idx);
                      }
                    }}
                    role={isActive ? undefined : 'button'}
                    tabIndex={isActive || opacity === 0 ? -1 : 0}
                    aria-label={isActive ? undefined : `Show ${slide.author} in ${slide.neighborhood}`}
                    onKeyDown={(e) => {
                      if (!isActive && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setActiveIndex(idx);
                      }
                    }}
                  >
                    {/* Left Text Pane (expands smoothly with fixed inner width to prevent text reflow) */}
                    <motion.div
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
                        className={`h-full flex flex-col justify-between p-4 lg:p-6 text-left ${
                          isDesktop ? 'w-[344px]' : 'w-[256px]'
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
                              {slide.author} · {slide.neighborhood}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                slide.onAction();
                              }}
                              className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:text-light-primary-container transition-colors duration-state-change w-fit whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm"
                            >
                              <span>{slide.ctaLabel}</span>
                              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                arrow_forward
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>

                    {/* Right Photo Pane (fills 100% when collapsed, right half when expanded) */}
                    <div className="flex-1 min-w-0 h-full rounded-xl overflow-hidden relative bg-light-surface-container">
                      {slide.imageUrl ? (
                        <img
                          src={slide.imageUrl}
                          alt={`${slide.author} — ${slide.spotLabel}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full bg-light-surface-container flex items-center justify-center text-light-primary font-headline text-headline-lg">
                          {slide.initials}
                        </div>
                      )}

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
          <div className="w-full max-w-[420px] flex flex-col gap-4">
            <article className="bg-white rounded-2xl p-2.5 shadow-[0_18px_45px_rgba(24,24,48,0.14)] flex flex-col gap-4">
              <div className="aspect-[16/10] w-full rounded-xl overflow-hidden relative bg-light-surface-container">
                {activeSlide.imageUrl ? (
                  <img
                    src={activeSlide.imageUrl}
                    alt={`${activeSlide.author} — ${activeSlide.spotLabel}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-light-primary font-headline text-headline-lg">
                    {activeSlide.initials}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent">
                  <span className="font-label text-label-md text-white">{activeSlide.spotLabel}</span>
                </div>
              </div>

              <div className="px-3 pb-3 flex flex-col gap-3">
                <h2 className="font-headline text-[24px] leading-[30px] font-medium text-[#231917] text-balance">
                  {activeSlide.headline}
                </h2>
                <p className="font-body text-body-md text-[#56423D] text-pretty">
                  &ldquo;{activeSlide.quote}&rdquo;
                </p>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-light-outline-variant">
                  <span className="font-body text-body-sm text-[#755F59] truncate">
                    {activeSlide.author} · {activeSlide.neighborhood}
                  </span>
                  <button
                    type="button"
                    onClick={activeSlide.onAction}
                    className="inline-flex items-center gap-1 font-label text-label-md text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>View</span>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </div>
            </article>

            <div className="flex items-center justify-between px-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous neighbor story"
                className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next neighbor story"
                className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Pagination Dots */}
        <div className="mt-6 flex items-center justify-center gap-2" role="tablist" aria-label="Choose featured neighbor slide">
          {slides.map((slide, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Show slide ${idx + 1}: ${slide.author}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary ${
                  isCurrent
                    ? 'w-7 bg-[#231917]'
                    : 'w-2 bg-[#231917]/25 hover:bg-[#231917]/45'
                }`}
              />
            );
          })}
        </div>

        {/* Quiet Hero Action Row */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateBrowse()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg" data-design-text-token="label-lg">
              Browse all {neighbors.length} neighbors
            </span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            onClick={onNavigatePost}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg" data-design-text-token="label-lg">
              Post your details
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
