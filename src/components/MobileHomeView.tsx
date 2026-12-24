import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, ChevronRight, Coffee, MapPin, Trees, Users } from 'lucide-react';

import { IMAGES } from '../assets/images';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { getCitySlugByNeighborhood } from '../data/menuPages';
import { KENYA_NEIGHBORHOODS, Neighbor, OpenTable } from '../data/neighbors';
import { isTableEnded } from '../lib/dates';
import { getHonestVenueAlt, isOsmSuggestedPlace, aiIllustrationAlt, getMemberAvatarAlt } from '../lib/placeInfo';
import { isNonVenuePlaceholder, isPrivateHomeNeighbor } from '../lib/validation';
import { SafeImage } from './SafeImage';

interface MobileHomeViewProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

const WHAT_WE_DO_STEPS = [
  {
    num: '01.',
    title: 'See who is free nearby',
    body: 'Browse real neighbors sharing open hours for coffee, chai, walks, conversation, or open tables.',
  },
  {
    num: '02.',
    title: 'Pick a real public place',
    body: 'Use the place + time + schedule shared in a member meetup; don’t invite strangers home.',
  },
  {
    num: '03.',
    title: 'Say hello with one note',
    body: 'Suggest a time + spot + note. You control what contact details you share; honor consent + boundaries.',
  },
];

const MOBILE_FORMATS = [
  { id: 'neighbors', Icon: Coffee, title: 'Find neighbors', action: 'browse' as const },
  { id: 'tables', Icon: Users, title: 'Open tables', action: 'tables' as const },
  { id: 'activities', Icon: Trees, title: 'Browse activities', action: 'browse' as const },
  { id: 'local', Icon: MapPin, title: 'Find local areas', action: 'browse' as const },
];

