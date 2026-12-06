import React from 'react';
import { Globe, LocateFixed, Search } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { PlaceCategory } from '../../data/neighbors';
import type { GeolocationStatus } from '../../hooks/useGeolocation';
import type { KidsFilterOption, TierFilterOption } from '../../lib/placeInfo';

export type DateFilterOption = 'all' | 'today' | 'weekend' | 'week';

export const CITIES = [
  'all',
  'Nairobi',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Eldoret',
  'Diani',
  'Kwale',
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
  'Kenya',
] as const;

export const DATE_OPTIONS: Array<{ id: DateFilterOption; label: string }> = [
  { id: 'all', label: 'Any day' },
  { id: 'today', label: 'Today' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'week', label: 'Next 7 days' },
];

export const PLACE_CATEGORIES: Array<{ id: 'all' | PlaceCategory; label: string }> = [
  { id: 'all', label: 'All places' },
  { id: 'Cafes & Chai', label: 'Cafes & Chai' },
  { id: 'Parks & Trails', label: 'Parks & Trails' },
  { id: 'Markets & Music', label: 'Markets & Music' },
  { id: 'Lakeside & Coast', label: 'Lakeside & Coast' },
  { id: 'Culture & Heritage', label: 'Culture & Heritage' },
];

export const KIDS_FILTER_OPTIONS: Array<{ id: KidsFilterOption; label: string }> = [
  { id: 'all', label: 'All visitors & ages' },
  { id: 'kids-yes', label: 'Kids welcome (Yes)' },
  { id: 'family-friendly', label: 'Family-friendly setting' },
  { id: 'clear-rules', label: 'Clear safety rules' },
];

export const TIER_FILTER_OPTIONS: Array<{ id: TierFilterOption; label: string }> = [
  { id: 'all', label: 'Any budget tier' },
  { id: 'Cheap', label: 'Budget (Cheap)' },
  { id: 'Common', label: 'Mid-range (Common)' },
  { id: 'High-end', label: 'Upscale (High-end)' },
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
  onlyOfficialContact: boolean;
  filterCounts?: FilterBarCounts;
  onChangeSearch: (q: string) => void;
  onSubmitSearch?: () => void;
  nearMeActive?: boolean;
  geoStatus?: GeolocationStatus;
  onToggleNearMe?: () => void;
  onChangeCity: (city: string) => void;
  onChangeDate: (date: DateFilterOption) => void;
  onChangeCategory: (category: 'all' | PlaceCategory) => void;
  onChangeKids: (kids: KidsFilterOption) => void;
  onChangeTier: (tier: TierFilterOption) => void;
  onToggleOfficialContact: () => void;
}

export const OpenTablesFilterBar: React.FC<OpenTablesFilterBarProps> = ({
  searchQuery,
  selectedCity,
  selectedDate,
  selectedCategory,
  selectedKids,
  selectedTier,
  onlyOfficialContact,
  filterCounts,
  onChangeSearch,
  onSubmitSearch,
  nearMeActive = false,
  geoStatus = 'idle',
  onToggleNearMe,
  onChangeCity,
  onChangeDate,
  onChangeCategory,
  onChangeKids,
  onChangeTier,
  onToggleOfficialContact,
}) => {
  const t = useT();
  const isKidsActive = selectedKids !== 'all';
  const isTierActive = selectedTier !== 'all';

  return (
    <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4 md:p-5 flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
        <div className="md:col-span-6">
          <label className="flex flex-col w-full">
            <span className="sr-only font-label text-label-md">Search places or activities</span>
            <div className="relative flex items-center">
              <Search
                className="w-5 h-5 text-light-outline absolute left-3.5 pointer-events-none"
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
                className="w-full pl-10 pr-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
              />
            </div>
          </label>
        </div>

        <div className="md:col-span-3">
          <label className="sr-only" htmlFor="city-select">
            City
          </label>
          <select
            id="city-select"
            value={selectedCity}
            onChange={(e) => onChangeCity(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
          >
            {CITIES.map((city) => (
              <option key={city} value={city}>
                {city === 'all' ? t('tables.allCities') : city}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="sr-only" htmlFor="date-select">
            Date
          </label>
          <select
            id="date-select"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value as DateFilterOption)}
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
          >
            {DATE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible"
        role="group"
        aria-label="Filter by place type"
      >
        {PLACE_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChangeCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              <span className="font-label text-label-md" data-design-text-token="label-md">
                {cat.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-light-outline-variant/60 flex flex-wrap items-center gap-2.5">
        <div className="min-w-[205px] flex-1 sm:flex-initial">
          <label className="sr-only" htmlFor="kids-filter-select">
            Kids and family environment
          </label>
          <select
            id="kids-filter-select"
            value={selectedKids}
            onChange={(e) => onChangeKids(e.target.value as KidsFilterOption)}
            className={`w-full min-h-[40px] px-3.5 py-2 rounded-full border focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              isKidsActive
                ? 'bg-light-primary/10 text-light-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            {KIDS_FILTER_OPTIONS.map((opt) => {
              const count = filterCounts?.kids[opt.id];
              return (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-light-surface-container-lowest text-light-on-surface font-normal"
                >
                  {count !== undefined ? `${opt.label} (${count})` : opt.label}
                </option>
              );
            })}
          </select>
        </div>

        <div className="min-w-[195px] flex-1 sm:flex-initial">
          <label className="sr-only" htmlFor="tier-filter-select">
            Budget tier
          </label>
          <select
            id="tier-filter-select"
            value={selectedTier}
            onChange={(e) => onChangeTier(e.target.value as TierFilterOption)}
            className={`w-full min-h-[40px] px-3.5 py-2 rounded-full border focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              isTierActive
                ? 'bg-light-primary/10 text-light-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            {TIER_FILTER_OPTIONS.map((opt) => {
              const count = filterCounts?.tier[opt.id];
              return (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-light-surface-container-lowest text-light-on-surface font-normal"
                >
                  {count !== undefined ? `${opt.label} (${count})` : opt.label}
                </option>
              );
            })}
          </select>
        </div>

        <button
          type="button"
          aria-pressed={onlyOfficialContact}
          onClick={onToggleOfficialContact}
          className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-label-md ${
            onlyOfficialContact
              ? 'bg-light-primary text-light-on-primary border-light-primary'
              : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
          }`}
        >
          <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {t('tables.officialContactOnly')}
            {filterCounts ? ` (${filterCounts.officialContact})` : ''}
          </span>
        </button>

        {onToggleNearMe && (
          <button
            type="button"
            aria-pressed={nearMeActive}
            onClick={onToggleNearMe}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer font-label text-label-md ${
              nearMeActive
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {geoStatus === 'loading'
                ? t('browse.locating')
                : nearMeActive
                  ? t('browse.nearMeOn')
                  : t('browse.nearMe')}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
