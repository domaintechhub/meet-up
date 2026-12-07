import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { IMAGES } from '../../assets/images';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import { Neighbor } from '../../data/neighbors';
import { SafeImage } from '../SafeImage';
import { BENTO_NOTES, REVEAL_EASE, REVEAL_VIEWPORT } from './showcaseData';

interface NeighborsMarqueeAndBentoProps {
  neighbors: Neighbor[];
  prefersReducedMotion: boolean;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

export const NeighborsMarqueeAndBento: React.FC<NeighborsMarqueeAndBentoProps> = ({
  neighbors,
  prefersReducedMotion,
  onNavigateBrowse,
  onNavigateOpenTables,
  onSelectNeighbor,
}) => {
  const { dataSaver } = usePreferences();
  const [bentoCity, setBentoCity] = useState<'Nairobi' | 'Mombasa' | 'Kisumu'>('Nairobi');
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

  const marqueeHalf = useMemo(() => {
    const base = [
      ...neighbors.slice(0, 6).map((p) => ({
        id: `m-${p.id}`,
        title: p.name.split(' ')[0],
        sub: p.neighborhood,
        imageUrl: p.avatarUrl,
        person: p,
      })),
      {
        id: 'm-arbor',
        title: 'The Arbor',
        sub: 'Kilimani',
        imageUrl: IMAGES.placeArborKilimani,
        person: neighbors[0],
      },
      {
        id: 'm-k1',
        title: 'K1 Market',
        sub: 'Parklands',
        imageUrl: IMAGES.placeK1Courtyard,
        person: neighbors[1],
      },
      {
        id: 'm-karura',
        title: 'Karura Deck',
        sub: 'Limuru Rd',
        imageUrl: IMAGES.placeKaruraRiverCafe,
        person: neighbors[4] || neighbors[0],
      },
      {
        id: 'm-oldtown',
        title: 'Jahazi House',
        sub: 'Old Town',
        imageUrl: IMAGES.placeOldtownMombasa,
        person: neighbors[2] || neighbors[0],
      },
      {
        id: 'm-dunga',
        title: 'Dunga Sunset',
        sub: 'Kisumu',
        imageUrl: IMAGES.placeDungaKisumu,
        person: neighbors[5] || neighbors[0],
      },
      {
        id: 'm-arboretum',
        title: 'Arboretum',
        sub: 'State House',
        imageUrl: IMAGES.placeArboretumNairobi,
        person: neighbors[3] || neighbors[0],
      },
      {
        id: 'm-safari',
        title: 'Nairobi Park',
        sub: 'Magadi Rd',
        imageUrl: IMAGES.kenyaSavannaWildlife,
        person: neighbors[0],
      },
      {
        id: 'm-flamingos',
        title: 'Lake Nakuru',
        sub: 'Rift Valley',
        imageUrl: IMAGES.kenyaRiftFlamingos,
        person: neighbors[1],
      },
    ];
    return base;
  }, [neighbors]);

  const reversedHalf = useMemo(() => [...marqueeHalf].reverse(), [marqueeHalf]);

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
                    onClick={() => tile.person && onSelectNeighbor(tile.person)}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container shrink-0 relative group cursor-pointer shadow-sm"
                  >
                    {tile.imageUrl && (
                      <SafeImage
                        src={tile.imageUrl}
                        alt=""
                        width={256}
                        height={256}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/65 text-white font-mono text-[10px] truncate text-left">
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
            You will find yourself among neighbors
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Step into a community where real Kenyan hangouts happen without feeds, algorithms, or swiping.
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
                    onClick={() => tile.person && onSelectNeighbor(tile.person)}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container shrink-0 relative group cursor-pointer shadow-sm"
                  >
                    {tile.imageUrl && (
                      <SafeImage
                        src={tile.imageUrl}
                        alt=""
                        width={256}
                        height={256}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/65 text-white font-mono text-[10px] truncate text-left">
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
            <div className="flex items-center justify-center py-4">
              <div className="relative flex items-center justify-center">
                <img
                  src={IMAGES.kenyaAcousticCowork}
                  alt="Co-working over coffee and passionfruit juice"
                  width={256}
                  height={288}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-32 h-36 object-cover rounded-xl shadow-md -rotate-6 border-2 border-white"
                />
                <img
                  src={IMAGES.heroNairobiThirdplace}
                  alt="Neighbors at garden cafe"
                  width={288}
                  height={320}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-36 h-40 object-cover rounded-xl shadow-xl z-10 -ml-8 border-2 border-white"
                />
                <img
                  src={IMAGES.kenyaElephantSanctuary}
                  alt="Sheldrick elephant sanctuary visit"
                  width={256}
                  height={288}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-32 h-36 object-cover rounded-xl shadow-md rotate-6 -ml-8 border-2 border-white"
                />
              </div>
            </div>
            <div className="flex items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Connect, Meet, Share
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Pick a public spot, send one short intro note, and meet in real life.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateBrowse()}
                className="min-h-[44px] inline-flex items-center px-3 py-2 rounded-full font-label text-label-md text-light-primary whitespace-nowrap cursor-pointer"
              >
                <span>Browse people</span>
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.55, delay: 0.08, ease: REVEAL_EASE }}
            className="md:col-span-6 bg-[#2356D8] text-white rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-mono-sm text-white/95">Live cities</span>
              <div className="flex items-center gap-1.5 bg-white/15 p-1 rounded-full">
                {(['Nairobi', 'Mombasa', 'Kisumu'] as const).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setBentoCity(city)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                      bentoCity === city ? 'bg-white text-[#2356D8]' : 'text-white/95 hover:text-white'
                    }`}
                  >
                    <span>{city}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="font-headline text-[28px] leading-[34px]">
                {bentoCity === 'Nairobi' && 'Kilimani, Westlands, Karen & Lavington'}
                {bentoCity === 'Mombasa' && 'Nyali & Mombasa Old Town'}
                {bentoCity === 'Kisumu' && 'Milimani & Dunga Hill Lakeside'}
              </h3>
              <p className="font-body text-body-md text-white/95">
                {bentoCity === 'Nairobi' && 'Join Kenyan AA pour-overs at The Arbor, Bao tables at Artcaffe, or shaded walks in Karura Forest.'}
                {bentoCity === 'Mombasa' && 'Swap code over spiced kahawa tungu at Cafesserie Nyali or catch the ocean breeze in Old Town.'}
                {bentoCity === 'Kisumu' && 'Meet creatives for Friday patio co-working, chess games, and golden-hour walks along Lake Victoria.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  onNavigateBrowse(
                    bentoCity === 'Nairobi'
                      ? 'Kilimani'
                      : bentoCity === 'Mombasa'
                        ? 'Nyali, Mombasa'
                        : 'Milimani, Kisumu',
                  )
                }
                className="mt-1 min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 -ml-3.5 rounded-full font-label text-label-md text-white w-fit cursor-pointer"
              >
                <span>See {bentoCity} neighbors</span>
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
            <div className="h-56 md:h-64 overflow-hidden">
              <SafeImage
                src={IMAGES.kenyaMuseumCourtyard}
                alt="Neighbors talking over coffee and notebooks in a sunlit Kenyan courtyard"
                width={1200}
                height={896}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Turn Free Hours into Real Conversations
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Explore open weekend tables across cafes, parks, and Sunday craft markets.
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
              <span className="font-mono text-mono-sm text-white/85">Local notes</span>
              <button
                type="button"
                onClick={() => setBentoNoteIdx((prev) => (prev + 1) % BENTO_NOTES.length)}
                aria-label="Next local note"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors"
              >
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
            <p className="font-headline text-[26px] leading-[34px] text-balance">
              {BENTO_NOTES[bentoNoteIdx]}
            </p>
            <div className="flex items-center gap-0.5">
              {BENTO_NOTES.map((_, i) => (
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
                      i === bentoNoteIdx ? 'w-6 bg-white' : 'w-2 bg-white/35'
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