export const MobileHomeView: React.FC<MobileHomeViewProps> = ({
  neighbors,
  openTables,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const navigate = useNavigate();
  const safeNeighbors = neighbors.filter((n) => !isPrivateHomeNeighbor(n));
  const upcomingHostedTables = openTables.filter(
    (t) => !isOsmSuggestedPlace(t) && !isTableEnded(t) && !isNonVenuePlaceholder(t.placeName),
  );
  const liveCommunitySpots = openTables.filter(
    (t) => !isTableEnded(t) && !isNonVenuePlaceholder(t.placeName),
  );
  const displayedOpenTables =
    upcomingHostedTables.length > 0 ? upcomingHostedTables : liveCommunitySpots;
  const firstNeighbor = safeNeighbors[0];
  const firstOpenTable = displayedOpenTables[0];
  const systemReducedMotion = useReducedMotion();
  const [mqReducedMotion, setMqReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setMqReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setMqReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const { dataSaver } = usePreferences();
  const prefersReducedMotion = Boolean(systemReducedMotion) || mqReducedMotion || dataSaver;
  const revealViewport = { once: true, amount: 0.12 } as const;
  const revealEase = [0.22, 1, 0.36, 1] as const;

  const explodeRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: explodeRaw } = useScroll({
    target: explodeRef,
    offset: ['start 88%', 'center 45%'],
  });
  const explodeSmooth = useSpring(explodeRaw, { stiffness: 95, damping: 24, mass: 0.35 });
  const mobileTopLayerY = useTransform(explodeSmooth, [0, 1], [-10, -82]);
  const mobileMidScale = useTransform(explodeSmooth, [0, 1], [0.95, 1]);
  const mobileBottomLayerY = useTransform(explodeSmooth, [0, 1], [10, 78]);

  const layer1ImageSrc = firstNeighbor?.avatarUrl || IMAGES.heroNairobiThirdplace;
  const layer1ImageAlt = firstNeighbor
    ? getMemberAvatarAlt(firstNeighbor.name)
    : aiIllustrationAlt('a sunlit cafe courtyard');

  return (
    <div className="flex flex-col w-full overflow-x-clip pb-10">
      <div className="px-4 flex flex-col gap-9 pt-7">
        {/* 3-Layer Card Stack (static non-overlapping stack under reduced-motion / data-saver) */}
        <section ref={explodeRef} className="flex flex-col gap-5">
          <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="font-mono text-mono-sm text-light-tertiary">How a card works</p>
              <h2 className="font-headline text-[26px] leading-[32px] text-light-on-surface text-balance">
                Three simple layers to meet up safely.
              </h2>
            </div>

            {prefersReducedMotion ? (
              <div data-testid="mobile-card-stack-static" className="flex flex-col gap-3">
                <div className="relative w-full rounded-xl overflow-hidden border border-light-outline-variant shadow-sm h-[84px]">
                  <SafeImage
                    src={layer1ImageSrc}
                    alt={layer1ImageAlt}
                    width={580}
                    height={168}
                    fallbackInitials={
                      firstNeighbor
                        ? firstNeighbor.initials || firstNeighbor.name.slice(0, 2).toUpperCase()
                        : 'TP'
                    }
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent px-3.5 py-2 flex items-center justify-between text-white">
                    <div className="min-w-0">
                      <span className="font-mono text-[12px] leading-[16px] text-white/85 block">
                        Layer 01 · Neighbor
                      </span>
                      <span className="font-title text-title-sm truncate block">
                        {firstNeighbor?.name || 'No real neighbors yet'}
                      </span>
                    </div>
                    {firstNeighbor?.statusLabel ? (
                      <span className="font-mono text-[12px] leading-[16px] text-white/95 shrink-0">
                        {firstNeighbor.statusLabel}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="w-full rounded-xl bg-white border border-light-outline-variant px-4 py-3 shadow-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[12px] leading-[16px] text-light-tertiary block">
                      Layer 02 · Open slot
                    </span>
                    <span className="font-title text-title-sm text-light-on-surface block truncate">
                      {firstOpenTable?.schedule || 'Public meetups shared by members'}
                    </span>
                  </div>
                  {firstOpenTable?.goingCount ? (
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums shrink-0">
                      {firstOpenTable.goingCount}
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  data-no-glass="true"
                  onClick={onNavigateOpenTables}
                  className="w-full rounded-xl bg-[#1B4D26] text-white px-4 py-3 shadow-sm border border-white/20 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[12px] leading-[16px] text-white/85 block">
                      Layer 03 · Place
                    </span>
                    <span className="font-title text-title-sm truncate block">
                      {firstOpenTable?.placeName || firstOpenTable?.title || 'See real open tables'}
                    </span>
                  </div>
                  <MapPin className="w-[18px] h-[18px] text-white/90 shrink-0" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="mobile-card-stack-animated relative h-[268px] flex items-center justify-center">
                <motion.button
                  type="button"
                  data-no-glass="true"
                  onClick={onNavigateOpenTables}
                  style={{ y: mobileBottomLayerY }}
                  className="mobile-card-stack-item absolute w-full max-w-[290px] rounded-xl bg-[#1B4D26] text-white px-4 py-3 shadow-md border border-white/20 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[12px] leading-[16px] text-white/85 block">
                      Layer 03 · Place
                    </span>
                    <span className="font-title text-title-sm truncate block">
                      {firstOpenTable?.placeName || firstOpenTable?.title || 'See real open tables'}
                    </span>
                  </div>
                  <MapPin className="w-[18px] h-[18px] text-white/90 shrink-0" aria-hidden="true" />
                </motion.button>

                <motion.div
                  style={{ scale: mobileMidScale }}
                  className="mobile-card-stack-item relative z-10 w-full max-w-[306px] rounded-xl bg-white border border-light-outline-variant px-4 py-3 shadow-lg flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[12px] leading-[16px] text-light-tertiary block">
                      Layer 02 · Open slot
                    </span>
                    <span className="font-title text-title-sm text-light-on-surface block truncate">
                      {firstOpenTable?.schedule || 'Public meetups shared by members'}
                    </span>
                  </div>
                  {firstOpenTable?.goingCount ? (
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums shrink-0">
                      {firstOpenTable.goingCount}
                    </span>
                  ) : null}
                </motion.div>

                <motion.div
                  style={{ y: mobileTopLayerY }}
                  className="mobile-card-stack-item absolute z-20 w-full max-w-[290px] rounded-xl overflow-hidden border-2 border-white shadow-xl h-[76px]"
                >
                  <SafeImage
                    src={layer1ImageSrc}
                    alt={layer1ImageAlt}
                    width={580}
                    height={152}
                    fallbackInitials={
                      firstNeighbor
                        ? firstNeighbor.initials || firstNeighbor.name.slice(0, 2).toUpperCase()
                        : 'TP'
                    }
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent px-3.5 py-2 flex items-center justify-between text-white">
                    <div className="min-w-0">
                      <span className="font-mono text-[12px] leading-[16px] text-white/85 block">
                        Layer 01 · Neighbor
                      </span>
                      <span className="font-title text-title-sm truncate block">
                        {firstNeighbor?.name || 'No real neighbors yet'}
                      </span>
                    </div>
                    {firstNeighbor?.statusLabel ? (
                      <span className="font-mono text-[12px] leading-[16px] text-white/95 shrink-0">
                        {firstNeighbor.statusLabel}
                      </span>
                    ) : null}
                  </div>
                </motion.div>
              </div>
            )}
          </div>

          <div className="border-t border-light-outline-variant/60 pt-3">
            <p className="font-headline text-[clamp(2.2rem,10vw,3rem)] leading-[1.02] tracking-tight text-light-on-surface select-none">
              gather nearby.
            </p>
          </div>
        </section>

        {/* 2. What We Do: Clear 3-Step Editorial Overview */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <p className="font-mono text-mono-sm text-light-tertiary">What we do</p>
            <h2 className="font-headline text-[26px] leading-[32px] text-light-on-surface text-balance">
              How ThirdPlace Kenya works
            </h2>
          </div>

          <div className="divide-y divide-light-outline-variant border-y border-light-outline-variant">
            {WHAT_WE_DO_STEPS.map((step) => (
              <div key={step.num} className="py-3.5 flex items-start gap-3">
                <span className="font-mono text-mono-sm text-light-primary pt-0.5 shrink-0 tabular-nums">
                  {step.num}
                </span>
                <div className="flex flex-col gap-0.5">
                  <h3 className="font-title text-title-md text-light-on-surface">{step.title}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {step.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* 3. Neighbors Free This Week: Horizontal Touch-Snap Carousel */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="font-mono text-mono-sm text-light-tertiary">Neighborhood directory</p>
              <h2 className="font-headline text-[24px] leading-[30px] text-light-on-surface">
                Neighbors free this week
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateBrowse()}
              className="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 -mr-1.5 rounded-full font-label text-label-md text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>See all</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2">
            {safeNeighbors.length === 0 ? (
              <div className="w-full rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4 flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-light-surface-container">
                  <SafeImage
                    src={IMAGES.kenyaChaiTable}
                    alt={aiIllustrationAlt('a Kenyan chai and coffee table')}
                    width={160}
                    height={160}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    No neighbors available yet. Be the first to share your availability.
                  </p>
                </div>
              </div>
            ) : (
              safeNeighbors.slice(0, 6).map((person) => (
                <button
                  key={person.id}
                  type="button"
                  data-no-glass="true"
                  onClick={() => onSelectNeighbor(person)}
                  className="w-[72vw] max-w-[260px] shrink-0 snap-start rounded-2xl overflow-hidden bg-light-surface-container-lowest border border-light-outline-variant text-left flex flex-col justify-between cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full bg-light-surface-container overflow-hidden">
                      <SafeImage
                        src={person.avatarUrl}
                        alt={getMemberAvatarAlt(person.name)}
                        width={520}
                        height={390}
                        fallbackInitials={person.initials || person.name.slice(0, 2).toUpperCase()}
                        className="w-full h-full object-cover object-top"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
                        <p className="font-title text-title-md text-white truncate">{person.name}</p>
                        <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">
                          {person.neighborhood} · {person.statusLabel}
                        </p>
                      </div>
                    </div>
                    <div className="p-3.5 flex flex-col gap-1.5">
                      <p className="font-body text-body-md text-light-on-surface-variant line-clamp-2 text-pretty">
                        {person.cardBio}
                      </p>
                    </div>
                  </div>
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-light-outline-variant flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] leading-[16px] text-light-on-surface-variant truncate tabular-nums">
                      {person.nextTime}
                    </span>
                    <span className="font-label text-label-md text-light-primary shrink-0">
                      Say hello
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </motion.section>

        {/* 4. Ways People Meet: Balanced 2x2 Format Grid */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col gap-3"
        >
          <div>
            <p className="font-mono text-mono-sm text-light-tertiary">Formats</p>
            <h2 className="font-headline text-[24px] leading-[30px] text-light-on-surface">
              Ways to hang out
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {MOBILE_FORMATS.map((fmt) => {
              const Icon = fmt.Icon;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => (fmt.action === 'tables' ? onNavigateOpenTables() : onNavigateBrowse())}
                  className="min-h-[104px] p-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-left flex flex-col justify-between gap-2 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <Icon className="w-[22px] h-[22px] text-light-primary" aria-hidden="true" />
                  <div>
                    <h3 className="font-title text-title-md text-light-on-surface">{fmt.title}</h3>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* 5. Places & Open Tables: Horizontal Snap Strip */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="font-mono text-mono-sm text-light-tertiary">Public third places</p>
              <h2 className="font-headline text-[24px] leading-[30px] text-light-on-surface">
                Open tables this week
              </h2>
            </div>
            <button
              type="button"
              onClick={onNavigateOpenTables}
              className="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 -mr-1.5 rounded-full font-label text-label-md text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All spots</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2">
            {displayedOpenTables.length === 0 ? (
              <div className="w-full rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4 flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-light-surface-container">
                  <SafeImage
                    src={IMAGES.kenyaBaoCoffeeTable}
                    alt={aiIllustrationAlt('a community table with coffee and a bao board')}
                    width={160}
                    height={160}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    No upcoming hosted open tables yet. Check back or host one at a public café.
                  </p>
                </div>
              </div>
            ) : (
              displayedOpenTables.slice(0, 5).map((table) => (
                <button
                  key={table.id}
                  type="button"
                  data-no-glass="true"
                  onClick={() => navigate(`/tables/${table.id}`)}
                  className="w-[76vw] max-w-[280px] shrink-0 snap-start rounded-2xl overflow-hidden bg-light-surface-container-lowest border border-light-outline-variant text-left flex flex-col justify-between cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <div>
                    <div className="aspect-[16/10] w-full bg-light-surface-container overflow-hidden">
                      <SafeImage
                        src={table.imageUrl}
                        alt={getHonestVenueAlt(table)}
                        width={560}
                        height={350}
                        fallbackLabel={table.placeName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3.5 flex flex-col gap-1">
                      <span className="font-mono text-[12px] leading-[16px] text-light-tertiary truncate">
                        {table.area}, {table.city} ·{' '}
                        {isOsmSuggestedPlace(table) ? 'Suggested public place' : table.goingCount}
                      </span>
                      <h3 className="font-title text-title-md text-light-on-surface truncate">
                        {table.placeName}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                        {table.schedule ? `${table.title} · ${table.schedule}` : table.title}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </motion.section>

        {/* 6. Explore Neighborhoods: Balanced 2-Column Tap Grid */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="flex flex-col gap-3"
        >
          <div>
            <p className="font-mono text-mono-sm text-light-tertiary">Local areas</p>
            <h2 className="font-headline text-[24px] leading-[30px] text-light-on-surface">
              Pick a neighborhood
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {KENYA_NEIGHBORHOODS.map((hood) => {
              const citySlug = getCitySlugByNeighborhood(hood);
              return (
                <button
                  key={hood}
                  type="button"
                  onClick={() => (citySlug ? navigate(`/cities/${citySlug}`) : onNavigateBrowse(hood))}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-title text-label-lg text-light-on-surface truncate">{hood}</span>
                  <ChevronRight className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* 7. Bottom Callout Card */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="rounded-2xl bg-[#141A15] text-[#F7F6F2] p-5 flex flex-col gap-3"
        >
          <p className="font-mono text-mono-sm text-white/75">Share your free hours</p>
          <h2 className="font-headline text-[24px] leading-[30px] text-balance">
            Let neighbors know when you are free for chai or a walk.
          </h2>
          <p className="font-body text-body-md text-white/85 text-pretty">
            Always free to post. Only your first name, neighborhood, and availability show on your card.
          </p>
          <button
            type="button"
            onClick={onNavigatePost}
            className="mt-1 w-full min-h-[46px] px-5 py-2.5 rounded-lg bg-[#2E7D32] hover:bg-[#256629] text-white font-label text-label-lg cursor-pointer active:scale-[0.98] transition-colors"
          >
            Post your details
          </button>
        </motion.section>
      </div>
    </div>
  );
};
