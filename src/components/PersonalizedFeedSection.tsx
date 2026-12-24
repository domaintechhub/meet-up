import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BellRing, LocateFixed, Sparkles, Users } from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import type { GeolocationStatus } from '../hooks/useGeolocation';
import { usePlacesSearch } from '../hooks/usePlacesSearch';
import { useRetentionData } from '../hooks/useRetention';
import { formatDistanceKm, haversineKm, resolveReferenceCoords } from '../lib/geo';
import { mergeTablesWithNearbyRecreated, recreateNearbyOpenTables } from '../lib/nearbyOpenPlaces';
import { isWithinKenyaBounds } from '../lib/placesSearch';
import { buildPersonalizedFeed } from '../lib/retentionService';
import { dedupeTableCardsForDisplay } from '../lib/tableImages';
import type { Coordinates } from '../types';
import { SafeImage } from './SafeImage';
import { getMemberAvatarAlt } from '../lib/placeInfo';
import { OpenTableCard } from './tables/OpenTableCard';

interface PersonalizedFeedSectionProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  syncLoading?: boolean;
  userCoords?: Coordinates | null;
  geoStatus?: GeolocationStatus;
  joinedTableIds?: string[];
  waitlistTableIds?: string[];
  favoriteTableIds?: string[];
  onRequestLocation?: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
  onToggleJoinTable?: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleWaitlistTable?: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable?: (tableId: string) => Promise<boolean> | boolean | void;
  onRegisterRecreatedTables?: (tables: OpenTable[]) => void;
}

