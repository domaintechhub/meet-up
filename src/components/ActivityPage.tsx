import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  Coffee,
  Compass,
  Dices,
  IdCard,
  Laptop,
  Lightbulb,
  MapPin,
  Trees,
  Users,
  Wallet,
} from 'lucide-react';
import { IMAGES } from '../assets/images';
import { MeetupRequest, Neighbor, OpenTable } from '../data/neighbors';
import { ACTIVITY_GUIDES, getActivityBySlug } from '../data/menuPages';
import {
  computeDistanceFromReferenceKm,
  formatNeighborLocationLabel,
  getStoredPreferredArea,
  resolveReferenceCoords,
} from '../lib/geo';
import { dedupeTableCardsForDisplay } from '../lib/tableImages';
import { Coordinates } from '../types';
import { EnrichedNeighbor, NeighborCard } from './browse/NeighborCard';
import { HelloTarget, SayHelloModal } from './browse/SayHelloModal';
import { MeetSafelyCard } from './MeetSafelyCard';
import { SafeImage } from './SafeImage';
import { aiIllustrationAlt } from '../lib/placeInfo';
import { OpenTableCard } from './tables/OpenTableCard';

interface ActivityPageProps {
  neighbors: Neighbor[];
  tables: OpenTable[];
  userCoords: Coordinates | null;
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  onSelectNeighbor: (person: Neighbor) => void;
  onSendRequest: (request: MeetupRequest) => Promise<boolean> | boolean | void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onToggleJoinTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleWaitlistTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
}

function getActivityIcon(slug: string) {
  switch (slug) {
    case 'coffee':
      return Coffee;
    case 'walks':
      return Trees;
    case 'board-games':
      return Dices;
    case 'co-working':
      return Laptop;
    case 'books-film':
      return BookOpen;
    default:
      return Coffee;
  }
}

function getSpotThumbnail(spotName: string, fallbackUrl: string): string {
  const key = spotName.toLowerCase();
  if (key.includes('arbor')) return IMAGES.placeArborKilimani;
  if (key.includes('connect coffee')) return IMAGES.kenyaChaiTable;
  if (key.includes('jahazi') || key.includes('old town')) return IMAGES.placeOldtownMombasa;
  if (key.includes('tin roof') || key.includes('oloolua')) return IMAGES.placeKaruraRiverCafe;
  if (key.includes('karura')) return IMAGES.kenyaKaruraWalk;
  if (key.includes('arboretum')) return IMAGES.placeArboretumNairobi;
  if (key.includes('nyali beach') || key.includes('diani')) return IMAGES.kenyaCoastDiani;
  if (key.includes('westgate') || key.includes('k1')) return IMAGES.placeK1Courtyard;
  if (key.includes('kisumu') || key.includes('dunga') || key.includes('java house')) {
    return IMAGES.placeDungaKisumu;
  }
  if (key.includes('cafesserie') || key.includes('pallet')) return IMAGES.kenyaAcousticCowork;
  if (key.includes('museum')) return IMAGES.kenyaMuseumCourtyard;
  if (key.includes('rift valley')) return IMAGES.kenyaRiftFlamingos;
  return fallbackUrl;
}

