import React, { useRef, useState } from 'react';
import { MotionValue, motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { IMAGES } from '../../assets/images';
import { Neighbor } from '../../data/neighbors';
import { SafeImage } from '../SafeImage';
import { aiIllustrationAlt } from '../../lib/placeInfo';
import { DECK_CARD_ACCENTS } from './showcaseData';

interface SplitDeckSectionProps {
  neighbors: Neighbor[];
  prefersReducedMotion: boolean;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

export const SplitDeckSection: React.FC<SplitDeckSectionProps> = ({
  neighbors,
  prefersReducedMotion,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const [activeDeckIdx, setActiveDeckIdx] = useState(0);
  const splitSectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: splitRawProgress } = useScroll({
    target: splitSectionRef,
    offset: ['start end', 'end start'],
  });
  const splitSmooth = useSpring(splitRawProgress, { stiffness: 95, damping: 24, mass: 0.35 });
  const splitCopyY = useTransform(splitSmooth, [0, 1], [36, -24]);
  const splitDeckSpread = useTransform(splitSmooth, [0, 0.5, 1], [-1, 0, 1]);

  const renderedCards = neighbors.slice(0, 4).map((person, idx) => {
    const name = (person.name || 'Neighbor').trim();
    const shortName = name.split(/\s+/)[0] || name;
    return {
      id: person.id || `neighbor-${idx}`,
      handle: name.startsWith('@') ? name : `@${shortName.toLowerCase()}`,
      title:
        (person.nextTime || '').trim() ||
        (person.cardBio || '').trim().slice(0, 72) ||
        name,
      place: (person.defaultSpot || person.neighborhood || '').trim() || 'Neighborhood',
      imageUrl: person.avatarUrl || IMAGES.heroNairobiThirdplace,
      neighborId: person.id,
      accent: DECK_CARD_ACCENTS[idx % DECK_CARD_ACCENTS.length],
    };
  });

  return (
    <section
      ref={splitSectionRef}
      className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin pt-8 md:pt-12 flex flex-col gap-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        <motion.div
          style={prefersReducedMotion ? undefined : { y: splitCopyY }}
          className="lg:col-span-5 flex flex-col gap-5"
        >
          <p className="font-mono text-mono-sm text-light-tertiary" data-design-text-token="mono-sm">
            Neighborhood directory
          </p>
          <h2
            className="font-headline text-[34px] leading-[40px] md:text-[46px] md:leading-[52px] text-light-on-surface text-balance"
            data-design-text-token="headline-lg"
          >
            Meet, share chai, &amp; explore nearby.
          </h2>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-md" data-design-text-token="body-lg">
            A warm Kenyan directory where neighbors share when they are free for coffee, forest trails, Bao tables, and unhurried conversation.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigateBrowse()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-on-surface text-light-surface-container-lowest hover:bg-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-label text-label-lg">Browse neighbors</span>
            </button>
            <button
              type="button"
              onClick={onNavigateOpenTables}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-label text-label-lg">Open tables</span>
              <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        </motion.div>

        <div className="lg:col-span-7 flex items-center gap-3 md:gap-5">
          {neighbors.length === 0 ? (
            <div className="w-full rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch shadow-xs">
              <div className="sm:col-span-5 min-h-[210px] bg-light-surface-container">
                <SafeImage
                  src={IMAGES.heroNairobiThirdplace}
                  alt={aiIllustrationAlt('neighbors sharing coffee at an outdoor courtyard table')}
                  width={560}
                  height={420}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 p-6 md:p-8 flex flex-col justify-center items-start text-left">
                <p className="font-title text-title-lg text-light-on-surface">No real neighbors yet</p>
                <p className="mt-2 font-body text-body-md text-light-on-surface-variant text-pretty">
                  Be the first neighbor: share when you&apos;re free for coffee, walks, or conversation.
                </p>
                <button
                  type="button"
                  onClick={onNavigatePost}
                  className="mt-4 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="font-label text-label-lg">Be the first</span>
                </button>
              </div>
            </div>
          ) : prefersReducedMotion ? (
            <div
              data-testid="split-deck-static-grid"
              className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {renderedCards.map((card) => {
                const target = neighbors.find((n) => n.id === card.neighborId);
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => {
                      if (target) onSelectNeighbor(target);
                    }}
                    className="relative w-full h-[240px] rounded-2xl overflow-hidden border border-black/10 text-left cursor-pointer shadow-sm bg-light-surface-container"
                  >
                    <SafeImage
                      src={card.imageUrl}
                      alt={aiIllustrationAlt(card.title)}
                      width={480}
                      height={480}
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                      <span className="font-mono text-[12px] leading-[16px] text-white/90 block">
                        {card.handle}
                      </span>
                      <span className="font-title text-title-md text-white block truncate">
                        {card.title}
                      </span>
                      <span className="font-body text-body-sm text-white/90 block truncate">
                        {card.place}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="split-deck-animated relative flex-1 h-[340px] sm:h-[390px] flex items-center justify-center">
                {renderedCards.map((card, idx) => {
                  const offset = (idx - activeDeckIdx + renderedCards.length) % renderedCards.length;
                  return (
                    <ParallaxDeckCard
                      key={card.id}
                      card={card}
                      offset={offset}
                      totalCards={renderedCards.length}
                      splitDeckSpread={splitDeckSpread}
                      onClick={() => {
                        if (offset === 0) {
                          const target = neighbors.find((n) => n.id === card.neighborId);
                          if (target) onSelectNeighbor(target);
                        } else {
                          setActiveDeckIdx(idx);
                        }
                      }}
                    />
                  );
                })}
              </div>

              <div className="flex flex-col gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveDeckIdx((prev) => (prev - 1 + renderedCards.length) % renderedCards.length)}
                  aria-label="Previous featured card"
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                >
                  <ChevronUp className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDeckIdx((prev) => (prev + 1) % renderedCards.length)}
                  aria-label="Next featured card"
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-light-outline-variant/60 pt-4">
        <p className="font-headline text-[clamp(2.5rem,7.2vw,6.25rem)] leading-[0.98] tracking-tight text-light-on-surface select-none">
          gather nearby.
        </p>
      </div>
    </section>
  );
};

interface DeckCardItem {
  id: string;
  handle: string;
  title: string;
  place: string;
  imageUrl: string;
  neighborId: string;
  accent: string;
}

interface ParallaxDeckCardProps {
  card: DeckCardItem;
  offset: number;
  totalCards: number;
  splitDeckSpread: MotionValue<number>;
  onClick: () => void;
}

const ParallaxDeckCard: React.FC<ParallaxDeckCardProps> = ({
  card,
  offset,
  totalCards,
  splitDeckSpread,
  onClick,
}) => {
  const isFront = offset === 0;
  const depthFactor = offset - 1;
  const scrollYParallax = useTransform(splitDeckSpread, [-1, 0, 1], [depthFactor * 26, 0, depthFactor * -28]);
  const translateX = offset * 44 - 66;
  const translateY = offset * 4;
  const rotate = (offset - 1) * 3.5;
  const scale = 1 - offset * 0.055;
  const zIndex = totalCards - offset;

  return (
    <motion.div
      style={{
        y: scrollYParallax,
        zIndex,
        filter: offset >= 2 ? 'blur(0.6px)' : 'none',
      }}
      className="split-deck-card-item absolute flex items-center justify-center pointer-events-none"
    >
      <motion.button
        type="button"
        data-no-glass="true"
        onClick={onClick}
        animate={{
          x: translateX,
          y: translateY,
          rotate,
          scale,
        }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className={`pointer-events-auto w-[210px] sm:w-[240px] h-[250px] sm:h-[280px] rounded-2xl overflow-hidden border border-black/10 text-left cursor-pointer shadow-[0_18px_40px_rgba(35,25,23,0.16)] ${
          isFront ? 'ring-2 ring-light-primary/30' : 'opacity-90'
        }`}
      >
        <SafeImage
          src={card.imageUrl}
          alt={aiIllustrationAlt(card.title)}
          width={480}
          height={560}
          className="w-full h-full object-cover object-top"
        />
        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
          <span className="font-mono text-[12px] leading-[16px] text-white/95 block">{card.handle}</span>
          <span className="font-title text-title-md text-white block truncate">{card.title}</span>
          <span className="font-body text-body-sm text-white/90 block truncate">{card.place}</span>
        </div>
      </motion.button>
    </motion.div>
  );
};
