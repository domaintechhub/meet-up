import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, UserSearch } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { GeolocationStatus } from '../hooks/useGeolocation';
import { computeStatusBadge, formatRelativeSlot, isNeighborFreeToday } from '../lib/dates';
import {
  computeDistanceFromReferenceKm,
  formatNeighborLocationLabel,
  getStoredPreferredArea,
  MAX_EXACT_DISTANCE_KM,
  resolveReferenceCoords,
  setStoredPreferredArea,
} from '../lib/geo';
import { getHonestPlaceDescription, isOsmSuggestedPlace } from '../lib/placeInfo';
import { useSearchTheme } from '../hooks/useSearchTheme';
import { Coordinates, MeetupRequest } from '../types';
import { BrowseRibbonHero } from './BrowseRibbonHero';
import { PaginationControls } from './PaginationControls';
import { BrowseFilterBar, BrowseSortOption } from './browse/BrowseFilterBar';
import { HighlightText } from './browse/HighlightText';
import {
  type AdvancedNeighborFilters,
  DEFAULT_ADVANCED_FILTERS,
  matchesAdvancedNeighborFilters,
  type MobileFiltersPayload,
} from './browse/MobileApplyFiltersSheet';
import { MobilePeopleView } from './browse/MobilePeopleView';
import { EnrichedNeighbor, NeighborCard } from './browse/NeighborCard';
import { QuickPostModal } from './browse/QuickPostModal';
import { HelloTarget, SayHelloModal } from './browse/SayHelloModal';

interface BrowseMeetupsProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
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

const VALID_RADII = new Set([2, 5, 10, 25, 50]);
const BROWSE_PAGE_SIZE = 12;

