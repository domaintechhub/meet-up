import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionValue, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { KENYA_NEIGHBORHOODS, Neighbor, OPEN_TABLES, OpenTable } from '../data/neighbors';

interface HomeShowcaseSectionsProps {
  neighbors: Neighbor[];
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

const DECK_CARDS = [
  {
    id: 'deck-1',
    handle: '@wanjiku',
    title: 'Nyeri AA & Sketching',
    place: 'The Arbor, Kilimani',
    imageUrl: '/src/assets/images/kenya_neighbor_wanjiku_1796143020971.jpg',
    neighborId: 'wanjiku-kamau',
    accent: 'bg-[#FDE8D7] text-[#231917]',
  },
  {
    id: 'deck-2',
    handle: '@otieno',
    title: 'Bao & Board Games',
    place: 'Artcaffe Westgate',
    imageUrl: '/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg',
    neighborId: 'otieno-ochieng',
    accent: 'bg-[#E5F2F0] text-[#004D49]',
  },
  {
    id: 'deck-3',
    handle: '@amina',
    title: 'Kahawa & Co-working',
    place: 'Cafesserie, Nyali',
    imageUrl: '/src/assets/images/kenya_neighbor_amina_1796143021986.jpg',
    neighborId: 'amina-hassan',
    accent: 'bg-[#FADCD5] text-[#611201]',
  },
  {
    id: 'deck-4',
    handle: '@zawadi',
    title: 'Karura Waterfall Loop',
    place: 'Karura Gate A',
    imageUrl: '/src/assets/images/kenya_karura_walk_1796143848321.jpg',
    neighborId: 'zawadi-mutua',
    accent: 'bg-[#F4E7DA] text-[#231917]',
  },
];

const SPOTLIGHT_BANNERS = [
  {
    id: 'spot-arbor',
    kicker: 'This week in Kilimani',
    title: 'The Arbor Courtyard',
    handle: '@wanjiku',
    caption: 'Shaded garden tables, single-origin Nyeri pour-over, and weekend sketchbook tables.',
    imageUrl: '/src/assets/images/hero_nairobi_thirdplace_1796143846877.jpg',
    actionLabel: 'Browse Kilimani',
    neighborhood: 'Kilimani',
  },
  {
    id: 'spot-karura',
    kicker: 'This week on Limuru Rd',
    title: 'Karura & The River Cafe',
    handle: '@zawadi',
    caption: 'Easy 5 km forest trail past the waterfall, followed by warm cardamom mandazi on the deck.',
    imageUrl: '/src/assets/images/place_karura_river_cafe_1796146368601.jpg',
    actionLabel: 'Browse Lavington',
    neighborhood: 'Lavington',
  },
  {
    id: 'spot-oldtown',
    kicker: 'This week in Mombasa',
    title: 'Old Town & Jahazi House',
    handle: '@amina',
    caption: 'Breezy Swahili courtyard for spiced kahawa tungu and sunset walks toward Fort Jesus.',
    imageUrl: '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
    actionLabel: 'Browse Nyali',
    neighborhood: 'Nyali, Mombasa',
  },
  {
    id: 'spot-dunga',
    kicker: 'This week in Kisumu',
    title: 'Dunga Hill Camp',
    handle: '@kiprop',
    caption: 'Lake Victoria golden-hour views, grassy picnic lawns, and Friday acoustic tables.',
    imageUrl: '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
    actionLabel: 'Browse Milimani',
    neighborhood: 'Milimani, Kisumu',
  },
];

const FAN_CARDS = [
  {
    id: 'fan-1',
    title: 'Coffee & Chai',
    subtitle: 'Kilimani',
    imageUrl: '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
    bg: 'bg-[#9D3D26]',
  },
  {
    id: 'fan-2',
    title: 'Forest Trails',
    subtitle: 'Karura',
    imageUrl: '/src/assets/images/kenya_karura_walk_1796143848321.jpg',
    bg: 'bg-[#006763]',
  },
  {
    id: 'fan-3',
    title: 'Bao Tables',
    subtitle: 'Westlands',
    imageUrl: '/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg',
    bg: 'bg-[#855144]',
  },
  {
    id: 'fan-4',
    title: 'Old Town',
    subtitle: 'Mombasa',
    imageUrl: '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
    bg: 'bg-[#2B3752]',
  },
  {
    id: 'fan-5',
    title: 'Lake Sunset',
    subtitle: 'Kisumu',
    imageUrl: '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
    bg: 'bg-[#00827E]',
  },
];

const ACTIVITY_RHYTHMS = [
  { id: 'all', icon: 'apps', label: 'All activities' },
  { id: 'Coffee', icon: 'local_cafe', label: 'Coffee & chai' },
  { id: 'Walks', icon: 'forest', label: 'Nature walks' },
  { id: 'Board games', icon: 'extension', label: 'Board games' },
  { id: 'Co-working', icon: 'laptop_mac', label: 'Co-working' },
  { id: 'Books', icon: 'menu_book', label: 'Books & film' },
];

const NEIGHBORHOOD_EXPLORE = [
  {
    name: 'Kilimani',
    subtitle: 'Garden cafes & sketchbooks',
    imageUrl: '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
  },
  {
    name: 'Westlands',
    subtitle: 'Board games & Bao nights',
    imageUrl: '/src/assets/images/place_k1_courtyard_1796146369470.jpg',
  },
  {
    name: 'Lavington',
    subtitle: 'Karura forest trails & mandazi',
    imageUrl: '/src/assets/images/place_karura_river_cafe_1796146368601.jpg',
  },
  {
    name: 'Nyali, Mombasa',
    subtitle: 'Kahawa tungu & coastal walks',
    imageUrl: '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
  },
  {
    name: 'Milimani, Kisumu',
    subtitle: 'Lakeside chess & sunset jams',
    imageUrl: '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
  },
  {
    name: 'Karen',
    subtitle: 'Bookshops & Nyeri peaberry',
    imageUrl: '/src/assets/images/place_arboretum_nairobi_1796146368022.jpg',
  },
];

const MEETUP_FORMATS = [
  {
    id: 'one-on-one',
    name: '1-on-1 Coffee',
    badge: '45 mins',
    tag: '',
    description: 'Suggest a time slot over Nyeri pour-over or spiced Kenyan chai at a public neighborhood cafe.',
    cta: 'Browse neighbors',
  },
  {
    id: 'open-table',
    name: 'Open Table',
    badge: '2 to 8 seats',
    tag: 'Popular',
    description: 'Pull up a chair at a scheduled group table for Bao, silent reading, or Sunday craft markets.',
    cta: 'Explore open tables',
  },
  {
    id: 'trail-walk',
    name: 'Forest Walk',
    badge: 'Weekend AM',
    tag: '',
    description: 'Join morning or golden-hour walking loops at Karura Forest, Nairobi Arboretum, or Dunga Beach.',
    cta: 'Find walking partners',
  },
];

const BENTO_NOTES = [
  'Nyeri AA pour-over at The Arbor',
  'Wooden Bao board at Artcaffe Westgate',
  '5 km waterfall loop at Karura Gate A',
  'Spiced kahawa tungu in Mombasa Old Town',
];

export const HomeShowcaseSections: React.FC<HomeShowcaseSectionsProps> = ({
  neighbors,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const revealViewport = { once: true, amount: 0.12 } as const;
  const revealEase = [0.22, 1, 0.36, 1] as const;

  // Section 1: Fanned overlapping horizontal stack + multi-depth scroll parallax
  const [activeDeckIdx, setActiveDeckIdx] = useState(0);
  const splitSectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: splitRawProgress } = useScroll({
    target: splitSectionRef,
    offset: ['start end', 'end start'],
  });
  const splitSmooth = useSpring(splitRawProgress, { stiffness: 95, damping: 24, mass: 0.35 });
  const splitCopyY = useTransform(splitSmooth, [0, 1], [36, -24]);
  const splitWordX = useTransform(splitSmooth, [0, 1], [70, -70]);
  const splitDeckSpread = useTransform(splitSmooth, [0, 0.5, 1], [-1, 0, 1]);

  // Section 2: Spotlight banner switcher
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const activeBanner = SPOTLIGHT_BANNERS[activeBannerIdx];

  // Section 3: Scroll-linked fanned card spread + mode toggle
  const fanContainerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: fanRawProgress } = useScroll({
    target: fanContainerRef,
    offset: ['start 92%', 'center 48%'],
  });
  const fanProgress = useSpring(fanRawProgress, { stiffness: 100, damping: 24, mass: 0.3 });
  const [fanSpreadMode, setFanSpreadMode] = useState<'scroll' | 'spread' | 'stack'>('scroll');