export const PersonalizedFeedSection: React.FC<PersonalizedFeedSectionProps> = ({
  neighbors,
  openTables,
  syncLoading = false,
  userCoords = null,
  geoStatus = 'idle',
  joinedTableIds = [],
  waitlistTableIds = [],
  favoriteTableIds = [],
  onRequestLocation,
  onSelectNeighbor,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onRegisterRecreatedTables,
}) => {
  const t = useT();
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { dataSaver } = usePreferences();
  const { follows } = useRetentionData(auth?.user?.id);

  const referenceCoords = useMemo(
    () => resolveReferenceCoords(userCoords, null),
    [userCoords],
  );

  const placesSearch = usePlacesSearch({
    localTables: openTables,
    allTables: openTables,
  });
  const lastSearchedCoordsRef = useRef<Coordinates | null>(null);

  useEffect(() => {
    if (!referenceCoords || dataSaver || !isWithinKenyaBounds(referenceCoords)) return;
    if (
      lastSearchedCoordsRef.current &&
      haversineKm(lastSearchedCoordsRef.current, referenceCoords) < 0.8
    ) {
      return;
    }

    lastSearchedCoordsRef.current = referenceCoords;
    placesSearch.searchNear(referenceCoords, {
      radiusKm: 10,
      limit: 8,
      areaLabel: 'your area',
      requirePrivacyConsent: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceCoords, dataSaver]);

  const recreatedNearby = useMemo(
    () => recreateNearbyOpenTables(placesSearch.results, openTables, referenceCoords),
    [placesSearch.results, openTables, referenceCoords],
  );

  useEffect(() => {
    if (recreatedNearby.length > 0 && onRegisterRecreatedTables) {
      onRegisterRecreatedTables(recreatedNearby);
    }
  }, [onRegisterRecreatedTables, recreatedNearby]);

  const mergedTables = useMemo(
    () => mergeTablesWithNearbyRecreated(openTables, recreatedNearby),
    [openTables, recreatedNearby],
  );

  const feed = useMemo(
    () =>
      buildPersonalizedFeed({
        neighbors,
        openTables: mergedTables,
        follows,
        userCoords,
        maxNeighbors: 3,
        maxTables: 3,
      }),
    [follows, neighbors, mergedTables, userCoords],
  );

  const displayTables = useMemo(
    () => dedupeTableCardsForDisplay(feed.matchedTables),
    [feed.matchedTables],
  );

  const nearbyStatusBanner = useMemo(() => {
    if (!referenceCoords || dataSaver) return null;
    if (placesSearch.state === 'loading') {
      return (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-light-outline-variant bg-light-surface-container-low px-4 py-3 font-body text-body-sm text-light-on-surface-variant flex items-center gap-2.5"
        >
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full border-2 border-light-primary/30 border-t-light-primary animate-spin shrink-0"
          />
          <span>{t('places.loading', { area: 'your area' })}</span>
        </div>
      );
    }
    if (placesSearch.state === 'error' || placesSearch.state === 'rateLimited') {
      const msg =
        placesSearch.state === 'rateLimited'
          ? t('places.rateLimitedError')
          : placesSearch.errorMessage || t('places.providerError');
      return (
        <div
          role="alert"
          className="rounded-xl border border-light-error/30 bg-light-error-container/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm text-light-on-surface">{msg}</p>
          <button
            type="button"
            data-no-glass="true"
            onClick={() => placesSearch.retry()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-primary cursor-pointer"
          >
            {t('places.retry')}
          </button>
        </div>
      );
    }
    if (placesSearch.state === 'empty' || placesSearch.state === 'filtered-out') {
      return (
        <div
          role="status"
          className="rounded-xl border border-light-outline-variant bg-light-surface-container-low px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {t('places.emptyMessage', { area: 'your area' })}
          </p>
          <button
            type="button"
            data-no-glass="true"
            onClick={() => placesSearch.retry()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-primary cursor-pointer"
          >
            {t('places.retry')}
          </button>
        </div>
      );
    }
    return null;
  }, [dataSaver, placesSearch, referenceCoords, t]);

  if (feed.matchedNeighbors.length === 0 && displayTables.length === 0) {
    if (syncLoading) {
      return (
        <section
          aria-label="Loading local recommendations"
          aria-busy="true"
          className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-2"
        >
          <div className="rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4 sm:p-6 min-h-[340px] flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <div className="h-4 w-40 rounded-full bg-light-surface-container-high animate-pulse motion-reduce:animate-none" />
              <div className="h-8 w-64 rounded-lg bg-light-surface-container-high animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-[200px] rounded-xl bg-light-surface-container-high animate-pulse motion-reduce:animate-none"
                />
              ))}
            </div>
          </div>
        </section>
      );
    }
    return (
      <section
        aria-label="Personalize your feed"
        className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-2"
      >
        <div className="rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Follow neighborhoods to personalise this
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              We do not pre-populate neighborhoods or hosted events. Follow areas you visit or share your location when you choose.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRequestLocation && !userCoords && (
              <button
                type="button"
                onClick={onRequestLocation}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-primary transition-colors cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{geoStatus === 'loading' ? t('browse.locating') : 'Find places near me'}</span>
              </button>
            )}
            <Link
              to="/settings"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-primary transition-colors"
            >
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('retention.manageFollows')}</span>
            </Link>
          </div>
        </div>
        {nearbyStatusBanner && <div className="mt-3">{nearbyStatusBanner}</div>}
      </section>
    );
  }

  return (
    <section
      aria-label="Personalized local recommendations"
      className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-2"
    >
      <div className="rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-light-tertiary">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {userCoords
                  ? 'Closest to your current location'
                  : feed.usingFollows
                    ? `Following ${[...feed.followedAreas, ...feed.followedHosts].slice(0, 3).join(' · ')}`
                    : feed.preferredArea
                      ? `Near ${feed.preferredArea}`
                      : 'Follow neighborhoods to personalise this'}
              </span>
            </span>
            <h2 className="font-headline text-headline-sm sm:text-headline-md text-light-on-surface">
              {feed.usingFollows
                ? t('retention.forYouHeading')
                : 'Upcoming community meetups'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRequestLocation && !userCoords && (
              <button
                type="button"
                onClick={onRequestLocation}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-primary transition-colors cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{geoStatus === 'loading' ? t('browse.locating') : 'Find places near me'}</span>
              </button>
            )}
            <Link
              to="/settings"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-primary transition-colors"
            >
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('retention.manageFollows')}</span>
            </Link>
          </div>
        </div>

        {nearbyStatusBanner}

        {feed.matchedNeighbors.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {feed.matchedNeighbors.map((person) => {
              const distKm = feed.neighborDistances[person.id];
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => onSelectNeighbor(person)}
                  className="text-left rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary p-3.5 flex flex-col gap-2.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-full overflow-hidden border border-light-outline-variant shrink-0">
                      <SafeImage
                        src={person.avatarUrl}
                        alt={getMemberAvatarAlt(person.name)}
                        width={80}
                        height={80}
                        fallbackInitials={person.name.slice(0, 2).toUpperCase()}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface truncate">
                        {person.name}
                      </p>
                      <p className="font-mono text-[12px] text-light-tertiary truncate">
                        {person.neighborhood}
                        {distKm !== undefined ? ` · ${formatDistanceKm(distKm, person.neighborhood)}` : ''}
                      </p>
                    </div>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                    {person.cardBio}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1 font-label text-label-sm text-light-primary">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{person.nextTime}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {displayTables.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-title text-title-sm text-light-on-surface">
                {userCoords || feed.preferredArea
                  ? 'Nearest open places near you'
                  : 'Recommended open places'}
              </p>
              <Link
                to="/tables"
                className="inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline underline-offset-4"
              >
                <span>See all nearby places</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {displayTables.map((table) => (
                <OpenTableCard
                  key={table.id}
                  place={table}
                  distanceKm={feed.tableDistances[table.id] ?? null}
                  isJoined={joinedTableIds.includes(table.id)}
                  isWaitlisted={waitlistTableIds.includes(table.id)}
                  isFavorite={favoriteTableIds.includes(table.id)}
                  onOpenPlace={(tbl) => navigate(`/tables/${tbl.id}`)}
                  onToggleJoinTable={(id) => onToggleJoinTable?.(id)}
                  onToggleWaitlistTable={(id) => onToggleWaitlistTable?.(id)}
                  onToggleFavoriteTable={(id) => onToggleFavoriteTable?.(id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
