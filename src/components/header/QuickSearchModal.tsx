import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Coffee, Compass, MapPin, Search, Users, X } from 'lucide-react';
import { CITY_GUIDES } from '../../data/menuPages';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { useOptionalAuth } from '../../contexts/AuthContext';
import { usePlacesSearch } from '../../hooks/usePlacesSearch';
import { searchNeighborsLive } from '../../lib/dataService';
import type { PlaceReportInput, PlaceResult } from '../../lib/placesSearch/types';
import { isSupabaseConfigured } from '../../supabaseClient';
import type { SavedPlaceRecord } from '../../types';
import { SafeImage } from '../SafeImage';
import { getHonestVenueAlt, getMemberAvatarAlt } from '../../lib/placeInfo';

const MapSearchPrompt = lazy(() =>
  import('../places/MapSearchPrompt').then((m) => ({ default: m.MapSearchPrompt })),
);
const PlaceResultList = lazy(() =>
  import('../places/PlaceResultList').then((m) => ({ default: m.PlaceResultList })),
);

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  neighbors: Neighbor[];
  openTables: OpenTable[];
  savedPlaces?: SavedPlaceRecord[];
  onSelectNeighbor: (personId: string) => void;
  onSelectTable: (tableId: string) => void;
  onSelectCity: (slug: string) => void;
  onBrowseTopic: (topic?: string, query?: string, freeToday?: boolean) => void;
  onToggleSavePlace?: (place: PlaceResult) => void;
  onHostAtPlace?: (place: PlaceResult) => void;
  onReportPlace?: (input: PlaceReportInput) => Promise<boolean> | boolean | void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  neighbors,
  openTables,
  savedPlaces = [],
  onSelectNeighbor,
  onSelectTable,
  onSelectCity,
  onBrowseTopic,
  onToggleSavePlace,
  onHostAtPlace,
  onReportPlace,
}) => {
  const [query, setQuery] = useState('');
  const [liveNeighbors, setLiveNeighbors] = useState<Neighbor[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const auth = useOptionalAuth();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const prefersReducedMotion = useReducedMotion();

  const placesSearch = usePlacesSearch({
    localTables: openTables,
    allTables: openTables,
  });

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      placesSearch.reset();
      return;
    }
    const timer = window.setTimeout(() => {
      if (document.activeElement !== inputRef.current) {
        inputRef.current?.focus();
      }
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const normalized = query.trim().toLowerCase();

  useEffect(() => {
    if (!isOpen || !isSupabaseConfigured || normalized.length < 2) {
      setLiveNeighbors([]);
      setIsSearchingLive(false);
      return;
    }

    let cancelled = false;
    setIsSearchingLive(true);
    const timer = window.setTimeout(() => {
      void searchNeighborsLive(query, auth?.user?.id)
        .then((rows) => {
          if (!cancelled) {
            setLiveNeighbors(rows);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLiveNeighbors([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsSearchingLive(false);
          }
        });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, normalized, query, auth?.user?.id]);

  const matchingNeighbors = useMemo(() => {
    if (!normalized) return neighbors.slice(0, 3);
    const localMatches = neighbors.filter((person) =>
      [person.name, person.neighborhood, person.cardBio, ...person.tags, ...person.topics]
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    );
    const seen = new Set(localMatches.map((p) => p.id));
    const merged = [...localMatches];
    for (const remote of liveNeighbors) {
      if (!seen.has(remote.id)) {
        seen.add(remote.id);
        merged.push(remote);
      }
    }
    return merged.slice(0, 6);
  }, [neighbors, liveNeighbors, normalized]);

  const matchingTables = useMemo(() => {
    if (!normalized) return openTables.slice(0, 3);
    return openTables
      .filter((table) =>
        [table.placeName, table.title, table.area, table.city, table.category, table.description]
          .join(' ')
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 4);
  }, [openTables, normalized]);

  const matchingCities = useMemo(() => {
    if (!normalized) return CITY_GUIDES.slice(0, 3);
    return CITY_GUIDES.filter((city) =>
      [city.menuLabel, city.neighborhood, city.city, city.tagline]
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    ).slice(0, 3);
  }, [normalized]);

  const hasNoLocalMatches =
    Boolean(normalized) &&
    matchingTables.length === 0 &&
    matchingNeighbors.length === 0 &&
    matchingCities.length === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length >= 3 && hasNoLocalMatches) {
      placesSearch.searchText(trimmed, { areaLabel: 'Kenya' });
      return;
    }
    onClose();
    onBrowseTopic(undefined, trimmed || undefined);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick directory search"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-xl bg-light-surface-container-lowest text-light-on-surface rounded-2xl border border-light-outline-variant shadow-2xl overflow-hidden"
          >
            <form
              onSubmit={handleSubmit}
              className="px-4 py-3 border-b border-light-outline-variant flex items-center gap-3"
            >
              <Search className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (placesSearch.state !== 'idle') {
                    placesSearch.reset();
                  }
                }}
                placeholder="Search neighbors, cafes, Karura, Bao, Mombasa..."
                className="flex-1 min-w-0 bg-transparent text-light-on-surface placeholder:text-light-outline font-body text-body-lg focus:outline-none"
              />
              <button
                type="button"
                data-no-glass="true"
                onClick={onClose}
                aria-label="Close quick search"
                className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="max-h-[65vh] overflow-y-auto p-4 flex flex-col gap-4">
              {!normalized && (
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Free today', action: () => onBrowseTopic(undefined, undefined, true) },
                    { label: 'Coffee & chai', action: () => onBrowseTopic('Coffee') },
                    { label: 'Nature walks', action: () => onBrowseTopic('Walks') },
                    { label: 'Board games', action: () => onBrowseTopic('Board games') },
                    { label: 'Books & film', action: () => onBrowseTopic('Books') },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        onClose();
                        chip.action();
                      }}
                      className="px-3 py-1.5 rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-light-primary font-label text-label-md border border-light-outline-variant transition-colors cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}

              {matchingTables.length > 0 && (
                <section className="flex flex-col gap-1.5">
                  <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant flex items-center gap-1.5 px-1">
                    <Coffee className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Open tables &amp; places</span>
                  </p>
                  {matchingTables.map((table) => (
                    <button
                      key={table.id}
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        onClose();
                        onSelectTable(table.id);
                      }}
                      className="w-full p-2 rounded-xl hover:bg-light-surface-container-low flex items-center gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-light-outline-variant">
                        <SafeImage
                          src={table.imageUrl}
                          alt={getHonestVenueAlt(table)}
                          width={80}
                          height={80}
                          fallbackLabel={table.placeName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-title-sm text-light-on-surface truncate">
                          {table.placeName}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                          {table.title} · {table.area}, {table.city}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </section>
              )}

              {(matchingNeighbors.length > 0 || isSearchingLive) && (
                <section className="flex flex-col gap-1.5">
                  <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant flex items-center gap-1.5 px-1">
                    <Users className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Neighbors</span>
                    {isSearchingLive && (
                      <span className="ml-auto font-body text-[12px] normal-case tracking-normal text-light-on-surface-variant">
                        Searching…
                      </span>
                    )}
                  </p>
                  {matchingNeighbors.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        onClose();
                        onSelectNeighbor(person.id);
                      }}
                      className="w-full p-2 rounded-xl hover:bg-light-surface-container-low flex items-center gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                        <SafeImage
                          src={person.avatarUrl}
                          alt={getMemberAvatarAlt(person.name)}
                          width={80}
                          height={80}
                          fallbackInitials={person.initials || person.name.slice(0, 2).toUpperCase()}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-title-sm text-light-on-surface truncate">
                          {person.name}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                          {person.neighborhood} · {person.tags.slice(0, 2).join(', ')}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </section>
              )}

              {matchingCities.length > 0 && (
                <section className="flex flex-col gap-1.5">
                  <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant flex items-center gap-1.5 px-1">
                    <MapPin className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Neighborhood guides</span>
                  </p>
                  {matchingCities.map((city) => (
                    <button
                      key={city.slug}
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        onClose();
                        onSelectCity(city.slug);
                      }}
                      className="w-full p-2 rounded-xl hover:bg-light-surface-container-low flex items-center gap-3 text-left transition-colors cursor-pointer"
                    >
                      <Compass className="w-5 h-5 text-light-primary shrink-0 ml-1" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-title-sm text-light-on-surface truncate">
                          {city.menuLabel}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                          {city.tagline}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-light-outline shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </section>
              )}

              {query.trim().length >= 3 && matchingTables.length < 3 && (
                <Suspense fallback={null}>
                  {placesSearch.state === 'idle' && (
                    <MapSearchPrompt
                      compact
                      query={query.trim()}
                      onSearchMap={() => placesSearch.searchText(query.trim(), { areaLabel: 'Kenya' })}
                    />
                  )}

                  <PlaceResultList
                    state={placesSearch.state}
                    results={placesSearch.results}
                    areaLabel={placesSearch.areaLabel}
                    attribution={placesSearch.attribution}
                    errorKind={placesSearch.errorKind}
                    errorMessage={placesSearch.errorMessage}
                    savedPlaces={savedPlaces}
                    onSelectCityFallback={(cityLabel, coords, freeText) => {
                      if (freeText) {
                        placesSearch.searchText(freeText, {
                          near: coords,
                          radiusKm: 20,
                          areaLabel: cityLabel,
                        });
                      } else {
                        placesSearch.searchNear(coords, {
                          radiusKm: 15,
                          areaLabel: cityLabel,
                        });
                      }
                    }}
                    onWidenArea={placesSearch.widenSearch}
                    onSearchAllKenya={placesSearch.searchAllKenya}
                    onHostCustomPlace={() => {
                      onClose();
                      onBrowseTopic(undefined, query.trim());
                    }}
                    onRetry={placesSearch.retry}
                    onToggleSavePlace={(place) => onToggleSavePlace?.(place)}
                    onHostAtPlace={(place) => {
                      onClose();
                      onHostAtPlace?.(place);
                    }}
                    onReportPlace={onReportPlace ?? (() => false)}
                  />
                </Suspense>
              )}

              {hasNoLocalMatches && placesSearch.state === 'idle' && (
                <div className="py-3 text-center flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBrowseTopic(undefined, query.trim());
                    }}
                    className="px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
                  >
                    Search in full directory
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