  // Section 3B: Interactive activity + tab mosaic
  const [rhythmActivity, setRhythmActivity] = useState('all');
  const [rhythmTab, setRhythmTab] = useState<'neighbors' | 'tables'>('neighbors');

  // Section 5: Bento interactive city & note
  const [bentoCity, setBentoCity] = useState<'Nairobi' | 'Mombasa' | 'Kisumu'>('Nairobi');
  const [bentoNoteIdx, setBentoNoteIdx] = useState(0);

  // Section 6: Horizontal explore carousel offset + center mosaic spotlight
  const [exploreStartIdx, setExploreStartIdx] = useState(0);
  const [spotlightNeighborIdx, setSpotlightNeighborIdx] = useState(0);

  // Section 7: Selected meetup format card
  const [selectedFormatId, setSelectedFormatId] = useState('open-table');

  const filteredRhythmNeighbors = useMemo(() => {
    if (rhythmActivity === 'all') return neighbors.slice(0, 6);
    const matched = neighbors.filter((n) => n.topics.includes(rhythmActivity));
    return matched.length > 0 ? matched.slice(0, 6) : neighbors.slice(0, 6);
  }, [neighbors, rhythmActivity]);

  const filteredRhythmTables: OpenTable[] = useMemo(() => {
    return OPEN_TABLES.slice(0, 6);
  }, []);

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
        imageUrl: '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
        person: neighbors[0],
      },
      {
        id: 'm-k1',
        title: 'K1 Market',
        sub: 'Parklands',
        imageUrl: '/src/assets/images/place_k1_courtyard_1796146369470.jpg',
        person: neighbors[1],
      },
    ];
    return [...base, ...base];
  }, [neighbors]);

  const visibleExplore = useMemo(() => {
    const out: typeof NEIGHBORHOOD_EXPLORE = [];
    for (let i = 0; i < 4; i++) {
      out.push(NEIGHBORHOOD_EXPLORE[(exploreStartIdx + i) % NEIGHBORHOOD_EXPLORE.length]);
    }
    return out;
  }, [exploreStartIdx]);

  const spotlightNeighbor = neighbors[spotlightNeighborIdx % neighbors.length] || neighbors[0];

  const surroundingMosaicItems = useMemo(() => {
    const placeImages = [
      '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
      '/src/assets/images/place_arboretum_nairobi_1796146368022.jpg',
      '/src/assets/images/place_karura_river_cafe_1796146368601.jpg',
      '/src/assets/images/place_k1_courtyard_1796146369470.jpg',
      '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
      '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
    ];
    return Array.from({ length: 12 }, (_, idx) => {
      const person = neighbors[idx % neighbors.length];
      return {
        key: `mosaic-${idx}`,
        neighborIdx: idx % neighbors.length,
        person,
        imageUrl: idx < neighbors.length && person.avatarUrl ? person.avatarUrl : placeImages[idx % placeImages.length],
      };
    });
  }, [neighbors]);

  return (
    <div className="w-full flex flex-col gap-16 md:gap-24 pb-12 overflow-x-clip">
      {/* 1. Split Showcase + Multi-Depth Floating Parallax Stack + Gliding Horizon Type */}
      <section
        ref={splitSectionRef}
        className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin pt-8 md:pt-12 flex flex-col gap-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          {/* Left Copy & Actions */}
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
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-on-surface text-light-surface-container-lowest hover:bg-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg">Browse neighbors</span>
              </button>
              <button
                type="button"
                onClick={onNavigateOpenTables}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg">Open tables</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </motion.div>

          {/* Right: Multi-Depth Scroll-Parallax Stacked Deck + Up/Down Switchers */}
          <div className="lg:col-span-7 flex items-center gap-3 md:gap-5">
            <div className="relative flex-1 h-[340px] sm:h-[390px] flex items-center justify-center">
              {DECK_CARDS.map((card, idx) => {
                const offset = (idx - activeDeckIdx + DECK_CARDS.length) % DECK_CARDS.length;
                return (
                  <ParallaxDeckCard
                    key={card.id}
                    card={card}
                    offset={offset}
                    splitDeckSpread={splitDeckSpread}
                    prefersReducedMotion={Boolean(prefersReducedMotion)}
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

            {/* Vertical Deck Navigation Buttons */}
            <div className="flex flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDeckIdx((prev) => (prev - 1 + DECK_CARDS.length) % DECK_CARDS.length)}
                aria-label="Previous featured card"
                className="w-10 h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  keyboard_arrow_up
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDeckIdx((prev) => (prev + 1) % DECK_CARDS.length)}
                aria-label="Next featured card"
                className="w-10 h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  keyboard_arrow_down
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Gliding Oversized Editorial Word (matching 00:01 - 00:03) */}
        <div className="border-t border-light-outline-variant/60 pt-4 overflow-hidden">
          <motion.p
            style={prefersReducedMotion ? undefined : { x: splitWordX }}
            className="font-headline text-[54px] sm:text-[78px] md:text-[106px] leading-[0.95] tracking-tight text-light-on-surface select-none whitespace-nowrap"
          >
            gather nearby.
          </motion.p>
        </div>
      </section>

      {/* 1B. Exploded 3-Layer Assembly + 3-Column Staggered Parallax Strip (00:04 - 00:07) */}
      <ExplodedAssemblySection
        onNavigatePost={onNavigatePost}
        onNavigateOpenTables={onNavigateOpenTables}
        prefersReducedMotion={Boolean(prefersReducedMotion)}
      />
      <StaggeredParallaxGallery
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        prefersReducedMotion={Boolean(prefersReducedMotion)}
      />

      {/* 2. Gateway Spotlight Banner + Neighborhood Strip (00:07 - 00:12) */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.5, ease: revealEase }}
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

        {/* Full-Width Rounded Feature Photo Banner */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 36, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={revealViewport}
          transition={{ duration: 0.6, ease: revealEase }}
          className="relative rounded-2xl overflow-hidden border border-light-outline-variant bg-light-primary min-h-[340px] md:min-h-[430px] shadow-md"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeBanner.id}
              initial={{ opacity: 0.4, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.4 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0"
            >
              <img
                src={activeBanner.imageUrl}
                alt={activeBanner.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15" />
            </motion.div>
          </AnimatePresence>

          {/* Top-Left Mini Thumbnail Switcher */}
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
                  <img
                    src={banner.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            {/* Bottom Banner Caption + Controls */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-2 max-w-lg">
                <h3 className="font-headline text-[26px] md:text-[32px] text-white leading-tight">
                  {activeBanner.title}
                </h3>
                <p className="font-body text-body-md text-white/90 text-pretty">
                  {activeBanner.caption}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateBrowse(activeBanner.neighborhood)}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low transition-colors w-fit cursor-pointer"
                >
                  <span className="font-label text-label-md">{activeBanner.actionLabel}</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActiveBannerIdx((prev) => (prev - 1 + SPOTLIGHT_BANNERS.length) % SPOTLIGHT_BANNERS.length)
                  }
                  aria-label="Previous spotlight spot"
                  className="w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#231917] flex items-center justify-center shadow-md cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chevron_left
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBannerIdx((prev) => (prev + 1) % SPOTLIGHT_BANNERS.length)}
                  aria-label="Next spotlight spot"
                  className="w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#231917] flex items-center justify-center shadow-md cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Neighborhood Strip Underneath (00:10 - 00:12) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.5, ease: revealEase }}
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
                className="inline-flex items-center px-3 py-1.5 rounded-full font-label text-label-md text-light-primary cursor-pointer whitespace-nowrap"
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
                viewport={revealViewport}
                transition={{ duration: 0.4, delay: idx * 0.05, ease: revealEase }}
                onClick={() => onNavigateBrowse(hood)}
                className="px-4 py-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary text-light-on-surface font-title text-title-md text-center transition-colors cursor-pointer truncate"
              >
                <span>{hood}</span>
              </motion.button>
            ))}
          </div>
        </motion.div>
      </section>

      {/* 3. Interactive Scroll-Expanding Fanned Deck + Rhythm Grid (00:13 - 00:19) */}
      <section ref={fanContainerRef} className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-12">
        {/* Scroll-linked / interactive fanned deck */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.55, ease: revealEase }}
          className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl px-6 py-10 md:py-14 flex flex-col items-center text-center gap-8 overflow-hidden"
        >
          <div className="relative w-full h-[210px] md:h-[250px] flex items-center justify-center">
            {FAN_CARDS.map((card, idx) => {
              const centerOffset = idx - 2; // -2, -1, 0, +1, +2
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
                  onClick={() => onNavigateOpenTables()}
                />
              );
            })}
          </div>

          <p className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] text-light-on-surface max-w-2xl text-balance">
            Whether you are free for a morning pour-over or seeking a Karura walking partner, ThirdPlace brings neighbors together in person.
          </p>

          {/* 3 Mode Switcher Buttons (matching 00:14 bottom icons) */}
          <div className="flex items-center gap-2 p-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant">
            {(
              [
                { id: 'scroll', icon: 'auto_awesome_motion', label: 'Scroll fan' },
                { id: 'spread', icon: 'view_carousel', label: 'Spread out' },
                { id: 'stack', icon: 'layers', label: 'Stack' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setFanSpreadMode(mode.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                  fanSpreadMode === mode.id
                    ? 'bg-light-on-surface text-white'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {mode.icon}
                </span>
                <span>{mode.label}</span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* 3B: Two-Column Rhythm & Interactive Mosaic (00:17 - 00:19) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, ease: revealEase }}
            className="lg:col-span-5 flex flex-col gap-5"
          >
            <h2 className="font-headline text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] text-light-on-surface text-balance">
              Our rhythm for real-world connection.
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Filter by what you feel like doing this week, switch between 1-on-1 neighbors and open tables, and pick a spot that feels right.
            </p>

            {/* Circular Activity Icon Pickers (matching 00:18 left icon grid) */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              {ACTIVITY_RHYTHMS.map((act) => {
                const active = rhythmActivity === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      setRhythmActivity(act.id);
                      setRhythmTab('neighbors');
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {act.icon}
                    </span>
                    <span className="font-label text-label-md">{act.label}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* Right Framed Tabbed Gallery Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport}
            transition={{ duration: 0.6, delay: 0.08, ease: revealEase }}
            className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl overflow-hidden shadow-sm"
          >
            <div className="bg-[#231917] text-white px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRhythmTab('neighbors')}
                  className={`px-3 py-1 rounded-md font-label text-label-md transition-colors cursor-pointer ${
                    rhythmTab === 'neighbors'
                      ? 'bg-white text-[#231917]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <span>Neighbors</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRhythmTab('tables')}
                  className={`px-3 py-1 rounded-md font-label text-label-md transition-colors cursor-pointer ${
                    rhythmTab === 'tables'
                      ? 'bg-white text-[#231917]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <span>Open tables</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onNavigatePost}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full font-label text-label-md text-white/90 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add
                </span>
                <span>Post details</span>
              </button>
            </div>

            <div className="p-4 md:p-5 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {rhythmTab === 'neighbors'
                ? filteredRhythmNeighbors.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      data-no-glass="true"
                      onClick={() => onSelectNeighbor(person)}
                      className="group relative aspect-[4/4.5] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                    >
                      {person.avatarUrl ? (
                        <img
                          src={person.avatarUrl}
                          alt={person.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-headline text-headline-lg text-light-primary">
                          {person.initials || person.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                        <p className="font-title text-label-lg text-white truncate">{person.name}</p>
                        <p className="font-mono text-[11px] text-white/80 truncate">{person.neighborhood}</p>
                      </div>
                    </button>
                  ))
                : filteredRhythmTables.map((table) => (
                    <button
                      key={table.id}
                      type="button"
                      data-no-glass="true"
                      onClick={onNavigateOpenTables}
                      className="group relative aspect-[4/4.5] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                    >
                      {table.imageUrl && (
                        <img
                          src={table.imageUrl}
                          alt={table.placeName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                        <p className="font-title text-label-lg text-white truncate">{table.placeName}</p>
                        <p className="font-mono text-[11px] text-white/80 truncate">{table.goingCount}</p>
                      </div>
                    </button>
                  ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4. Dual Counter-Scrolling Marquee (aligned to 1280px layout grid, endless loop) */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={revealViewport}
        transition={{ duration: 0.6, ease: revealEase }}
        className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin py-6 flex flex-col gap-6 marquee-group"
      >
        {/* Top Row: Endless Scrolling Left */}
        <div className="w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
          <div className="flex w-max animate-marquee-left">
            {[0, 1].map((dupIdx) => (
              <div key={`top-track-${dupIdx}`} className="flex shrink-0 gap-4 pr-4" aria-hidden={dupIdx === 1}>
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
                      <img
                        src={tile.imageUrl}
                        alt={dupIdx === 0 ? tile.title : ''}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/55 text-white font-mono text-[10px] truncate text-left">
                      {tile.title}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Center Typography */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={revealViewport}
          transition={{ duration: 0.5, delay: 0.1, ease: revealEase }}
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

        {/* Bottom Row: Endless Scrolling Right */}
        <div className="w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
          <div className="flex w-max animate-marquee-right">
            {[0, 1].map((dupIdx) => (
              <div key={`bot-track-${dupIdx}`} className="flex shrink-0 gap-4 pr-4" aria-hidden={dupIdx === 1}>
                {[...marqueeHalf].reverse().map((tile, i) => (
                  <button
                    key={`bot-${dupIdx}-${tile.id}-${i}`}
                    type="button"
                    data-no-glass="true"
                    tabIndex={dupIdx === 1 ? -1 : 0}
                    onClick={() => tile.person && onSelectNeighbor(tile.person)}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container shrink-0 relative group cursor-pointer shadow-sm"
                  >
                    {tile.imageUrl && (
                      <img
                        src={tile.imageUrl}
                        alt={dupIdx === 0 ? tile.title : ''}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/55 text-white font-mono text-[10px] truncate text-left">
                      {tile.sub}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* 5. Asymmetric Storytelling Bento (00:24 - 00:27) */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={revealViewport}
          transition={{ duration: 0.5, ease: revealEase }}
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
          {/* Card 1: Connect, Meet, Share */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, ease: revealEase }}
            className="md:col-span-6 bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="flex items-center justify-center py-4">
              <div className="relative flex items-center justify-center">
                <img
                  src="/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg"
                  alt="Bao board and coffee"
                  referrerPolicy="no-referrer"
                  className="w-32 h-36 object-cover rounded-xl shadow-md -rotate-6 border-2 border-white"
                />
                <img
                  src="/src/assets/images/hero_nairobi_thirdplace_1796143846877.jpg"
                  alt="Neighbors at garden cafe"
                  referrerPolicy="no-referrer"
                  className="w-36 h-40 object-cover rounded-xl shadow-xl z-10 -ml-8 border-2 border-white"
                />
                <img
                  src="/src/assets/images/kenya_karura_walk_1796143848321.jpg"
                  alt="Karura Forest walk"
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
                className="inline-flex items-center px-3 py-1.5 rounded-full font-label text-label-md text-light-primary whitespace-nowrap cursor-pointer"
              >
                <span>Browse people</span>
              </button>
            </div>
          </motion.div>

          {/* Card 2: Interactive City Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, delay: 0.08, ease: revealEase }}
            className="md:col-span-6 bg-[#2356D8] text-white rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-mono-sm text-white/80">Live cities</span>
              <div className="flex items-center gap-1.5 bg-white/15 p-1 rounded-full">
                {(['Nairobi', 'Mombasa', 'Kisumu'] as const).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setBentoCity(city)}
                    className={`px-3 py-1 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                      bentoCity === city ? 'bg-white text-[#2356D8]' : 'text-white/85 hover:text-white'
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
              <p className="font-body text-body-md text-white/85">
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
                className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 -ml-3.5 rounded-full font-label text-label-md text-white w-fit cursor-pointer"
              >
                <span>See {bentoCity} neighbors</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </motion.div>

          {/* Card 3: Wide Community Visual */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, ease: revealEase }}
            className="md:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="h-56 md:h-64 overflow-hidden">
              <img
                src="/src/assets/images/place_k1_courtyard_1796146369470.jpg"
                alt="Sunday craft market and shared tables in Parklands, Nairobi"
                referrerPolicy="no-referrer"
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
                className="px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open tables</span>
              </button>
            </div>
          </motion.div>

          {/* Card 4: Cycling Editorial Note Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, delay: 0.08, ease: revealEase }}
            className="md:col-span-5 bg-[#231917] text-[#FFF8F6] rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm text-white/60">Local notes</span>
              <button
                type="button"
                onClick={() => setBentoNoteIdx((prev) => (prev + 1) % BENTO_NOTES.length)}
                aria-label="Next local note"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
            <p className="font-headline text-[26px] leading-[34px] text-balance">
              {BENTO_NOTES[bentoNoteIdx]}
            </p>
            <div className="flex items-center gap-1.5">
              {BENTO_NOTES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  data-no-glass="true"
                  aria-label={`Note ${i + 1}`}
                  onClick={() => setBentoNoteIdx(i)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === bentoNoteIdx ? 'w-6 bg-white' : 'w-2 bg-white/30'
                  }`}
                />
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* 6. Explore More Carousel + Center Spotlight Mosaic (00:28 - 00:34) */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-14">
        {/* 6A: Explore Neighborhoods Strip */}
        <div className="flex flex-col gap-6">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport}
            transition={{ duration: 0.5, ease: revealEase }}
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
                className="w-9 h-9 rounded-full border border-light-outline-variant hover:border-light-primary flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={() => setExploreStartIdx((prev) => (prev + 1) % NEIGHBORHOOD_EXPLORE.length)}
                aria-label="Next neighborhoods"
                className="w-9 h-9 rounded-full border border-light-outline-variant hover:border-light-primary flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateBrowse()}
                className="ml-2 px-4 py-2 rounded-full bg-[#7A44E8] text-white hover:bg-[#6635CC] font-label text-label-md cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>View all</span>
              </button>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleExplore.map((hood, idx) => (
              <motion.button
                key={hood.name}
                type="button"
                data-no-glass="true"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={revealViewport}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: revealEase }}
                onClick={() => onNavigateBrowse(hood.name)}
                className="group text-left flex flex-col gap-2.5 cursor-pointer"
              >
                <div className="aspect-square rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                  <img
                    src={hood.imageUrl}
                    alt={hood.name}
                    referrerPolicy="no-referrer"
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
            ))}
          </div>
        </div>

        {/* 6B: Mosaic Grid with Interactive Elevated Center Spotlight Card (00:32 - 00:34) */}
        <div className="relative py-6">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 opacity-85">
            {surroundingMosaicItems.map((tile, idx) => {
              const isSelected = tile.neighborIdx === spotlightNeighborIdx % neighbors.length;
              return (
                <motion.button
                  key={tile.key}
                  type="button"
                  data-no-glass="true"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: isSelected ? 1 : 0.78, scale: isSelected ? 0.94 : 1 }}
                  transition={{ duration: 0.25, ease: revealEase }}
                  onClick={() => setSpotlightNeighborIdx(tile.neighborIdx)}
                  aria-label={`Spotlight ${tile.person.name}`}
                  className={`aspect-square rounded-2xl overflow-hidden border cursor-pointer ${
                    isSelected
                      ? 'border-light-primary ring-2 ring-light-primary/40'
                      : 'border-light-outline-variant hover:opacity-100'
                  }`}
                >
                  <img
                    src={tile.imageUrl}
                    alt={tile.person.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </motion.button>
              );
            })}
          </div>

          {/* Center Floating Spotlight Card */}
          <div className="mt-6 md:mt-0 md:absolute md:inset-0 flex items-center justify-center pointer-events-none">
            <motion.div
              key={spotlightNeighbor.id}
              initial={prefersReducedMotion ? false : { scale: 0.95, y: 8, opacity: 0.6 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ duration: 0.32, ease: revealEase }}
              className="pointer-events-auto w-full max-w-[300px] sm:max-w-[320px] rounded-2xl overflow-hidden bg-light-primary text-white shadow-[0_28px_70px_rgba(35,25,23,0.32)] border-4 border-white"
            >
              <div className="relative aspect-[4/4.2] bg-light-surface-container">
                {spotlightNeighbor.avatarUrl ? (
                  <img
                    src={spotlightNeighbor.avatarUrl}
                    alt={spotlightNeighbor.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-headline text-[48px]">
                    {spotlightNeighbor.initials}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                <div className="absolute top-3 left-3 bg-white/95 text-[#231917] px-2.5 py-1 rounded-full">
                  <span className="font-mono text-[11px] font-medium">{spotlightNeighbor.statusLabel}</span>
                </div>

                <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-title text-title-lg text-white truncate">{spotlightNeighbor.name}</p>
                    <p className="font-mono text-mono-sm text-white/85 truncate">{spotlightNeighbor.neighborhood}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectNeighbor(spotlightNeighbor)}
                    className="px-3.5 py-1.5 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-md shrink-0 cursor-pointer"
                  >
                    View
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 7. Meetup Formats + Vibrant Community Marquee + Dual Action Cards (00:35 - 00:42) */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-page-margin flex flex-col gap-12">
        {/* 7A: Ways to Meet (3 interactive tilted cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport}
            transition={{ duration: 0.5, ease: revealEase }}
            className="lg:col-span-4 flex flex-col gap-3"
          >
            <h2 className="font-headline text-[32px] leading-[38px] text-light-on-surface">
              Ways to meet
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Always free to browse and post. Choose a quick one-on-one coffee, an open group table, or a morning forest walk.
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
                  viewport={revealViewport}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: revealEase }}
                  onClick={() => {
                    setSelectedFormatId(fmt.id);
                    if (fmt.id === 'open-table') onNavigateOpenTables();
                    else if (fmt.id === 'one-on-one') onNavigateBrowse();
                  }}
                  className={`text-left rounded-2xl p-5 border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4 min-h-[190px] ${
                    isSelected
                      ? 'bg-[#E86424] text-white border-[#E86424] shadow-xl sm:-translate-y-1.5'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:border-light-primary shadow-sm'
                  } ${idx === 0 ? 'sm:-rotate-1' : idx === 2 ? 'sm:rotate-1' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-label text-label-md ${isSelected ? 'text-white/90' : 'text-light-on-surface-variant'}`}>
                      {fmt.name}
                    </span>
                    {fmt.tag && (
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[10px] ${
                          isSelected ? 'bg-white text-[#E86424]' : 'bg-light-surface-container text-light-primary'
                        }`}
                      >
                        {fmt.tag}
                      </span>
                    )}
                  </div>

                  <p className="font-headline text-[28px] leading-[32px] tabular-nums">{fmt.badge}</p>
                  <p className={`font-body text-body-sm text-pretty ${isSelected ? 'text-white/90' : 'text-light-on-surface-variant'}`}>
                    {fmt.description}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 7B: Vibrant Marquee Ticker Banner (seamless endless loop) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={revealViewport}
          transition={{ duration: 0.5, ease: revealEase }}
          className="relative rounded-2xl bg-[#EBF76A] text-[#231917] py-7 overflow-hidden marquee-group border border-black/10"
        >
          <div className="flex w-max animate-marquee-left items-center whitespace-nowrap">
            {[0, 1].map((dupIdx) => (
              <div key={`ticker-track-${dupIdx}`} className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={dupIdx === 1}>
                {Array.from({ length: 4 }, (_, idx) => (
                  <div key={idx} className="flex items-center gap-8">
                    <span className="font-headline text-[30px] md:text-[38px] tracking-tight">
                      Inspired by real neighbors
                    </span>
                    <span className="font-mono text-mono-sm uppercase tracking-wider opacity-70">
                      Coffee · Chai · Karura · Bao · Old Town · Lake Victoria
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-4 px-5 flex flex-wrap items-center justify-center gap-3">
            {ACTIVITY_RHYTHMS.slice(1).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigateBrowse()}
                aria-label={act.label}
                title={act.label}
                className="w-10 h-10 rounded-full bg-white text-[#231917] shadow-sm flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {act.icon}
                </span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* 7C: Dual 50/50 Photo Split Cards (00:40 - 00:42) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, ease: revealEase }}
            className="relative rounded-2xl overflow-hidden min-h-[340px] md:min-h-[400px] border border-light-outline-variant group"
          >
            <img
              src="/src/assets/images/kenya_neighbor_kamau_1796143022057.jpg"
              alt="Meet Kenyan neighbors nearby"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
            <div className="relative z-10 h-full min-h-[340px] md:min-h-[400px] p-6 md:p-8 flex flex-col justify-between text-white">
              <div>
                <h3 className="font-headline text-[32px] leading-[36px] md:text-[38px] md:leading-[42px]">
                  Meet new neighbors
                </h3>
                <p className="font-body text-body-md text-white/85 mt-2 max-w-sm">
                  Browse who is free across Nairobi, Mombasa, and Kisumu for coffee, chai, or walks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateBrowse()}
                className="px-5 py-2.5 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-md w-fit cursor-pointer transition-colors"
              >
                Browse people
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport}
            transition={{ duration: 0.55, delay: 0.1, ease: revealEase }}
            className="relative rounded-2xl overflow-hidden min-h-[340px] md:min-h-[400px] border border-light-outline-variant group"
          >
            <img
              src="/src/assets/images/place_arboretum_nairobi_1796146368022.jpg"
              alt="Explore Kenyan open tables and third places"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
            <div className="relative z-10 h-full min-h-[340px] md:min-h-[400px] p-6 md:p-8 flex flex-col justify-between text-white">
              <div>
                <h3 className="font-headline text-[32px] leading-[36px] md:text-[38px] md:leading-[42px]">
                  Archive of open tables
                </h3>
                <p className="font-body text-body-md text-white/85 mt-2 max-w-sm">
                  Flip through our curated Kenyan third places and save your seat at an upcoming table.
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateOpenTables}
                className="px-5 py-2.5 rounded-full bg-white text-[#231917] hover:bg-light-surface-container-low font-label text-label-md w-fit cursor-pointer transition-colors"
              >
                Open tables
              </button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

interface FanCardItemProps {
  card: (typeof FAN_CARDS)[number];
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
      aria-label={`${card.title} in ${card.subtitle}`}
      className={`absolute w-[140px] sm:w-[165px] md:w-[185px] h-[180px] sm:h-[210px] rounded-2xl overflow-hidden border-2 border-white shadow-xl cursor-pointer text-left ${card.bg}`}
    >
      <img
        src={card.imageUrl}
        alt={card.title}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
        <p className="font-title text-label-md text-white truncate">{card.title}</p>
        <p className="font-mono text-[10px] text-white/80 truncate">{card.subtitle}</p>
      </div>
    </motion.button>
  );
};

interface ParallaxDeckCardProps {
  card: (typeof DECK_CARDS)[number];
  offset: number;
  splitDeckSpread: MotionValue<number>;
  prefersReducedMotion: boolean;
  onClick: () => void;
}

const ParallaxDeckCard: React.FC<ParallaxDeckCardProps> = ({
  card,
  offset,
  splitDeckSpread,
  prefersReducedMotion,
  onClick,
}) => {
  const isFront = offset === 0;
  const depthFactor = offset - 1;
  const scrollYParallax = useTransform(splitDeckSpread, [-1, 0, 1], [depthFactor * 26, 0, depthFactor * -28]);
  const translateX = offset * 44 - 66;
  const translateY = offset * 4;
  const rotate = (offset - 1) * 3.5;
  const scale = 1 - offset * 0.055;
  const zIndex = DECK_CARDS.length - offset;

  return (
    <motion.div
      style={
        prefersReducedMotion
          ? { zIndex }
          : { y: scrollYParallax, zIndex, filter: offset >= 2 ? 'blur(0.6px)' : 'none' }
      }
      className="absolute flex items-center justify-center pointer-events-none"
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
        aria-label={`${card.title} at ${card.place}`}
        className={`pointer-events-auto w-[210px] sm:w-[240px] h-[250px] sm:h-[280px] rounded-2xl overflow-hidden border border-black/10 text-left cursor-pointer shadow-[0_18px_40px_rgba(35,25,23,0.16)] ${
          isFront ? 'ring-2 ring-light-primary/30' : 'opacity-90'
        }`}
      >
        <img
          src={card.imageUrl}
          alt={card.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
          <span className="font-mono text-[11px] text-white/85 block">{card.handle}</span>
          <span className="font-title text-title-md text-white block">{card.title}</span>
          <span className="font-body text-body-sm text-white/80 block">{card.place}</span>
        </div>
      </motion.button>
    </motion.div>
  );
};

interface ExplodedAssemblySectionProps {
  onNavigatePost: () => void;
  onNavigateOpenTables: () => void;
  prefersReducedMotion: boolean;
}

const ExplodedAssemblySection: React.FC<ExplodedAssemblySectionProps> = ({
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
        {/* Left Copy + Action + Specs */}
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
            >
              <span>Post your details</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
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

        {/* Right: Scroll-Exploded 3-Layer Stack */}
        <div className="lg:col-span-7 relative h-[340px] md:h-[380px] flex items-center justify-center">
          {/* Bottom Layer: Neighborhood Spot Base Tray */}
          <motion.button
            type="button"
            data-no-glass="true"
            onClick={onNavigateOpenTables}
            style={prefersReducedMotion ? undefined : { y: bottomLayerY }}
            className="absolute w-full max-w-[340px] rounded-2xl bg-[#9D3D26] text-white px-5 py-4 shadow-lg border border-white/20 text-left flex items-center justify-between gap-3 cursor-pointer"
          >
            <div>
              <span className="font-mono text-[10px] text-white/80 block">Layer 03 · Place</span>
              <span className="font-title text-title-md">The Arbor · Kilimani</span>
            </div>
            <span className="material-symbols-outlined text-[20px] text-white/90" aria-hidden="true">
              location_on
            </span>
          </motion.button>

          {/* Subtle Assembly Arrows in Exploded Gaps */}
          <motion.div
            aria-hidden="true"
            style={prefersReducedMotion ? undefined : { opacity: guideOpacity }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[84px] text-light-outline"
          >
            <span className="material-symbols-outlined text-[18px]">north</span>
            <span className="material-symbols-outlined text-[18px]">south</span>
          </motion.div>

          {/* Middle Layer: Live Time Slot & Topic */}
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

          {/* Top Layer: Neighbor Portrait Photo Cap */}
          <motion.div
            style={prefersReducedMotion ? undefined : { y: topLayerY }}
            className="absolute z-20 w-full max-w-[340px] rounded-2xl overflow-hidden border-2 border-white shadow-2xl h-[92px]"
          >
            <img
              src="/src/assets/images/kenya_neighbor_wanjiku_1796143020971.jpg"
              alt="Wanjiku at The Arbor Courtyard"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent p-4 flex items-center justify-between text-white">
              <div>
                <span className="font-mono text-[10px] text-white/80 block">Layer 01 · Neighbor</span>
                <span className="font-title text-title-md">Wanjiku Kamau</span>
              </div>
              <span className="font-mono text-[11px] text-white/90">Free today</span>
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

const StaggeredParallaxGallery: React.FC<StaggeredParallaxGalleryProps> = ({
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
          <img
            src="/src/assets/images/place_arbor_kilimani_1796146368388.jpg"
            alt="The Arbor Courtyard in Kilimani"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/30 to-transparent text-white">
            <p className="font-mono text-[11px] text-white/80">Kilimani, Nairobi</p>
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
          <img
            src="/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg"
            alt="Bao and coffee table in Westlands"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/30 to-transparent text-white">
            <p className="font-mono text-[11px] text-white/80">Westlands, Nairobi</p>
            <p className="font-title text-title-md">Weekly Bao &amp; chess</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          data-no-glass="true"
          onClick={() => onNavigateBrowse('Lavington')}
          style={prefersReducedMotion ? undefined : { y: rightY }}
          className="group relative aspect-[4/4.3] rounded-2xl overflow-hidden border border-light-outline-variant shadow-md text-left cursor-pointer"
        >
          <img
            src="/src/assets/images/kenya_karura_walk_1796143848321.jpg"
            alt="Shaded trail walk at Karura Forest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/30 to-transparent text-white">
            <p className="font-mono text-[11px] text-white/80">Karura Forest, Nairobi</p>
            <p className="font-title text-title-md">Weekend trail walks</p>
          </div>
        </motion.button>
      </div>

      {/* Gliding Oversized Horizon Strip below the 3 staggered photos (matching 00:07 - 00:09) */}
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
        >
          <span>Explore open tables</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </div>
    </section>
  );
};

