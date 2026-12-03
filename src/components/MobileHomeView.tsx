import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { KENYA_NEIGHBORHOODS, Neighbor, OPEN_TABLES } from '../data/neighbors';

interface MobileHomeViewProps {
  neighbors: Neighbor[];
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

const WHAT_WE_DO_STEPS = [
  {
    num: '01.',
    title: 'See who is free nearby',
    body: 'Browse welcoming neighbors across Nairobi, Mombasa, and Kisumu sharing open hours for coffee, chai, or walks.',
  },
  {
    num: '02.',
    title: 'Pick a real third place',
    body: 'Every meetup happens at familiar public spots like The Arbor, Karura Forest, K1 Courtyard, or Dunga Hill.',
  },
  {
    num: '03.',
    title: 'Say jambo with one note',
    body: 'Suggest a time and spot directly. Your email stays private unless you both decide to meet in person.',
  },
];

const MOBILE_FORMATS = [
  {
    id: 'coffee',
    icon: 'local_cafe',
    title: '1-on-1 Coffee',
    meta: '45 mins · Cafes',
    action: 'browse' as const,
  },
  {
    id: 'tables',
    icon: 'groups',
    title: 'Open Tables',
    meta: '2 to 8 seats',
    action: 'tables' as const,
  },
  {
    id: 'walks',
    icon: 'forest',
    title: 'Forest Walks',
    meta: 'Karura & trails',
    action: 'browse' as const,
  },
  {
    id: 'games',
    icon: 'extension',
    title: 'Bao & Games',
    meta: 'Westlands & K1',
    action: 'tables' as const,
  },
];

export const MobileHomeView: React.FC<MobileHomeViewProps> = ({
  neighbors,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [featuredIdx, setFeaturedIdx] = useState(0);

  const featuredNeighbors = neighbors.slice(0, 5);
  const activeNeighbor = featuredNeighbors[featuredIdx % featuredNeighbors.length] || neighbors[0];
  const revealViewport = { once: true, amount: 0.12 } as const;
  const revealEase = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="flex flex-col md:hidden w-full overflow-x-clip pb-8">
      {/* 1. Tailored Mobile Hero: Clear Mission + Balanced Primary Actions */}
      <section
        aria-label="ThirdPlace Kenya overview"
        className="relative w-full bg-gradient-to-b from-[#2356D8] via-[#6574E4] to-light-surface px-4 pt-6 pb-8"
      >
        <div className="flex flex-col gap-4 text-center items-center">
          <p className="font-mono text-mono-sm text-white/85 tracking-wide">
            Nairobi · Mombasa · Kisumu
          </p>

          <h1 className="font-headline text-[32px] leading-[36px] font-medium tracking-tight text-white text-balance max-w-[320px]">
            Real neighbors. Real meetups.
          </h1>

          <p className="font-body text-body-md text-white/95 text-pretty max-w-[340px]">
            Meet people nearby in Kenya for Kenyan AA coffee, spiced chai, forest walks, or Bao tables. No feeds or algorithms, just welcoming public spots.
          </p>

          {/* Balanced 2-Column Thumb-Friendly Action Row */}
          <div className="grid grid-cols-2 gap-2.5 w-full max-w-[360px] pt-1">
            <button
              type="button"
              onClick={() => onNavigateBrowse()}
              className="min-h-[46px] px-4 py-2.5 rounded-lg bg-white text-[#231917] font-label text-label-lg shadow-sm active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
            >
              Browse people
            </button>
            <button
              type="button"
              onClick={onNavigateOpenTables}
              className="min-h-[46px] px-4 py-2.5 rounded-lg bg-white/15 text-white border border-white/35 backdrop-blur-sm font-label text-label-lg active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
            >
              Open tables
            </button>
          </div>
        </div>

        {/* Single Clean Spotlight Story Card */}
        {activeNeighbor && (
          <div className="mt-6 w-full max-w-[380px] mx-auto bg-white rounded-2xl p-2.5 shadow-[0_18px_42px_rgba(24,24,48,0.14)]">
            <button
              type="button"
              onClick={() => onSelectNeighbor(activeNeighbor)}
              className="w-full text-left flex flex-col gap-3 cursor-pointer"
            >
              <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-light-surface-container">
                {activeNeighbor.avatarUrl ? (
                  <img
                    src={activeNeighbor.avatarUrl}
                    alt={`${activeNeighbor.name} in ${activeNeighbor.neighborhood}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-headline text-headline-lg text-light-primary">
                    {activeNeighbor.initials}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
                  <span className="font-mono text-[11px] text-white/90 block">
                    {activeNeighbor.defaultSpot} · {activeNeighbor.nextTime}
                  </span>
                </div>
              </div>

              <div className="px-2 pb-1 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-headline text-[21px] leading-[26px] text-[#231917] truncate">
                    {activeNeighbor.name}
                  </h2>
                  <span className="font-mono text-[11px] text-light-tertiary shrink-0">
                    {activeNeighbor.statusLabel}
                  </span>
                </div>
                <p className="font-body text-body-md text-[#56423D] line-clamp-2 text-pretty">
                  &ldquo;{activeNeighbor.cardBio}&rdquo;
                </p>
              </div>
            </button>

            <div className="mt-2 pt-2 px-2 border-t border-light-outline-variant flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured neighbors">
                {featuredNeighbors.map((person, idx) => (
                  <button
                    key={person.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === featuredIdx % featuredNeighbors.length}
                    aria-label={`Show ${person.name}`}
                    onClick={() => setFeaturedIdx(idx)}
                    className="min-h-[36px] min-w-[20px] flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-all ${
                        idx === featuredIdx % featuredNeighbors.length
                          ? 'w-5 bg-[#231917]'
                          : 'w-1.5 bg-[#231917]/25'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onSelectNeighbor(activeNeighbor)}
                className="inline-flex items-center gap-1 min-h-[40px] px-2 font-label text-label-md text-light-primary cursor-pointer whitespace-nowrap"
              >
                <span>View schedule</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="px-4 flex flex-col gap-9 pt-2">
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
              className="min-h-[44px] inline-flex items-center gap-1 font-label text-label-md text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>See all</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2">
            {neighbors.slice(0, 6).map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => onSelectNeighbor(person)}
                className="w-[72vw] max-w-[260px] shrink-0 snap-start rounded-2xl overflow-hidden bg-light-surface-container-lowest border border-light-outline-variant text-left flex flex-col justify-between cursor-pointer active:scale-[0.99] transition-transform"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full bg-light-surface-container overflow-hidden">
                    {person.avatarUrl ? (
                      <img
                        src={person.avatarUrl}
                        alt={person.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-headline text-headline-lg text-light-primary">
                        {person.initials}
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
                      <p className="font-title text-title-md text-white truncate">{person.name}</p>
                      <p className="font-mono text-[11px] text-white/85 truncate">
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
                  <span className="font-mono text-[11px] text-light-on-surface-variant truncate tabular-nums">
                    {person.nextTime}
                  </span>
                  <span className="font-label text-label-md text-light-primary shrink-0">
                    Say hello
                  </span>
                </div>
              </button>
            ))}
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

          <div className="grid grid-cols-2 gap-2.5">
            {MOBILE_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => (fmt.action === 'tables' ? onNavigateOpenTables() : onNavigateBrowse())}
                className="min-h-[104px] p-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-left flex flex-col justify-between gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <span className="material-symbols-outlined text-[22px] text-light-primary" aria-hidden="true">
                  {fmt.icon}
                </span>
                <div>
                  <h3 className="font-title text-title-md text-light-on-surface">{fmt.title}</h3>
                  <p className="font-mono text-[11px] text-light-on-surface-variant mt-0.5">{fmt.meta}</p>
                </div>
              </button>
            ))}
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
              className="min-h-[44px] inline-flex items-center gap-1 font-label text-label-md text-light-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All spots</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2">
            {OPEN_TABLES.slice(0, 5).map((table) => (
              <button
                key={table.id}
                type="button"
                onClick={onNavigateOpenTables}
                className="w-[76vw] max-w-[280px] shrink-0 snap-start rounded-2xl overflow-hidden bg-light-surface-container-lowest border border-light-outline-variant text-left flex flex-col justify-between cursor-pointer active:scale-[0.99] transition-transform"
              >
                <div>
                  <div className="aspect-[16/10] w-full bg-light-surface-container overflow-hidden">
                    {table.imageUrl ? (
                      <img
                        src={table.imageUrl}
                        alt={table.placeName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-light-primary">
                        <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                          park
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 flex flex-col gap-1">
                    <span className="font-mono text-[11px] text-light-tertiary truncate">
                      {table.area}, {table.city} · {table.goingCount}
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface truncate">
                      {table.placeName}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {table.title} · {table.schedule}
                    </p>
                  </div>
                </div>
              </button>
            ))}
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

          <div className="grid grid-cols-2 gap-2.5">
            {KENYA_NEIGHBORHOODS.map((hood) => (
              <button
                key={hood}
                type="button"
                onClick={() => onNavigateBrowse(hood)}
                className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="font-title text-label-lg text-light-on-surface truncate">{hood}</span>
                <span className="material-symbols-outlined text-[16px] text-light-outline shrink-0" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            ))}
          </div>
        </motion.section>

        {/* 7. Bottom Callout Card */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.45, ease: revealEase }}
          className="rounded-2xl bg-[#231917] text-[#FFF8F6] p-5 flex flex-col gap-3"
        >
          <p className="font-mono text-mono-sm text-white/70">Share your free hours</p>
          <h2 className="font-headline text-[24px] leading-[30px] text-balance">
            Let neighbors know when you are free for chai or a walk.
          </h2>
          <p className="font-body text-body-md text-white/80 text-pretty">
            Always free to post. Only your first name, neighborhood, and availability show on your card.
          </p>
          <button
            type="button"
            onClick={onNavigatePost}
            className="mt-1 w-full min-h-[46px] px-5 py-2.5 rounded-lg bg-[#E86424] text-white font-label text-label-lg cursor-pointer active:scale-[0.98] transition-transform"
          >
            Post your details
          </button>
        </motion.section>
      </div>
    </div>
  );
};
