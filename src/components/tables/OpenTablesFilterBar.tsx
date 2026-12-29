import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Layers, LocateFixed, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { PlaceCategory } from '../../data/neighbors';
import type { GeolocationStatus } from '../../hooks/useGeolocation';
import { KENYA_AREA_CENTERS, RADIUS_OPTIONS } from '../../lib/geo';
import type { KidsFilterOption, TierFilterOption } from '../../lib/placeInfo';
import type { VenueSizeTier } from '../../lib/venueHierarchy';

export type DateFilterOption = 'all' | 'today' | 'weekend' | 'week';

export const CITIES = [
  'all',
  'Nairobi',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Eldoret',
  'Diani',
  'Kilifi',
  'Watamu',
  'Malindi',
  'Lamu',
  'Naivasha',
  'Narok',
  'Kajiado',
  'Nyeri',
  'Nanyuki',
  'Nyahururu',
  'Kericho',
  'Baringo',
  'Iten',
  'Samburu',
  'Machakos',
  'Kiambu',
  'Thika',
  'Kakamega',
  'Kitale',
  'Kisii',
  'Homa Bay',
  'Migori',
  'Siaya',
  'Bungoma',
  'Voi',
  'Meru',
  'Embu',
  'Isiolo',
  'Marsabit',
  'Lodwar',
  'Garissa',
  'Kitui',
  'Makueni',
  'Mandera',
  'Tana River',
] as const;

export const DATE_OPTIONS: Array<{ id: DateFilterOption; label: string }> = [
  { id: 'all', label: 'Any day' },
  { id: 'today', label: 'Today' },
  { id: 'weekend', label: 'Weekend' },
  { id: 'week', label: '7 days' },
];

export const PLACE_CATEGORIES: Array<{ id: 'all' | PlaceCategory; label: string }> = [
  { id: 'all', label: 'All places' },
  { id: 'Cafes & Chai', label: 'Cafes & Chai' },
  { id: 'Parks & Trails', label: 'Parks & Trails' },
  { id: 'Markets & Music', label: 'Markets & Music' },
  { id: 'Lakeside & Coast', label: 'Lakeside & Coast' },
  { id: 'Culture & Heritage', label: 'Culture & Heritage' },
];

const SHORT_CATEGORY_LABELS: Record<'all' | PlaceCategory, string> = {
  all: 'All',
  'Cafes & Chai': 'Cafes & Chai',
  'Parks & Trails': 'Parks',
  'Markets & Music': 'Markets',
  'Lakeside & Coast': 'Coast & Lake',
  'Culture & Heritage': 'Culture',
};

export const KIDS_FILTER_OPTIONS: Array<{ id: KidsFilterOption; label: string }> = [
  { id: 'all', label: 'All vibes' },
  { id: 'kids-yes', label: 'Meetups' },
  { id: 'family-friendly', label: 'Friendly & couples' },
  { id: 'clear-rules', label: 'Clear rules' },
];

export const TIER_FILTER_OPTIONS: Array<{ id: TierFilterOption; label: string }> = [
  { id: 'all', label: 'Any budget' },
  { id: 'Cheap', label: 'Budget' },
  { id: 'Common', label: 'Mid-range' },
  { id: 'High-end', label: 'Upscale' },
];

export const SIZE_FILTER_OPTIONS: Array<{ id: 'all' | VenueSizeTier; label: string }> = [
  { id: 'all', label: 'All sizes' },
  { id: 'small', label: 'Small (2 to 15)' },
  { id: 'medium', label: 'Medium (16 to 49)' },
  { id: 'large', label: 'Large (50+)' },
];

export interface FilterBarCounts {
  kids: Record<KidsFilterOption, number>;
  tier: Record<TierFilterOption, number>;
  officialContact: number;
}

