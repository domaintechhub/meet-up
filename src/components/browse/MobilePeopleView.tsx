import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  MessageSquareMore,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { KENYA_NEIGHBORHOODS, Neighbor } from '../../data/neighbors';
import { buildWhatsAppShareUrl, canUseNativeShare, copyToClipboard } from '../../lib/share';
import { SafeImage } from '../SafeImage';
import { EnrichedNeighbor } from './NeighborCard';

const STORY_HEADLINES: Record<string, string> = {
  'wanjiku-kamau': 'Pour-Over & Sketching',
  'otieno-ochieng': 'Bao & Board Games',
  'amina-hassan': 'Kahawa Tungu & Tech',
  'kamau-njoroge': 'Nyeri Espresso & Books',
  'zawadi-mutua': 'Karura Forest Walk',
  'kiprop-tanui': 'Lakeside Chess & Chai',
};

function getPersonHeadline(person: EnrichedNeighbor): string {
  if (STORY_HEADLINES[person.id]) return STORY_HEADLINES[person.id];
  if (person.tags.length >= 2) return `${person.tags[0]} & ${person.tags[1]}`;
  if (person.tags.length === 1) return person.tags[0];
  return person.defaultSpot;
}

interface MobilePeopleViewProps {
  neighbors: EnrichedNeighbor[];
  allNeighborsCount: number;
  selectedNeighborhood: string;
  freeTodayOnly: boolean;
  favoritePersonIds: string[];
  onBack: () => void;
  onSelectNeighbor: (neighbor: Neighbor) => void;
  onToggleFavorite: (personId: string) => void;
  onSayHello: (person: EnrichedNeighbor) => void;
  onChangeNeighborhood: (neighborhood: string) => void;
  onToggleFreeToday: () => void;
  onResetFilters: () => void;
  onOpenPostModal: () => void;
  onNotify?: (message: string, variant?: 'success' | 'info') => void;
}

