import React, { useMemo, useState } from 'react';
import { Neighbor, OpenTable, PlaceCategory } from '../data/neighbors';

interface OpenTablesPageProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  neighbors: Neighbor[];
  onToggleJoinTable: (tableId: string) => void;
  onAddTable: (table: OpenTable) => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

const CITIES = ['all', 'Nairobi', 'Mombasa', 'Kisumu'] as const;

const CATEGORIES: Array<{ id: 'all' | PlaceCategory; label: string }> = [
  { id: 'all', label: 'All places' },
  { id: 'Cafes & Chai', label: 'Cafes & Chai' },
  { id: 'Parks & Trails', label: 'Parks & Trails' },
  { id: 'Markets & Music', label: 'Markets & Music' },
  { id: 'Lakeside & Coast', label: 'Lakeside & Coast' },
];

export const OpenTablesPage: React.FC<OpenTablesPageProps> = ({
  tables,
  joinedTableIds,
  neighbors,
  onToggleJoinTable,
  onAddTable,
  onSelectNeighbor,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PlaceCategory>('all');
  const [activePlace, setActivePlace] = useState<OpenTable | null>(null);
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);

  // Host a table form state
  const [hostTitle, setHostTitle] = useState('');
  const [hostPlace, setHostPlace] = useState('');
  const [hostCity, setHostCity] = useState<'Nairobi' | 'Mombasa' | 'Kisumu'>('Nairobi');
  const [hostArea, setHostArea] = useState('');
  const [hostCategory, setHostCategory] = useState<PlaceCategory>('Cafes & Chai');
  const [hostSchedule, setHostSchedule] = useState('');
  const [hostDescription, setHostDescription] = useState('');

  const filteredTables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tables.filter((item) => {
      const searchable = [
        item.title,
        item.placeName,
        item.city,
        item.area,
        item.category,
        item.description,
        item.whyVisit,
        ...item.highlights,
      ]
        .join(' ')
        .toLowerCase();

      const matchesQuery = !q || searchable.includes(q);
      const matchesCity = selectedCity === 'all' || item.city === selectedCity;
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;

      return matchesQuery && matchesCity && matchesCategory;
    });
  }, [tables, searchQuery, selectedCity, selectedCategory]);

  const hasFilters = Boolean(searchQuery.trim()) || selectedCity !== 'all' || selectedCategory !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCity('all');
    setSelectedCategory('all');
  };

  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostTitle.trim() || !hostPlace.trim() || !hostSchedule.trim() || !hostDescription.trim()) return;

    const areaLabel = hostArea.trim() || hostCity;
    const newTable: OpenTable = {
      id: `table-${Date.now()}`,
      title: hostTitle.trim(),
      placeName: hostPlace.trim(),
      city: hostCity,
      area: areaLabel,
      address: `${areaLabel}, ${hostCity}`,
      category: hostCategory,
      locationAndTime: `${hostPlace.trim()}, ${areaLabel} • ${hostSchedule.trim()}`,
      schedule: hostSchedule.trim(),
      goingCount: '1 going',
      goingNum: 1,
      description: hostDescription.trim(),
      whyVisit: hostDescription.trim(),
      highlights: [hostCategory, 'Open to newcomers', 'Public spot'],
      bestTime: hostSchedule.trim(),
      entryInfo: 'Public venue',
      hostName: 'You',
    };

    onAddTable(newTable);
    setHostTitle('');
    setHostPlace('');
    setHostCity('Nairobi');
    setHostArea('');
    setHostCategory('Cafes & Chai');
    setHostSchedule('');
    setHostDescription('');
    setIsHostModalOpen(false);
  };

  const matchingNeighbors = useMemo(() => {
    if (!activePlace) return [];
    return neighbors.filter(
      (n) =>
        n.neighborhood.toLowerCase().includes(activePlace.area.toLowerCase()) ||
        n.neighborhood.toLowerCase().includes(activePlace.city.toLowerCase()) ||
        n.name === activePlace.hostName,
    );
  }, [activePlace, neighbors]);

  return (
    <>
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-gutter-md md:px-page-margin py-8 md:py-10 flex flex-col gap-gutter-xl">
        {/* Intro & Host CTA */}
        <section className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <p className="font-mono text-mono-sm text-light-tertiary" data-design-text-token="mono-sm">
                Kenyan third places · Cafes, parks, markets &amp; waterfronts
              </p>
              <h1
                className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance"
                data-design-text-token="display-lg"
              >
                Places to visit, unwind, and pull up a chair.
              </h1>
              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty" data-design-text-token="body-lg">
                Explore welcoming public spots across Nairobi, Mombasa, and Kisumu where you can enjoy great coffee, forest trails, live music, or join an open neighborhood table.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsHostModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            >
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                add_location_alt
              </span>
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Share a place or table
              </span>
            </button>
          </div>

          {/* Filter Bar */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 md:p-5 flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
              <div className="md:col-span-8">
                <label className="flex flex-col w-full">
                  <span className="sr-only font-label text-label-md">Search places or activities</span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined text-[20px] text-light-outline absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search places like Karura, Kilimani, Old Town, Dunga, chai, or Bao..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                    />
                  </div>
                </label>
              </div>

              <div className="md:col-span-4">
                <label className="sr-only" htmlFor="city-select">
                  City
                </label>
                <select
                  id="city-select"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                >
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city === 'all' ? 'All Kenyan cities' : city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Chips */}
            <div className="flex flex-wrap items-center gap-gutter-sm pt-1" role="group" aria-label="Filter by place type">
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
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
          </div>
        </section>

        {/* Results Header */}
        <section className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
              Showing {filteredTables.length} {filteredTables.length === 1 ? 'place' : 'places'} to visit
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-light-primary hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Clear filters
                </span>
              </button>
            )}
          </div>

          {/* Places & Open Tables Grid */}
          {filteredTables.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {filteredTables.map((place) => {
                const isJoined = joinedTableIds.includes(place.id);
                const displayGoing = place.goingNum + (isJoined ? 1 : 0);

                return (
                  <article
                    key={place.id}
                    className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden flex flex-col justify-between hover:border-light-outline transition-colors duration-state-change"
                  >
                    <div className="flex flex-col">
                      {/* 4:3 Editorial Place Photo */}
                      <button
                        type="button"
                        onClick={() => setActivePlace(place)}
                        className="aspect-[4/3] w-full bg-light-surface-container-low overflow-hidden text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                      >
                        {place.imageUrl ? (
                          <img
                            src={place.imageUrl}
                            alt={`${place.placeName} in ${place.area}, ${place.city}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-surface-enter"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 bg-light-surface-container text-light-primary">
                            <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                              park
                            </span>
                            <span className="font-title text-title-md text-center">{place.placeName}</span>
                          </div>
                        )}
                      </button>

                      {/* Card Body */}
                      <div className="p-5 flex flex-col gap-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-label text-label-md text-light-tertiary" data-design-text-token="label-md">
                            {place.area}, {place.city}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0" data-design-text-token="mono-sm">
                            {displayGoing} going
                          </span>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() => setActivePlace(place)}
                            className="text-left group cursor-pointer"
                          >
                            <h2
                              className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors duration-state-change"
                              data-design-text-token="title-lg"
                            >
                              {place.placeName}
                            </h2>
                          </button>
                          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5" data-design-text-token="body-sm">
                            Open table: {place.title} · {place.schedule}
                          </p>
                        </div>

                        <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                          {place.whyVisit}
                        </p>

                        <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                          {place.highlights.join(' · ')}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <footer className="px-5 pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setActivePlace(place)}
                        className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap cursor-pointer"
                        data-design-text-token="label-md"
                      >
                        Visitor info
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleJoinTable(place.id)}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                          isJoined
                            ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                            : 'bg-light-primary text-light-on-primary border-light-primary hover:bg-light-primary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          {isJoined ? 'check_circle' : 'event_seat'}
                        </span>
                        <span className="font-label text-label-md" data-design-text-token="label-md">
                          {isJoined ? 'Seat saved' : 'Save my seat'}
                        </span>
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-gutter-md">
              <span className="material-symbols-outlined text-[36px] text-light-outline" aria-hidden="true">
                explore_off
              </span>
              <div className="flex flex-col gap-1 max-w-md">
                <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  No places match those filters
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                  Try clearing a filter or share a favorite Kenyan cafe, park, or cultural spot of your own.
                </p>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Reset filters
                </span>
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Modal: Place Visitor Details */}
      {activePlace && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-scrim/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="place-detail-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl flex flex-col">
            {activePlace.imageUrl && (
              <div className="aspect-[16/9] w-full bg-light-surface-container-low overflow-hidden shrink-0">
                <img
                  src={activePlace.imageUrl}
                  alt={activePlace.placeName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-6 flex flex-col gap-gutter-md">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-mono-sm text-light-tertiary" data-design-text-token="mono-sm">
                    {activePlace.category} · {activePlace.area}, {activePlace.city}
                  </p>
                  <h2 id="place-detail-title" className="font-headline text-headline-md text-light-on-surface mt-0.5" data-design-text-token="headline-md">
                    {activePlace.placeName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePlace(null)}
                  aria-label="Close dialog"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty" data-design-text-token="body-lg">
                {activePlace.whyVisit}
              </p>

              {/* Practical Visitor Facts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">Location</span>
                  <span className="font-body text-body-md text-light-on-surface">{activePlace.address}</span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">Best time to go</span>
                  <span className="font-body text-body-md text-light-on-surface">{activePlace.bestTime}</span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">Entry &amp; ordering</span>
                  <span className="font-body text-body-md text-light-on-surface">{activePlace.entryInfo}</span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">Open table</span>
                  <span className="font-body text-body-md text-light-on-surface">
                    {activePlace.title} ({activePlace.schedule})
                  </span>
                </div>
              </div>

              <div>
                <h3 className="font-title text-title-md text-light-on-surface mb-1" data-design-text-token="title-md">
                  What to expect at the table
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                  {activePlace.description} Hosted by {activePlace.hostName}.
                </p>
              </div>

              {matchingNeighbors.length > 0 && (
                <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Neighbors who hang out nearby
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {matchingNeighbors.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          setActivePlace(null);
                          onSelectNeighbor(person);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change cursor-pointer"
                      >
                        <span className="font-label text-label-md text-light-on-surface">{person.name}</span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">View profile</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-2">
                <button
                  type="button"
                  onClick={() => setActivePlace(null)}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg">Close</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleJoinTable(activePlace.id)}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border transition-colors duration-state-change cursor-pointer ${
                    joinedTableIds.includes(activePlace.id)
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-primary text-light-on-primary border-light-primary hover:bg-light-primary-container'
                  }`}
                >
                  <span className="font-label text-label-lg">
                    {joinedTableIds.includes(activePlace.id) ? 'Seat saved' : 'Save my seat at this table'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Share a Place or Host an Open Table */}
      {isHostModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-scrim/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-table-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl w-full max-w-lg p-6 shadow-xl flex flex-col gap-gutter-lg">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="host-table-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                  Share a Kenyan hangout spot
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                  Recommend a cafe, park, or community spot and invite neighbors to pull up a chair.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsHostModalOpen(false)}
                aria-label="Close dialog"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleCreateTable} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Place name</span>
                <input
                  type="text"
                  required
                  value={hostPlace}
                  onChange={(e) => setHostPlace(e.target.value)}
                  placeholder="e.g. Shamba Cafe & Shop"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">City</span>
                  <select
                    value={hostCity}
                    onChange={(e) => setHostCity(e.target.value as 'Nairobi' | 'Mombasa' | 'Kisumu')}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  >
                    <option value="Nairobi">Nairobi</option>
                    <option value="Mombasa">Mombasa</option>
                    <option value="Kisumu">Kisumu</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Estate or area</span>
                  <input
                    type="text"
                    value={hostArea}
                    onChange={(e) => setHostArea(e.target.value)}
                    placeholder="e.g. Loresho"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Activity or table title</span>
                  <input
                    type="text"
                    required
                    value={hostTitle}
                    onChange={(e) => setHostTitle(e.target.value)}
                    placeholder="e.g. Weekend Chai & Chess"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">When</span>
                  <input
                    type="text"
                    required
                    value={hostSchedule}
                    onChange={(e) => setHostSchedule(e.target.value)}
                    placeholder="e.g. Sat, 11:00 AM"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Category</span>
                <select
                  value={hostCategory}
                  onChange={(e) => setHostCategory(e.target.value as PlaceCategory)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                >
                  <option value="Cafes & Chai">Cafes &amp; Chai</option>
                  <option value="Parks & Trails">Parks &amp; Trails</option>
                  <option value="Markets & Music">Markets &amp; Music</option>
                  <option value="Lakeside & Coast">Lakeside &amp; Coast</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Why visit &amp; what to bring</span>
                <textarea
                  rows={3}
                  required
                  value={hostDescription}
                  onChange={(e) => setHostDescription(e.target.value)}
                  placeholder="Describe the vibe of this spot and what neighbors can enjoy there..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                />
              </label>

              <div className="flex items-center justify-end gap-gutter-sm pt-2">
                <button
                  type="button"
                  onClick={() => setIsHostModalOpen(false)}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg">Cancel</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg">Publish place</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