export const BrowseMeetups: React.FC<BrowseMeetupsProps> = ({
  neighbors,
  openTables,
  syncIssue = false,
  syncLoading = false,
  onRetrySync,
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
  const [preferredArea, setPreferredArea] = useState<string | null>(() => getStoredPreferredArea());
  const [showElsewhere, setShowElsewhere] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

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

  const referenceCoords = useMemo(
    () => resolveReferenceCoords(userCoords, preferredArea),
    [userCoords, preferredArea],
  );
  const hasReferenceLocation = Boolean(referenceCoords);

  const rawRadius = searchParams.get('radius');
  const hasExplicitRadius = rawRadius !== null && rawRadius !== 'any';
  const radiusKm: number | null = useMemo(() => {
    if (rawRadius === 'any') return null;
    if (rawRadius) {
      const parsed = Number(rawRadius);
      if (VALID_RADII.has(parsed)) return parsed;
    }
    return hasReferenceLocation ? 10 : null;
  }, [rawRadius, hasReferenceLocation]);

  const advancedFilters = useMemo<AdvancedNeighborFilters>(() => {
    const rawMin = Number(searchParams.get('ageMin'));
    const rawMax = Number(searchParams.get('ageMax'));
    const ageMin =
      Number.isFinite(rawMin) && rawMin >= 18 && rawMin <= 80
        ? Math.round(rawMin)
        : DEFAULT_ADVANCED_FILTERS.ageMin;
    const ageMaxCandidate =
      Number.isFinite(rawMax) && rawMax >= 18 && rawMax <= 80
        ? Math.round(rawMax)
        : DEFAULT_ADVANCED_FILTERS.ageMax;
    const ageMax = Math.max(ageMin, ageMaxCandidate);

    return {
      ageMin,
      ageMax,
      includeNoAge: searchParams.get('includeNoAge') !== '0',
      hasBio: searchParams.get('bio') === '1',
      hasPhoto: searchParams.get('photo') === '1',
      hasEducation: searchParams.get('edu') === '1',
      hasPets: searchParams.get('pets') === '1',
      hasWork: searchParams.get('work') === '1',
      hasLanguages: searchParams.get('lang') === '1',
    };
  }, [searchParams]);

  const updateFilterParams = (
    updates: Partial<{
      q: string;
      neighborhood: string;
      topics: string[];
      free: boolean;
      sort: BrowseSortOption;
      radius: number | null | 'default';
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
    if ('radius' in updates) {
      if (updates.radius === 'default') {
        next.delete('radius');
      } else if (updates.radius === null) {
        next.set('radius', 'any');
      } else {
        next.set('radius', String(updates.radius));
      }
    }
    setSearchParams(next, { replace: true });
  };

  const handleApplyMobileFilters = (payload: MobileFiltersPayload) => {
    const next = new URLSearchParams(searchParams);
    if (payload.neighborhood && payload.neighborhood !== 'all') {
      next.set('neighborhood', payload.neighborhood);
    } else {
      next.delete('neighborhood');
    }
    if (payload.freeTodayOnly) {
      next.set('free', '1');
    } else {
      next.delete('free');
    }
    if (payload.topics.length > 0) {
      next.set('topic', payload.topics.join(','));
    } else {
      next.delete('topic');
    }
    if (payload.radiusKm === null) {
      next.delete('radius');
    } else {
      next.set('radius', String(payload.radiusKm));
    }

    const { advanced } = payload;
    if (advanced.ageMin > 18) next.set('ageMin', String(advanced.ageMin));
    else next.delete('ageMin');
    if (advanced.ageMax < 80) next.set('ageMax', String(advanced.ageMax));
    else next.delete('ageMax');
    if (!advanced.includeNoAge && (advanced.ageMin > 18 || advanced.ageMax < 80)) {
      next.set('includeNoAge', '0');
    } else {
      next.delete('includeNoAge');
    }

    if (advanced.hasBio) next.set('bio', '1');
    else next.delete('bio');
    if (advanced.hasPhoto) next.set('photo', '1');
    else next.delete('photo');
    if (advanced.hasEducation) next.set('edu', '1');
    else next.delete('edu');
    if (advanced.hasPets) next.set('pets', '1');
    else next.delete('pets');
    if (advanced.hasWork) next.set('work', '1');
    else next.delete('work');
    if (advanced.hasLanguages) next.set('lang', '1');
    else next.delete('lang');

    setSearchParams(next, { replace: true });
  };

  const handleChangePreferredArea = (area: string | null) => {
    setPreferredArea(area);
    setStoredPreferredArea(area);
    setShowElsewhere(false);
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
      const isFlexible = person.availability?.mode === 'flexible';
      const nextTimeLabel = isFlexible
        ? 'Ask me for times'
        : person.nextTimeIso
          ? formatRelativeSlot(person.nextTimeIso, person.nextTime)
          : person.nextTime;
      const freeToday = isFlexible ? false : isNeighborFreeToday(person);
      const statusLabel = isFlexible
        ? 'Flexible'
        : freeToday
          ? 'Free today'
          : person.nextTimeIso
            ? computeStatusBadge(person.nextTimeIso)
            : person.statusLabel;
      const distanceKm = computeDistanceFromReferenceKm(
        person.neighborhood,
        person.coords,
        referenceCoords,
      );
      const distanceLabel = formatNeighborLocationLabel(person.neighborhood, distanceKm);

      return {
        ...person,
        nextTime: nextTimeLabel,
        freeToday,
        statusLabel,
        distanceLabel,
        distanceKm,
      };
    });
  }, [neighbors, referenceCoords]);

  const hasAdvancedFilters =
    advancedFilters.ageMin > 18 ||
    advancedFilters.ageMax < 80 ||
    advancedFilters.hasBio ||
    advancedFilters.hasPhoto ||
    advancedFilters.hasEducation ||
    advancedFilters.hasPets ||
    advancedFilters.hasWork ||
    advancedFilters.hasLanguages;

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    selectedNeighborhood !== 'all' ||
    selectedTopics.length > 0 ||
    freeTodayOnly ||
    sortBy !== 'soonest' ||
    rawRadius !== null ||
    hasAdvancedFilters;

  const { themeStyle } = useSearchTheme(searchQuery, selectedTopics);

  const {
    matchingNeighbors,
    displayNeighbors,
    isGroupedByDistance,
    nearYouNeighbors,
    elsewhereNeighbors,
  } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const sortList = (list: EnrichedNeighbor[]) =>
      [...list].sort((a, b) => {
        if (sortBy === 'nearest') {
          if (a.distanceKm === null && b.distanceKm === null) return 0;
          if (a.distanceKm === null) return 1;
          if (b.distanceKm === null) return -1;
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
      const matchesAdvanced = matchesAdvancedNeighborFilters(person, advancedFilters);
      const matchesDistance =
        !hasExplicitRadius ||
        radiusKm === null ||
        !hasReferenceLocation ||
        (person.distanceKm !== null && person.distanceKm <= radiusKm);

      if (
        matchesQuery &&
        matchesNeighborhood &&
        matchesTopic &&
        matchesFree &&
        matchesAdvanced &&
        matchesDistance
      ) {
        matching.push(person);
      } else {
        nonMatching.push(person);
      }
    }

    const sortedMatching = sortList(matching);
    const sortedNonMatching = hasFilters ? sortList(nonMatching) : [];

    const shouldGroup =
      hasReferenceLocation && (sortBy === 'nearest' || radiusKm !== null);
    const maxNearKm = radiusKm ?? MAX_EXACT_DISTANCE_KM;

    const nearYou: EnrichedNeighbor[] = [];
    const elsewhere: EnrichedNeighbor[] = [];
    if (shouldGroup) {
      for (const person of sortedMatching) {
        if (person.distanceKm !== null && person.distanceKm <= maxNearKm) {
          nearYou.push(person);
        } else {
          elsewhere.push(person);
        }
      }
    }

    return {
      matchingNeighbors: sortedMatching,
      displayNeighbors: [
        ...sortedMatching.map((person) => ({ person, isMatch: true })),
        ...sortedNonMatching.map((person) => ({ person, isMatch: false })),
      ],
      isGroupedByDistance: shouldGroup,
      nearYouNeighbors: nearYou,
      elsewhereNeighbors: elsewhere,
    };
  }, [
    enrichedNeighbors,
    searchQuery,
    selectedNeighborhood,
    selectedTopics,
    freeTodayOnly,
    sortBy,
    hasFilters,
    hasReferenceLocation,
    hasExplicitRadius,
    radiusKm,
    advancedFilters,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    selectedNeighborhood,
    rawTopicParam,
    freeTodayOnly,
    sortBy,
    radiusKm,
    preferredArea,
    advancedFilters,
  ]);

  const activeTotalCount = isGroupedByDistance ? nearYouNeighbors.length : displayNeighbors.length;
  const maxPage = Math.max(1, Math.ceil(activeTotalCount / BROWSE_PAGE_SIZE));
  const safePage = Math.min(currentPage, maxPage);
  const pageStart = (safePage - 1) * BROWSE_PAGE_SIZE;
  const pagedNearYouNeighbors = useMemo(
    () => nearYouNeighbors.slice(pageStart, pageStart + BROWSE_PAGE_SIZE),
    [nearYouNeighbors, pageStart],
  );
  const pagedDisplayNeighbors = useMemo(
    () => displayNeighbors.slice(pageStart, pageStart + BROWSE_PAGE_SIZE),
    [displayNeighbors, pageStart],
  );

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    document.getElementById('directory-filters')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetFilters = () => {
    const hadFilters = hasFilters;
    setSearchParams({}, { replace: true });
    setShowElsewhere(false);
    setCurrentPage(1);
    if (!hadFilters) {
      onRetrySync?.();
    }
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
      openTimes: person.openTimes,
      isFlexible: person.availability?.mode === 'flexible',
      timezone: person.availability?.timezone,
      userId: person.userId,
      isOwnPost: person.isOwnPost,
    });
  };

  const handleMobileBack = () => {
    const fromState = (location.state as { from?: unknown } | null)?.from;
    if (
      typeof fromState === 'string' &&
      fromState.startsWith('/') &&
      !fromState.startsWith('//') &&
      !fromState.startsWith('/browse')
    ) {
      navigate(fromState);
      return;
    }
    if (location.key !== 'default') {
      navigate(-1);
      return;
    }
    navigate(location.search ? '/browse' : '/');
  };

  return (
    <>
      <main id="main-content" tabIndex={-1} style={themeStyle} className="flex-1 flex flex-col focus:outline-none">
        <MobilePeopleView
          neighbors={matchingNeighbors}
          allNeighborsCount={enrichedNeighbors.length}
          syncLoading={syncLoading}
          syncIssue={syncIssue}
          onRetrySync={onRetrySync}
          selectedNeighborhood={selectedNeighborhood}
          freeTodayOnly={freeTodayOnly}
          selectedTopics={selectedTopics}
          radiusKm={radiusKm}
          hasExplicitRadius={hasExplicitRadius}
          hasReferenceLocation={hasReferenceLocation}
          advancedFilters={advancedFilters}
          favoritePersonIds={favoritePersonIds}
          onBack={handleMobileBack}
          onSelectNeighbor={onSelectNeighbor}
          onToggleFavorite={onToggleFavoritePerson}
          onSayHello={openHelloModal}
          onChangeNeighborhood={(neighborhood) => updateFilterParams({ neighborhood })}
          onToggleFreeToday={() => updateFilterParams({ free: !freeTodayOnly })}
          onRequestLocation={onRequestLocation}
          onApplyFilters={handleApplyMobileFilters}
          onResetFilters={resetFilters}
          hasFilters={hasFilters}
          onOpenPostModal={onOpenPostModal}
          onNotify={onNotify}
        />

        <div className="hidden md:flex flex-1 flex-col">
          {neighbors.length === 0 ? (
            syncIssue ? (
              <section className="relative w-full overflow-hidden bg-light-surface-container-lowest border-b border-light-outline-variant pt-8 pb-6 md:pt-12 md:pb-8">
                <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin flex flex-col items-center text-center gap-4 py-10">
                  <h1 className="font-headline text-headline-lg text-light-on-surface">{t('browse.loadErrorTitle')}</h1>
                  <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                    {t('browse.loadErrorBody')}
                  </p>
                  {onRetrySync ? (
                    <button
                      type="button"
                      onClick={onRetrySync}
                      className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                    >
                      <span className="font-label text-label-lg">{t('places.retry')}</span>
                    </button>
                  ) : null}
                </div>
              </section>
            ) : syncLoading ? (
              <section className="relative w-full overflow-hidden bg-light-surface-container-lowest border-b border-light-outline-variant pt-8 pb-6 md:pt-12 md:pb-8">
                <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin flex flex-col items-center text-center gap-4 py-10">
                  <h1 className="font-headline text-headline-lg text-light-on-surface">{t('browse.loadingTitle')}</h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">{t('browse.loadingBody')}</p>
                </div>
              </section>
            ) : (
              <section className="relative w-full overflow-hidden bg-light-surface-container-lowest border-b border-light-outline-variant pt-8 pb-6 md:pt-12 md:pb-8">
                <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin flex flex-col items-center text-center gap-4 py-10">
                  <p className="font-mono text-mono-sm text-light-on-surface-variant tracking-wide">{t('browse.emptyKicker')}</p>
                  <h1 className="font-headline text-headline-lg text-light-on-surface">{t('browse.emptyTitle')}</h1>
                  <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                    {t('browse.emptyBody')}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenPostModal}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="font-label text-label-lg">{t('browse.beFirst')}</span>
                  </button>
                </div>
              </section>
            )
          ) : (
            <BrowseRibbonHero
              neighbors={neighbors}
              onSelectNeighbor={onSelectNeighbor}
              onOpenPostModal={onOpenPostModal}
              onScrollToDirectory={scrollToDirectory}
              onQuickFilter={handleQuickFilter}
            />
          )}

        <div
          id="directory-filters"
          className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-gutter-lg md:gap-gutter-xl scroll-mt-16"
        >
          <section className="flex flex-col gap-gutter-lg">
            <BrowseFilterBar
              searchQuery={searchQuery}
              selectedNeighborhood={selectedNeighborhood}
              selectedTopics={selectedTopics}
              freeTodayOnly={freeTodayOnly}
              sortBy={sortBy}
              radiusKm={radiusKm}
              preferredArea={preferredArea}
              geoStatus={geoStatus}
              geoError={geoError}
              onChangeSearch={(q) => updateFilterParams({ q })}
              onChangeNeighborhood={(neighborhood) => updateFilterParams({ neighborhood })}
              onChangeSort={(sort) => updateFilterParams({ sort })}
              onChangeRadius={(nextRadius) => updateFilterParams({ radius: nextRadius })}
              onChangePreferredArea={handleChangePreferredArea}
              onToggleFreeToday={() => updateFilterParams({ free: !freeTodayOnly })}
              onToggleTopic={toggleTopic}
              onRequestLocation={onRequestLocation}
              onClearLocation={onClearLocation}
            />
          </section>

          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <p id="results-count" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
                {isGroupedByDistance
                  ? `Showing ${nearYouNeighbors.length} ${nearYouNeighbors.length === 1 ? 'neighbor' : 'neighbors'} near you${elsewhereNeighbors.length > 0 ? ` · ${elsewhereNeighbors.length} elsewhere in Kenya` : ''}`
                  : `Showing ${matchingNeighbors.length} ${matchingNeighbors.length === 1 ? 'neighbor' : 'neighbors'}${hasReferenceLocation ? ' nearby' : ' across Kenya'}`}
              </p>
              {hasFilters && (
                <button
                  id="clear-filters-btn"
                  type="button"
                  onClick={resetFilters}
                  data-component-id="button-tertiary"
                  data-component-type="button"
                  data-component-variant="tertiary"
                  className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-md text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] transition-[color,background-color] duration-[var(--theme-transition-duration,250ms)] motion-reduce:transition-none cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    {t('browse.clearFilters')}
                  </span>
                </button>
              )}
            </div>

            {matchingNeighbors.length > 0 ? (
              isGroupedByDistance ? (
                <div className="flex flex-col gap-8">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-title text-title-lg text-light-on-surface">
                        Near you {radiusKm !== null ? `(within ${radiusKm} km)` : ''}
                      </h2>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {nearYouNeighbors.length} {nearYouNeighbors.length === 1 ? 'neighbor' : 'neighbors'}
                      </span>
                    </div>

                    {nearYouNeighbors.length > 0 ? (
                      <>
                        <div id="people-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                          {pagedNearYouNeighbors.map((person) => (
                            <NeighborCard
                              key={person.id}
                              person={person}
                              searchQuery={searchQuery}
                              isFavorite={favoritePersonIds.includes(person.id)}
                              onSelectNeighbor={onSelectNeighbor}
                              onToggleFavorite={onToggleFavoritePerson}
                              onSayHello={openHelloModal}
                            />
                          ))}
                        </div>
                        <PaginationControls
                          currentPage={safePage}
                          totalItems={nearYouNeighbors.length}
                          pageSize={BROWSE_PAGE_SIZE}
                          itemLabel="neighbors"
                          onPageChange={handlePageChange}
                        />
                      </>
                    ) : (
                      <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          No neighbors found within {radiusKm ?? MAX_EXACT_DISTANCE_KM} km of your selected area yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => updateFilterParams({ radius: null })}
                          className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container cursor-pointer"
                        >
                          Show any distance
                        </button>
                      </div>
                    )}
                  </div>

                  {elsewhereNeighbors.length > 0 && (
                    <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-4">
                      <button
                        type="button"
                        aria-expanded={showElsewhere}
                        onClick={() => setShowElsewhere((prev) => !prev)}
                        className="self-start inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
                      >
                        {showElsewhere ? (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>Elsewhere in Kenya ({elsewhereNeighbors.length})</span>
                      </button>

                      {showElsewhere && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                          {elsewhereNeighbors.map((person) => (
                            <NeighborCard
                              key={person.id}
                              person={person}
                              searchQuery={searchQuery}
                              isFavorite={favoritePersonIds.includes(person.id)}
                              onSelectNeighbor={onSelectNeighbor}
                              onToggleFavorite={onToggleFavoritePerson}
                              onSayHello={openHelloModal}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  <div id="people-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                    {pagedDisplayNeighbors.map(({ person, isMatch }) => (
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
                  <PaginationControls
                    currentPage={safePage}
                    totalItems={displayNeighbors.length}
                    pageSize={BROWSE_PAGE_SIZE}
                    itemLabel="neighbors"
                    onPageChange={handlePageChange}
                  />
                </div>
              )
            ) : (
              <div
                id="empty-state"
                className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-gutter-md"
              >
                <UserSearch className="w-9 h-9 text-light-outline" aria-hidden="true" />
                {hasFilters ? (
                  <>
                    <div className="flex flex-col gap-1 max-w-md">
                      <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                        No neighbors match those filters
                      </h2>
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
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                    >
                      <span className="font-label text-label-lg" data-design-text-token="label-lg">
                        Reset all filters
                      </span>
                    </button>
                  </>
                ) : syncIssue ? (
                  <>
                    <div className="flex flex-col gap-1 max-w-md">
                      <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                        {t('browse.loadErrorTitle')}
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                        {t('browse.loadErrorBody')}
                      </p>
                    </div>
                    {onRetrySync && (
                      <button
                        id="empty-clear-btn"
                        type="button"
                        onClick={onRetrySync}
                        data-component-id="button-secondary"
                        data-component-type="button"
                        data-component-variant="secondary"
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                      >
                        <span className="font-label text-label-lg" data-design-text-token="label-lg">
                          Retry
                        </span>
                      </button>
                    )}
                  </>
                ) : syncLoading ? (
                  <div className="flex flex-col gap-1 max-w-md">
                    <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                      {t('browse.loadingTitle')}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                      {t('browse.loadingBody')}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1 max-w-md">
                      <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                        {t('browse.emptyTitle')}
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                        {t('browse.emptyBody')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {onRetrySync && (
                        <button
                          id="empty-clear-btn"
                          type="button"
                          onClick={onRetrySync}
                          data-component-id="button-secondary"
                          data-component-type="button"
                          data-component-variant="secondary"
                          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                        >
                          <span className="font-label text-label-lg" data-design-text-token="label-lg">
                            Show all neighbors
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onOpenPostModal}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:opacity-95 transition-opacity cursor-pointer"
                      >
                        <span className="font-label text-label-lg" data-design-text-token="label-lg">
                          Post your details
                        </span>
                      </button>
                    </div>
                  </>
                )}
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

                const isSuggested = isOsmSuggestedPlace(table);
                const honestDescription = getHonestPlaceDescription(table);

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
                      <div className="min-w-0">
                        <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                          <HighlightText text={isSuggested ? table.placeName : table.title} query={searchQuery} />
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant text-balance" data-design-text-token="body-sm">
                          <HighlightText
                            text={isSuggested ? `${table.area}, ${table.city}` : table.locationAndTime}
                            query={searchQuery}
                          />
                        </p>
                      </div>
                      <span
                        className="font-mono text-mono-sm text-light-tertiary bg-light-surface-container-low px-2.5 py-1 rounded-full shrink-0"
                        data-design-text-token="mono-sm"
                      >
                        {isSuggested ? 'Public place' : table.goingCount}
                      </span>
                    </header>
                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                      <HighlightText text={honestDescription} query={searchQuery} />
                    </p>
                    {isSuggested ? (
                      <p className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
                        Suggested public place · not a hosted event
                      </p>
                    ) : table.hostName ? (
                      <p className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
                        Hosted by <HighlightText text={table.hostName} query={searchQuery} />
                      </p>
                    ) : null}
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
