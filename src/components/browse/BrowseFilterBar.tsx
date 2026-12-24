import React, { useState } from 'react';
import { Clock, LocateFixed, MapPin, Search } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { KENYA_NEIGHBORHOODS } from '../../data/neighbors';
import { GeolocationStatus } from '../../hooks/useGeolocation';
import { KENYA_AREA_CENTERS, RADIUS_OPTIONS } from '../../lib/geo';

export type BrowseSortOption = 'soonest' | 'nearest' | 'newest';

export const TOPIC_OPTIONS = [
  { id: 'all', label: 'All topics' },
  { id: 'Coffee', label: 'Coffee & chai' },
  { id: 'Walks', label: 'Nature walks' },
  { id: 'Board games', label: 'Board games & Bao' },
  { id: 'Co-working', label: 'Co-working' },
  { id: 'Books', label: 'Books & film' },
];

const NEIGHBORHOOD_OPTIONS = [
  { value: 'all', label: 'All neighborhoods' },
  ...KENYA_NEIGHBORHOODS.map((hood) => ({ value: hood, label: hood })),
];

interface BrowseFilterBarProps {
  searchQuery: string;
  selectedNeighborhood: string;
  selectedTopics: string[];
  freeTodayOnly: boolean;
  sortBy: BrowseSortOption;
  radiusKm: number | null;
  preferredArea: string | null;
  geoStatus: GeolocationStatus;
  geoError: string | null;
  onChangeSearch: (q: string) => void;
  onChangeNeighborhood: (neighborhood: string) => void;
  onChangeSort: (sort: BrowseSortOption) => void;
  onChangeRadius: (radiusKm: number | null) => void;
  onChangePreferredArea: (area: string | null) => void;
  onToggleFreeToday: () => void;
  onToggleTopic: (topicId: string) => void;
  onRequestLocation: () => void;
  onClearLocation: () => void;
}

