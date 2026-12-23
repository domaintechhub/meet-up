import React, { useMemo, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { GalleryHorizontal, Layers, Plus, Sparkles } from 'lucide-react';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { isTableEnded } from '../../lib/dates';
import { getHonestVenueAlt, isOsmSuggestedPlace, aiIllustrationAlt, getMemberAvatarAlt } from '../../lib/placeInfo';
import { isNonVenuePlaceholder, isPrivateHomeNeighbor } from '../../lib/validation';
import { SafeImage } from '../SafeImage';
import {
  ACTIVITY_RHYTHMS,
  FAN_CARDS,
  NEIGHBORHOOD_EXPLORE,
  REVEAL_EASE,
  REVEAL_VIEWPORT,
} from './showcaseData';

interface RhythmFanSectionProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  prefersReducedMotion: boolean;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

interface FanDisplayCard {
  id: string;
  placeName: string;
  schedule: string;
  imageUrl?: string;
}

export const RhythmFanSection: React.FC<RhythmFanSectionProps> = ({
  neighbors,
  openTables,
  prefersReducedMotion,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const fanContainerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: fanRawProgress } = useScroll({
    target: fanContainerRef,
    offset: ['start 92%', 'center 48%'],
  });
  const fanProgress = useSpring(fanRawProgress, { stiffness: 100, damping: 24, mass: 0.3 });
  const [fanSpreadMode, setFanSpreadMode] = useState<'scroll' | 'spread' | 'stack'>('scroll');
  const [rhythmActivity, setRhythmActivity] = useState('all');
  const [rhythmTab, setRhythmTab] = useState<'neighbors' | 'tables'>('neighbors');

  const hostedUpcomingTables = useMemo(
    () =>
      openTables.filter(
        (t) => !isOsmSuggestedPlace(t) && !isTableEnded(t) && !isNonVenuePlaceholder(t.placeName),
      ),
    [openTables],
  );
  const safeNeighbors = useMemo(
    () => neighbors.filter((n) => !isPrivateHomeNeighbor(n)),
    [neighbors],
  );

  const fanCards: FanDisplayCard[] = useMemo(() => {
    if (hostedUpcomingTables.length > 0) {
      return hostedUpcomingTables.slice(0, 5).map((table) => ({
        id: table.id,
        placeName: table.placeName,
        schedule: table.schedule,
        imageUrl: table.imageUrl,
      }));
    }
    return FAN_CARDS.map((card) => ({
      id: card.id,
      placeName: card.title,
      schedule: card.subtitle,
      imageUrl: card.imageUrl,
    }));
  }, [hostedUpcomingTables]);

  const filteredRhythmNeighbors = useMemo(() => {
    if (rhythmActivity === 'all') return safeNeighbors.slice(0, 6);
    const matched = safeNeighbors.filter((n) => n.topics.includes(rhythmActivity));
    return matched.slice(0, 6);
  }, [safeNeighbors, rhythmActivity]);

  const filteredRhythmTables: OpenTable[] = useMemo(
    () => hostedUpcomingTables.slice(0, 6),
    [hostedUpcomingTables],
  );

  return (
    <section ref={fanContainerRef} className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-12">
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.55, ease: REVEAL_EASE }}
        className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl px-6 py-10 md:py-14 flex flex-col items-center text-center gap-8 overflow-hidden"
      >
        {prefersReducedMotion ? (
          <div
            data-testid="rhythm-fan-static-grid"
            className="w-full flex flex-wrap items-center justify-center gap-4"
          >
            {fanCards.map((card) => (
              <button
                key={card.id}
                type="button"
                data-no-glass="true"
                onClick={onNavigateOpenTables}
                aria-label={`${card.placeName} ${card.schedule}`}
                className="relative w-[160px] sm:w-[175px] h-[200px] rounded-2xl overflow-hidden border-2 border-white shadow-md cursor-pointer text-left bg-light-surface-container-low"
              >
                <SafeImage
                  src={card.imageUrl}
                  alt={aiIllustrationAlt(`a scene representing ${card.placeName}`)}
                  width={350}
                  height={400}
                  fallbackLabel={card.placeName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
                  <p className="font-title text-label-md text-white truncate">{card.placeName}</p>
                  <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">{card.schedule}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="rhythm-fan-animated relative w-full h-[210px] md:h-[250px] flex items-center justify-center">
            {fanCards.map((card, idx) => {
              const centerOffset = idx - Math.floor(fanCards.length / 2);
              const spreadX =
                fanSpreadMode === 'stack'
                  ? centerOffset * 12
                  : fanSpreadMode === 'spread'
                    ? centerOffset * 112
                    : undefined;
              const spreadRot =
                fanSpreadMode === 'stack'
                  ? centerOffset * 4
                  : fanSpreadMode === 'spread'
                    ? centerOffset * 8
                    : undefined;

              return (
                <FanCardItem
                  key={card.id}
                  card={card}
                  centerOffset={centerOffset}
                  fanProgress={fanProgress}
                  fixedX={spreadX}
                  fixedRotate={spreadRot}
                  zIndex={10 + idx}
                  onClick={onNavigateOpenTables}
                />
              );
            })}
          </div>
        )}

        <p className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] text-light-on-surface max-w-2xl text-balance">
          Explore public coffee spots, parks, and community tables across Kenya — verify hours locally before visiting.
        </p>

        {!prefersReducedMotion && (
          <div className="flex items-center gap-2 p-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant">
            {(
              [
                { id: 'scroll', Icon: Sparkles, label: 'Scroll fan' },
                { id: 'spread', Icon: GalleryHorizontal, label: 'Spread out' },
                { id: 'stack', Icon: Layers, label: 'Stack' },
              ] as const
            ).map((mode) => {
              const Icon = mode.Icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setFanSpreadMode(mode.id)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                    fanSpreadMode === mode.id
                      ? 'bg-light-on-surface text-white'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.55, ease: REVEAL_EASE }}
          className="lg:col-span-5 flex flex-col gap-5"
        >
          <h2 className="font-headline text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] text-light-on-surface text-balance">
            Our rhythm for real-world connection.
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Filter by what you feel like doing this week, switch between 1-on-1 neighbors and open tables, and pick a spot that feels right.
          </p>

          <div className="flex flex-wrap gap-2.5 pt-2">
            {ACTIVITY_RHYTHMS.map((act) => {
              const active = rhythmActivity === act.id;
              const Icon = act.Icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setRhythmActivity(act.id);
                    setRhythmTab('neighbors');
                  }}
                  className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-full border transition-colors duration-200 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary ${
                    active ? act.activeClass : act.inactiveClass
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  <span className="font-label text-label-md">{act.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={REVEAL_VIEWPORT}
          transition={{ duration: 0.6, delay: 0.08, ease: REVEAL_EASE }}
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="bg-[#231917] text-white px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRhythmTab('neighbors')}
                className={`min-h-[44px] px-3.5 py-2 rounded-md font-label text-label-md transition-colors cursor-pointer ${
                  rhythmTab === 'neighbors' ? 'bg-white text-[#231917]' : 'text-white/85 hover:text-white'
                }`}
              >
                <span>Neighbors</span>
              </button>
              <button
                type="button"
                onClick={() => setRhythmTab('tables')}
                className={`min-h-[44px] px-3.5 py-2 rounded-md font-label text-label-md transition-colors cursor-pointer ${
                  rhythmTab === 'tables' ? 'bg-white text-[#231917]' : 'text-white/85 hover:text-white'
                }`}
              >
                <span>Open tables</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onNavigatePost}
              className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-full font-label text-label-md text-white/95 hover:text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Post details</span>
            </button>
          </div>

          <div className="p-4 md:p-5 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {rhythmTab === 'neighbors' ? (
              filteredRhythmNeighbors.length > 0 ? (
                filteredRhythmNeighbors.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => onSelectNeighbor(person)}
                    className="group relative aspect-[4/4.5] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                  >
                    <SafeImage
                      src={person.avatarUrl}
                      alt={getMemberAvatarAlt(person.name)}
                      width={420}
                      height={472}
                      fallbackInitials={person.initials || person.name.slice(0, 2).toUpperCase()}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                      <p className="font-title text-label-lg text-white truncate">{person.name}</p>
                      <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">{person.neighborhood}</p>
                    </div>
                  </button>
                ))
              ) : (
                NEIGHBORHOOD_EXPLORE.slice(0, 6).map((spot) => (
                  <button
                    key={spot.name}
                    type="button"
                    data-no-glass="true"
                    onClick={onNavigateOpenTables}
                    className="group relative aspect-[4/4.5] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                  >
                    <SafeImage
                      src={spot.imageUrl}
                      alt={aiIllustrationAlt(`meetup guide scene for ${spot.name}`)}
                      width={420}
                      height={472}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                      <p className="font-title text-label-lg text-white truncate">{spot.name}</p>
                      <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">Public spot guide</p>
                    </div>
                  </button>
                ))
              )
            ) : filteredRhythmTables.length > 0 ? (
              filteredRhythmTables.map((table) => (
                <button
                  key={table.id}
                  type="button"
                  data-no-glass="true"
                  onClick={onNavigateOpenTables}
                  className="group relative aspect-[4/4.5] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                >
                  <SafeImage
                    src={table.imageUrl}
                    alt={getHonestVenueAlt(table)}
                    width={420}
                    height={472}
                    fallbackLabel={table.placeName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                    <p className="font-title text-label-lg text-white truncate">{table.placeName}</p>
                    <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">{table.goingCount}</p>
                  </div>
                </button>
              ))
            ) : (
              FAN_CARDS.slice(0, 6).map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  data-no-glass="true"
                  onClick={onNavigateOpenTables}
                  className="group relative aspect-[4/4.5] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                >
                  <SafeImage
                    src={spot.imageUrl}
                    alt={aiIllustrationAlt(spot.title)}
                    width={420}
                    height={472}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                    <p className="font-title text-label-lg text-white truncate">{spot.title}</p>
                    <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">{spot.subtitle}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

interface FanCardItemProps {
  card: FanDisplayCard;
  centerOffset: number;
  fanProgress: ReturnType<typeof useTransform<number, number>>;
  fixedX?: number;
  fixedRotate?: number;
  zIndex: number;
  onClick: () => void;
}

const FanCardItem: React.FC<FanCardItemProps> = ({
  card,
  centerOffset,
  fanProgress,
  fixedX,
  fixedRotate,
  zIndex,
  onClick,
}) => {
  const scrollX = useTransform(fanProgress, [0, 1], [centerOffset * 14, centerOffset * 110]);
  const scrollRotate = useTransform(fanProgress, [0, 1], [centerOffset * 3, centerOffset * 8]);
  const scrollY = useTransform(fanProgress, [0, 1], [Math.abs(centerOffset) * 3, Math.abs(centerOffset) * 10]);

  return (
    <motion.button
      type="button"
      data-no-glass="true"
      onClick={onClick}
      style={{
        x: fixedX !== undefined ? fixedX : scrollX,
        rotate: fixedRotate !== undefined ? fixedRotate : scrollRotate,
        y: fixedX !== undefined ? Math.abs(centerOffset) * 8 : scrollY,
        zIndex,
      }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      aria-label={`${card.placeName} ${card.schedule}`}
      className="rhythm-fan-card-item absolute w-[140px] sm:w-[165px] md:w-[185px] h-[180px] sm:h-[210px] rounded-2xl overflow-hidden border-2 border-white shadow-xl cursor-pointer text-left bg-light-surface-container-low"
    >
      <SafeImage
        src={card.imageUrl}
        alt={aiIllustrationAlt(`a scene representing ${card.placeName}`)}
        width={370}
        height={420}
        fallbackLabel={card.placeName}
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
        <p className="font-title text-label-md text-white truncate">{card.placeName}</p>
        <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">{card.schedule}</p>
      </div>
    </motion.button>
  );
};