const EtiquetteCornerArt: React.FC<{ slug: string }> = ({ slug }) => {
  if (slug === 'coffee') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 150 130"
        className="pointer-events-none absolute -bottom-1 -right-1 w-[132px] h-[116px] sm:w-[148px] sm:h-[126px] select-none"
      >
        {/* Subtle leaf sprig behind cup */}
        <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '122px 104px' }}>
          <path d="M118 98 C108 66 124 38 144 26 C140 54 134 78 118 98 Z" fill="#C9D7B6" opacity="0.65" />
          <path d="M126 100 C130 76 142 62 150 56 C148 76 140 92 126 100 Z" fill="#B5C99E" opacity="0.55" />
        </g>

        {/* Animated rising steam curls */}
        <g stroke="#92755A" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path
            d="M84 56 C78 44 90 36 84 22"
            className="animate-steam-rise"
            style={{ animationDelay: '0s' }}
          />
          <path
            d="M96 52 C90 38 102 30 96 14"
            className="animate-steam-rise"
            style={{ animationDelay: '1.1s' }}
          />
          <path
            d="M107 58 C103 46 113 38 108 26"
            className="animate-steam-rise"
            style={{ animationDelay: '2.2s' }}
          />
        </g>

        {/* Roasted coffee beans */}
        <g transform="translate(36, 108) rotate(-18)">
          <ellipse cx="0" cy="0" rx="8.5" ry="5.5" fill="#4A2E1A" />
          <path d="M-6 0 Q0 -2 6 0" stroke="#7A5233" strokeWidth="1.2" fill="none" />
        </g>
        <g transform="translate(52, 113) rotate(14)">
          <ellipse cx="0" cy="0" rx="7.5" ry="4.8" fill="#5A3921" />
          <path d="M-5.5 0 Q0 1.8 5.5 0" stroke="#855C3B" strokeWidth="1.1" fill="none" />
        </g>

        {/* Saucer */}
        <ellipse cx="95" cy="110" rx="34" ry="8" fill="#EBDAC2" stroke="#7B5D41" strokeWidth="2" />
        {/* Cup handle */}
        <path
          d="M119 72 C134 72 135 94 117 97"
          fill="none"
          stroke="#7B5D41"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Cup body */}
        <path
          d="M68 66 L122 66 C122 96 112 109 95 109 C78 109 68 96 68 66 Z"
          fill="#FAF2E4"
          stroke="#7B5D41"
          strokeWidth="2.2"
        />
        {/* Warm coffee surface inside rim */}
        <ellipse cx="95" cy="66" rx="27" ry="6.5" fill="#5E3A1E" stroke="#7B5D41" strokeWidth="2" />
        <ellipse cx="95" cy="65.5" rx="18" ry="3.2" fill="#7D502B" opacity="0.7" />
      </svg>
    );
  }

  if (slug === 'walks') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 150 130"
        className="pointer-events-none absolute -bottom-1 right-0 w-[132px] h-[116px] select-none"
      >
        <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '95px 124px' }}>
          <path d="M96 124 C95 88 94 60 88 30" stroke="#4D7544" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M92 86 C66 80 54 64 52 50 C72 52 86 66 92 86 Z" fill="#8DB87B" opacity="0.82" />
          <path d="M90 66 C116 56 128 38 130 24 C110 28 96 46 90 66 Z" fill="#6F9E5E" opacity="0.82" />
          <path d="M88 46 C66 36 58 22 58 12 C74 18 84 30 88 46 Z" fill="#A2C88E" opacity="0.85" />
          <path d="M95 104 C120 98 134 86 138 74 C118 76 102 88 95 104 Z" fill="#9BC286" opacity="0.76" />
        </g>
      </svg>
    );
  }

  if (slug === 'co-working') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 150 130"
        className="pointer-events-none absolute -bottom-1 -right-1 w-[136px] h-[118px] sm:w-[150px] sm:h-[126px] select-none"
      >
        {/* Soft leaf sprig behind laptop */}
        <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '122px 104px' }}>
          <path d="M118 96 C110 66 124 38 144 26 C140 54 134 76 118 96 Z" fill="#C9D7B6" opacity="0.68" />
          <path d="M126 100 C130 78 142 64 150 58 C148 76 140 92 126 100 Z" fill="#B5C99E" opacity="0.58" />
        </g>
        {/* Open laptop screen */}
        <rect x="40" y="54" width="66" height="44" rx="6" fill="#FAF2E4" stroke="#7B5D41" strokeWidth="2.2" />
        <rect x="46" y="60" width="54" height="32" rx="2.5" fill="#E6EFE0" />
        {/* Subtle note lines on screen */}
        <line x1="52" y1="68" x2="82" y2="68" stroke="#6E8E63" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="52" y1="76" x2="92" y2="76" stroke="#A6BFA0" strokeWidth="2" strokeLinecap="round" />
        <line x1="52" y1="84" x2="74" y2="84" stroke="#A6BFA0" strokeWidth="2" strokeLinecap="round" />
        {/* Laptop base */}
        <path d="M28 98 L118 98 L112 108 C110 110 107 111 104 111 L42 111 C39 111 36 110 34 108 Z" fill="#EBDAC2" stroke="#7B5D41" strokeWidth="2.1" strokeLinejoin="round" />
        <rect x="64" y="102" width="18" height="3" rx="1.5" fill="#C5AB8C" />
        {/* Small steaming kahawa cup beside laptop */}
        <path d="M122 72 C119 65 125 60 122 52" stroke="#92755A" strokeWidth="1.8" strokeLinecap="round" fill="none" className="animate-steam-rise" />
        <path d="M111 82 L133 82 C133 100 129 108 122 108 C115 108 111 100 111 82 Z" fill="#FAF2E4" stroke="#7B5D41" strokeWidth="2" />
        <path d="M132 86 C139 86 139 98 131 100" fill="none" stroke="#7B5D41" strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="122" cy="82" rx="11" ry="3" fill="#5E3A1E" stroke="#7B5D41" strokeWidth="1.6" />
      </svg>
    );
  }

  if (slug === 'books-film') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 150 130"
        className="pointer-events-none absolute -bottom-1 -right-1 w-[136px] h-[118px] sm:w-[150px] sm:h-[126px] select-none"
      >
        {/* Subtle leaf sprig behind books */}
        <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '122px 104px' }}>
          <path d="M116 94 C108 62 122 36 142 22 C138 50 132 74 116 94 Z" fill="#C9D7B6" opacity="0.68" />
          <path d="M124 98 C128 76 140 60 148 54 C146 74 138 90 124 98 Z" fill="#B5C99E" opacity="0.58" />
        </g>
        {/* Bottom stacked hardcover */}
        <rect x="34" y="92" width="84" height="18" rx="4" fill="#2A5833" stroke="#183A1F" strokeWidth="1.8" />
        <rect x="40" y="96" width="72" height="10" rx="2" fill="#FAF2E4" />
        <line x1="40" y1="101" x2="108" y2="101" stroke="#D9CCB5" strokeWidth="1.2" />
        {/* Middle stacked book */}
        <rect x="46" y="74" width="78" height="18" rx="4" fill="#C8935B" stroke="#7B5D41" strokeWidth="1.8" />
        <rect x="52" y="78" width="66" height="10" rx="2" fill="#FCF6EB" />
        <line x1="56" y1="83" x2="114" y2="83" stroke="#E0CFAF" strokeWidth="1.2" />
        {/* Open top book */}
        <path d="M84 72 C72 64 56 62 42 66 L42 40 C56 36 72 38 84 46 Z" fill="#FAF2E4" stroke="#7B5D41" strokeWidth="2" strokeLinejoin="round" />
        <path d="M84 72 C96 64 112 62 126 66 L126 40 C112 36 96 38 84 46 Z" fill="#F5EADB" stroke="#7B5D41" strokeWidth="2" strokeLinejoin="round" />
        {/* Text lines */}
        <path d="M51 48 Q64 46 76 50 M51 56 Q64 54 76 58" stroke="#A68C6E" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path d="M92 50 Q104 46 117 48 M92 58 Q104 54 117 56" stroke="#A68C6E" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        {/* Bookmark ribbon */}
        <path d="M84 46 L84 82 L88 77 L92 82 L92 47" fill="#D49A3A" stroke="#8C5D18" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 150 130"
      className="pointer-events-none absolute -bottom-1 right-1 w-[134px] h-[114px] select-none"
    >
      {/* Subtle leaf sprig behind Bao board */}
      <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '122px 100px' }}>
        <path d="M118 92 C110 62 124 36 144 24 C140 52 134 74 118 92 Z" fill="#C9D7B6" opacity="0.65" />
        <path d="M126 96 C130 74 142 60 150 54 C148 72 140 88 126 96 Z" fill="#B5C99E" opacity="0.55" />
      </g>
      <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '80px 92px' }}>
        <rect
          x="38"
          y="46"
          width="84"
          height="52"
          rx="14"
          fill="#DEC09A"
          stroke="#7B5D41"
          strokeWidth="2.2"
        />
        {[58, 80, 102].map((cx) => (
          <React.Fragment key={cx}>
            <circle cx={cx} cy="62" r="7.5" fill="#C7A277" />
            <circle cx={cx} cy="82" r="7.5" fill="#C7A277" />
          </React.Fragment>
        ))}
        <circle cx="58" cy="62" r="2.6" fill="#2A5833" />
        <circle cx="80" cy="82" r="2.6" fill="#2A5833" />
        <circle cx="102" cy="62" r="2.6" fill="#8C5630" />
        <circle cx="102" cy="82" r="2.6" fill="#2A5833" />
      </g>
    </svg>
  );
};

