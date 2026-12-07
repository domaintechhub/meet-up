import React, { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowDown, ArrowRight, ArrowUp, MapPin } from 'lucide-react';
import { IMAGES } from '../../assets/images';
import { SafeImage } from '../SafeImage';

interface ExplodedAssemblySectionProps {
  onNavigatePost: () => void;
  onNavigateOpenTables: () => void;
  prefersReducedMotion: boolean;
}

export const ExplodedAssemblySection: React.FC<ExplodedAssemblySectionProps> = ({
  onNavigatePost,
  onNavigateOpenTables,
  prefersReducedMotion,
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 88%', 'center 42%'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.35 });

  const topLayerY = useTransform(smooth, [0, 1], [-12, -104]);
  const midLayerScale = useTransform(smooth, [0, 1], [0.95, 1]);
  const bottomLayerY = useTransform(smooth, [0, 1], [12, 96]);
  const guideOpacity = useTransform(smooth, [0.2, 0.75], [0, 1]);

  return (
    <section ref={containerRef} className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin">
      <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 flex flex-col gap-5">
          <p className="font-mono text-mono-sm text-light-tertiary">How a card works</p>
          <h2 className="font-headline text-[30px] leading-[36px] md:text-[38px] md:leading-[44px] text-light-on-surface text-balance">
            Three simple layers to meet up safely.
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            As you scroll, see how every meetup comes together: a welcoming public place, your open hours this week, and a friendly intro note.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onNavigatePost}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
            >
              <span>Post your details</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-light-outline-variant">
            <div>
              <p className="font-mono text-[11px] text-light-tertiary">Venues</p>
              <p className="font-body text-body-sm text-light-on-surface mt-0.5">Public cafes &amp; parks</p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-light-tertiary">Setup</p>
              <p className="font-body text-body-sm text-light-on-surface mt-0.5">60-second card</p>
            </div>
            <div>
              <p className="font-mono text-[11px] text-light-tertiary">Privacy</p>
              <p className="font-body text-body-sm text-light-on-surface mt-0.5">Email stays hidden</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 relative h-[340px] md:h-[380px] flex items-center justify-center">
          <motion.button
            type="button"
            data-no-glass="true"
            onClick={onNavigateOpenTables}
            style={prefersReducedMotion ? undefined : { y: bottomLayerY }}
            className="absolute w-full max-w-[340px] rounded-2xl bg-[#9D3D26] text-white px-5 py-4 shadow-lg border border-white/20 text-left flex items-center justify-between gap-3 cursor-pointer"
          >
            <div>
              <span className="font-mono text-[10px] text-white/90 block">Layer 03 · Place</span>
              <span className="font-title text-title-md">The Arbor · Kilimani</span>
            </div>
            <MapPin className="w-5 h-5 text-white" aria-hidden="true" />
          </motion.button>

          <motion.div
            aria-hidden="true"
            style={prefersReducedMotion ? undefined : { opacity: guideOpacity }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[84px] text-light-outline"
          >
            <ArrowUp className="w-[18px] h-[18px]" />
            <ArrowDown className="w-[18px] h-[18px]" />
          </motion.div>

          <motion.div
            style={prefersReducedMotion ? undefined : { scale: midLayerScale }}
            className="relative z-10 w-full max-w-[360px] rounded-2xl bg-white border border-light-outline-variant px-5 py-4 shadow-xl flex items-center justify-between gap-3"
          >
            <div>
              <span className="font-mono text-[10px] text-light-tertiary block">Layer 02 · Open slot</span>
              <span className="font-title text-title-md text-light-on-surface">Today · 3:30 PM pour-over</span>
            </div>
            <span className="font-mono text-mono-sm text-light-primary tabular-nums">45m</span>
          </motion.div>

          <motion.div
            style={prefersReducedMotion ? undefined : { y: topLayerY }}
            className="absolute z-20 w-full max-w-[340px] rounded-2xl overflow-hidden border-2 border-white shadow-2xl h-[92px]"
          >
            <SafeImage
              src={IMAGES.neighborWanjiku}
              alt="Wanjiku at The Arbor Courtyard"
              width={680}
              height={184}
              fallbackInitials="WK"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent p-4 flex items-center justify-between text-white">
              <div>
                <span className="font-mono text-[10px] text-white/90 block">Layer 01 · Neighbor</span>
                <span className="font-title text-title-md">Wanjiku Kamau</span>
              </div>
              <span className="font-mono text-[11px] text-white">Free today</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

interface StaggeredParallaxGalleryProps {
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  prefersReducedMotion: boolean;
}

export const StaggeredParallaxGallery: React.FC<StaggeredParallaxGalleryProps> = ({
  onNavigateBrowse,
  onNavigateOpenTables,
  prefersReducedMotion,
}) => {
  const galleryRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: galleryRef,
    offset: ['start end', 'end start'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.35 });

  const leftY = useTransform(smooth, [0, 1], [48, -36]);
  const centerY = useTransform(smooth, [0, 1], [12, -16]);
  const rightY = useTransform(smooth, [0, 1], [72, -52]);
  const headlineX = useTransform(smooth, [0, 1], [-36, 36]);

  return (
    <section ref={galleryRef} className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center py-8 md:py-12">
        <motion.button
          type="button"
          data-no-glass="true"
          onClick={() => onNavigateBrowse('Kilimani')}
          style={prefersReducedMotion ? undefined : { y: leftY }}
          className="group relative aspect-[4/4.3] rounded-2xl overflow-hidden border border-light-outline-variant shadow-md text-left cursor-pointer"
        >
          <SafeImage
            src={IMAGES.heroNairobiThirdplace}
            alt="Sunlit Nairobi courtyard morning coffee table"
            width={800}
            height={860}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/30 to-transparent text-white">
            <p className="font-mono text-[11px] text-white/90">Kilimani, Nairobi</p>
            <p className="font-title text-title-md">Morning coffee tables</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          data-no-glass="true"
          onClick={onNavigateOpenTables}
          style={prefersReducedMotion ? undefined : { y: centerY }}
          className="group relative aspect-[4/4.3] rounded-2xl overflow-hidden border border-light-outline-variant shadow-lg text-left cursor-pointer"
        >
          <SafeImage
            src={IMAGES.placeK1Courtyard}
            alt="Sunday market courtyard meetup in Parklands"
            width={800}
            height={860}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/30 to-transparent text-white">
            <p className="font-mono text-[11px] text-white/90">Parklands, Nairobi</p>
            <p className="font-title text-title-md">Weekly Bao &amp; markets</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          data-no-glass="true"
          onClick={() => onNavigateBrowse('Lavington')}
          style={prefersReducedMotion ? undefined : { y: rightY }}
          className="group relative aspect-[4/4.3] rounded-2xl overflow-hidden border border-light-outline-variant shadow-md text-left cursor-pointer"
        >
          <SafeImage
            src={IMAGES.placeKaruraRiverCafe}
            alt="Wooden forest cafe deck at Karura River"
            width={800}
            height={860}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/30 to-transparent text-white">
            <p className="font-mono text-[11px] text-white/90">Karura Forest, Nairobi</p>
            <p className="font-title text-title-md">Weekend trail walks</p>
          </div>
        </motion.button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-light-outline-variant/60 pt-4 overflow-hidden">
        <motion.p
          style={prefersReducedMotion ? undefined : { x: headlineX }}
          className="font-headline text-[42px] sm:text-[62px] md:text-[84px] leading-[0.95] tracking-tight text-light-on-surface select-none whitespace-nowrap"
        >
          thirdplace.
        </motion.p>
        <button
          type="button"
          onClick={onNavigateOpenTables}
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
        >
          <span>Explore open tables</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
