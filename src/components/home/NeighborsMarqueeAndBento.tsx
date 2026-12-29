import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

import { IMAGES } from '../../assets/images';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import { CITY_GUIDES } from '../../data/menuPages';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { isTableEnded } from '../../lib/dates';
import { aiIllustrationAlt, getHonestVenueAlt } from '../../lib/placeInfo';
import { isNonVenuePlaceholder } from '../../lib/validation';
import { SafeImage } from '../SafeImage';
import { BENTO_NOTES, REVEAL_EASE, REVEAL_VIEWPORT } from './showcaseData';

interface NeighborsMarqueeAndBentoProps {
  neighbors?: Neighbor[];
  openTables?: OpenTable[];
  prefersReducedMotion: boolean;
  onNavigateBrowse?: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onSelectNeighbor?: (person: Neighbor) => void;
}

export const NeighborsMarqueeAndBento: React.FC<NeighborsMarqueeAndBentoProps> = ({
  openTables = [],
  prefersReducedMotion,
  onNavigateOpenTables,
}) => {
  const navigate = useNavigate();
  const { dataSaver } = usePreferences();
  const [bentoNoteIdx, setBentoNoteIdx] = useState(0);
  const marqueeSectionRef = useRef<HTMLElement | null>(null);
  const [isMarqueeVisible, setIsMarqueeVisible] = useState(true);

  useEffect(() => {
    const el = marqueeSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsMarqueeVisible(entry.isIntersecting);
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const marqueeDisabled = prefersReducedMotion || dataSaver;
  const shouldAnimateMarquee = !marqueeDisabled && isMarqueeVisible;
  const trackCopies = marqueeDisabled ? [0] : [0, 1];

  const validTables = useMemo(
    () => openTables.filter((t) => !isTableEnded(t) && !isNonVenuePlaceholder(t.placeName)),
    [openTables],
  );

  const marqueeHalf = useMemo(() => {
    const tableTiles = validTables.slice(0, 6).map((table) => ({
      id: `tbl-${table.id}`,
      title: table.placeName,
      sub: table.area || table.city,
      imageUrl: table.imageUrl || IMAGES.heroNairobiThirdplace,
      alt: getHonestVenueAlt(table),
      href: `/tables/${table.id}`,
    }));
    const cityTiles = CITY_GUIDES.slice(0, Math.max(6, 12 - tableTiles.length)).map((guide) => ({
      id: `city-${guide.slug}`,
      title: guide.neighborhood,
      sub: guide.city,
      imageUrl: guide.imageUrl || IMAGES.heroNairobiThirdplace,
      alt: aiIllustrationAlt(`neighborhood scene for ${guide.neighborhood}`),
      href: `/cities/${guide.slug}`,
    }));
    return [...tableTiles, ...cityTiles].slice(0, 12);
  }, [validTables]);

  const reversedHalf = useMemo(() => [...marqueeHalf].reverse(), [marqueeHalf]);

  const displayedNotes = useMemo(() => {
    const tableNotes = validTables
      .map((table) => `${table.placeName} · ${table.title}`)
      .filter((text) => text.trim().length > 4)
      .slice(0, 2);
    const cityNotes = CITY_GUIDES.slice(0, 2).map((guide) => `${guide.neighborhood}: ${guide.tagline}`);
    const combined = [...tableNotes, ...cityNotes];
    return combined.length > 0 ? combined : BENTO_NOTES;
  }, [validTables]);

  const bentoLeadImage =
    validTables[0]?.imageUrl || CITY_GUIDES[0]?.imageUrl || IMAGES.kenyaChaiTable;
  const bentoLeadAlt = validTables[0]
    ? getHonestVenueAlt(validTables[0])
    : aiIllustrationAlt('Kenyan chai and coffee meetup table');

  return (
    <>
      <motion.section
        ref={marqueeSectionRef}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.6, ease: REVEAL_EASE }}
        className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-6 flex flex-col gap-6 marquee-group"
      >
        <div className="w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
          <div className={`flex w-max ${shouldAnimateMarquee ? 'animate-marquee-left' : ''}`}>
            {trackCopies.map((dupIdx) => (
              <div
                key={`top-track-${dupIdx}`}
                className="flex shrink-0 gap-4 pr-4"
                aria-hidden={dupIdx === 1 || undefined}
                ref={(el) => {
                  if (el) el.inert = dupIdx === 1;
                }}
              >
                {marqueeHalf.map((tile, i) => (
                  <button
                    key={`top-${dupIdx}-${tile.id}-${i}`}
                    type="button"
                    data-no-glass="true"
                    tabIndex={dupIdx === 1 ? -1 : 0}
                    onClick={() => navigate(tile.href)}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container shrink-0 relative group cursor-pointer shadow-sm"
                  >
                    {tile.imageUrl && (
                      <SafeImage
                        src={tile.imageUrl}
                        alt={tile.alt}
                        width={256}
                        height={256}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/70 text-white font-mono text-[12px] leading-[16px] truncate text-left">
                      {tile.title}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.5, delay: 0.1, ease: REVEAL_EASE }}
          className="max-w-xl mx-auto px-gutter-md text-center flex flex-col gap-2 py-2"
        >
          <h2
            className="font-headline text-[34px] leading-[40px] md:text-[46px] md:leading-[52px] text-light-on-surface text-balance"
            data-design-text-token="headline-lg"
          >
            Tables &amp; cities built for real life
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Step into open tables and neighborhood guides across Kenya without feeds, algorithms, or swiping.
          </p>
        </motion.div>

        <div className="w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
          <div className={`flex w-max ${shouldAnimateMarquee ? 'animate-marquee-right' : ''}`}>
            {trackCopies.map((dupIdx) => (
              <div
                key={`bot-track-${dupIdx}`}
                className="flex shrink-0 gap-4 pr-4"
                aria-hidden={dupIdx === 1 || undefined}
                ref={(el) => {
                  if (el) el.inert = dupIdx === 1;
                }}
              >
                {reversedHalf.map((tile, i) => (
                  <button
                    key={`bot-${dupIdx}-${tile.id}-${i}`}
                    type="button"
                    data-no-glass="true"
                    tabIndex={dupIdx === 1 ? -1 : 0}
                    onClick={() => navigate(tile.href)}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container shrink-0 relative group cursor-pointer shadow-sm"
                  >
                    {tile.imageUrl && (
                      <SafeImage
                        src={tile.imageUrl}
                        alt={tile.alt}
                        width={256}
                        height={256}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/70 text-white font-mono text-[12px] leading-[16px] truncate text-left">
                      {tile.sub}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.5, ease: REVEAL_EASE }}
          className="text-center flex flex-col gap-1.5"
        >
          <p className="font-mono text-mono-sm text-light-tertiary uppercase tracking-wider">
            Your neighborhood story
          </p>
          <h2 className="font-headline text-[34px] leading-[40px] md:text-[44px] md:leading-[50px] text-light-on-surface text-balance">
            Every hangout tells a story
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-stretch">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, ease: REVEAL_EASE }}
            className="md:col-span-6 bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-light-outline-variant/60 bg-light-surface-container shadow-sm">
              <SafeImage
                src={bentoLeadImage}
                alt={bentoLeadAlt}
                width={640}
                height={400}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Connect, Meet, Share
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Pick a public table, save your seat, and meet in real life across Kenya.
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateOpenTables}
                className="min-h-[44px] inline-flex items-center px-3 py-2 rounded-full font-label text-label-md text-light-primary whitespace-nowrap cursor-pointer"
              >
                <span>Open tables</span>
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, delay: 0.08, ease: REVEAL_EASE }}
            className="md:col-span-6 bg-[#1B4D26] text-white rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="flex flex-col gap-3">
              <span className="font-mono text-mono-sm text-white/95">Browse by neighborhood</span>
              <h3 className="font-headline text-[28px] leading-[34px]">
                Find your local area
              </h3>
              <p className="font-body text-body-md text-white/95">
                Explore Kenyan city guides and open tables across local neighborhoods. New tables appear as they are added.
              </p>
              <button
                type="button"
                onClick={() => navigate('/cities')}
                className="mt-1 min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 -ml-3.5 rounded-full font-label text-label-md text-white w-fit cursor-pointer"
              >
                <span>Browse cities</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, ease: REVEAL_EASE }}
            className="md:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="p-6 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Turn Free Hours into Real Conversations
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Browse member-shared tables and suggested public venues clearly labelled by source.
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateOpenTables}
                className="min-h-[44px] px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open tables</span>
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, delay: 0.08, ease: REVEAL_EASE }}
            className="md:col-span-5 bg-[#231917] text-[#FFF8F6] rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm text-white/85">
                Tables &amp; city notes
              </span>
              <button
                type="button"
                onClick={() => setBentoNoteIdx((prev) => (prev + 1) % displayedNotes.length)}
                aria-label="Next note"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors"
              >
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
            <p className="font-headline text-[26px] leading-[34px] text-balance">
              {displayedNotes[bentoNoteIdx % displayedNotes.length]}
            </p>
            <div className="flex items-center gap-0.5">
              {displayedNotes.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  data-no-glass="true"
                  aria-label={`Note ${i + 1}`}
                  onClick={() => setBentoNoteIdx(i)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center p-2 cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-1.5 rounded-full transition-all ${
                      i === bentoNoteIdx % displayedNotes.length ? 'w-6 bg-white' : 'w-2 bg-white/35'
                    }`}
                  />
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
};
