import React, { useMemo, useState } from 'react';
import { Compass, Loader2, Search } from 'lucide-react';
import { usePlacesSearch } from '../hooks/usePlacesSearch';
import { getNeighborhoodCoords, resolveManualLocationQuery } from '../lib/geo';
import {
  getConfiguredPlacesProviderName,
  isGoogleMapsClientConfigured,
} from '../lib/placesSearch';
import type { PlaceReportInput, PlaceResult } from '../lib/placesSearch/types';
import type { OpenTable, PlaceCategory, SavedPlaceRecord } from '../types';
import { PlaceResultCard } from './places/PlaceResultCard';

interface CityPlaceDiscoveryProps {
  defaultArea: string;
  cityLabel?: string;
  heading?: string;
  subtitle?: string;
  existingTables: OpenTable[];
  savedPlaces?: SavedPlaceRecord[];
  onHostAtPlace: (place: PlaceResult) => void;
  onToggleSavePlace: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onReportPlace?: (input: PlaceReportInput) => Promise<boolean> | boolean | void;
}

const DISCOVERY_CATEGORIES: Array<{ id: 'all' | PlaceCategory; label: string; queryHint: string }> = [
  { id: 'all', label: 'All places', queryHint: 'cafes coffee parks books' },
  { id: 'Cafes & Chai', label: 'Coffee & chai', queryHint: 'coffee shop cafe chai' },
  { id: 'Parks & Trails', label: 'Walks & parks', queryHint: 'park garden nature trail' },
  { id: 'Markets & Music', label: 'Markets & arts', queryHint: 'market art gallery community center' },
  { id: 'Culture & Heritage', label: 'Books & culture', queryHint: 'bookshop library museum' },
  { id: 'Lakeside & Coast', label: 'Waterfront', queryHint: 'beach waterfront scenic' },
];

export const CityPlaceDiscovery: React.FC<CityPlaceDiscoveryProps> = ({
  defaultArea,
  cityLabel,
  heading = 'Discover more local businesses',
  subtitle,
  existingTables,
  savedPlaces = [],
  onHostAtPlace,
  onToggleSavePlace,
  onReportPlace,
}) => {
  const [queryInput, setQueryInput] = useState(defaultArea);
  const [selectedCategory, setSelectedCategory] = useState<'all' | PlaceCategory>('all');
  const [hasSearched, setHasSearched] = useState(false);

  const placesSearch = usePlacesSearch({
    localTables: [],
    allTables: existingTables,
  });

  const providerLabel = useMemo(() => {
    const provider = getConfiguredPlacesProviderName();
    return provider === 'google' || isGoogleMapsClientConfigured()
      ? 'Google Maps'
      : 'OpenStreetMap';
  }, []);

  const runDiscovery = (nextArea?: string, nextCategory?: 'all' | PlaceCategory) => {
    const areaText = (nextArea ?? queryInput).trim() || defaultArea;
    const cat = nextCategory ?? selectedCategory;
    const catMeta = DISCOVERY_CATEGORIES.find((c) => c.id === cat) ?? DISCOVERY_CATEGORIES[0];
    const resolved = resolveManualLocationQuery(areaText);
    const coords =
      resolved?.coords ??
      (cityLabel ? getNeighborhoodCoords(cityLabel) : undefined);

    setHasSearched(true);

    if (cat !== 'all') {
      placesSearch.searchText(`${catMeta.queryHint} in ${areaText}`, {
        near: coords,
        radiusKm: 12,
        categories: [cat],
        limit: 18,
        areaLabel: areaText,
      });
      return;
    }

    placesSearch.searchText(`coffee shop cafe park bookshop in ${areaText}`, {
      near: coords,
      radiusKm: 12,
      limit: 18,
      areaLabel: areaText,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runDiscovery();
  };

  const handleReport = async (input: PlaceReportInput): Promise<boolean> => {
    if (!onReportPlace) return true;
    const result = await onReportPlace(input);
    return result !== false;
  };

  return (
    <section
      aria-label="Discover more local places"
      className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 md:p-7 flex flex-col gap-5"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5 max-w-2xl">
          <p className="font-mono text-mono-sm text-light-tertiary inline-flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>Live local directory · Powered by {providerLabel}</span>
          </p>
          <h2 className="font-headline text-[24px] leading-[30px] sm:text-[28px] sm:leading-[34px] text-light-on-surface text-balance">
            {heading}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            {subtitle ||
              `Search any neighborhood (like Eastleigh, Pangani, Buruburu, Kilimani, or Nyali) to pull in real cafes, parks, bookshops, and hangout spots directly from ${providerLabel}.`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search
              className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="e.g. Eastleigh, Buruburu, Nyali..."
              aria-label="Neighborhood or city to discover places"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface placeholder:text-light-outline font-body text-body-sm focus:outline-none focus:border-light-primary"
            />
          </div>
          <button
            type="submit"
            disabled={placesSearch.state === 'loading'}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-70"
          >
            {placesSearch.state === 'loading' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Searching...</span>
              </>
            ) : (
              <span>Find places</span>
            )}
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Discovery category filter">
        {DISCOVERY_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              data-no-glass="true"
              onClick={() => {
                setSelectedCategory(cat.id);
                if (hasSearched) {
                  runDiscovery(queryInput, cat.id);
                }
              }}
              className={`min-h-[36px] px-3.5 py-1 rounded-full font-label text-label-sm border transition-colors cursor-pointer ${
                active
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {placesSearch.state === 'idle' && (
        <div className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-low/60 px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Want to see more businesses around <strong className="text-light-on-surface">{queryInput.trim() || defaultArea}</strong> that are not yet on our curated list?
          </p>
          <button
            type="button"
            onClick={() => runDiscovery()}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-light-primary text-light-primary hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>Search {providerLabel}</span>
          </button>
        </div>
      )}

      {placesSearch.state === 'loading' && (
        <div className="py-8 flex items-center justify-center gap-2 font-body text-body-sm text-light-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin text-light-primary" aria-hidden="true" />
          <span>Finding real places around {queryInput.trim() || defaultArea}...</span>
        </div>
      )}

      {(placesSearch.state === 'error' || placesSearch.state === 'rateLimited') && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-amber-950"
        >
          <p className="font-body text-body-sm">
            {placesSearch.errorMessage || 'Could not load live places right now.'}
          </p>
          <button
            type="button"
            onClick={() => placesSearch.retry()}
            className="min-h-[36px] px-3 py-1 rounded-md border border-amber-400 font-label text-label-sm cursor-pointer hover:bg-amber-100"
          >
            Retry
          </button>
        </div>
      )}

      {(placesSearch.state === 'empty' || placesSearch.state === 'filtered-out') && (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low px-4 py-5 text-center">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            No extra places matched in {placesSearch.areaLabel}. Try a nearby estate name or switch to &ldquo;All places&rdquo;.
          </p>
        </div>
      )}

      {placesSearch.state === 'success' && placesSearch.results.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            Found {placesSearch.results.length} real {placesSearch.results.length === 1 ? 'place' : 'places'} around {placesSearch.areaLabel} · Source: {placesSearch.attribution}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
            {placesSearch.results.map((place) => (
              <PlaceResultCard
                key={`${place.source}:${place.id}`}
                place={place}
                isSaved={savedPlaces.some(
                  (sp) => sp.source === place.source && sp.placeId === place.id,
                )}
                onHostAtPlace={onHostAtPlace}
                onToggleSavePlace={(p) => void onToggleSavePlace(p)}
                onReportPlace={handleReport}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
