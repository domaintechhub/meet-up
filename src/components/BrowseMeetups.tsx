import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { UserSearch } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { GeolocationStatus } from '../hooks/useGeolocation';
import { computeStatusBadge, formatRelativeSlot, isSameLocalDay } from '../lib/dates';
import { computeNeighborDistanceKm, formatDistanceKm } from '../lib/geo';
import { useSearchTheme } from '../hooks/useSearchTheme';
import { Coordinates, MeetupRequest } from '../types';
import { BrowseRibbonHero } from './BrowseRibbonHero';
import { BrowseFilterBar, BrowseSortOption } from './browse/BrowseFilterBar';
import { HighlightText } from './browse/HighlightText';
import { MobilePeopleView } from './browse/MobilePeopleView';
import { EnrichedNeighbor, NeighborCard } from './browse/NeighborCard';
import { QuickPostModal } from './browse/QuickPostModal';
import { HelloTarget, SayHelloModal } from './browse/SayHelloModal';

interface BrowseMeetupsProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  userCoords: Coordinates | null;
  geoStatus: GeolocationStatus;
  geoError: string | null;
  favoritePersonIds: string[];
  onToggleFavoritePerson: (personId: string) => void;
  onRequestLocation: () => void;
  onClearLocation: () => void;
  isPostModalOpen: boolean;
  onOpenPostModal: () => void;
  onClosePostModal: () => void;
  onAddNeighbor: (neighbor: Neighbor) => Promise<boolean> | boolean | void;
  onSelectNeighbor: (neighbor: Neighbor) => void;
  onSendRequest: (request: MeetupRequest) => Promise<boolean> | boolean | void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const BrowseMeetups: React.FC<BrowseMeetupsProps> = ({
  neighbors,
  openTables,
  userCoords,
  geoStatus,
  geoError,
  favoritePersonIds,
  onToggleFavoritePerson,
  onRequestLocation,
  onClearLocation,
  isPostModalOpen,
  onOpenPostModal,
  onClosePostModal,
  onAddNeighbor,
  onSelectNeighbor,
  onSendRequest,
  onNotify,
}) => {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [helloTarget, setHelloTarget] = useState<HelloTarget | null>(null);

  const searchQuery = searchParams.get('q') ?? '';
  const selectedNeighborhood = searchParams.get('neighborhood') ?? 'all';
  const rawTopicParam = searchParams.get('topic') ?? '';
  const selectedTopics = useMemo(() => {
    if (!rawTopicParam || rawTopicParam === 'all') return [];
    return rawTopicParam
      .split(',')
      .map((topic) => topic.trim())
      .filter(Boolean);
  }, [rawTopicParam]);
  const freeTodayOnly = searchParams.get('free') === '1';
  const rawSort = searchParams.get('sort');
  const sortBy: BrowseSortOption =
    rawSort === 'nearest' || rawSort === 'newest' || rawSort === 'soonest' ? rawSort : 'soonest';

  const updateFilterParams = (
    updates: Partial<{
      q: string;
      neighborhood: string;
      topics: string[];
      free: boolean;
      sort: BrowseSortOption;
    }>,
  ) => {
    const next = new URLSearchParams(searchParams);
    if ('q' in updates) {
      if (updates.q) next.set('q', updates.q);
      else next.delete('q');
    }
    if ('neighborhood' in updates) {
      if (updates.neighborhood && updates.neighborhood !== 'all') {
        next.set('neighborhood', updates.neighborhood);
      } else {
        next.delete('neighborhood');
      }
    }
    if ('topics' in updates) {
      if (updates.topics && updates.topics.length > 0) {
        next.set('topic', updates.topics.join(','));
      } else {
        next.delete('topic');
      }
    }
    if ('free' in updates) {
      if (updates.free) next.set('free', '1');
      else next.delete('free');
    }
    if ('sort' in updates) {
      if (updates.sort && updates.sort !== 'soonest') {
        next.set('sort', updates.sort);
      } else {
        next.delete('sort');
      }
    }
    setSearchParams(next, { replace: true });
  };

  const toggleTopic = (topicId: string) => {
    if (topicId === 'all') {
      updateFilterParams({ topics: [] });
      return;
    }
    const exists = selectedTopics.includes(topicId);
    const nextTopics = exists
      ? selectedTopics.filter((item) => item !== topicId)
      : [...selectedTopics, topicId];
    updateFilterParams({ topics: nextTopics });
  };

  const enrichedNeighbors = useMemo<EnrichedNeighbor[]>(() => {
    return neighbors.map((person) => {
      const nextTimeLabel = person.nextTimeIso
        ? formatRelativeSlot(person.nextTimeIso, person.nextTime)
        : person.nextTime;
      const freeToday = person.nextTimeIso ? isSameLocalDay(person.nextTimeIso) : person.freeToday;
      const statusLabel = freeToday
        ? 'Free today'
        : person.nextTimeIso
          ? computeStatusBadge(person.nextTimeIso)
          : person.statusLabel;
      const distanceKm = computeNeighborDistanceKm(person.neighborhood, person.coords, userCoords);
      const distanceLabel = `${person.neighborhood} · ${formatDistanceKm(distanceKm)} · approx. area`;

      return {
        ...person,
        nextTime: nextTimeLabel,
        freeToday,
        statusLabel,
        distanceLabel,
        distanceKm,
      };
    });
  }, [neighbors, userCoords]);

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    selectedNeighborhood !== 'all' ||
    selectedTopics.length > 0 ||
    freeTodayOnly ||
    sortBy !== 'soonest';

  const { themeStyle } = useSearchTheme(searchQuery, selectedTopics);

  const { matchingNeighbors, displayNeighbors } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const sortList = (list: EnrichedNeighbor[]) =>
      [...list].sort((a, b) => {
        if (sortBy === 'nearest') {
          return a.distanceKm - b.distanceKm;
        }
        if (sortBy === 'newest') {
          return new Date(b.memberSinceIso).getTime() - new Date(a.memberSinceIso).getTime();
        }
        return new Date(a.nextTimeIso).getTime() - new Date(b.nextTimeIso).getTime();
      });

    const matching: EnrichedNeighbor[] = [];
    const nonMatching: EnrichedNeighbor[] = [];

    for (const person of enrichedNeighbors) {
      const searchable = [
        person.name,
        person.neighborhood,
        person.distanceLabel,
        person.statusLabel,
        person.cardBio,
        person.nextTime,
        person.defaultSpot,
        ...person.tags,
        ...person.topics,
      ]
        .join(' ')
        .toLowerCase();

      const matchesQuery = !query || searchable.includes(query);
      const matchesNeighborhood = selectedNeighborhood === 'all' || person.neighborhood === selectedNeighborhood;
      const matchesTopic =
        selectedTopics.length === 0 || selectedTopics.some((topic) => person.topics.includes(topic));
      const matchesFree = !freeTodayOnly || person.freeToday;

      if (matchesQuery && matchesNeighborhood && matchesTopic && matchesFree) {
        matching.push(person);
      } else {
        nonMatching.push(person);
      }
    }

    const sortedMatching = sortList(matching);
    const sortedNonMatching = hasFilters ? sortList(nonMatching) : [];

    return {
      matchingNeighbors: sortedMatching,
      displayNeighbors: [
        ...sortedMatching.map((person) => ({ person, isMatch: true })),
        ...sortedNonMatching.map((person) => ({ person, isMatch: false })),
      ],
    };
  }, [enrichedNeighbors, searchQuery, selectedNeighborhood, selectedTopics, freeTodayOnly, sortBy, hasFilters]);

  const resetFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const scrollToDirectory = () => {
    const el = document.getElementById('directory-filters');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleQuickFilter = (neighborhood: string, topic?: string) => {
    updateFilterParams({
      neighborhood,
      topics: topic && topic !== 'all' ? [topic] : [],
    });
    scrollToDirectory();
  };

  const openHelloModal = (person: EnrichedNeighbor) => {
    setHelloTarget({
      id: person.id,
      name: person.name,
      avatarUrl: person.avatarUrl,
      neighborhood: person.neighborhood,
      spot: person.defaultSpot,
      time: person.nextTime,
      nextTimeIso: person.nextTimeIso,
      userId: person.userId,
      isOwnPost: person.isOwnPost,
    });
  };

  const handleMobileBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <>
      <main id="main-content" tabIndex={-1} style={themeStyle} className="flex-1 flex flex-col focus:outline-none">
        <MobilePeopleView
          neighbors={matchingNeighbors}
          allNeighborsCount={enrichedNeighbors.length}
          selectedNeighborhood={selectedNeighborhood}
          freeTodayOnly={freeTodayOnly}
          favoritePersonIds={favoritePersonIds}
          onBack={handleMobileBack}
          onSelectNeighbor={onSelectNeighbor}
          onToggleFavorite={onToggleFavoritePerson}
          onSayHello={openHelloModal}
          onChangeNeighborhood={(neighborhood) => updateFilterParams({ neighborhood })}
          onToggleFreeToday={() => updateFilterParams({ free: !freeTodayOnly })}
          onResetFilters={resetFilters}
          onOpenPostModal={onOpenPostModal}
          onNotify={onNotify}
        />

        <div className="hidden md:flex flex-1 flex-col">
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
          <section className="flex flex-col gap-gutter-lg">
            <BrowseFilterBar
              searchQuery={searchQuery}
              selectedNeighborhood={selectedNeighborhood}
              selectedTopics={selectedTopics}
              freeTodayOnly={freeTodayOnly}
              sortBy={sortBy}
              geoStatus={geoStatus}
              geoError={geoError}
              onChangeSearch={(q) => updateFilterParams({ q })}
              onChangeNeighborhood={(neighborhood) => updateFilterParams({ neighborhood })}
              onChangeSort={(sort) => updateFilterParams({ sort })}
              onToggleFreeToday={() => updateFilterParams({ free: !freeTodayOnly })}
              onToggleTopic={toggleTopic}
              onRequestLocation={onRequestLocation}
              onClearLocation={onClearLocation}
            />
          </section>

          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <p id="results-count" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
                Showing {matchingNeighbors.length} {matchingNeighbors.length === 1 ? 'neighbor' : 'neighbors'} nearby
              </p>
              {hasFilters && (
                <button
                  id="clear-filters-btn"
                  type="button"
                  onClick={resetFilters}
                  data-component-id="button-tertiary"
                  data-component-type="button"
                  data-component-variant="tertiary"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] transition-[color,background-color] duration-[var(--theme-transition-duration,250ms)] motion-reduce:transition-none cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    {t('browse.clearFilters')}
                  </span>
                </button>
              )}
            </div>

            {matchingNeighbors.length > 0 ? (
              <div id="people-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                {displayNeighbors.map(({ person, isMatch }) => (
                  <NeighborCard
                    key={person.id}
                    person={person}
                    searchQuery={searchQuery}
                    isDimmed={hasFilters && !isMatch}
                    isFavorite={favoritePersonIds.includes(person.id)}
                    onSelectNeighbor={onSelectNeighbor}
                    onToggleFavorite={onToggleFavoritePerson}
                    onSayHello={openHelloModal}
                  />
                ))}
              </div>
            ) : (
              <div
                id="empty-state"
                className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-gutter-md"
              >
                <UserSearch className="w-9 h-9 text-light-outline" aria-hidden="true" />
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

          <section id="open-tables" className="pt-4 border-t border-light-outline-variant flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                Open tables this week
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
                {Math.min(openTables.length, 2)} community {Math.min(openTables.length, 2) === 1 ? 'spot' : 'spots'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
              {openTables.slice(0, 2).map((table) => {
                const normalizedQuery = searchQuery.trim().toLowerCase();
                const tableSearchable = [
                  table.title,
                  table.locationAndTime,
                  table.hostName,
                  table.description,
                  table.area,
                  table.city,
                ]
                  .join(' ')
                  .toLowerCase();
                const tableDimmed = Boolean(normalizedQuery) && !tableSearchable.includes(normalizedQuery);

                return (
                  <article
                    key={table.id}
                    data-component-id="card-elevated"
                    data-component-type="card"
                    data-component-variant="elevated"
                    className={`bg-light-surface-container-lowest border rounded-lg p-5 flex flex-col justify-between gap-3 transition-[border-color,opacity] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none ${
                      tableDimmed
                        ? 'opacity-70 border-light-outline-variant hover:opacity-95'
                        : 'border-light-outline-variant hover:border-[var(--color-accent-border)]'
                    }`}
                  >
                    <header className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                          <HighlightText text={table.title} query={searchQuery} />
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant text-balance" data-design-text-token="body-sm">
                          <HighlightText text={table.locationAndTime} query={searchQuery} />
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
                      <HighlightText text={table.description} query={searchQuery} />
                    </p>
                    {table.hostName && (
                      <p className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
                        Hosted by <HighlightText text={table.hostName} query={searchQuery} />
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
        </div>
      </main>

      <QuickPostModal
        isOpen={isPostModalOpen}
        userCoords={userCoords}
        onClose={onClosePostModal}
        onAddNeighbor={onAddNeighbor}
      />

      <SayHelloModal
        target={helloTarget}
        onClose={() => setHelloTarget(null)}
        onSendRequest={onSendRequest}
      />
    </>
  );
};
