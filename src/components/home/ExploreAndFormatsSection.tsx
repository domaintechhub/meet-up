import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IMAGES } from '../../assets/images';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import { CITY_GUIDES, getCitySlugByNeighborhood } from '../../data/menuPages';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { isTableEnded } from '../../lib/dates';
import { aiIllustrationAlt, getHonestVenueAlt } from '../../lib/placeInfo';
import { isNonVenuePlaceholder } from '../../lib/validation';
import { SafeImage } from '../SafeImage';
import {
  ACTIVITY_RHYTHMS,
  MEETUP_FORMATS,
  NEIGHBORHOOD_EXPLORE,
  REVEAL_EASE,
  REVEAL_VIEWPORT,
} from './showcaseData';

interface ExploreAndFormatsSectionProps {
  neighbors?: Neighbor[];
  openTables?: OpenTable[];
  prefersReducedMotion: boolean;
  onNavigateBrowse?: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onSelectNeighbor?: (person: Neighbor) => void;
}

interface SpotlightItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  alt: string;
  href: string;
}

export const ExploreAndFormatsSection: React.FC<ExploreAndFormatsSectionProps> = ({
  openTables = [],
  prefersReducedMotion,
  onNavigateOpenTables,
}) => {
  const navigate = useNavigate();
  const { dataSaver } = usePreferences();
  const [exploreStartIdx, setExploreStartIdx] = useState(0);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [selectedFormatId, setSelectedFormatId] = useState('open-table');
  const tickerRef = useRef<HTMLDivElement | null>(null);
  const [isTickerVisible, setIsTickerVisible] = useState(true);

  useEffect(() => {
    const el = tickerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsTickerVisible(entry.isIntersecting);
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const tickerDisabled = prefersReducedMotion || dataSaver;
  const shouldAnimateTicker = !tickerDisabled && isTickerVisible;
  const tickerCopies = tickerDisabled ? [0] : [0, 1];

  const visibleExplore = useMemo(() => {
    const out: typeof NEIGHBORHOOD_EXPLORE = [];
    for (let i = 0; i < 4; i++) {
      out.push(NEIGHBORHOOD_EXPLORE[(exploreStartIdx + i) % NEIGHBORHOOD_EXPLORE.length]);
    }
    return out;
  }, [exploreStartIdx]);

  const spotlightItems: SpotlightItem[] = useMemo(() => {
    const validTables = openTables.filter(
      (t) => !isTableEnded(t) && !isNonVenuePlaceholder(t.placeName),
    );
    const tableItems: SpotlightItem[] = validTables.slice(0, 6).map((table) => ({
      id: `tbl-${table.id}`,
      title: table.placeName,
      subtitle: [table.area, table.city].filter(Boolean).join(', '),
      badge: table.schedule || 'Open table',
      imageUrl: table.imageUrl || IMAGES.kenyaChaiTable,
      alt: getHonestVenueAlt(table),
      href: `/tables/${table.id}`,
    }));
    const cityItems: SpotlightItem[] = CITY_GUIDES.slice(0, 12).map((guide) => ({
      id: `city-${guide.slug}`,
      title: guide.neighborhood,
      subtitle: guide.city,
      badge: 'City guide',
      imageUrl: guide.imageUrl || IMAGES.kenyaChaiTable,
      alt: aiIllustrationAlt(`neighborhood guide scene for ${guide.neighborhood}`),
      href: `/cities/${guide.slug}`,
    }));
    return [...tableItems, ...cityItems].slice(0, 12);
  }, [openTables]);

  const activeSpotlight =
    spotlightItems.length > 0 ? spotlightItems[spotlightIdx % spotlightItems.length] : null;

  const surroundingMosaicItems = useMemo(() => {
    const storyImages = [
      IMAGES.kenyaChaiTable,
      IMAGES.kenyaCoastDiani,
      IMAGES.kenyaSavannaWildlife,
      IMAGES.kenyaRiftFlamingos,
      IMAGES.kenyaHighlandsTea,
      IMAGES.kenyaHeritageFort,
      IMAGES.kenyaElephantSanctuary,
      IMAGES.kenyaMaasaiMaraPlains,
      IMAGES.kenyaMuseumCourtyard,
      IMAGES.kenyaBookshopReading,
      IMAGES.kenyaAcousticCowork,
      IMAGES.kenyaHellsGateCycling,
    ];
    if (spotlightItems.length === 0) return [];
    return storyImages.map((imageUrl, idx) => {
      const targetIdx = idx % spotlightItems.length;
      const item = spotlightItems[targetIdx];
      return {
        key: `mosaic-${idx}`,
        targetIdx,
        item,
        imageUrl,
      };
    });
  }, [spotlightItems]);

  return (
    <>
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-14">
        <div className="flex flex-col gap-6">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.5, ease: REVEAL_EASE }}
            className="flex flex-wrap items-end justify-between gap-4"
          >
            <div className="flex flex-col gap-1">
              <p className="font-mono text-mono-sm text-light-tertiary uppercase tracking-wider">
                Get closer locally
              </p>
              <h2 className="font-headline text-[32px] leading-[38px] md:text-[42px] md:leading-[48px] text-light-on-surface">
                Neighborhoods for real life
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setExploreStartIdx((prev) => (prev - 1 + NEIGHBORHOOD_EXPLORE.length) % NEIGHBORHOOD_EXPLORE.length)
                }
                aria-label="Previous neighborhoods"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full border border-light-outline-variant hover:border-light-primary flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setExploreStartIdx((prev) => (prev + 1) % NEIGHBORHOOD_EXPLORE.length)}
                aria-label="Next neighborhoods"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full border border-light-outline-variant hover:border-light-primary flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/cities')}
                className="ml-2 min-h-[44px] px-4 py-2 rounded-full bg-[#6635CC] text-white hover:bg-[#5528B5] font-label text-label-md cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>View all</span>
              </button>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleExplore.map((hood, idx) => {
              const citySlug = getCitySlugByNeighborhood(hood.name);
              return (
                <motion.button
                  key={hood.name}
                  type="button"
                  data-no-glass="true"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.45, delay: idx * 0.06, ease: REVEAL_EASE }}
                  onClick={() => navigate(citySlug ? `/cities/${citySlug}` : '/cities')}
                  className="group text-left flex flex-col gap-2.5 cursor-pointer"
                >
                  <div className="aspect-square rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                    <SafeImage
                      src={hood.imageUrl}
                      alt={aiIllustrationAlt(`a scene representing ${hood.name}`)}
                      width={600}
                      height={600}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div>
                    <h3 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">
                      {hood.name}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{hood.subtitle}</p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {activeSpotlight && (
          <div className="relative py-6">
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 opacity-85">
              {surroundingMosaicItems.map((tile) => {
                const isSelected = tile.targetIdx === spotlightIdx % spotlightItems.length;
                return (
                  <motion.button
                    key={tile.key}
                    type="button"
                    data-no-glass="true"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: isSelected ? 1 : 0.78, scale: isSelected ? 0.94 : 1 }}
                    transition={{ duration: 0.25, ease: REVEAL_EASE }}
                    onClick={() => setSpotlightIdx(tile.targetIdx)}
                    aria-label={`Spotlight ${tile.item.title}`}
                    className={`aspect-square rounded-2xl overflow-hidden border cursor-pointer ${
                      isSelected
                        ? 'border-light-primary ring-2 ring-light-primary/40'
                        : 'border-light-outline-variant hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={tile.imageUrl}
                      alt=""
                      width={300}
                      height={300}
                      className="w-full h-full object-cover"
                    />
                  </motion.button>
                );
              })}
            </div>

            <div className="mt-6 md:mt-0 md:absolute md:inset-0 flex items-center justify-center pointer-events-none">
              <motion.div
                key={activeSpotlight.id}
                initial={prefersReducedMotion ? false : { scale: 0.95, y: 8, opacity: 0.6 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ duration: 0.32, ease: REVEAL_EASE }}
                className="pointer-events-auto w-full max-w-[300px] sm:max-w-[320px] rounded-2xl overflow-hidden bg-light-primary text-white shadow-[0_28px_70px_rgba(35,25,23,0.32)] border-4 border-white"
              >
                <div className="relative aspect-[4/4.2] bg-light-surface-container">
                  <SafeImage
                    src={activeSpotlight.imageUrl}
                    alt={activeSpotlight.alt}
                    width={640}
                    height={672}
                    fallbackLabel={activeSpotlight.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                  <div className="absolute top-3 left-3 bg-white/95 text-[#231917] px-2.5 py-1 rounded-full">
                    <span className="font-mono text-[12px] leading-[16px] font-medium">{activeSpotlight.badge}</span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-title-lg text-white truncate">{activeSpotlight.title}</p>
                      <p className="font-mono text-mono-sm text-white/90 truncate">{activeSpotlight.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(activeSpotlight.href)}
                      className="min-h-[44px] px-4 py-2 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-md shrink-0 cursor-pointer"
                    >
                      View
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </section>

      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.5, ease: REVEAL_EASE }}
            className="lg:col-span-4 flex flex-col gap-3"
          >
            <h2 className="font-headline text-[32px] leading-[38px] text-light-on-surface">
              Ways to meet
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Always free to browse. Choose a quiet neighborhood cafe, an open group table, or a morning forest walk.
            </p>
          </motion.div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            {MEETUP_FORMATS.map((fmt, idx) => {
              const isSelected = selectedFormatId === fmt.id;
              return (
                <motion.button
                  key={fmt.id}
                  type="button"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: REVEAL_EASE }}
                  onClick={() => {
                    setSelectedFormatId(fmt.id);
                    if (fmt.id === 'open-table') onNavigateOpenTables();
                    else navigate('/cities');
                  }}
                  className={`text-left rounded-2xl p-5 border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4 min-h-[190px] ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary border-light-primary shadow-xl sm:-translate-y-1.5'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:border-light-primary shadow-sm'
                  } ${idx === 0 ? 'sm:-rotate-1' : idx === 2 ? 'sm:rotate-1' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-label text-label-md ${isSelected ? 'text-white/95' : 'text-light-on-surface-variant'}`}>
                      {fmt.name}
                    </span>
                    {fmt.tag && (
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[12px] leading-[16px] ${
                          isSelected ? 'bg-white text-light-primary' : 'bg-light-surface-container text-light-primary'
                        }`}
                      >
                        {fmt.tag}
                      </span>
                    )}
                  </div>

                  <p className="font-headline text-[28px] leading-[32px] tabular-nums">{fmt.badge}</p>
                  <p className={`font-body text-body-sm text-pretty ${isSelected ? 'text-white/95' : 'text-light-on-surface-variant'}`}>
                    {fmt.description}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>

        <motion.div
          ref={tickerRef}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.5, ease: REVEAL_EASE }}
          className="relative rounded-2xl bg-[#EBF76A] text-[#231917] py-7 overflow-hidden marquee-group border border-black/10"
        >
          <div className={`flex w-max items-center whitespace-nowrap ${shouldAnimateTicker ? 'animate-marquee-left' : ''}`}>
            {tickerCopies.map((dupIdx) => (
              <div
                key={`ticker-track-${dupIdx}`}
                className="flex shrink-0 items-center gap-8 pr-8"
                aria-hidden={dupIdx === 1 || undefined}
                ref={(el) => {
                  if (el) el.inert = dupIdx === 1;
                }}
              >
                {Array.from({ length: 4 }, (_, idx) => (
                  <div key={idx} className="flex items-center gap-8">
                    <span className="font-headline text-[30px] md:text-[38px] tracking-tight">
                      Explore Kenya&apos;s third places
                    </span>
                    <span className="font-mono text-mono-sm uppercase tracking-wider opacity-80">
                      Coffee · Chai · Karura · Bao · Old Town · Lake Victoria
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-4 px-5 flex flex-wrap items-center justify-center gap-3">
            {ACTIVITY_RHYTHMS.slice(1).map((act) => {
              const Icon = act.Icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={onNavigateOpenTables}
                  aria-label={act.label}
                  title={act.label}
                  className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-full shadow-sm flex items-center justify-center hover:scale-105 transition-transform cursor-pointer ${act.iconPillClass}`}
                >
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, ease: REVEAL_EASE }}
            className="relative rounded-2xl overflow-hidden min-h-[340px] md:min-h-[400px] border border-light-outline-variant group"
          >
            <img
              src={CITY_GUIDES[0]?.imageUrl || IMAGES.kenyaChaiTable}
              alt={aiIllustrationAlt('Kenyan city neighborhood cafes and courtyards')}
              width={1024}
              height={1024}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
            <div className="relative z-10 h-full min-h-[340px] md:min-h-[400px] p-6 md:p-8 flex flex-col justify-between text-white">
              <div>
                <h3 className="font-headline text-[32px] leading-[36px] md:text-[38px] md:leading-[42px]">
                  Explore cities &amp; areas
                </h3>
                <p className="font-body text-body-md text-white/90 mt-2 max-w-sm">
                  Discover neighborhood guides across Nairobi, Mombasa, Kisumu, and beyond.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/cities')}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-md w-fit cursor-pointer transition-colors"
              >
                Explore cities
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, delay: 0.1, ease: REVEAL_EASE }}
            className="relative rounded-2xl overflow-hidden min-h-[340px] md:min-h-[400px] border border-light-outline-variant group"
          >
            <img
              src={IMAGES.kenyaSavannaWildlife}
              alt={aiIllustrationAlt('open tables, parks, and third places in Kenya')}
              width={1200}
              height={896}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
            <div className="relative z-10 h-full min-h-[340px] md:min-h-[400px] p-6 md:p-8 flex flex-col justify-between text-white">
              <div>
                <h3 className="font-headline text-[32px] leading-[36px] md:text-[38px] md:leading-[42px]">
                  Archive of open tables
                </h3>
                <p className="font-body text-body-md text-white/90 mt-2 max-w-sm">
                  Flip through our curated Kenyan third places and save your seat at an upcoming table.
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateOpenTables}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-md w-fit cursor-pointer transition-colors"
              >
                Open tables
              </button>
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
};
