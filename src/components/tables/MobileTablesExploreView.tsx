import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Coffee,
  Globe,
  Heart,
  Landmark,
  LocateFixed,
  Map as MapIcon,
  Music,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trees,
  Waves,
  WifiOff,
  X,
} from 'lucide-react';
import { OpenTable, PlaceCategory } from '../../data/neighbors';
import { useFollowupData } from '../../hooks/useFollowupData';
import { computeTrustSummary, shouldShowAverageRating } from '../../lib/followupService';
import { formatProximityLabel } from '../../lib/geo';
import { formatKesFee } from '../../lib/i18n';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import { getHonestVenueAlt, isOsmSuggestedPlace } from '../../lib/placeInfo';
import { isTableEnded } from '../../lib/dates';
import { SafeImage } from '../SafeImage';
import { DATE_OPTIONS, DateFilterOption } from './OpenTablesFilterBar';

interface MobileTablesExploreViewProps {
  tables: OpenTable[];
  allTables: OpenTable[];
  distanceByTableId: Map<string, number | null>;
  searchQuery: string;
  selectedCity: string;
  selectedCategory: 'all' | PlaceCategory;
  selectedDate: DateFilterOption;
  joinedTableIds: string[];
  favoriteTableIds: string[];
  nearMeActive: boolean;
  hasActiveFilters?: boolean;
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
  onChangeSearchQuery: (q: string) => void;
  onChangeCity: (city: string) => void;
  onChangeCategory: (category: 'all' | PlaceCategory) => void;
  onChangeDate: (date: DateFilterOption) => void;
  onToggleNearMe?: () => void;
  onResetFilters: () => void;
  onOpenPlace: (place: OpenTable) => void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
  onOpenMap: () => void;
  onOpenHostModal: () => void;
}

interface CategoryPillDef {
  id: 'all' | PlaceCategory;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  inactiveClass: string;
  activeClass: string;
  iconClass: string;
  focusClass: string;
}

const CATEGORY_PILLS: CategoryPillDef[] = [
  {
    id: 'all',
    label: 'All',
    Icon: Globe,
    inactiveClass: 'bg-[#F3F4F6] border-[#D6D9DF] text-[#1F2937]',
    activeClass: 'bg-[#1F2937] border-[#1F2937] text-white shadow-[0_3px_10px_rgba(31,41,55,0.22)]',
    iconClass: 'text-[#4B5563]',
    focusClass: 'focus-visible:ring-[#1F2937]',
  },
  {
    id: 'Cafes & Chai',
    label: 'Cafes & Chai',
    Icon: Coffee,
    inactiveClass: 'bg-[#FDF4E7] border-[#ECCFA6] text-[#7A3F10]',
    activeClass: 'bg-[#92400E] border-[#92400E] text-white shadow-[0_3px_10px_rgba(146,64,14,0.24)]',
    iconClass: 'text-[#B45B18]',
    focusClass: 'focus-visible:ring-[#92400E]',
  },
  {
    id: 'Parks & Trails',
    label: 'Parks & Trails',
    Icon: Trees,
    inactiveClass: 'bg-[#EEF6F0] border-[#BDD9C4] text-[#1B4D26]',
    activeClass: 'bg-[#1B4D26] border-[#1B4D26] text-white shadow-[0_3px_10px_rgba(27,77,38,0.24)]',
    iconClass: 'text-[#2E7D32]',
    focusClass: 'focus-visible:ring-[#1B4D26]',
  },
  {
    id: 'Lakeside & Coast',
    label: 'Lakeside & Coast',
    Icon: Waves,
    inactiveClass: 'bg-[#EBF6FA] border-[#B4DCE8] text-[#0C5268]',
    activeClass: 'bg-[#0E647E] border-[#0E647E] text-white shadow-[0_3px_10px_rgba(14,100,126,0.24)]',
    iconClass: 'text-[#0E7490]',
    focusClass: 'focus-visible:ring-[#0E647E]',
  },
  {
    id: 'Markets & Music',
    label: 'Markets & Music',
    Icon: Music,
    inactiveClass: 'bg-[#FCF0F4] border-[#ECC2D1] text-[#831843]',
    activeClass: 'bg-[#9D174D] border-[#9D174D] text-white shadow-[0_3px_10px_rgba(157,23,77,0.22)]',
    iconClass: 'text-[#BE185D]',
    focusClass: 'focus-visible:ring-[#9D174D]',
  },
  {
    id: 'Culture & Heritage',
    label: 'Culture & Heritage',
    Icon: Landmark,
    inactiveClass: 'bg-[#FAF1EE] border-[#E7C6BA] text-[#7C2D12]',
    activeClass: 'bg-[#9A3412] border-[#9A3412] text-white shadow-[0_3px_10px_rgba(154,52,18,0.24)]',
    iconClass: 'text-[#B44625]',
    focusClass: 'focus-visible:ring-[#9A3412]',
  },
];