interface OpenTablesFilterBarProps {
  searchQuery: string;
  selectedCity: string;
  selectedDate: DateFilterOption;
  selectedCategory: 'all' | PlaceCategory;
  selectedKids: KidsFilterOption;
  selectedTier: TierFilterOption;
  selectedSize?: 'all' | VenueSizeTier;
  groupByLocation?: boolean;
  onlyOfficialContact: boolean;
  filterCounts?: FilterBarCounts;
  onChangeSearch: (q: string) => void;
  onSubmitSearch?: () => void;
  nearMeActive?: boolean;
  geoStatus?: GeolocationStatus;
  radiusKm?: number | null;
  preferredArea?: string | null;
  onToggleNearMe?: () => void;
  onChangeRadius?: (radiusKm: number | null) => void;
  onChangePreferredArea?: (area: string | null) => void;
  onChangeCity: (city: string) => void;
  onChangeDate: (date: DateFilterOption) => void;
  onChangeCategory: (category: 'all' | PlaceCategory) => void;
  onChangeKids: (kids: KidsFilterOption) => void;
  onChangeTier: (tier: TierFilterOption) => void;
  onChangeSize?: (size: 'all' | VenueSizeTier) => void;
  onToggleGroupByLocation?: () => void;
  onToggleOfficialContact: () => void;
}

