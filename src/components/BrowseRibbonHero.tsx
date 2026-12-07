import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { IMAGES } from '../assets/images';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { Neighbor } from '../data/neighbors';
import { SafeImage } from './SafeImage';

interface BrowseRibbonHeroProps {
  neighbors: Neighbor[];
  onSelectNeighbor: (person: Neighbor) => void;
  onOpenPostModal: () => void;
  onScrollToDirectory: () => void;
  onQuickFilter: (neighborhood: string, topic?: string) => void;
}

type RibbonCardItem =
  | {
      kind: 'neighbor';
      id: string;
      person: Neighbor;
      title: string;
      subtitle: string;
      imageUrl?: string;
      initials?: string;
    }
  | {
      kind: 'spotlight';
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      neighborhood: string;
      topic?: string;
      imageUrl?: string;
      variant: 'terracotta' | 'teal' | 'cream' | 'photo';
    };

const CARD_BASE_WIDTH = 228;
const CARD_BASE_HEIGHT = 272;
const CARD_STEP = 236;
const AUTO_DRIFT_SPEED = 0.55; // px per ~16ms frame

export const BrowseRibbonHero: React.FC<BrowseRibbonHeroProps> = ({
  neighbors,
  onSelectNeighbor,
  onOpenPostModal,
  onScrollToDirectory,
  onQuickFilter,
}) => {
  const { dataSaver } = usePreferences();
  const dataSaverRef = useRef(dataSaver);
  dataSaverRef.current = dataSaver;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const offsetRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isHoveredRef = useRef(false);
  const pointerStartXRef = useRef(0);
  const pointerLastXRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const prefersReducedMotionRef = useRef(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);

  // Build 12 alternating photo & editorial graphic tiles so the curved arc stays densely populated
  const ribbonItems: RibbonCardItem[] = useMemo(() => {
    const neighborTiles: RibbonCardItem[] = neighbors.slice(0, 6).map((person) => ({
      kind: 'neighbor',
      id: `rib-person-${person.id}`,
      person,
      title: person.name,
      subtitle: `${person.neighborhood} · ${person.nextTime}`,
      imageUrl: person.avatarUrl,
      initials: person.initials || person.name.slice(0, 2).toUpperCase(),
    }));

    const spotlightTiles: RibbonCardItem[] = [
      {
        kind: 'spotlight',
        id: 'rib-spot-kilimani',
        title: 'Kilimani',
        subtitle: 'Pour-over & sketchbooks',
        badge: '01 · Nairobi',
        neighborhood: 'Kilimani',
        topic: 'Coffee',
        variant: 'terracotta',
      },
      {
        kind: 'spotlight',
        id: 'rib-spot-bao',
        title: 'Bao & Games',
        subtitle: 'Artcaffe & K1 tables',
        badge: 'Westlands',
        neighborhood: 'Westlands',
        topic: 'Board games',
        imageUrl: IMAGES.kenyaBaoCoffeeTable,
        variant: 'photo',
      },
      {
        kind: 'spotlight',
        id: 'rib-spot-karura',
        title: 'Karura Trails',
        subtitle: 'Morning forest walks',
        badge: '02 · Walks',
        neighborhood: 'Lavington',
        topic: 'Walks',
        variant: 'teal',
      },
      {
        kind: 'spotlight',
        id: 'rib-spot-arbor',
        title: 'The Arbor',
        subtitle: 'Garden tables & chai',
        badge: 'Kilimani',
        neighborhood: 'Kilimani',
        topic: 'Coffee',
        imageUrl: IMAGES.placeArborKilimani,
        variant: 'photo',
      },
      {
        kind: 'spotlight',
        id: 'rib-spot-nyali',
        title: 'Nyali Coast',
        subtitle: 'Kahawa & co-working',
        badge: '03 · Mombasa',
        neighborhood: 'Nyali, Mombasa',
        topic: 'Co-working',
        variant: 'cream',
      },
      {
        kind: 'spotlight',
        id: 'rib-spot-kisumu',
        title: 'Dunga Sunset',
        subtitle: 'Lakeside walks & chess',
        badge: 'Kisumu',
        neighborhood: 'Milimani, Kisumu',
        imageUrl: IMAGES.placeDungaKisumu,
        variant: 'photo',
      },
    ];

    const interleaved: RibbonCardItem[] = [];
    const maxLen = Math.max(neighborTiles.length, spotlightTiles.length);
    for (let i = 0; i < maxLen; i++) {
      if (neighborTiles[i]) interleaved.push(neighborTiles[i]);
      if (spotlightTiles[i]) interleaved.push(spotlightTiles[i]);
    }
    return interleaved;
  }, [neighbors]);

  const totalCount = ribbonItems.length;
  const totalTrackWidth = totalCount * CARD_STEP;

  // Update all card 3D transforms directly at 60fps without React re-renders
  useEffect(() => {
    if (typeof window === 'undefined' || totalCount === 0) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotionRef.current = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      prefersReducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onMqChange);

    let rafId = 0;
    let lastTime = performance.now();

    const layoutCards = (now: number) => {
      const dt = Math.min(32, now - lastTime) / 16.667;
      lastTime = now;

      if (!isDraggingRef.current) {
        if (Math.abs(velocityRef.current) > 0.05) {
          offsetRef.current += velocityRef.current * dt;
          velocityRef.current *= Math.pow(0.93, dt);
        } else {
          velocityRef.current = 0;
          if (!isHoveredRef.current && !prefersReducedMotionRef.current && !dataSaverRef.current) {
            offsetRef.current += AUTO_DRIFT_SPEED * dt;
          }
        }
      }

      const stageWidth = stageRef.current?.clientWidth || window.innerWidth;
      const isCompact = stageWidth < 640;
      const halfSpan = isCompact ? stageWidth * 0.56 : Math.min(stageWidth * 0.54, 760);
      const minScale = isCompact ? 0.55 : 0.54;
      const maxScaleBoost = isCompact ? 0.24 : 0.56;
      const curveTiltDeg = isCompact ? 16 : 27;
      const verticalDipPx = isCompact ? 14 : 30;

      for (let i = 0; i < totalCount; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        let relX = ((i * CARD_STEP - offsetRef.current) % totalTrackWidth + totalTrackWidth) % totalTrackWidth;
        if (relX > totalTrackWidth / 2) relX -= totalTrackWidth;

        const t = Math.max(-1.35, Math.min(1.35, relX / halfSpan));
        const absT = Math.abs(t);

        // Concave panoramic curve: smaller & lower in the middle, taller & angled inward toward edges
        const scale = minScale + maxScaleBoost * Math.pow(absT, 1.55);
        const compressedX = relX * (isCompact ? 0.56 + 0.14 * absT : 0.76 + 0.26 * absT * absT);
        const y = (1 - Math.min(1, Math.pow(absT, 1.45))) * verticalDipPx;
        const rotateY = -t * curveTiltDeg;
        const opacity = absT > 1.12 ? Math.max(0, 1 - (absT - 1.12) * 4.5) : 1;
        const zIndex = Math.round(absT * 30) + 1;

        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.pointerEvents = opacity < 0.08 ? 'none' : 'auto';
        el.tabIndex = opacity < 0.08 ? -1 : 0;
        if (opacity < 0.08) {
          el.setAttribute('aria-hidden', 'true');
        } else {
          el.removeAttribute('aria-hidden');
        }
        el.style.transform = `translate3d(calc(-50% + ${compressedX.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0) perspective(1100px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(layoutCards);
    };

    rafId = window.requestAnimationFrame(layoutCards);

    return () => {
      window.cancelAnimationFrame(rafId);
      mq.removeEventListener('change', onMqChange);
    };
  }, [totalCount, totalTrackWidth]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    isDraggingRef.current = true;
    setIsDraggingUI(true);
    pointerStartXRef.current = e.clientX;
    pointerLastXRef.current = e.clientX;
    dragDistanceRef.current = 0;
    velocityRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - pointerLastXRef.current;
    pointerLastXRef.current = e.clientX;
    dragDistanceRef.current += Math.abs(dx);
    offsetRef.current -= dx * 1.15;
    velocityRef.current = -dx * 0.9;
  };

  const handlePointerEnd = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDraggingUI(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      offsetRef.current += e.deltaX * 0.85;
      velocityRef.current = 0;
    }
  };

  const handleCardClick = (item: RibbonCardItem) => {
    if (dragDistanceRef.current > 8) return;
    if (item.kind === 'neighbor') {
      onSelectNeighbor(item.person);
    } else {
      onQuickFilter(item.neighborhood, item.topic);
    }
  };

  return (
    <section
      aria-label="Browse Kenyan neighbors showcase"
      className="relative w-full overflow-hidden bg-light-surface-container-lowest border-b border-light-outline-variant pt-8 pb-6 md:pt-12 md:pb-8"
    >
      {/* Top Editorial Centered Header */}
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin flex flex-col items-center text-center gap-4">
        <p
          className="font-mono text-mono-sm text-light-on-surface-variant tracking-wide"
          data-design-text-token="mono-sm"
        >
          Neighborhood directory · Nairobi, Mombasa &amp; Kisumu
        </p>

        <h1
          className="font-headline text-[36px] leading-[42px] md:text-[56px] md:leading-[62px] font-medium tracking-tight text-light-on-surface text-balance max-w-4xl"
          data-design-text-token="display-lg"
        >
          Neighbors,{' '}
          <span className="italic font-normal text-light-on-surface-variant">with room</span>{' '}
          to meet.
        </h1>

        <p
          className="font-body text-body-md md:text-body-lg text-light-on-surface-variant max-w-xl text-pretty"
          data-design-text-token="body-lg"
        >
          Browse who is free around Kenya this week for pour-over coffee, spiced chai, Karura walks, or Bao games, or post your own card so neighbors can say jambo.
        </p>

        {/* Primary & Secondary Action Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1 w-full max-w-[360px] sm:max-w-none">
          <button
            type="button"
            onClick={onOpenPostModal}
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] px-3 sm:px-5 py-2.5 rounded-full bg-light-on-surface text-light-surface-container-lowest hover:bg-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <span className="font-label text-label-md sm:text-label-lg" data-design-text-token="label-lg">
              Post your details
            </span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onScrollToDirectory}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 sm:px-5 py-2.5 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-outline hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <span className="font-label text-label-md sm:text-label-lg" data-design-text-token="label-lg">
              Browse directory
            </span>
          </button>
        </div>
      </div>

      {/* Curved 3D Panoramic Gallery Ribbon */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={() => {
          isHoveredRef.current = false;
          handlePointerEnd();
        }}
        onPointerEnter={() => {
          isHoveredRef.current = true;
        }}
        onWheel={handleWheel}
        className={`relative w-full h-[220px] sm:h-[320px] md:h-[360px] mt-2 md:mt-4 select-none touch-pan-y ${
          isDraggingUI ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {ribbonItems.map((item, idx) => (
          <button
            key={item.id}
            data-no-glass="true"
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            type="button"
            onClick={() => handleCardClick(item)}
            style={{
              width: `${CARD_BASE_WIDTH}px`,
              height: `${CARD_BASE_HEIGHT}px`,
            }}
            className="group absolute left-1/2 top-1/2 rounded-xl overflow-hidden shadow-[0_14px_34px_rgba(35,25,23,0.14)] border border-black/10 text-left will-change-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            {item.kind === 'neighbor' ? (
              <div className="relative w-full h-full bg-light-surface-container">
                <SafeImage
                  src={item.imageUrl}
                  alt=""
                  width={456}
                  height={544}
                  eager={idx < 4}
                  draggable={false}
                  fallbackInitials={item.initials}
                  fallbackLabel={item.person.neighborhood}
                  className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                />

                <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                  <p className="font-title text-title-md text-white truncate">{item.title}</p>
                  <p className="font-mono text-[11px] text-white/85 truncate">{item.subtitle}</p>
                </div>
              </div>
            ) : item.variant === 'photo' && item.imageUrl ? (
              <div className="relative w-full h-full bg-light-surface-container">
                <SafeImage
                  src={item.imageUrl}
                  alt=""
                  width={456}
                  height={544}
                  eager={idx < 4}
                  draggable={false}
                  fallbackLabel={item.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                  <p className="font-title text-title-md text-white truncate">{item.title}</p>
                  <p className="font-mono text-[11px] text-white/85 truncate">{item.subtitle}</p>
                </div>
              </div>
            ) : (
              <div
                className={`relative w-full h-full p-5 flex flex-col justify-between ${
                  item.variant === 'terracotta'
                    ? 'bg-light-primary text-light-on-primary'
                    : item.variant === 'teal'
                      ? 'bg-light-tertiary text-light-on-tertiary'
                      : 'bg-light-surface-container text-light-on-surface'
                }`}
              >
                <span className="font-mono text-[11px] tracking-wide opacity-80">{item.badge}</span>
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-[30px] leading-[34px] font-medium tracking-tight">
                    {item.title}
                  </span>
                  <span className="font-body text-body-sm opacity-85">{item.subtitle}</span>
                </div>
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Bottom Corner Meta Bar (matching "Drag to explore" & project count) */}
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin pt-3 flex items-center justify-between gap-4 text-light-on-surface-variant">
        <span className="font-mono text-mono-sm" data-design-text-token="mono-sm">
          Drag to explore
        </span>
        <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">
          {neighbors.length} {neighbors.length === 1 ? 'neighbor' : 'neighbors'} &amp; local spots
        </span>
      </div>
    </section>
  );
};