export const MobilePeopleView: React.FC<MobilePeopleViewProps> = ({
  neighbors,
  allNeighborsCount,
  selectedNeighborhood,
  freeTodayOnly,
  favoritePersonIds,
  onBack,
  onSelectNeighbor,
  onToggleFavorite,
  onSayHello,
  onChangeNeighborhood,
  onToggleFreeToday,
  onResetFilters,
  onOpenPostModal,
  onNotify,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex >= neighbors.length) {
      setActiveIndex(0);
    }
  }, [neighbors.length, activeIndex]);

  const currentPerson = neighbors[activeIndex] ?? null;
  const nextPerson =
    neighbors.length > 1 ? neighbors[(activeIndex + 1) % neighbors.length] : currentPerson;

  const goNext = () => {
    if (neighbors.length <= 1) return;
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % neighbors.length);
  };

  const goPrev = () => {
    if (neighbors.length <= 1) return;
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + neighbors.length) % neighbors.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const dx = endX - touchStartX.current;
    const dy = endY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const handleShareClick = async () => {
    if (!currentPerson) return;
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/people/${currentPerson.id}`
        : `https://thirdplace.ke/people/${currentPerson.id}`;
    const payload = {
      title: `Meet ${currentPerson.name} · ThirdPlace Kenya`,
      text: `${currentPerson.name} is free for ${getPersonHeadline(currentPerson)} (${currentPerson.nextTime}) in ${currentPerson.neighborhood}.`,
      url: shareUrl,
    };

    if (canUseNativeShare()) {
      try {
        await navigator.share(payload);
        onNotify?.('Shared profile.', 'info');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    setCopiedLink(false);
    setIsShareOpen(true);
  };

  const handleCopyShareLink = async () => {
    if (!currentPerson) return;
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/people/${currentPerson.id}`
        : `https://thirdplace.ke/people/${currentPerson.id}`;
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      onNotify?.('Profile link copied.', 'info');
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const isFavorite = currentPerson ? favoritePersonIds.includes(currentPerson.id) : false;
  const headerAvatarPerson = nextPerson ?? currentPerson;

  return (
    <div className="md:hidden fixed inset-x-0 top-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-30 bg-[#050506] text-white flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <header className="min-h-14 px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-3 shrink-0 bg-[#050506]">
        <button
          type="button"
          data-no-glass="true"
          onClick={onBack}
          aria-label="Go back"
          className="w-11 h-11 rounded-full bg-[#18181B] border border-white/35 text-white inline-flex items-center justify-center active:scale-95 transition-transform cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <h1 className="font-title text-[17px] leading-[22px] font-medium text-white truncate text-center flex-1 px-1">
          {currentPerson ? getPersonHeadline(currentPerson) : 'Neighbors Nearby'}
        </h1>

        <button
          type="button"
          data-no-glass="true"
          onClick={() => setIsSwitcherOpen(true)}
          aria-label="Browse all neighbors and filter"
          className="w-11 h-11 rounded-full p-[1.5px] border border-white/50 overflow-hidden shrink-0 cursor-pointer active:scale-95 transition-transform bg-[#18181B]"
        >
          {headerAvatarPerson ? (
            <SafeImage
              src={headerAvatarPerson.avatarUrl}
              alt={headerAvatarPerson.name}
              width={88}
              height={88}
              eager
              fallbackInitials={headerAvatarPerson.name.slice(0, 2).toUpperCase()}
              wrapperClassName="w-full h-full rounded-full overflow-hidden bg-[#26262A]"
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <span className="w-full h-full rounded-full flex items-center justify-center font-label text-xs text-white">
              {allNeighborsCount}
            </span>
          )}
        </button>
      </header>

      {/* Main Rounded Portrait Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 min-h-0 mx-1.5 mb-1.5 rounded-[28px] overflow-hidden bg-[#141416]"
      >
        {currentPerson ? (
          <>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentPerson.id}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0.35, x: direction > 0 ? 24 : -24 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : { opacity: 0.35, x: direction > 0 ? -24 : 24 }
                }
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0"
              >
                <SafeImage
                  src={currentPerson.avatarUrl}
                  alt={`Portrait of ${currentPerson.name}`}
                  width={900}
                  height={1400}
                  eager
                  fallbackInitials={currentPerson.name.slice(0, 2).toUpperCase()}
                  wrapperClassName="w-full h-full relative bg-[#1A1A1E]"
                  className="w-full h-full object-cover object-top"
                />
              </motion.div>
            </AnimatePresence>

            {/* Left / Right tap zones on upper photo for quick neighbor switching */}
            {neighbors.length > 1 && (
              <>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={goPrev}
                  aria-label="Previous neighbor"
                  className="absolute left-0 top-0 w-1/4 h-[62%] z-10 cursor-pointer bg-transparent focus-visible:outline-none"
                />
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={goNext}
                  aria-label="Next neighbor"
                  className="absolute right-0 top-0 w-1/4 h-[62%] z-10 cursor-pointer bg-transparent focus-visible:outline-none"
                />
              </>
            )}

            {/* Soft atmospheric bottom blur + dark gradient scrim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] backdrop-blur-xl bg-black/25 [mask-image:linear-gradient(to_top,black_45%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_top,black_45%,transparent_100%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-black/85 via-black/40 to-transparent"
            />

            {/* Bottom Floating Identity Row + 3 Action Circles */}
            <div className="absolute inset-x-0 bottom-0 z-20 px-4 pb-5 pt-6 flex flex-col items-center gap-4">
              {/* Lime-green arrow + White identity pill */}
              <div className="flex items-center justify-center gap-3 w-full max-w-[332px]">
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => onSelectNeighbor(currentPerson)}
                  aria-label={`View ${currentPerson.name}'s profile`}
                  className="w-12 h-12 rounded-full bg-[#C9F32D] text-[#11130A] inline-flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.4)] active:scale-95 transition-transform shrink-0 cursor-pointer"
                >
                  <ArrowUpRight className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => onSelectNeighbor(currentPerson)}
                  className="flex-1 min-w-0 max-w-[232px] bg-white text-[#141416] rounded-[18px] p-2 pr-3.5 flex items-center gap-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.4)] active:scale-[0.98] transition-transform cursor-pointer text-left"
                >
                  <div className="w-10 h-10 rounded-[12px] overflow-hidden shrink-0 bg-neutral-200">
                    <SafeImage
                      src={currentPerson.avatarUrl}
                      alt=""
                      width={80}
                      height={80}
                      eager
                      fallbackInitials={currentPerson.name.slice(0, 2).toUpperCase()}
                      wrapperClassName="w-full h-full bg-neutral-200"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-title text-[14px] leading-[18px] font-semibold text-[#141416] truncate">
                      {currentPerson.name}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="font-body text-[12px] leading-[15px] text-[#5C5C64] truncate">
                        {currentPerson.neighborhood}
                      </span>
                      <span
                        aria-hidden="true"
                        className="w-3.5 h-3.5 rounded-full bg-[#C9F32D] text-[#11130A] inline-flex items-center justify-center shrink-0"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    </div>
                  </div>
                </button>
              </div>

              {/* 3 Circular Bottom Action Buttons */}
              <div className="flex items-center justify-center gap-5">
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => onSayHello(currentPerson)}
                  aria-label={`Say hello to ${currentPerson.name}`}
                  className="w-14 h-14 rounded-full bg-white/18 backdrop-blur-md border border-white/15 text-white inline-flex items-center justify-center shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  <MessageSquareMore className="w-6 h-6" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-no-glass="true"
                  aria-pressed={isFavorite}
                  onClick={() => onToggleFavorite(currentPerson.id)}
                  aria-label={
                    isFavorite
                      ? `Remove ${currentPerson.name} from saved`
                      : `Save ${currentPerson.name}`
                  }
                  className="w-16 h-16 rounded-full bg-[#08080A] border border-white/12 text-white inline-flex items-center justify-center shadow-2xl active:scale-95 transition-transform cursor-pointer"
                >
                  <Heart
                    className={`w-7 h-7 transition-colors ${
                      isFavorite ? 'fill-[#FF4D6D] text-[#FF4D6D]' : 'fill-white text-white'
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  data-no-glass="true"
                  onClick={handleShareClick}
                  aria-label={`Share ${currentPerson.name}'s profile`}
                  className="w-14 h-14 rounded-full bg-white/18 backdrop-blur-md border border-white/15 text-white inline-flex items-center justify-center shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  <Send className="w-5 h-5 -translate-x-[1px] translate-y-[1px]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 gap-4">
            <p className="font-headline text-headline-md text-white">No neighbors match</p>
            <p className="font-body text-body-md text-white/70 max-w-xs">
              Try clearing your neighborhood or availability filter to see everyone nearby.
            </p>
            <button
              type="button"
              data-no-glass="true"
              onClick={onResetFilters}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#C9F32D] text-[#11130A] font-label text-label-lg cursor-pointer"
            >
              Show all neighbors
            </button>
          </div>
        )}
      </div>

      {/* Neighbor Switcher & Filter Bottom Sheet */}
      {isSwitcherOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Browse neighbors and filter"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsSwitcherOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end"
        >
          <div className="w-full max-h-[82dvh] bg-[#141416] text-white border-t border-white/15 rounded-t-3xl flex flex-col overflow-hidden">
            <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mt-3 shrink-0" />
            <div className="px-5 py-3 flex items-center justify-between border-b border-white/10">
              <div>
                <h2 className="font-title text-title-md text-white">Neighbors nearby</h2>
                <p className="font-mono text-mono-sm text-white/60 tabular-nums">
                  {neighbors.length} {neighbors.length === 1 ? 'person' : 'people'} showing
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => {
                    setIsSwitcherOpen(false);
                    onOpenPostModal();
                  }}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C9F32D] text-[#11130A] font-label text-label-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Post card</span>
                </button>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => setIsSwitcherOpen(false)}
                  aria-label="Close neighbors list"
                  className="w-10 h-10 rounded-full bg-white/10 text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Neighborhood & Free Today Filters */}
            <div className="px-5 py-3 border-b border-white/10 flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                data-no-glass="true"
                onClick={onToggleFreeToday}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-label whitespace-nowrap shrink-0 cursor-pointer border ${
                  freeTodayOnly
                    ? 'bg-[#C9F32D] text-[#11130A] border-[#C9F32D]'
                    : 'bg-white/8 text-white/80 border-white/15'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Free today</span>
              </button>
              <button
                type="button"
                data-no-glass="true"
                onClick={() => onChangeNeighborhood('all')}
                className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-label whitespace-nowrap shrink-0 cursor-pointer border ${
                  selectedNeighborhood === 'all'
                    ? 'bg-white text-[#141416] border-white'
                    : 'bg-white/8 text-white/80 border-white/15'
                }`}
              >
                All areas
              </button>
              {KENYA_NEIGHBORHOODS.map((hood) => (
                <button
                  key={hood}
                  type="button"
                  data-no-glass="true"
                  onClick={() => onChangeNeighborhood(hood)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-label whitespace-nowrap shrink-0 cursor-pointer border ${
                    selectedNeighborhood === hood
                      ? 'bg-white text-[#141416] border-white'
                      : 'bg-white/8 text-white/80 border-white/15'
                  }`}
                >
                  {hood}
                </button>
              ))}
            </div>

            {/* Neighbors List */}
            <div className="overflow-y-auto px-4 py-3 flex flex-col gap-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {neighbors.map((person, index) => {
                const isSelected = index === activeIndex;
                return (
                  <button
                    key={person.id}
                    type="button"
                    data-no-glass="true"
                    onClick={() => {
                      setDirection(index >= activeIndex ? 1 : -1);
                      setActiveIndex(index);
                      setIsSwitcherOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-white/14 border border-white/25' : 'bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-neutral-800">
                      <SafeImage
                        src={person.avatarUrl}
                        alt={person.name}
                        width={96}
                        height={96}
                        fallbackInitials={person.name.slice(0, 2).toUpperCase()}
                        wrapperClassName="w-full h-full bg-neutral-800"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-title text-[15px] font-semibold text-white truncate">
                        {person.name}
                      </p>
                      <p className="font-body text-[12px] text-white/70 truncate">
                        {getPersonHeadline(person)} · {person.neighborhood}
                      </p>
                      <p className="font-mono text-[11px] text-[#C9F32D] mt-0.5 truncate">
                        {person.nextTime}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Share Bottom Sheet (Fallback when navigator.share unavailable) */}
      {isShareOpen && currentPerson && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Share ${currentPerson.name}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsShareOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end"
        >
          <div className="w-full bg-[#141416] text-white border-t border-white/15 rounded-t-3xl p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-title text-title-md text-white">Share {currentPerson.name}</h2>
                <p className="font-body text-body-sm text-white/65">
                  {getPersonHeadline(currentPerson)} · {currentPerson.neighborhood}
                </p>
              </div>
              <button
                type="button"
                data-no-glass="true"
                onClick={() => setIsShareOpen(false)}
                aria-label="Close share sheet"
                className="w-10 h-10 rounded-full bg-white/10 text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              <a
                href={buildWhatsAppShareUrl({
                  title: `Meet ${currentPerson.name} · ThirdPlace Kenya`,
                  text: `${currentPerson.name} is free for ${getPersonHeadline(currentPerson)} (${currentPerson.nextTime}) in ${currentPerson.neighborhood}.`,
                  url:
                    typeof window !== 'undefined'
                      ? `${window.location.origin}/people/${currentPerson.id}`
                      : `https://thirdplace.ke/people/${currentPerson.id}`,
                })}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsShareOpen(false)}
                className="min-h-[48px] w-full rounded-2xl bg-[#128C7E] text-white font-label text-label-lg inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Share via WhatsApp</span>
              </a>

              <button
                type="button"
                data-no-glass="true"
                onClick={handleCopyShareLink}
                className="min-h-[48px] w-full rounded-2xl bg-white/12 text-white border border-white/15 font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-[#C9F32D]" aria-hidden="true" />
                    <span>Link copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copy profile link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
