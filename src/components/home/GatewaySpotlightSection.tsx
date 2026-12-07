import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { KENYA_NEIGHBORHOODS } from '../../data/neighbors';
import { SafeImage } from '../SafeImage';
import { REVEAL_EASE, REVEAL_VIEWPORT, SPOTLIGHT_BANNERS } from './showcaseData';

interface GatewaySpotlightSectionProps {
  prefersReducedMotion: boolean;
  onNavigateBrowse: (neighborhood?: string) => void;
}

export const GatewaySpotlightSection: React.FC<GatewaySpotlightSectionProps> = ({
  prefersReducedMotion,
  onNavigateBrowse,
}) => {
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const activeBanner = SPOTLIGHT_BANNERS[activeBannerIdx];

  return (
    <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-8">
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.5, ease: REVEAL_EASE }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-mono-sm text-light-tertiary uppercase tracking-wider">
            {activeBanner.kicker}
          </p>
          <h2
            className="font-headline text-[32px] leading-[38px] md:text-[42px] md:leading-[48px] text-light-on-surface text-balance"
            data-design-text-token="headline-lg"
          >
            Gateway to local third places.
          </h2>
        </div>

        <span className="font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container px-3 py-1.5 rounded-full w-fit">
          {activeBanner.handle}
        </span>
      </motion.div>

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 36, scale: 0.97 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.6, ease: REVEAL_EASE }}
        className="relative rounded-2xl overflow-hidden border border-light-outline-variant bg-light-primary min-h-[340px] md:min-h-[430px] shadow-md"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeBanner.id}
            initial={prefersReducedMotion ? false : { opacity: 0.4, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0.4 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <SafeImage
              src={activeBanner.imageUrl}
              alt={activeBanner.title}
              width={1280}
              height={720}
              fallbackLabel={activeBanner.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 p-5 md:p-7 flex flex-col justify-between min-h-[340px] md:min-h-[430px]">
          <div className="flex items-center gap-2">
            {SPOTLIGHT_BANNERS.map((banner, idx) => (
              <button
                key={banner.id}
                type="button"
                data-no-glass="true"
                onClick={() => setActiveBannerIdx(idx)}
                aria-label={`Preview ${banner.title}`}
                className={`w-12 h-14 rounded-lg overflow-hidden border-2 transition-transform duration-150 cursor-pointer ${
                  idx === activeBannerIdx
                    ? 'border-white scale-105 shadow-lg'
                    : 'border-white/50 opacity-75 hover:opacity-100'
                }`}
              >
                <SafeImage
                  src={banner.imageUrl}
                  alt=""
                  width={96}
                  height={112}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2 max-w-lg">
              <h3 className="font-headline text-[26px] md:text-[32px] text-white leading-tight">
                {activeBanner.title}
              </h3>
              <p className="font-body text-body-md text-white/95 text-pretty">
                {activeBanner.caption}
              </p>
              <button
                type="button"
                onClick={() => onNavigateBrowse(activeBanner.neighborhood)}
                className="mt-1 min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low transition-colors w-fit cursor-pointer"
              >
                <span className="font-label text-label-md">{activeBanner.actionLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setActiveBannerIdx((prev) => (prev - 1 + SPOTLIGHT_BANNERS.length) % SPOTLIGHT_BANNERS.length)
                }
                aria-label="Previous spotlight spot"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/95 hover:bg-white text-[#231917] flex items-center justify-center shadow-md cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setActiveBannerIdx((prev) => (prev + 1) % SPOTLIGHT_BANNERS.length)}
                aria-label="Next spotlight spot"
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/95 hover:bg-white text-[#231917] flex items-center justify-center shadow-md cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={REVEAL_VIEWPORT}
        transition={{ duration: 0.5, ease: REVEAL_EASE }}
        className="flex flex-col gap-4 pt-2"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface">
              Loved across Kenyan neighborhoods.
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Every meetup starts in a familiar, welcoming public spot.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateBrowse()}
              className="min-h-[44px] inline-flex items-center px-3 py-2 rounded-full font-label text-label-md text-light-primary cursor-pointer whitespace-nowrap"
            >
              <span>All neighborhoods</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {KENYA_NEIGHBORHOODS.map((hood, idx) => (
            <motion.button
              key={hood}
              type="button"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.4, delay: idx * 0.05, ease: REVEAL_EASE }}
              onClick={() => onNavigateBrowse(hood)}
              className="px-4 py-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary text-light-on-surface font-title text-title-md text-center transition-colors cursor-pointer truncate"
            >
              <span>{hood}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </section>
  );
};
