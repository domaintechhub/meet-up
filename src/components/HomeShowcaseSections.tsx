import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Coffee, MapPin, Trees, Users } from 'lucide-react';
import { IMAGES } from '../assets/images';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { getCitySlugByNeighborhood } from '../data/menuPages';
import { KENYA_NEIGHBORHOODS, Neighbor, OpenTable } from '../data/neighbors';
import { ExploreAndFormatsSection } from './home/ExploreAndFormatsSection';
import { NeighborsMarqueeAndBento } from './home/NeighborsMarqueeAndBento';
import { RhythmFanSection } from './home/RhythmFanSection';
import { SplitDeckSection } from './home/SplitDeckSection';
import { REVEAL_EASE, REVEAL_VIEWPORT } from './home/showcaseData';
import { SafeImage } from './SafeImage';

interface HomeShowcaseSectionsProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

const DESKTOP_WAYS_TO_HANG_OUT = [
  {
    id: 'neighbors',
    Icon: Coffee,
    title: 'Find neighbors',
    description: 'See who has open coffee or chai hours nearby this week.',
    imageUrl: IMAGES.kenyaChaiTable,
    action: 'browse' as const,
  },
  {
    id: 'tables',
    Icon: Users,
    title: 'Open tables',
    description: 'Pull up a chair at scheduled community tables across Kenya.',
    imageUrl: IMAGES.placeArborKilimani,
    action: 'tables' as const,
  },
  {
    id: 'activities',
    Icon: Trees,
    title: 'Browse activities',
    description: 'Forest walks, Bao boards, silent reading, and coworking.',
    imageUrl: IMAGES.kenyaKaruraWalk,
    action: 'browse' as const,
  },
  {
    id: 'local',
    Icon: MapPin,
    title: 'Find local areas',
    description: 'Explore familiar cafes and third places in your neighborhood.',
    imageUrl: IMAGES.placeK1Courtyard,
    action: 'cities' as const,
  },
];

export const HomeShowcaseSections: React.FC<HomeShowcaseSectionsProps> = ({
  neighbors,
  openTables,
  syncIssue = false,
  syncLoading = false,
  onRetrySync,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const navigate = useNavigate();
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

  return (
    <div className="w-full flex flex-col gap-16 md:gap-24 pb-16 overflow-x-clip">
      {syncIssue && neighbors.length === 0 && openTables.length === 0 && (
        <div className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin pt-4">
          <div className="rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-light-on-surface">Having trouble loading live listings</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                We couldn&apos;t refresh member listings right now. Public neighborhood guides are still available below.
              </p>
            </div>
            {onRetrySync ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change font-label text-label-md cursor-pointer"
              >
                Retry
              </button>
            ) : null}
          </div>
        </div>
      )}

      {syncLoading && neighbors.length === 0 && openTables.length === 0 && (
        <div className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin pt-2">
          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            Refreshing live neighborhood listings…
          </p>
        </div>
      )}

      <SplitDeckSection
        neighbors={neighbors}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      {/* Desktop Ways to Hang Out Section */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-6">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.45, ease: REVEAL_EASE }}
          className="flex flex-col gap-1"
        >
          <p className="font-mono text-mono-sm text-light-tertiary uppercase tracking-wider">Formats</p>
          <h2 className="font-headline text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] text-light-on-surface">
            Ways to hang out
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DESKTOP_WAYS_TO_HANG_OUT.map((fmt) => {
            const Icon = fmt.Icon;
            return (
              <button
                key={fmt.id}
                type="button"
                data-no-glass="true"
                onClick={() => {
                  if (fmt.action === 'tables') onNavigateOpenTables();
                  else if (fmt.action === 'cities') navigate('/cities');
                  else onNavigateBrowse();
                }}
                className="group rounded-2xl overflow-hidden bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-left flex flex-col justify-between cursor-pointer transition-colors shadow-xs"
              >
                <div className="aspect-[16/10] w-full bg-light-surface-container overflow-hidden">
                  <SafeImage
                    src={fmt.imageUrl}
                    alt={fmt.title}
                    width={480}
                    height={300}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                    <h3 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">
                      {fmt.title}
                    </h3>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                    {fmt.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <RhythmFanSection
        neighbors={neighbors}
        openTables={openTables}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      <NeighborsMarqueeAndBento
        neighbors={neighbors}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onSelectNeighbor={onSelectNeighbor}
      />

      <ExploreAndFormatsSection
        neighbors={neighbors}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onSelectNeighbor={onSelectNeighbor}
      />

      {/* Desktop Pick a Neighborhood Section */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="font-mono text-mono-sm text-light-tertiary uppercase tracking-wider">Local areas</p>
            <h2 className="font-headline text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] text-light-on-surface">
              Pick a neighborhood
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/cities')}
            className="min-h-[44px] inline-flex items-center gap-1 px-4 py-2 rounded-full border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface cursor-pointer"
          >
            <span>All cities &amp; neighborhoods</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
          {KENYA_NEIGHBORHOODS.map((hood) => {
            const citySlug = getCitySlugByNeighborhood(hood);
            return (
              <button
                key={hood}
                type="button"
                onClick={() => (citySlug ? navigate(`/cities/${citySlug}`) : onNavigateBrowse(hood))}
                className="min-h-[56px] px-4 py-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <span className="font-title text-title-sm text-light-on-surface truncate">{hood}</span>
                <ChevronRight className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Desktop Bottom Callout CTA Banner */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.5, ease: REVEAL_EASE }}
          className="rounded-2xl bg-[#141A15] text-[#F7F6F2] p-8 md:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center overflow-hidden"
        >
          <div className="md:col-span-7 flex flex-col gap-3">
            <p className="font-mono text-mono-sm text-white/75 uppercase tracking-wider">Share your free hours</p>
            <h2 className="font-headline text-[30px] leading-[36px] md:text-[38px] md:leading-[44px] text-balance">
              Let neighbors know when you are free for chai or a walk.
            </h2>
            <p className="font-body text-body-lg text-white/85 text-pretty max-w-xl">
              Always free to post. Only your first name, neighborhood, and availability show on your card.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onNavigatePost}
                className="min-h-[48px] px-6 py-3 rounded-lg bg-[#2E7D32] hover:bg-[#256629] text-white font-label text-label-lg cursor-pointer transition-colors"
              >
                Post your details
              </button>
              <button
                type="button"
                onClick={onNavigateOpenTables}
                className="min-h-[48px] px-5 py-3 rounded-lg border border-white/25 hover:border-white/50 text-white font-label text-label-lg cursor-pointer transition-colors"
              >
                Explore open tables
              </button>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-white/15 bg-black/20">
              <SafeImage
                src={IMAGES.kenyaBaoCoffeeTable}
                alt="Kenyan friends enjoying coffee and Bao together at an outdoor cafe table"
                width={640}
                height={400}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
};