export const BrowseFilterBar: React.FC<BrowseFilterBarProps> = ({
  searchQuery,
  selectedNeighborhood,
  selectedTopics,
  freeTodayOnly,
  sortBy,
  radiusKm,
  preferredArea,
  geoStatus,
  geoError,
  onChangeSearch,
  onChangeNeighborhood,
  onChangeSort,
  onChangeRadius,
  onChangePreferredArea,
  onToggleFreeToday,
  onToggleTopic,
  onRequestLocation,
  onClearLocation,
}) => {
  const t = useT();
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const hasReferenceLocation = geoStatus === 'granted' || Boolean(preferredArea);

  return (
    <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 md:p-5 flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-center">
        <div className="lg:col-span-4 min-w-0">
          <label
            data-component-id="input-field-icon"
            data-component-type="input-field"
            data-component-variant="search"
            className="flex flex-col w-full"
          >
            <span className="sr-only font-label text-label-md" data-design-text-token="label-md">
              Search people, interests, or spots
            </span>
            <div className="relative flex items-center">
              <Search
                className="w-5 h-5 text-light-outline absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder={t('browse.searchPlaceholder')}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] focus:outline-none font-body text-body-md transition-[border-color,box-shadow] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none"
              />
            </div>
          </label>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md min-w-0">
          <div className="min-w-0">
            <label className="sr-only font-label text-label-md" htmlFor="neighborhood-select" data-design-text-token="label-md">
              Neighborhood
            </label>
            <select
              id="neighborhood-select"
              value={selectedNeighborhood}
              onChange={(e) => onChangeNeighborhood(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] focus:outline-none font-body text-body-md transition-[border-color,box-shadow] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none"
            >
              {NEIGHBORHOOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value === 'all' ? t('browse.allNeighborhoods') : opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="sr-only" htmlFor="radius-select">
              Distance radius
            </label>
            <select
              id="radius-select"
              aria-label="Distance radius"
              value={radiusKm === null ? 'any' : String(radiusKm)}
              onChange={(e) => {
                const val = e.target.value;
                onChangeRadius(val === 'any' ? null : Number(val));
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] focus:outline-none font-body text-body-md transition-[border-color,box-shadow] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none"
            >
              {RADIUS_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value === null ? 'any' : String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="sr-only" htmlFor="sort-select">
              Sort neighbors
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => onChangeSort(e.target.value as BrowseSortOption)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] focus:outline-none font-body text-body-md transition-[border-color,box-shadow] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none"
            >
              <option value="soonest">{t('browse.sortSoonest')}</option>
              <option value="nearest">{t('browse.sortNearest')}</option>
              <option value="newest">{t('browse.sortNewest')}</option>
            </select>
          </div>
        </div>

        <div className="lg:col-span-12 flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible"
            role="group"
            aria-label="Filter by activity (multi-select)"
          >
            {TOPIC_OPTIONS.map((topic) => {
              const isSelected =
                topic.id === 'all' ? selectedTopics.length === 0 : selectedTopics.includes(topic.id);
              return (
                <button
                  key={topic.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleTopic(topic.id)}
                  data-component-id={isSelected ? 'chip-filter-selected' : 'chip-action'}
                  data-component-type="chip"
                  data-component-variant="filter"
                  className={`topic-chip inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full border transition-[color,background-color,border-color] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${
                    isSelected
                      ? 'bg-[var(--color-accent)] text-white border-[var(--color-accent)]'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-[var(--color-accent-border)] hover:bg-[var(--color-accent-soft)]'
                  }`}
                >
                  <span className="font-label text-label-md" data-design-text-token="label-md">
                    {topic.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              id="free-today-toggle"
              data-component-id="chip-with-icon"
              data-component-type="chip"
              data-component-variant="with-icon"
              aria-pressed={freeTodayOnly}
              type="button"
              onClick={onToggleFreeToday}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] transition-[color,background-color,border-color] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none cursor-pointer ${
                freeTodayOnly
                  ? 'bg-[var(--color-accent)] text-white border-[var(--color-accent)]'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-[var(--color-accent-border)] hover:bg-[var(--color-accent-soft)]'
              }`}
            >
              <Clock
                className={`w-[18px] h-[18px] transition-colors duration-[var(--theme-transition-duration,250ms)] motion-reduce:transition-none ${
                  freeTodayOnly ? 'text-white' : 'text-[var(--color-accent)]'
                }`}
                aria-hidden="true"
              />
              <span className="font-label text-label-md whitespace-nowrap" data-design-text-token="label-md">
                {t('browse.freeToday')}
              </span>
            </button>

            <button
              id="near-me-btn"
              type="button"
              aria-expanded={showLocationPrompt}
              onClick={() => {
                if (geoStatus === 'granted') {
                  onClearLocation();
                } else {
                  setShowLocationPrompt((prev) => !prev);
                }
              }}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] transition-[color,background-color,border-color] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none cursor-pointer ${
                geoStatus === 'granted'
                  ? 'bg-[var(--color-accent)] text-white border-[var(--color-accent)]'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-[var(--color-accent-border)] hover:bg-[var(--color-accent-soft)]'
              }`}
            >
              <LocateFixed className="w-[17px] h-[17px]" aria-hidden="true" />
              <span className="font-label text-label-md whitespace-nowrap">
                {geoStatus === 'granted'
                  ? t('browse.nearMeOn')
                  : geoStatus === 'loading'
                    ? t('browse.locating')
                    : t('browse.nearMe')}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Location / Fallback City Bar */}
      <div className="pt-2.5 border-t border-light-outline-variant/60 flex flex-wrap items-center justify-between gap-3">
        {geoStatus === 'granted' ? (
          <div className="flex flex-wrap items-center gap-2 text-light-on-surface-variant font-body text-body-sm">
            <MapPin className="w-4 h-4 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
            <span>
              Using your browser area (rounded to ~100 m, never saved).
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <label
              htmlFor="preferred-area-select"
              className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant"
            >
              <MapPin className="w-4 h-4 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
              <span>Your city or area for distances:</span>
            </label>
            <select
              id="preferred-area-select"
              value={preferredArea ?? ''}
              onChange={(e) => onChangePreferredArea(e.target.value || null)}
              className="min-h-[44px] px-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] focus:outline-none font-body text-body-sm"
            >
              <option value="">Not set (browse all Kenya)</option>
              {KENYA_AREA_CENTERS.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.label}
                </option>
              ))}
            </select>
            {preferredArea && (
              <button
                type="button"
                onClick={() => onChangePreferredArea(null)}
                className="min-h-[44px] px-2.5 inline-flex items-center font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface underline underline-offset-2 cursor-pointer"
              >
                Clear area
              </button>
            )}
          </div>
        )}

        {!hasReferenceLocation && (sortBy === 'nearest' || radiusKm !== null) && (
          <p className="font-body text-body-sm text-light-primary">
            Pick your city/area or share location to measure distances.
          </p>
        )}
      </div>

      {showLocationPrompt && geoStatus !== 'granted' && (
        <div
          role="region"
          aria-label="Location permission prompt"
          className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Share your browser location to compute distances from where you are now. Coordinates are rounded to ~100 m in memory and never saved.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowLocationPrompt(false)}
              className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLocationPrompt(false);
                onRequestLocation();
              }}
              className="min-h-[44px] px-4 py-2 rounded-md bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-label text-label-md cursor-pointer transition-colors duration-[var(--theme-transition-duration,250ms)] motion-reduce:transition-none"
            >
              Use my location
            </button>
          </div>
        </div>
      )}

      {geoError && (
        <p role="status" className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-3.5 py-2">
          {geoError}
        </p>
      )}
    </div>
  );
};
