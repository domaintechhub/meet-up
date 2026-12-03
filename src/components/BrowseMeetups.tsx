import React, { useMemo, useState } from 'react';
import { KENYA_NEIGHBORHOODS, Neighbor, OPEN_TABLES } from '../data/neighbors';
import { BrowseRibbonHero } from './BrowseRibbonHero';

interface BrowseMeetupsProps {
  neighbors: Neighbor[];
  initialNeighborhood?: string;
  isPostModalOpen: boolean;
  onOpenPostModal: () => void;
  onClosePostModal: () => void;
  onAddNeighbor: (neighbor: Neighbor) => void;
  onSelectNeighbor: (neighbor: Neighbor) => void;
}

const TOPIC_OPTIONS = [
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

export const BrowseMeetups: React.FC<BrowseMeetupsProps> = ({
  neighbors,
  initialNeighborhood = 'all',
  isPostModalOpen,
  onOpenPostModal,
  onClosePostModal,
  onAddNeighbor,
  onSelectNeighbor,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState(initialNeighborhood);
  const [freeTodayOnly, setFreeTodayOnly] = useState(false);
  const [activeTopic, setActiveTopic] = useState('all');

  React.useEffect(() => {
    setSelectedNeighborhood(initialNeighborhood);
  }, [initialNeighborhood]);

  // Post Modal state
  const [postName, setPostName] = useState('');
  const [postNeighborhood, setPostNeighborhood] = useState('Kilimani');
  const [postBio, setPostBio] = useState('');
  const [postTopic, setPostTopic] = useState('Coffee');
  const [postTime, setPostTime] = useState('');

  // Say Hello Modal state
  const [helloTarget, setHelloTarget] = useState<{ name: string; spot: string; time: string } | null>(null);
  const [helloMessage, setHelloMessage] = useState('');
  const [helloSent, setHelloSent] = useState(false);

  const filteredNeighbors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return neighbors.filter((person) => {
      const searchable = [
        person.name,
        person.neighborhood,
        person.distanceLabel,
        person.statusLabel,
        person.cardBio,
        person.nextTime,
        person.defaultSpot,
        ...person.tags,
      ]
        .join(' ')
        .toLowerCase();

      const matchesQuery = !query || searchable.includes(query);
      const matchesNeighborhood = selectedNeighborhood === 'all' || person.neighborhood === selectedNeighborhood;
      const matchesTopic = activeTopic === 'all' || person.topics.includes(activeTopic);
      const matchesFree = !freeTodayOnly || person.freeToday;

      return matchesQuery && matchesNeighborhood && matchesTopic && matchesFree;
    });
  }, [neighbors, searchQuery, selectedNeighborhood, activeTopic, freeTodayOnly]);

  const hasFilters = Boolean(searchQuery.trim()) || selectedNeighborhood !== 'all' || activeTopic !== 'all' || freeTodayOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedNeighborhood('all');
    setActiveTopic('all');
    setFreeTodayOnly(false);
  };

  const scrollToDirectory = () => {
    const el = document.getElementById('directory-filters');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleQuickFilter = (neighborhood: string, topic?: string) => {
    setSelectedNeighborhood(neighborhood);
    setActiveTopic(topic || 'all');
    scrollToDirectory();
  };

  const openHelloModal = (name: string, spot: string, time: string) => {
    setHelloTarget({ name, spot, time });
    setHelloMessage(`Jambo ${name.split(' ')[0]}, I'd love to meet up around ${time} if you're still free!`);
    setHelloSent(false);
  };

  const handlePostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = postName.trim();
    const trimmedBio = postBio.trim();
    const trimmedTime = postTime.trim();
    if (!trimmedName || !trimmedBio || !trimmedTime) return;

    const initials = trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const isToday = trimmedTime.toLowerCase().includes('today');

    const newNeighbor: Neighbor = {
      id: `${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      name: trimmedName,
      initials,
      neighborhood: postNeighborhood,
      distanceLabel: `${postNeighborhood} • Just posted`,
      memberSince: `${postNeighborhood} • Just posted`,
      statusLabel: isToday ? 'Free today' : 'New',
      freeToday: isToday,
      cardBio: trimmedBio,
      fullBio: trimmedBio,
      tags: [postTopic === 'Coffee' ? 'Coffee & chai' : postTopic],
      detailInterests: [postTopic === 'Coffee' ? 'Coffee & chai' : postTopic],
      topics: [postTopic],
      nextTime: trimmedTime,
      defaultSpot: postNeighborhood,
      openTimes: [{ slot: trimmedTime, duration: 'Selected' }],
      favoriteSpots: [{ name: `${postNeighborhood} Cafe`, address: `${postNeighborhood} • Neighborhood spot` }],
    };

    onAddNeighbor(newNeighbor);
    setPostName('');
    setPostNeighborhood('Kilimani');
    setPostBio('');
    setPostTopic('Coffee');
    setPostTime('');
    onClosePostModal();
  };

  const handleHelloSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHelloSent(true);
  };

  return (
    <>
      <main id="browse" className="flex-1 flex flex-col">
        {/* Full-Bleed Curved 3D Panoramic Ribbon Hero */}
        <BrowseRibbonHero
          neighbors={neighbors}
          onSelectNeighbor={onSelectNeighbor}
          onOpenPostModal={onOpenPostModal}
          onScrollToDirectory={scrollToDirectory}
          onQuickFilter={handleQuickFilter}
        />

        <div
          id="directory-filters"
          className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-6 md:py-10 flex flex-col gap-gutter-lg md:gap-gutter-xl scroll-mt-16"
        >
          {/* Search & Topic Filter Panel */}
          <section className="flex flex-col gap-gutter-lg">
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 md:p-5 flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
              {/* Search Input */}
              <div className="md:col-span-6">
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
                    <span
                      className="material-symbols-outlined text-[20px] text-light-outline absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      id="search-input"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search interests, estates, or cafes..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                    />
                  </div>
                </label>
              </div>

              {/* Neighborhood Select */}
              <div className="md:col-span-3">
                <label className="sr-only font-label text-label-md" htmlFor="neighborhood-select" data-design-text-token="label-md">
                  Neighborhood
                </label>
                <select
                  id="neighborhood-select"
                  value={selectedNeighborhood}
                  onChange={(e) => setSelectedNeighborhood(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
                >
                  {NEIGHBORHOOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Free Today Toggle */}
              <div className="md:col-span-3 flex md:justify-end">
                <button
                  id="free-today-toggle"
                  data-component-id="chip-with-icon"
                  data-component-type="chip"
                  data-component-variant="with-icon"
                  aria-pressed={freeTodayOnly}
                  type="button"
                  onClick={() => setFreeTodayOnly((prev) => !prev)}
                  className={`w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer ${
                    freeTodayOnly
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      freeTodayOnly ? 'text-light-on-primary' : 'text-light-tertiary'
                    }`}
                    aria-hidden="true"
                  >
                    schedule
                  </span>
                  <span className="font-label text-label-md" data-design-text-token="label-md">
                    Free today only
                  </span>
                </button>
              </div>
            </div>

            {/* Topic Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible" role="group" aria-label="Filter by activity">
              {TOPIC_OPTIONS.map((topic) => {
                const isSelected = activeTopic === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveTopic(topic.id)}
                    data-component-id={isSelected ? 'chip-filter-selected' : 'chip-action'}
                    data-component-type="chip"
                    data-component-variant="filter"
                    className={`topic-chip inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full border transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span className="font-label text-label-md" data-design-text-token="label-md">
                      {topic.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Directory Results Header */}
        <section className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <p id="results-count" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
              Showing {filteredNeighbors.length} {filteredNeighbors.length === 1 ? 'neighbor' : 'neighbors'} nearby
            </p>
            {hasFilters && (
              <button
                id="clear-filters-btn"
                type="button"
                onClick={resetFilters}
                data-component-id="button-tertiary"
                data-component-type="button"
                data-component-variant="tertiary"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-light-primary hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Clear filters
                </span>
              </button>
            )}
          </div>

          {/* Neighbor Cards Grid */}
          {filteredNeighbors.length > 0 ? (
            <div id="people-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {filteredNeighbors.map((person) => (
                <article
                  key={person.id}
                  data-component-id="card-action"
                  data-component-type="card"
                  data-component-variant="action"
                  className="person-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-light-outline transition-colors duration-state-change ease-state-change"
                >
                  <div className="flex flex-col gap-3">
                    <header className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        data-no-glass="true"
                        onClick={() => onSelectNeighbor(person)}
                        className="flex items-center gap-3 min-w-0 text-left group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-md"
                      >
                        {person.avatarUrl ? (
                          <img
                            src={person.avatarUrl}
                            alt={`Portrait of ${person.name}`}
                            className="w-12 h-12 rounded-full object-cover object-top shrink-0 border border-light-outline-variant"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-title text-title-md shrink-0 border border-light-outline-variant">
                            {person.initials ||
                              person.name
                                .split(/\s+/)
                                .map((w) => w[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h2
                            className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors duration-state-change truncate"
                            data-design-text-token="title-lg"
                          >
                            {person.name}
                          </h2>
                          <p className="font-body text-body-sm text-light-on-surface-variant truncate" data-design-text-token="body-sm">
                            {person.distanceLabel}
                          </p>
                        </div>
                      </button>

                      <span
                        className={`font-label text-label-md px-2.5 py-1 rounded-full shrink-0 ${
                          person.freeToday
                            ? 'text-light-tertiary bg-light-surface-container-low'
                            : 'text-light-on-surface-variant bg-light-surface-container'
                        }`}
                        data-design-text-token="label-md"
                      >
                        {person.statusLabel}
                      </span>
                    </header>

                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                      {person.cardBio}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {person.tags.map((tag) => (
                        <span
                          key={tag}
                          className="font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant px-2.5 py-1 rounded-full"
                          data-design-text-token="label-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <footer className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate" data-design-text-token="mono-sm">
                      {person.nextTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => openHelloModal(person.name, person.defaultSpot, person.nextTime)}
                      data-component-id="button-primary"
                      data-component-type="button"
                      data-component-variant="primary"
                      className="say-hello-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change shrink-0 cursor-pointer"
                    >
                      <span className="font-label text-label-lg" data-design-text-token="label-lg">
                        Say hello
                      </span>
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          ) : (
            <div
              id="empty-state"
              className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-gutter-md"
            >
              <span className="material-symbols-outlined text-[36px] text-light-outline" aria-hidden="true">
                person_search
              </span>
              <div className="flex flex-col gap-1 max-w-md">
                <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  No neighbors match those filters
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                  Try clearing a topic or expanding your neighborhood, or post your own details to start a meetup.
                </p>
              </div>
              <button
                id="empty-clear-btn"
                type="button"
                onClick={resetFilters}
                data-component-id="button-secondary"
                data-component-type="button"
                data-component-variant="secondary"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Reset all filters
                </span>
              </button>
            </div>
          )}
        </section>

        {/* Open Tables / Featured Local Spots */}
        <section id="open-tables" className="pt-4 border-t border-light-outline-variant flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
              Open tables this week
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
              2 community spots
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {OPEN_TABLES.slice(0, 2).map((table) => (
              <article
                key={table.id}
                data-component-id="card-elevated"
                data-component-type="card"
                data-component-variant="elevated"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col justify-between gap-3"
              >
                <header className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                      {table.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant text-balance" data-design-text-token="body-sm">
                      {table.locationAndTime}
                    </p>
                  </div>
                  <span
                    className="font-mono text-mono-sm text-light-tertiary bg-light-surface-container-low px-2.5 py-1 rounded-full shrink-0"
                    data-design-text-token="mono-sm"
                  >
                    {table.goingCount}
                  </span>
                </header>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                  {table.description}
                </p>
              </article>
            ))}
          </div>
        </section>
        </div>
      </main>

      {/* Modal: Post Your Details */}
      {isPostModalOpen && (
        <div
          id="post-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-light-scrim/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="post-modal-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-t-2xl sm:rounded-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-xl flex flex-col gap-gutter-lg">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="post-modal-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                  Post your details
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                  Share what you are up for so neighbors across Kenya can invite you to meet up.
                </p>
              </div>
              <button
                id="close-post-modal"
                type="button"
                onClick={onClosePostModal}
                data-component-id="button-icon"
                data-component-type="button"
                data-component-variant="icon"
                aria-label="Close dialog"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form id="post-details-form" onSubmit={handlePostSubmit} className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label
                  data-component-id="input-field-text"
                  data-component-type="input-field"
                  data-component-variant="text"
                  className="flex flex-col gap-1.5"
                >
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Your name
                  </span>
                  <input
                    id="input-name"
                    type="text"
                    required
                    value={postName}
                    onChange={(e) => setPostName(e.target.value)}
                    placeholder="e.g. Makena Muthoni"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Neighborhood
                  </span>
                  <select
                    id="input-neighborhood"
                    value={postNeighborhood}
                    onChange={(e) => setPostNeighborhood(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  >
                    {KENYA_NEIGHBORHOODS.map((hood) => (
                      <option key={hood} value={hood}>
                        {hood}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  What would you like to meet up for?
                </span>
                <textarea
                  id="input-bio"
                  rows={3}
                  required
                  value={postBio}
                  onChange={(e) => setPostBio(e.target.value)}
                  placeholder="e.g. Looking for a morning Kenyan AA coffee buddy or someone to walk Karura Forest."
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Main activity
                  </span>
                  <select
                    id="input-topic"
                    value={postTopic}
                    onChange={(e) => setPostTopic(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  >
                    <option value="Coffee">Coffee &amp; chai</option>
                    <option value="Walks">Nature walks</option>
                    <option value="Board games">Board games &amp; Bao</option>
                    <option value="Co-working">Co-working</option>
                    <option value="Books">Books &amp; film</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    When are you free?
                  </span>
                  <input
                    id="input-time"
                    type="text"
                    required
                    value={postTime}
                    onChange={(e) => setPostTime(e.target.value)}
                    placeholder="e.g. Today, 5:00 PM"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  />
                </label>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm pt-2">
                <button
                  id="cancel-post-modal"
                  type="button"
                  onClick={onClosePostModal}
                  data-component-id="button-secondary"
                  data-component-type="button"
                  data-component-variant="secondary"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Cancel
                  </span>
                </button>
                <button
                  type="submit"
                  data-component-id="button-primary"
                  data-component-type="button"
                  data-component-variant="primary"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Publish my card
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Say Hello */}
      {helloTarget && (
        <div
          id="hello-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-light-scrim/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hello-modal-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-t-2xl sm:rounded-xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-xl flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="hello-modal-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                  Say hello to <span id="hello-target-name">{helloTarget.name}</span>
                </h2>
                <p id="hello-target-meta" className="font-mono text-mono-sm text-light-tertiary mt-1" data-design-text-token="mono-sm">
                  {helloTarget.spot} · {helloTarget.time}
                </p>
              </div>
              <button
                id="close-hello-modal"
                type="button"
                onClick={() => setHelloTarget(null)}
                data-component-id="button-icon"
                data-component-type="button"
                data-component-variant="icon"
                aria-label="Close dialog"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form id="hello-form" onSubmit={handleHelloSubmit} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  Your intro note
                </span>
                <textarea
                  id="hello-message"
                  rows={3}
                  required
                  value={helloMessage}
                  onChange={(e) => setHelloMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                />
              </label>

              {helloSent && (
                <div
                  id="hello-sent-banner"
                  className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3 text-light-tertiary font-body text-body-md"
                  data-design-text-token="body-md"
                >
                  Your note was sent. They will reply with their contact details if they are free.
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm">
                <button
                  id="cancel-hello-modal"
                  type="button"
                  onClick={() => setHelloTarget(null)}
                  data-component-id="button-secondary"
                  data-component-type="button"
                  data-component-variant="secondary"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Close
                  </span>
                </button>
                {!helloSent && (
                  <button
                    id="send-hello-btn"
                    type="submit"
                    data-component-id="button-primary"
                    data-component-type="button"
                    data-component-variant="primary"
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                  >
                    <span className="font-label text-label-lg" data-design-text-token="label-lg">
                      Send meetup note
                    </span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