export const ActivityPage: React.FC<ActivityPageProps> = ({
  neighbors,
  tables,
  userCoords,
  joinedTableIds,
  waitlistTableIds,
  favoritePersonIds,
  favoriteTableIds,
  onSelectNeighbor,
  onSendRequest,
  onToggleFavoritePerson,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
}) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [helloTarget, setHelloTarget] = useState<HelloTarget | null>(null);

  const guide = useMemo(() => getActivityBySlug(slug), [slug]);

  useEffect(() => {
    ACTIVITY_GUIDES.forEach((item) => {
      const img = new Image();
      img.src = item.imageUrl;
    });
  }, []);

  const referenceCoords = useMemo(
    () => resolveReferenceCoords(userCoords, getStoredPreferredArea()),
    [userCoords],
  );

  const matchingNeighbors: EnrichedNeighbor[] = useMemo(() => {
    if (!guide) return [];
    const topicLower = guide.topic.toLowerCase();
    return neighbors
      .filter(
        (n) =>
          n.topics.some((tp) => tp.toLowerCase() === topicLower) ||
          n.tags.some((tg) => tg.toLowerCase().includes(topicLower)),
      )
      .map((n) => {
        const km = computeDistanceFromReferenceKm(n.neighborhood, n.coords, referenceCoords);
        return {
          ...n,
          distanceKm: km,
          distanceLabel: formatNeighborLocationLabel(n.neighborhood, km),
        };
      });
  }, [guide, neighbors, referenceCoords]);

  const matchingTables = useMemo(() => {
    if (!guide) return [];
    const matched = tables.filter((t) => {
      const hay = `${t.title} ${t.category} ${t.description} ${t.highlights.join(' ')}`.toLowerCase();
      return guide.tableKeywords.some((kw) => hay.includes(kw));
    });
    return dedupeTableCardsForDisplay(matched);
  }, [guide, tables]);

  if (!guide) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 flex flex-col items-center justify-center text-center gap-4 focus:outline-none"
      >
        <Compass className="w-10 h-10 text-light-outline" aria-hidden="true" />
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Activity guide not found
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Choose an activity from the People menu or browse all neighbors across Kenya.
        </p>
        <Link
          to="/browse"
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Browse all neighbors</span>
        </Link>
      </main>
    );
  }

  const GuideIcon = getActivityIcon(guide.slug);

  const handleSpotClick = (spotName: string) => {
    const key = spotName.toLowerCase();
    const matchedTable = matchingTables.find(
      (t) =>
        t.title.toLowerCase().includes(key) ||
        t.placeName.toLowerCase().includes(key) ||
        key.includes(t.placeName.toLowerCase()),
    );
    if (matchedTable) {
      navigate(`/tables/${matchedTable.id}`);
      return;
    }
    navigate(`/browse?q=${encodeURIComponent(spotName)}`);
  };

  const formatBudget = guide.typicalBudget.replace(/^KES\s+/i, 'KSh ');

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative flex-1 w-full overflow-x-clip bg-gradient-to-b from-[#FAF7F1] via-[#FBF9F4] to-[#F7F6F2] focus:outline-none"
    >
      {/* Ambient botanical washes framing desktop canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden xl:block fixed top-28 -left-16 w-72 h-72 rounded-full bg-[#F1E0CB]/45 blur-3xl -z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden xl:block fixed top-24 -right-16 w-72 h-72 rounded-full bg-[#DCEBD2]/50 blur-3xl -z-0"
      />

      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-4 sm:px-6 md:px-8 pt-6 pb-12 md:pt-8 md:pb-16 flex flex-col gap-9">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/browse"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-2 font-label text-label-lg text-[#4B5A4D] hover:text-[#113A1D] transition-colors rounded-full whitespace-nowrap"
          >
            <ArrowLeft className="w-[17px] h-[17px]" aria-hidden="true" />
            <span>All neighbors</span>
          </Link>

          <nav
            aria-label="Activity guides"
            className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white/80 border border-[#E4E1D7] shadow-[0_2px_10px_-6px_rgba(23,33,25,0.12)]"
          >
            {ACTIVITY_GUIDES.map((item) => {
              const active = item.slug === guide.slug;
              return (
                <Link
                  key={item.slug}
                  to={`/activities/${item.slug}`}
                  className={`relative min-h-[36px] inline-flex items-center px-3.5 py-1.5 rounded-full font-label text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white'
                      : 'text-[#4B594D] hover:text-[#113A1D]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-activity-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 rounded-full bg-[#133C1E] shadow-xs -z-0"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Hero Banner Card */}
        <AnimatePresence mode="wait">
          <motion.section
            key={guide.slug}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            {/* Peeking ambient left leaf & warm cup sketch on large screens */}
            <svg
              aria-hidden="true"
              viewBox="0 0 110 210"
              className="hidden lg:block pointer-events-none absolute -left-16 bottom-6 w-[108px] h-[200px] z-0"
            >
              <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '80px 34px' }}>
                <path d="M90 36 C56 32 32 14 22 4 C46 2 76 14 90 36 Z" fill="#6F9A57" opacity="0.72" />
                <path d="M78 46 C52 52 34 42 28 32 C46 28 66 34 78 46 Z" fill="#8CB473" opacity="0.58" />
              </g>
              {guide.slug === 'coffee' && (
                <g transform="translate(8, 108)">
                  <path
                    d="M28 18 C23 8 33 2 28 -8"
                    stroke="#A68262"
                    strokeWidth="2"
                    strokeLinecap="round"
                    fill="none"
                    className="animate-steam-rise"
                  />
                  <path
                    d="M38 14 C34 4 42 -2 38 -12"
                    stroke="#A68262"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                    className="animate-steam-rise"
                    style={{ animationDelay: '1.2s' }}
                  />
                  <path
                    d="M16 24 L56 24 C56 46 48 56 36 56 C24 56 16 46 16 24 Z"
                    fill="#FCF5E9"
                    stroke="#967456"
                    strokeWidth="2"
                  />
                  <path
                    d="M54 29 C65 29 65 44 52 46"
                    fill="none"
                    stroke="#967456"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <ellipse cx="36" cy="24" rx="20" ry="4.8" fill="#6D4525" stroke="#967456" strokeWidth="1.8" />
                  <ellipse cx="36" cy="57" rx="24" ry="5" fill="#EDE0CC" stroke="#967456" strokeWidth="1.6" />
                </g>
              )}
              {guide.slug === 'walks' && (
                <g transform="translate(18, 98)" className="animate-leaf-sway-gentle" style={{ transformOrigin: '36px 56px' }}>
                  <path d="M36 58 C34 38 30 18 24 0" stroke="#4D7544" strokeWidth="2.6" strokeLinecap="round" fill="none" />
                  <path d="M33 44 C14 38 6 26 4 16 C18 18 28 30 33 44 Z" fill="#8DB87B" opacity="0.82" />
                  <path d="M30 28 C48 20 58 10 60 0 C44 4 36 16 30 28 Z" fill="#6F9E5E" opacity="0.82" />
                </g>
              )}
              {guide.slug === 'board-games' && (
                <g transform="translate(8, 108) rotate(-8 34 26)">
                  <rect x="8" y="8" width="52" height="36" rx="10" fill="#DEC09A" stroke="#8C6A4A" strokeWidth="2" />
                  {[22, 34, 46].map((cx) => (
                    <React.Fragment key={cx}>
                      <circle cx={cx} cy="20" r="4.5" fill="#C7A277" />
                      <circle cx={cx} cy="32" r="4.5" fill="#C7A277" />
                    </React.Fragment>
                  ))}
                  <circle cx="22" cy="20" r="1.9" fill="#2A5833" />
                  <circle cx="46" cy="32" r="1.9" fill="#2A5833" />
                  <circle cx="34" cy="20" r="1.9" fill="#8C5630" />
                </g>
              )}
              {guide.slug === 'co-working' && (
                <g transform="translate(10, 108)">
                  <rect x="12" y="10" width="44" height="30" rx="4" fill="#FCF5E9" stroke="#8C6A4A" strokeWidth="2" />
                  <rect x="16" y="14" width="36" height="22" rx="2" fill="#E6EFE0" />
                  <line x1="20" y1="21" x2="38" y2="21" stroke="#6E8E63" strokeWidth="1.8" strokeLinecap="round" />
                  <line x1="20" y1="28" x2="44" y2="28" stroke="#A6BFA0" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M4 40 L64 40 L59 47 L9 47 Z" fill="#EDE0CC" stroke="#8C6A4A" strokeWidth="1.8" strokeLinejoin="round" />
                </g>
              )}
              {guide.slug === 'books-film' && (
                <g transform="translate(10, 106)">
                  <rect x="10" y="34" width="48" height="12" rx="3" fill="#2A5833" stroke="#183A1F" strokeWidth="1.6" />
                  <rect x="14" y="37" width="40" height="6" rx="1.5" fill="#FAF2E4" />
                  <rect x="16" y="21" width="44" height="13" rx="3" fill="#C8935B" stroke="#8C6A4A" strokeWidth="1.6" />
                  <rect x="20" y="24" width="36" height="7" rx="1.5" fill="#FCF6EB" />
                  <path d="M38 20 C31 15 22 14 14 17 L14 4 C22 1 31 2 38 7 Z" fill="#FAF2E4" stroke="#8C6A4A" strokeWidth="1.6" />
                  <path d="M38 20 C45 15 54 14 62 17 L62 4 C54 1 45 2 38 7 Z" fill="#F5EADB" stroke="#8C6A4A" strokeWidth="1.6" />
                </g>
              )}
              <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '80px 186px', animationDelay: '0.8s' }}>
                <path d="M88 182 C52 178 24 196 10 206 C38 210 70 200 88 182 Z" fill="#5D8C48" opacity="0.82" />
              </g>
            </svg>

            {/* Peeking ambient right leaves on large screens */}
            <svg
              aria-hidden="true"
              viewBox="0 0 110 220"
              className="hidden lg:block pointer-events-none absolute -right-16 top-2 w-[108px] h-[210px] z-0"
            >
              <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '16px 86px', animationDelay: '0.4s' }}>
                <path d="M12 88 C42 60 66 26 78 6 C72 38 48 70 12 88 Z" fill="#5E8A47" opacity="0.72" />
                <path d="M18 96 C54 88 86 72 102 58 C84 82 54 96 18 96 Z" fill="#77A35D" opacity="0.68" />
                <path d="M16 112 C48 122 76 124 94 120 C72 132 42 130 16 112 Z" fill="#8FB777" opacity="0.52" />
              </g>
            </svg>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-[28px] overflow-hidden bg-gradient-to-br from-[#FCF7EF] via-[#F7EFE1] to-[#F3E7D4] border border-[#E7DCCB] shadow-[0_18px_45px_-26px_rgba(32,48,30,0.34)]">
              {/* Left Copy Column */}
              <div className="relative z-20 lg:col-span-6 p-6 sm:p-8 lg:pl-10 lg:pr-8 lg:py-9 flex flex-col justify-between gap-7">
                <div className="flex flex-col gap-4">
                  {/* Kicker Badge */}
                  <div className="inline-flex items-center gap-2 self-start pr-3.5 pl-1 py-1 rounded-full bg-white/80 border border-[#5D7B5A]/45 shadow-[0_1px_4px_rgba(27,77,38,0.08)]">
                    <span className="w-6 h-6 rounded-full bg-[#1C5229] text-white inline-flex items-center justify-center shrink-0">
                      <GuideIcon className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    <span className="font-body text-[12.5px] font-semibold text-[#1A3B22] whitespace-nowrap">
                      {guide.kicker}
                    </span>
                  </div>

                  {/* Display Headline with hand-drawn amber brush stroke */}
                  <div className="relative inline-block">
                    <h1 className="font-headline text-[34px] leading-[1.06] sm:text-[42px] lg:text-[46px] font-semibold tracking-[-0.02em] text-[#0D3217] text-balance">
                      {guide.title}
                    </h1>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 280 18"
                      className="w-[210px] sm:w-[250px] h-3.5 -mt-1 ml-1 text-[#E6B85C]"
                      fill="none"
                    >
                      <path
                        d="M4 11 C68 5 178 4 276 9"
                        stroke="currentColor"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        pathLength={1}
                        className="animate-draw-stroke"
                      />
                    </svg>
                  </div>

                  <p className="font-body text-[15.5px] sm:text-[16px] leading-[1.58] text-[#2B372D] max-w-[46ch] text-pretty">
                    {guide.description}
                  </p>
                </div>

                {/* 3-Column Metadata Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 pt-2 sm:divide-x sm:divide-[#DFD3C1]">
                  <div className="flex items-start gap-2.5 sm:pr-4">
                    <Clock className="w-4.5 h-4.5 text-[#1A4223] shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-body text-[12px] text-[#556156]">Typical duration</span>
                      <span className="font-body text-[13.5px] font-semibold text-[#152819] tabular-nums">
                        {guide.typicalDuration}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 sm:px-4">
                    <Wallet className="w-4.5 h-4.5 text-[#1A4223] shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-body text-[12px] text-[#556156]">What to expect</span>
                      <span className="font-body text-[13.5px] font-semibold text-[#152819] leading-snug tabular-nums">
                        {formatBudget}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 sm:pl-4">
                    <Users className="w-4.5 h-4.5 text-[#1A4223] shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-body text-[12px] text-[#556156]">Popular hours</span>
                      <span className="font-body text-[13.5px] font-semibold text-[#152819] tabular-nums">
                        {guide.bestHours}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Courtyard Photo with Organic Sweeping Arc Mask */}
              <div className="relative lg:col-span-6 min-h-[260px] sm:min-h-[320px] lg:min-h-[340px] overflow-hidden bg-[#E7E1D3]">
                <SafeImage
                  src={guide.imageUrl}
                  alt={aiIllustrationAlt(`guide scene for ${guide.title}`)}
                  width={1000}
                  height={720}
                  eager
                  fallbackLabel={guide.title}
                  wrapperClassName="relative w-full h-full overflow-hidden bg-[#F1E8D9]"
                  skeletonClassName="bg-[#EFE6D6] animate-pulse motion-reduce:animate-none"
                  className="w-full h-full object-cover object-center animate-photo-breathe"
                />
                {/* Sweeping left cream curve overlapping photo on desktop */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 140 420"
                  preserveAspectRatio="none"
                  className="hidden lg:block pointer-events-none absolute inset-y-0 -left-px h-full w-[112px] z-10"
                >
                  <path
                    d="M0 0 L92 0 C22 115 20 290 132 420 L0 420 Z"
                    fill="#F6EDE0"
                  />
                  <path
                    d="M92 0 C22 115 20 290 132 420"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity="0.65"
                    strokeWidth="3"
                  />
                </svg>
                {/* Soft top cream fade on mobile */}
                <div
                  aria-hidden="true"
                  className="lg:hidden pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#F5ECDE] to-transparent"
                />
              </div>
            </div>
          </motion.section>
        </AnimatePresence>

        {/* Neighbors Section */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="inline-flex items-center gap-2 font-body text-[14px] font-semibold text-[#174122]">
                <Users className="w-4 h-4 text-[#1E5B2D]" strokeWidth={2.2} aria-hidden="true" />
                <span>Neighbors into {guide.label.toLowerCase()}</span>
              </p>
              <h2 className="font-headline text-[24px] sm:text-[28px] leading-tight font-semibold text-[#0E2414] tabular-nums">
                {matchingNeighbors.length}{' '}
                {matchingNeighbors.length === 1 ? 'neighbor free to meet' : 'neighbors free to meet'}
              </h2>
            </div>
            <Link
              to={`/browse?topic=${encodeURIComponent(guide.topic)}`}
              className="group min-h-[40px] inline-flex items-center gap-1.5 font-label text-[14px] font-semibold text-[#16341D] hover:text-[#1D542B] transition-colors whitespace-nowrap"
            >
              <span>Open in full directory</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>

          {matchingNeighbors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {matchingNeighbors.map((person, index) => (
                <motion.div
                  key={person.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(index * 0.05, 0.25),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="h-full"
                >
                  <NeighborCard
                    person={person}
                    isFavorite={favoritePersonIds.includes(person.id)}
                    onSelectNeighbor={onSelectNeighbor}
                    onToggleFavorite={onToggleFavoritePerson}
                    onSayHello={(p) =>
                      setHelloTarget({
                        id: p.id,
                        name: p.name,
                        avatarUrl: p.avatarUrl,
                        neighborhood: p.neighborhood,
                        spot: p.defaultSpot,
                        time: p.nextTime,
                        nextTimeIso: p.nextTimeIso,
                        userId: p.userId,
                        isOwnPost: p.isOwnPost,
                      })
                    }
                  />
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="rounded-[20px] border border-[#E4E3DA] bg-white px-5 py-5 sm:px-7 sm:py-5 shadow-[0_8px_24px_-18px_rgba(23,33,25,0.22)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF5EA] border border-[#D4E6CA] flex items-center justify-center shrink-0">
                  <IdCard className="w-6 h-6 text-[#1E5C2C]" strokeWidth={1.9} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-title text-[16px] font-bold text-[#132617]">
                    No neighbor cards listed for {guide.label} yet
                  </h3>
                  <p className="font-body text-[14px] text-[#4C584E] mt-0.5">
                    Be the first to share an open slot for {guide.label.toLowerCase()} in your neighborhood.
                  </p>
                </div>
              </div>
              <Link
                to="/post"
                className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#11391C] text-white hover:bg-[#1A4E28] hover:-translate-y-0.5 shadow-[0_8px_20px_-8px_rgba(17,57,28,0.55)] font-label text-[14px] font-semibold transition-all whitespace-nowrap shrink-0"
              >
                Post your card
              </Link>
            </div>
          )}
        </section>

        {/* Open Tables (when present) */}
        {matchingTables.length > 0 && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="font-mono text-mono-sm text-light-tertiary">Public open tables</p>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Group tables &amp; favorite places
                </h2>
              </div>
              <Link
                to="/tables"
                className="group min-h-[40px] inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline underline-offset-4"
              >
                <span>Explore all tables</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {matchingTables.map((place) => (
                <OpenTableCard
                  key={place.id}
                  place={place}
                  isJoined={joinedTableIds.includes(place.id)}
                  isWaitlisted={waitlistTableIds.includes(place.id)}
                  isFavorite={favoriteTableIds.includes(place.id)}
                  onOpenPlace={(p) => navigate(`/tables/${p.id}`)}
                  onToggleJoinTable={onToggleJoinTable}
                  onToggleWaitlistTable={onToggleWaitlistTable}
                  onToggleFavoriteTable={onToggleFavoriteTable}
                />
              ))}
            </div>
          </section>
        )}

        {/* Two-Column Third Places & Etiquette Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Popular Kenyan Third Places Card */}
          <div className="lg:col-span-7 bg-white border border-[#E3E2D9] rounded-[22px] overflow-hidden shadow-[0_14px_34px_-24px_rgba(20,38,24,0.3)] flex flex-col">
            <div className="bg-gradient-to-r from-[#0F3719] via-[#174823] to-[#235F31] px-5 py-4 sm:px-6 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-[#DCEBD2] text-[#113A1D] inline-flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" strokeWidth={2.3} aria-hidden="true" />
              </span>
              <h2 className="font-title text-[16px] sm:text-[17px] font-bold text-white leading-snug">
                Popular Kenyan third places for {guide.label.toLowerCase()}
              </h2>
            </div>

            <ul className="divide-y divide-[#EDEBE4] flex-1 flex flex-col justify-center">
              {guide.favoriteSpots.map((spot) => {
                const thumb = getSpotThumbnail(spot.name, guide.imageUrl);
                return (
                  <li key={spot.name}>
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => handleSpotClick(spot.name)}
                      className="group w-full px-5 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F7F9F4] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                        <div className="w-12 h-12 rounded-full overflow-hidden border border-[#DDE2D7] bg-[#EEF1EA] shrink-0 shadow-xs">
                          <SafeImage
                            src={thumb}
                            alt={spot.name}
                            width={96}
                            height={96}
                            fallbackLabel={spot.name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-title text-[14.5px] font-bold text-[#15281A] leading-snug">
                            <span>{spot.name}</span>
                            <span className="font-body font-medium text-[#526055]">
                              {' '}
                              · {spot.area}
                            </span>
                          </p>
                          <p className="font-body text-[13.5px] text-[#4B584E] mt-0.5 truncate sm:whitespace-normal">
                            {spot.note}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className="w-4.5 h-4.5 text-[#304233] shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right: First-Meetup Etiquette Card */}
          <div className="relative overflow-hidden lg:col-span-5 bg-gradient-to-br from-[#FCF6EC] via-[#F8EEDC] to-[#F3E2C9] border border-[#E9DCC7] rounded-[22px] p-6 sm:p-7 shadow-[0_14px_34px_-24px_rgba(92,66,36,0.28)] flex flex-col gap-5">
            <div className="relative z-10 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#FBEAC6] border border-[#E9CE91] inline-flex items-center justify-center shrink-0 shadow-xs">
                <Lightbulb className="w-4.5 h-4.5 text-[#B47812]" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <h2 className="font-title text-[18px] font-bold text-[#122618]">
                First-meetup etiquette
              </h2>
            </div>

            <ul className="relative z-10 flex flex-col gap-4 pb-8 sm:pb-6 pr-6 sm:pr-10">
              {guide.etiquetteTips.map((tip, index) => (
                <li
                  key={tip}
                  className="flex items-start gap-3 font-body text-[14.5px] leading-[1.48] text-[#28332A]"
                >
                  <span className="w-7 h-7 rounded-full bg-[#12381B] text-white font-mono text-[11.5px] font-semibold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums shadow-xs">
                    0{index + 1}.
                  </span>
                  <span className="pt-0.5">{tip}</span>
                </li>
              ))}
            </ul>

            <EtiquetteCornerArt slug={guide.slug} />
          </div>
        </section>

        {/* Bottom Meet Safely Banner */}
        <MeetSafelyCard />
      </div>

      <SayHelloModal
        target={helloTarget}
        onClose={() => setHelloTarget(null)}
        onSendRequest={onSendRequest}
      />
    </main>
  );
};