export const OpenTablesFilterBar: React.FC<OpenTablesFilterBarProps> = ({
  searchQuery,
  selectedCity,
  selectedDate,
  selectedCategory,
  selectedKids,
  selectedTier,
  selectedSize = 'all',
  groupByLocation = false,
  onlyOfficialContact,
  filterCounts,
  onChangeSearch,
  onSubmitSearch,
  nearMeActive = false,
  geoStatus = 'idle',
  radiusKm = null,
  preferredArea = null,
  onToggleNearMe,
  onChangeRadius,
  onChangePreferredArea,
  onChangeCity,
  onChangeDate,
  onChangeCategory,
  onChangeKids,
  onChangeTier,
  onChangeSize,
  onToggleGroupByLocation,
  onToggleOfficialContact,
}) => {
  const t = useT();
  const isKidsActive = selectedKids !== 'all';
  const isTierActive = selectedTier !== 'all';
  const isSizeActive = selectedSize !== 'all';
  const isAreaActive = Boolean(preferredArea) && geoStatus !== 'granted';
  const extraActiveCount =
    (isKidsActive ? 1 : 0) +
    (isTierActive ? 1 : 0) +
    (isSizeActive ? 1 : 0) +
    (onlyOfficialContact ? 1 : 0) +
    (isAreaActive ? 1 : 0);
  const [showMoreFilters, setShowMoreFilters] = useState(extraActiveCount > 0);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!categoryMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(event.target as Node)) {
        setCategoryMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [categoryMenuOpen]);

  return (
    <div className="bg-light-surface-container-low border border-light-outline-variant/80 rounded-2xl p-3 md:p-4 flex flex-col gap-2.5 md:gap-3">
      {/* Row 1: Search + All categories dropdown, City & Day */}
      <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-2.5">
        <div className="w-full md:flex-1 md:min-w-[220px]">
          <label className="flex flex-col w-full">
            <span className="sr-only font-label text-label-md">Search places or activities</span>
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-light-outline absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && onSubmitSearch) {
                    e.preventDefault();
                    onSubmitSearch();
                  }
                }}
                placeholder={t('tables.searchPlaceholder')}
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-[14px] leading-[20px] transition-colors duration-state-change"
              />
            </div>
          </label>
        </div>

        <div className="flex items-center gap-2 md:shrink-0">
          {/* Category "All" dropdown containing every place type */}
          <div ref={categoryMenuRef} className="relative shrink-0">
            <button
              type="button"
              data-no-glass="true"
              aria-haspopup="listbox"
              aria-expanded={categoryMenuOpen}
              aria-label={`Place type: ${SHORT_CATEGORY_LABELS[selectedCategory]}`}
              onClick={() => setCategoryMenuOpen((prev) => !prev)}
              className="h-10 md:h-11 inline-flex items-center justify-center gap-1 px-3.5 rounded-full bg-[#1B4D26] text-white border border-[#1B4D26] hover:bg-[#256433] transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-[13px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4D26]"
            >
              <span className="max-w-[116px] truncate">
                {SHORT_CATEGORY_LABELS[selectedCategory]}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  categoryMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {categoryMenuOpen && (
              <div
                role="listbox"
                aria-label="Filter by place type"
                className="absolute left-0 top-[calc(100%+6px)] z-30 min-w-[200px] rounded-2xl bg-white border border-light-outline-variant/80 shadow-[0_12px_28px_rgba(23,33,25,0.14)] p-1.5 flex flex-col gap-0.5"
              >
                {PLACE_CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="option"
                      data-no-glass="true"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChangeCategory(cat.id);
                        setCategoryMenuOpen(false);
                      }}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer font-label text-[13.5px] ${
                        isSelected
                          ? 'bg-[#E8F5EC] text-[#1B4D26] font-semibold'
                          : 'text-light-on-surface hover:bg-light-surface-container'
                      }`}
                    >
                      <span className="truncate">{cat.label}</span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[#1B4D26] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 md:w-[155px] md:flex-initial">
            <label className="sr-only" htmlFor="city-select">
              City
            </label>
            <select
              id="city-select"
              value={selectedCity}
              onChange={(e) => onChangeCity(e.target.value)}
              className="w-full h-10 md:h-11 px-3 rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-[13.5px] md:text-[14px] truncate transition-colors duration-state-change cursor-pointer"
            >
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city === 'all' ? t('tables.allCities') : city}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 flex-1 max-w-[116px] md:w-[130px] md:max-w-none md:flex-initial">
            <label className="sr-only" htmlFor="date-select">
              Date
            </label>
            <select
              id="date-select"
              value={selectedDate}
              onChange={(e) => onChangeDate(e.target.value as DateFilterOption)}
              className="w-full h-10 md:h-11 px-3 rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-[13.5px] md:text-[14px] truncate transition-colors duration-state-change cursor-pointer"
            >
              {DATE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Row 3: Quick location controls + compact Filters toggle on mobile */}
      <div className="pt-2.5 border-t border-light-outline-variant/50 flex flex-wrap items-center gap-2">
        {onToggleNearMe && (
          <button
            type="button"
            data-no-glass="true"
            aria-pressed={nearMeActive}
            onClick={onToggleNearMe}
            className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-[13px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-primary ${
              nearMeActive
                ? 'bg-[#1B4D26] text-white border-[#1B4D26]'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant/90 hover:bg-light-surface-container'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {geoStatus === 'loading'
                ? t('browse.locating')
                : nearMeActive
                  ? t('browse.nearMeOn')
                  : t('browse.nearMe')}
            </span>
          </button>
        )}

        {onChangeRadius && (
          <div className="min-w-0 flex-1 max-w-[140px] md:flex-initial">
            <label className="sr-only" htmlFor="tables-radius-select">
              Distance radius
            </label>
            <select
              id="tables-radius-select"
              aria-label="Distance radius"
              value={radiusKm === null ? 'any' : String(radiusKm)}
              onChange={(e) => {
                const val = e.target.value;
                onChangeRadius(val === 'any' ? null : Number(val));
              }}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-full border bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/90 hover:bg-light-surface-container focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-label text-[13px] font-medium cursor-pointer truncate"
            >
              {RADIUS_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value === null ? 'any' : String(opt.value)}>
                  {opt.value === null ? 'Any km' : `≤ ${opt.value} km`}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          data-no-glass="true"
          aria-expanded={showMoreFilters}
          onClick={() => setShowMoreFilters((prev) => !prev)}
          className={`md:hidden ml-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-[13px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-primary ${
            showMoreFilters || extraActiveCount > 0
              ? 'bg-[#1B4D26]/10 text-[#1B4D26] border-[#1B4D26]/40'
              : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant/90 hover:bg-light-surface-container'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Filters{extraActiveCount > 0 ? ` (${extraActiveCount})` : ''}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${showMoreFilters ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {/* Secondary filters: compact 2-col drawer on mobile, inline on desktop */}
        <div
          className={`${
            showMoreFilters ? 'grid' : 'hidden'
          } md:flex w-full md:w-auto grid-cols-2 md:flex-wrap items-center gap-2 pt-1 md:pt-0`}
        >
          <div className="min-w-0">
            <label className="sr-only" htmlFor="kids-filter-select">
              Meetups, friendly and couples environment
            </label>
            <select
              id="kids-filter-select"
              value={selectedKids}
              onChange={(e) => onChangeKids(e.target.value as KidsFilterOption)}
              className={`w-full min-h-[38px] px-3 py-1.5 rounded-full border focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-label text-[13px] font-medium transition-colors duration-state-change cursor-pointer truncate ${
                isKidsActive
                  ? 'bg-[#1B4D26]/10 text-[#1B4D26] border-[#1B4D26]'
                  : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/90 hover:bg-light-surface-container'
              }`}
            >
              {KIDS_FILTER_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-light-surface-container-lowest text-light-on-surface font-normal"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="sr-only" htmlFor="tier-filter-select">
              Budget tier
            </label>
            <select
              id="tier-filter-select"
              value={selectedTier}
              onChange={(e) => onChangeTier(e.target.value as TierFilterOption)}
              className={`w-full min-h-[38px] px-3 py-1.5 rounded-full border focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-label text-[13px] font-medium transition-colors duration-state-change cursor-pointer truncate ${
                isTierActive
                  ? 'bg-[#1B4D26]/10 text-[#1B4D26] border-[#1B4D26]'
                  : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/90 hover:bg-light-surface-container'
              }`}
            >
              {TIER_FILTER_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-light-surface-container-lowest text-light-on-surface font-normal"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {onChangeSize && (
            <div className="min-w-0">
              <label className="sr-only" htmlFor="size-filter-select">
                Venue size
              </label>
              <select
                id="size-filter-select"
                value={selectedSize}
                onChange={(e) => onChangeSize(e.target.value as 'all' | VenueSizeTier)}
                className={`w-full min-h-[38px] px-3 py-1.5 rounded-full border focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-label text-[13px] font-medium transition-colors duration-state-change cursor-pointer truncate ${
                  isSizeActive
                    ? 'bg-[#1B4D26]/10 text-[#1B4D26] border-[#1B4D26]'
                    : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/90 hover:bg-light-surface-container'
                }`}
              >
                {SIZE_FILTER_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-light-surface-container-lowest text-light-on-surface font-normal"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            data-no-glass="true"
            aria-pressed={onlyOfficialContact}
            onClick={onToggleOfficialContact}
            className={`col-span-2 md:col-span-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-[13px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-primary ${
              onlyOfficialContact
                ? 'bg-[#1B4D26] text-white border-[#1B4D26]'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant/90 hover:bg-light-surface-container'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('tables.officialContactOnly')}</span>
          </button>

          {onToggleGroupByLocation && (
            <button
              type="button"
              data-no-glass="true"
              aria-pressed={groupByLocation}
              onClick={onToggleGroupByLocation}
              className={`col-span-2 md:col-span-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-[13px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-primary ${
                groupByLocation
                  ? 'bg-[#1B4D26] text-white border-[#1B4D26]'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant/90 hover:bg-light-surface-container'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>By location</span>
            </button>
          )}
        </div>
      </div>

      {onChangePreferredArea && geoStatus !== 'granted' && (
        <div
          className={`${
            showMoreFilters ? 'flex' : 'hidden'
          } md:flex pt-2 border-t border-light-outline-variant/50 items-center gap-2`}
        >
          <label
            htmlFor="tables-preferred-area-select"
            className="inline-flex items-center gap-1 font-label text-[13px] font-medium text-light-on-surface-variant shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
            <span>Area</span>
          </label>
          <select
            id="tables-preferred-area-select"
            value={preferredArea ?? ''}
            onChange={(e) => onChangePreferredArea(e.target.value || null)}
            className="min-w-0 flex-1 md:flex-initial min-h-[36px] px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant/90 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-[13px] truncate cursor-pointer"
          >
            <option value="">All Kenya</option>
            {KENYA_AREA_CENTERS.map((area) => (
              <option key={area.id} value={area.id}>
                {area.label}
              </option>
            ))}
          </select>
          {preferredArea && (
            <button
              type="button"
              data-no-glass="true"
              onClick={() => onChangePreferredArea(null)}
              className="min-h-[36px] px-2 inline-flex items-center font-label text-[12px] text-light-on-surface-variant hover:text-light-on-surface underline underline-offset-2 cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
};