interface ExploreCardProps {
  place: OpenTable;
  distanceKm: number | null;
  avgRating: number | null;
  isJoined: boolean;
  isFavorite: boolean;
  compactWidth?: boolean;
  onOpenPlace: (place: OpenTable) => void;
  onToggleFavoriteTable: (tableId: string) => void;
}

const ExploreTableCard: React.FC<ExploreCardProps> = React.memo(({
  place,
  distanceKm,
  avgRating,
  isJoined,
  isFavorite,
  compactWidth = false,
  onOpenPlace,
  onToggleFavoriteTable,
}) => {
  const { locale } = usePreferences();
  const isSuggested = isOsmSuggestedPlace(place);
  const isEnded = !isSuggested && isTableEnded(place);

  const badgeLabel = isJoined
    ? 'Joined'
    : isEnded
      ? 'Ended'
      : place.entryFeeKes === 0
        ? 'Free entry'
        : place.goingNum >= 4
          ? 'Popular'
          : !isSuggested
            ? 'Open spot'
            : null;

  const feeText =
    typeof place.entryFeeKes === 'number'
      ? place.entryFeeKes === 0
        ? 'Free entry'
        : formatKesFee(place.entryFeeKes, locale)
      : place.priceTier || place.area;

  const secondaryMeta =
    distanceKm !== null && Number.isFinite(distanceKm)
      ? formatProximityLabel(distanceKm)
      : place.goingNum > 0
        ? `${place.goingNum} going`
        : place.area;

  return (
    <article
      className={`flex flex-col gap-2.5 text-left ${
        compactWidth
          ? 'w-[44%] sm:w-[30%] max-w-[230px] shrink-0 snap-start'
          : 'w-full min-w-0'
      }`}
    >
      <div className="relative aspect-[1/0.95] w-full rounded-[18px] overflow-hidden bg-[#F2F2F0]">
        <button
          type="button"
          data-no-glass="true"
          onClick={() => onOpenPlace(place)}
          className="block w-full h-full rounded-[18px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B4D26]"
        >
          <SafeImage
            src={place.imageUrl}
            alt={getHonestVenueAlt(place)}
            width={480}
            height={456}
            fallbackLabel={place.placeName}
            className="w-full h-full object-cover"
          />
        </button>

        {badgeLabel && (
          <span className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-56px)] truncate px-2.5 py-1 rounded-full bg-white/95 text-[#222222] font-title text-[11px] leading-[14px] font-semibold shadow-[0_2px_8px_rgba(0,0,0,0.12)]">
            {badgeLabel}
          </span>
        )}

        <button
          type="button"
          data-no-glass="true"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Remove ${place.placeName} from saved` : `Save ${place.placeName}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavoriteTable(place.id);
          }}
          className="absolute top-1.5 right-1.5 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-white/95 focus-visible:ring-offset-1 focus-visible:ring-offset-black/45"
        >
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              isFavorite ? 'bg-white/95' : 'bg-black/30'
            }`}
          >
            <Heart
              className={`w-[18px] h-[18px] stroke-[2] ${
                isFavorite
                  ? 'text-[#E11D48] fill-[#E11D48]'
                  : 'text-white fill-transparent'
              }`}
              aria-hidden="true"
            />
          </span>
        </button>
      </div>

      <button
        type="button"
        data-no-glass="true"
        onClick={() => onOpenPlace(place)}
        className="text-left flex flex-col gap-0.5 min-w-0 rounded-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4D26]"
      >
        <h3 className="font-title text-[14px] leading-[19px] font-semibold tracking-[-0.01em] text-[#222222] truncate">
          {place.placeName || place.title}
        </h3>
        <p className="font-body text-[12.5px] leading-[17px] text-[#717171] truncate tabular-nums flex items-center gap-1">
          <span className="truncate">{feeText}</span>
          <span aria-hidden="true">·</span>
          {avgRating !== null ? (
            <span className="inline-flex items-center gap-0.5 shrink-0">
              <Star className="w-3 h-3 fill-[#717171] text-[#717171]" aria-hidden="true" />
              <span>{avgRating.toFixed(1)}</span>
            </span>
          ) : (
            <span className="truncate">{secondaryMeta}</span>
          )}
        </p>
      </button>
    </article>
  );
});
ExploreTableCard.displayName = 'ExploreTableCard';

interface CityCarouselProps {
  children: React.ReactNode;
}

const CityCarousel: React.FC<CityCarouselProps> = ({ children }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const el = scrollRef.current;
    if (!el) return;
    const deltaX = e.clientX - dragRef.current.startX;
    if (Math.abs(deltaX) > 6) {
      dragRef.current.moved = true;
    }
    el.scrollLeft = dragRef.current.startScrollLeft - deltaX;
  };

  const handlePointerEnd = () => {
    dragRef.current.active = false;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.shiftKey) return;
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
      el.scrollLeft += e.deltaY;
    }
  };

  return (
    <div
      ref={scrollRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClickCapture={handleClickCapture}
      onWheel={handleWheel}
      className="w-full min-w-0 pl-5 scroll-pl-5 pb-1 flex flex-nowrap gap-3 overflow-x-auto [touch-action:pan-x_pan-y_pinch-zoom] snap-x snap-proximity [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [-webkit-overflow-scrolling:touch]"
    >
      {children}
      <div className="w-2 shrink-0" aria-hidden="true" />
    </div>
  );
};

function getSectionHeading(city: string, index: number): string {
  if (index === 0) return `Explore ${city}`;
  if (index % 3 === 1) return `Tables in ${city}`;
  if (index % 3 === 2) return `Popular spots in ${city}`;
  return `Meet up in ${city}`;
}

export const MobileTablesExploreView: React.FC<MobileTablesExploreViewProps> = ({
  tables,
  allTables,
  distanceByTableId,
  searchQuery,
  selectedCity,
  selectedCategory,
  selectedDate,
  joinedTableIds,
  favoriteTableIds,
  nearMeActive,
  hasActiveFilters,
  syncIssue = false,
  syncLoading = false,
  onRetrySync,
  onChangeSearchQuery,
  onChangeCity,
  onChangeCategory,
  onChangeDate,
  onToggleNearMe,
  onResetFilters,
  onOpenPlace,
  onToggleFavoriteTable,
  onOpenMap,
  onOpenHostModal,
}) => {
  const [searchSheetOpen, setSearchSheetOpen] = useState(false);
  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const pillsScrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const handlePillsPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = pillsScrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePillsPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = pillsScrollRef.current;
    if (!el) return;
    const deltaX = e.clientX - dragStateRef.current.startX;
    if (Math.abs(deltaX) > 4) {
      dragStateRef.current.moved = true;
    }
    el.scrollLeft = dragStateRef.current.startScrollLeft - deltaX;
  };

  const handlePillsPointerEnd = () => {
    dragStateRef.current.active = false;
  };

  const handlePillsWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.shiftKey) return;
    const el = pillsScrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
      el.scrollLeft += e.deltaY;
    }
  };

  const { followups, reviews } = useFollowupData();
  const avgRatingByTableId = useMemo(() => {
    const map = new Map<string, number>();
    for (const table of tables) {
      const summary = computeTrustSummary('table', table.id, reviews, followups);
      if (shouldShowAverageRating(summary) && summary.avgRating !== null) {
        map.set(table.id, summary.avgRating);
      }
    }
    return map;
  }, [tables, reviews, followups]);

  const joinedTableSet = useMemo(() => new Set(joinedTableIds), [joinedTableIds]);
  const favoriteTableSet = useMemo(() => new Set(favoriteTableIds), [favoriteTableIds]);

  const cityCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const table of allTables) {
      map.set(table.city, (map.get(table.city) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [allTables]);

  const groupedByCity = useMemo(() => {
    const map = new Map<string, OpenTable[]>();
    for (const table of tables) {
      const existing = map.get(table.city);
      if (existing) existing.push(table);
      else map.set(table.city, [table]);
    }
    return Array.from(map.entries())
      .map(([city, items]) => ({ city, items }))
      .sort((a, b) => b.items.length - a.items.length);
  }, [tables]);

  const isFilteredGridMode =
    selectedCity !== 'all' ||
    searchQuery.trim().length > 0 ||
    selectedDate !== 'all';

  const effectiveHasFilters =
    hasActiveFilters ??
    (selectedCity !== 'all' ||
      selectedCategory !== 'all' ||
      selectedDate !== 'all' ||
      searchQuery.trim().length > 0 ||
      nearMeActive);

  const searchSummary = useMemo(() => {
    const parts: string[] = [];
    if (searchQuery.trim()) parts.push(searchQuery.trim());
    if (selectedCity !== 'all') parts.push(selectedCity);
    if (selectedDate !== 'all') {
      const dateObj = DATE_OPTIONS.find((d) => d.id === selectedDate);
      if (dateObj) parts.push(dateObj.label);
    }
    return parts.join(' · ');
  }, [searchQuery, selectedCity, selectedDate]);

  const openSearchSheet = () => {
    setDraftQuery(searchQuery);
    setSearchSheetOpen(true);
  };

  const applySearchSheet = (e?: React.FormEvent) => {
    e?.preventDefault();
    onChangeSearchQuery(draftQuery.trim());
    setSearchSheetOpen(false);
  };

  return (
    <div className="min-h-dvh w-full min-w-0 max-w-full bg-[#FFFFFF] flex flex-col">
      {/* Top Floating Search Pill + Category Chips */}
      <header className="sticky top-0 z-30 w-full min-w-0 bg-white border-b border-black/[0.06] pt-[max(14px,env(safe-area-inset-top))] pb-3">
        <div className="relative flex items-center px-5">
          <button
            type="button"
            data-no-glass="true"
            onClick={openSearchSheet}
            aria-label="Search open tables and places"
            className="w-full h-[52px] rounded-full bg-white border border-black/[0.07] shadow-[0_6px_18px_rgba(0,0,0,0.08)] px-5 flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] transition-transform"
          >
            <Search className="w-[18px] h-[18px] text-[#222222] shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span className="font-title text-[15px] leading-[20px] font-semibold text-[#222222] truncate max-w-[75%]">
              {searchSummary || 'Start your search'}
            </span>
          </button>

          {searchSummary && (
            <button
              type="button"
              data-no-glass="true"
              onClick={onResetFilters}
              aria-label="Clear search filters"
              className="absolute right-7 w-9 h-9 rounded-full bg-[#F2F2F0] text-[#222222] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category Pills Row */}
        <div
          ref={pillsScrollRef}
          role="tablist"
          aria-label="Table categories"
          onPointerDown={handlePillsPointerDown}
          onPointerMove={handlePillsPointerMove}
          onPointerUp={handlePillsPointerEnd}
          onPointerLeave={handlePillsPointerEnd}
          onPointerCancel={handlePillsPointerEnd}
          onWheel={handlePillsWheel}
          className="mt-3.5 w-full min-w-0 pl-5 scroll-pl-5 py-0.5 flex flex-nowrap items-center gap-2.5 overflow-x-auto [touch-action:pan-x_pan-y_pinch-zoom] select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [-webkit-overflow-scrolling:touch]"
        >
          {CATEGORY_PILLS.map(({ id, label, Icon, inactiveClass, activeClass, iconClass, focusClass }) => {
            const active = selectedCategory === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-no-glass="true"
                onClick={() => {
                  if (dragStateRef.current.moved) {
                    dragStateRef.current.moved = false;
                    return;
                  }
                  onChangeCategory(id);
                }}
                className={`min-h-[40px] px-3.5 rounded-full border inline-flex items-center gap-2 whitespace-nowrap shrink-0 text-[13px] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${focusClass} ${
                  active
                    ? `${activeClass} font-semibold`
                    : `${inactiveClass} font-medium shadow-[0_1px_3px_rgba(0,0,0,0.04)]`
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-white' : iconClass}`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
          <div className="w-2.5 shrink-0" aria-hidden="true" />
        </div>
      </header>

      {/* Main Scrollable Discovery Feed */}
      <div className="flex-1 w-full min-w-0 pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] flex flex-col gap-8">
        {tables.length === 0 ? (
          syncLoading && allTables.length === 0 ? (
            <section className="px-5 py-14 flex flex-col items-center text-center gap-3">
              <RefreshCw className="w-8 h-8 text-[#1B4D26] animate-spin" aria-hidden="true" />
              <h2 className="font-title text-[18px] font-semibold text-[#222222]">
                Loading open tables…
              </h2>
              <p className="font-body text-[14px] text-[#717171] max-w-xs">
                Checking public meetups and cafes across Kenya.
              </p>
            </section>
          ) : syncIssue && allTables.length === 0 ? (
            <section className="px-5 py-14 flex flex-col items-center text-center gap-3">
              <WifiOff className="w-9 h-9 text-[#8B4513]" aria-hidden="true" />
              <h2 className="font-title text-[18px] font-semibold text-[#222222]">
                Having trouble loading tables
              </h2>
              <p className="font-body text-[14px] text-[#717171] max-w-xs">
                {effectiveHasFilters
                  ? "We couldn't reach ThirdPlace right now. Retry loading tables, or clear your filters."
                  : "We couldn't reach ThirdPlace right now. Check your connection and retry."}
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
                {onRetrySync && (
                  <button
                    type="button"
                    onClick={onRetrySync}
                    className="min-h-[44px] px-5 rounded-full bg-[#1B4D26] text-white font-title text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                {effectiveHasFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="min-h-[44px] px-5 rounded-full border border-[#D4D4D0] bg-white text-[#222222] font-title text-[14px] font-semibold cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </section>
          ) : !effectiveHasFilters && allTables.length === 0 ? (
            <section className="px-5 py-14 flex flex-col items-center text-center gap-3">
              <Coffee className="w-9 h-9 text-[#1B4D26]" aria-hidden="true" />
              <h2 className="font-title text-[18px] font-semibold text-[#222222]">
                No open tables yet
              </h2>
              <p className="font-body text-[14px] text-[#717171] max-w-xs">
                No public meetups are listed right now. Host the first table at a local cafe or park.
              </p>
              <button
                type="button"
                onClick={onOpenHostModal}
                className="mt-2 min-h-[44px] px-5 rounded-full bg-[#1B4D26] text-white font-title text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Host a table</span>
              </button>
            </section>
          ) : (
            <section className="px-5 py-14 flex flex-col items-center text-center gap-3">
              <Search className="w-9 h-9 text-[#A8A8A4]" aria-hidden="true" />
              <h2 className="font-title text-[18px] font-semibold text-[#222222]">
                No matching tables found
              </h2>
              <p className="font-body text-[14px] text-[#717171] max-w-xs">
                Try clearing your filters or pick another category to see open tables across Kenya.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-2 min-h-[44px] px-5 rounded-full bg-[#222222] text-white font-title text-[14px] font-semibold cursor-pointer"
              >
                Clear filters
              </button>
            </section>
          )
        ) : isFilteredGridMode ? (
          <section className="px-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={onResetFilters}
                  aria-label="Back to all cities"
                  className="w-9 h-9 -ml-1.5 rounded-full bg-[#F2F2F0] flex items-center justify-center text-[#222222] shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <h2 className="font-title text-[19px] font-semibold text-[#222222] truncate">
                  {selectedCity !== 'all' ? `Tables in ${selectedCity}` : 'Search results'}
                </h2>
              </div>
              <span className="font-body text-[13px] text-[#717171] tabular-nums shrink-0">
                {tables.length} {tables.length === 1 ? 'spot' : 'spots'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3.5 gap-y-6">
              {tables.map((place) => (
                <ExploreTableCard
                  key={place.id}
                  place={place}
                  distanceKm={distanceByTableId.get(place.id) ?? null}
                  avgRating={avgRatingByTableId.get(place.id) ?? null}
                  isJoined={joinedTableSet.has(place.id)}
                  isFavorite={favoriteTableSet.has(place.id)}
                  onOpenPlace={onOpenPlace}
                  onToggleFavoriteTable={onToggleFavoriteTable}
                />
              ))}
            </div>
          </section>
        ) : (
          groupedByCity.map(({ city, items }, index) => (
            <section
              key={city}
              aria-label={`Tables in ${city}`}
              className="w-full min-w-0 flex flex-col gap-3.5 [content-visibility:auto] [contain-intrinsic-size:auto_290px]"
            >
              <div className="px-5 flex items-center justify-between gap-3">
                <h2 className="font-title text-[19px] leading-[24px] font-semibold tracking-[-0.015em] text-[#222222] truncate">
                  {getSectionHeading(city, index)}
                </h2>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => onChangeCity(city)}
                  aria-label={`See all tables in ${city}`}
                  className="w-8 h-8 rounded-full bg-[#F2F2F0] text-[#222222] flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4D26]"
                >
                  <ArrowRight className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>

              <CityCarousel>
                {items.map((place) => (
                  <ExploreTableCard
                    key={place.id}
                    place={place}
                    compactWidth
                    distanceKm={distanceByTableId.get(place.id) ?? null}
                    avgRating={avgRatingByTableId.get(place.id) ?? null}
                    isJoined={joinedTableSet.has(place.id)}
                    isFavorite={favoriteTableSet.has(place.id)}
                    onOpenPlace={onOpenPlace}
                    onToggleFavoriteTable={onToggleFavoriteTable}
                  />
                ))}
              </CityCarousel>
            </section>
          ))
        )}

        {/* Quiet Quick Actions Row at Bottom of Feed */}
        <div className="px-5 pt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenMap}
            className="min-h-[44px] px-5 rounded-full bg-[#222222] text-white inline-flex items-center gap-2 font-title text-[14px] font-semibold shadow-sm cursor-pointer active:scale-[0.98] transition-transform"
          >
            <MapIcon className="w-4 h-4" aria-hidden="true" />
            <span>Map</span>
          </button>
          <button
            type="button"
            onClick={onOpenHostModal}
            className="min-h-[44px] px-5 rounded-full border border-[#D4D4D0] bg-white text-[#222222] inline-flex items-center gap-2 font-title text-[14px] font-semibold cursor-pointer active:scale-[0.98] transition-transform"
          >
            <Plus className="w-4 h-4 text-[#1B4D26]" aria-hidden="true" />
            <span>Host a table</span>
          </button>
        </div>
      </div>

      {/* Search & Filters Bottom Sheet */}
      {searchSheetOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/45 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Search and filter open tables"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchSheetOpen(false);
          }}
        >
          <form
            onSubmit={applySearchSheet}
            className="w-full max-h-[88vh] bg-white rounded-t-[28px] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-black/[0.08] flex items-center justify-between">
              <h2 className="font-title text-[17px] font-semibold text-[#222222]">
                Search tables
              </h2>
              <button
                type="button"
                onClick={() => setSearchSheetOpen(false)}
                aria-label="Close search"
                className="w-9 h-9 rounded-full bg-[#F2F2F0] flex items-center justify-center text-[#222222] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-5">
              <label className="relative block">
                <Search
                  className="w-4 h-4 text-[#717171] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={draftQuery}
                  onChange={(e) => setDraftQuery(e.target.value)}
                  placeholder="City, cafe, park, or table name"
                  autoFocus
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#C6C6C2] bg-white font-body text-[16px] text-[#222222] focus:border-[#222222] focus:outline-none"
                />
              </label>

              {onToggleNearMe && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleNearMe();
                    setSearchSheetOpen(false);
                  }}
                  className={`min-h-[46px] px-4 rounded-xl border inline-flex items-center justify-center gap-2 font-title text-[14px] font-semibold cursor-pointer ${
                    nearMeActive
                      ? 'bg-[#E8F5EC] border-[#1B4D26]/30 text-[#1B4D26]'
                      : 'bg-white border-[#D4D4D0] text-[#222222]'
                  }`}
                >
                  <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  <span>{nearMeActive ? 'Showing tables near you' : 'Find tables near me'}</span>
                </button>
              )}

              <div className="flex flex-col gap-2">
                <span className="font-title text-[14px] font-semibold text-[#222222]">When</span>
                <div className="flex flex-wrap gap-2">
                  {DATE_OPTIONS.map((opt) => {
                    const active = selectedDate === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeDate(opt.id)}
                        className={`min-h-[40px] px-3.5 rounded-full border font-body text-[14px] cursor-pointer ${
                          active
                            ? 'bg-[#222222] border-[#222222] text-white'
                            : 'bg-white border-[#D4D4D0] text-[#222222]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-title text-[14px] font-semibold text-[#222222]">City</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeCity('all')}
                    className={`min-h-[38px] px-3.5 rounded-full border font-body text-[13px] cursor-pointer ${
                      selectedCity === 'all'
                        ? 'bg-[#222222] border-[#222222] text-white'
                        : 'bg-white border-[#D4D4D0] text-[#222222]'
                    }`}
                  >
                    All cities
                  </button>
                  {cityCounts.map(([city]) => {
                    const active = selectedCity === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => onChangeCity(city)}
                        className={`min-h-[38px] px-3.5 rounded-full border font-body text-[13px] cursor-pointer ${
                          active
                            ? 'bg-[#222222] border-[#222222] text-white'
                            : 'bg-white border-[#D4D4D0] text-[#222222]'
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <footer className="px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] border-t border-black/[0.08] flex items-center justify-between gap-3 bg-white">
              <button
                type="button"
                onClick={() => {
                  setDraftQuery('');
                  onResetFilters();
                  setSearchSheetOpen(false);
                }}
                className="min-h-[44px] px-2 font-title text-[15px] font-semibold text-[#222222] underline underline-offset-2 cursor-pointer"
              >
                Clear all
              </button>
              <button
                type="submit"
                className="min-h-[48px] px-7 rounded-xl bg-[#222222] text-white font-title text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Search</span>
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
};
