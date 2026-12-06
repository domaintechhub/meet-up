import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Coffee, Compass, MapPin, Search, Users, X } from 'lucide-react';
import { CITY_GUIDES } from '../../data/menuPages';
import { Neighbor, OpenTable } from '../../data/neighbors';
import { SafeImage } from '../SafeImage';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  neighbors: Neighbor[];
  openTables: OpenTable[];
  onSelectNeighbor: (personId: string) => void;
  onSelectTable: (tableId: string) => void;
  onSelectCity: (slug: string) => void;
  onBrowseTopic: (topic?: string, query?: string, freeToday?: boolean) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  neighbors,
  openTables,
  onSelectNeighbor,
  onSelectTable,
  onSelectCity,
  onBrowseTopic,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const normalized = query.trim().toLowerCase();

  const matchingNeighbors = useMemo(() => {
    if (!normalized) return neighbors.slice(0, 3);
    return neighbors
      .filter((person) =>
        [person.name, person.neighborhood, person.cardBio, ...person.tags, ...person.topics]
          .join(' ')
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 4);
  }, [neighbors, normalized]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClose();
    onBrowseTopic(undefined, query.trim() || undefined);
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
                onChange={(e) => setQuery(e.target.value)}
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
                          alt={table.placeName}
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

              {matchingNeighbors.length > 0 && (
                <section className="flex flex-col gap-1.5">
                  <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant flex items-center gap-1.5 px-1">
                    <Users className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Neighbors</span>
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
                          alt={person.name}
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

              {normalized &&
                matchingTables.length === 0 &&
                matchingNeighbors.length === 0 &&
                matchingCities.length === 0 && (
                  <div className="py-6 text-center flex flex-col items-center gap-3">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      No quick matches for &ldquo;{query}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onBrowseTopic(undefined, query.trim());
                      }}
                      className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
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
