import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, PlusCircle, Sun } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { KENYA_NEIGHBORHOODS, MeetupRequest, Neighbor, OpenTable } from '../data/neighbors';
import { isNeighborFreeToday, isTableFreeTodayUpcoming } from '../lib/dates';
import {
  computeDistanceFromReferenceKm,
  formatNeighborLocationLabel,
  getStoredPreferredArea,
  resolveReferenceCoords,
} from '../lib/geo';
import { isOsmSuggestedPlace } from '../lib/placeInfo';
import { dedupeTableCardsForDisplay } from '../lib/tableImages';
import { isNonVenuePlaceholder, isPrivateHomeNeighbor } from '../lib/validation';
import { Coordinates } from '../types';
import { EnrichedNeighbor, NeighborCard } from './browse/NeighborCard';
import { HelloTarget, SayHelloModal } from './browse/SayHelloModal';
import { OpenTableCard } from './tables/OpenTableCard';

interface FreeTodayPageProps {
  neighbors: Neighbor[];
  tables: OpenTable[];
  userCoords: Coordinates | null;
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoritePersonIds: string[];
  favoriteTableIds: string[];
  onSelectNeighbor: (person: Neighbor) => void;
  onSendRequest: (request: MeetupRequest) => Promise<boolean> | boolean | void;
  onToggleFavoritePerson: (personId: string) => Promise<boolean> | boolean | void;
  onToggleJoinTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleWaitlistTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
}

export const FreeTodayPage: React.FC<FreeTodayPageProps> = ({
  neighbors,
  tables,
  userCoords,
  joinedTableIds,
  waitlistTableIds,
  favoritePersonIds,
  favoriteTableIds,
  onSelectNeighbor,
  onSendRequest,
  onToggleFavoritePerson,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
}) => {
  const navigate = useNavigate();
  const t = useT();
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('all');
  const [helloTarget, setHelloTarget] = useState<HelloTarget | null>(null);

  const referenceCoords = useMemo(
    () => resolveReferenceCoords(userCoords, getStoredPreferredArea()),
    [userCoords],
  );

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-KE', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
    [],
  );

  const freeTodayNeighbors: EnrichedNeighbor[] = useMemo(() => {
    return neighbors
      .filter((n) => {
        if (isPrivateHomeNeighbor(n)) return false;
        if (!isNeighborFreeToday(n)) return false;
        if (selectedNeighborhood !== 'all' && n.neighborhood !== selectedNeighborhood) return false;
        return true;
      })
      .map((n) => {
        const km = computeDistanceFromReferenceKm(n.neighborhood, n.coords, referenceCoords);
        return {
          ...n,
          distanceKm: km,
          distanceLabel: formatNeighborLocationLabel(n.neighborhood, km),
        };
      });
  }, [neighbors, selectedNeighborhood, referenceCoords]);

  const flexibleNeighbors: EnrichedNeighbor[] = useMemo(() => {
    return neighbors
      .filter((n) => {
        if (isPrivateHomeNeighbor(n)) return false;
        if (n.availability?.mode !== 'flexible') return false;
        if (selectedNeighborhood !== 'all' && n.neighborhood !== selectedNeighborhood) return false;
        return true;
      })
      .map((n) => {
        const km = computeDistanceFromReferenceKm(n.neighborhood, n.coords, referenceCoords);
        return {
          ...n,
          distanceKm: km,
          distanceLabel: formatNeighborLocationLabel(n.neighborhood, km),
        };
      });
  }, [neighbors, selectedNeighborhood, referenceCoords]);

  const todayTables = useMemo(() => {
    const matched = tables.filter((t) => {
      if (isOsmSuggestedPlace(t) || isNonVenuePlaceholder(t.placeName)) return false;
      if (!isTableFreeTodayUpcoming(t)) return false;
      if (selectedNeighborhood !== 'all') {
        const areaMatch = selectedNeighborhood.toLowerCase().includes(t.area.toLowerCase()) ||
          selectedNeighborhood.toLowerCase().includes(t.city.toLowerCase());
        return areaMatch;
      }
      return true;
    });
    return dedupeTableCardsForDisplay(matched);
  }, [tables, selectedNeighborhood]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-10 focus:outline-none"
    >
      <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="flex flex-col gap-2.5 max-w-2xl">
          <p className="font-mono text-mono-sm text-light-tertiary inline-flex items-center gap-2">
            <Sun className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>{todayLabel} · {t('freeToday.kickerSuffix')}</span>
          </p>
          <h1 className="font-headline text-headline-lg-mobile md:text-[42px] md:leading-[48px] text-light-on-surface text-balance">
            {t('freeToday.title')}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            {t('freeToday.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/post"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>{t('freeToday.postHours')}</span>
          </Link>
          <Link
            to="/browse"
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors font-label text-label-md"
          >
            <span>{t('freeToday.fullWeekDirectory')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-label="Filter today by neighborhood" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedNeighborhood('all')}
          className={`min-h-[40px] px-4 py-1.5 rounded-full font-label text-label-md border transition-colors cursor-pointer ${
            selectedNeighborhood === 'all'
              ? 'bg-light-primary text-light-on-primary border-light-primary'
              : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
          }`}
        >
          {t('browse.allNeighborhoods')}
        </button>
        {KENYA_NEIGHBORHOODS.map((hood) => (
          <button
            key={hood}
            type="button"
            onClick={() => setSelectedNeighborhood(hood)}
            className={`min-h-[40px] px-4 py-1.5 rounded-full font-label text-label-md border transition-colors cursor-pointer ${
              selectedNeighborhood === hood
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
            }`}
          >
            {hood}
          </button>
        ))}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Neighbors free today ({freeTodayNeighbors.length})
          </h2>
        </div>

        {freeTodayNeighbors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {freeTodayNeighbors.map((person) => (
              <NeighborCard
                key={person.id}
                person={person}
                isFavorite={favoritePersonIds.includes(person.id)}
                onSelectNeighbor={onSelectNeighbor}
                onToggleFavorite={onToggleFavoritePerson}
                onSayHello={(p) =>
                  setHelloTarget({
                    id: p.id,
                    name: p.name,
                    avatarUrl: p.avatarUrl,
                    neighborhood: p.neighborhood,
                    spot: p.defaultSpot,
                    time: p.nextTime,
                    nextTimeIso: p.nextTimeIso,
                    openTimes: p.openTimes,
                    isFlexible: p.availability?.mode === 'flexible',
                    timezone: p.availability?.timezone,
                    userId: p.userId,
                    isOwnPost: p.isOwnPost,
                  })
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {t('freeToday.emptyTodayTitle', { area: selectedNeighborhood })}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  {t('freeToday.emptyTodayBody')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {selectedNeighborhood !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedNeighborhood('all')}
                  className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low font-label text-label-md cursor-pointer"
                >
                  {t('freeToday.showAllAreas')}
                </button>
              )}
              <Link
                to="/browse"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md"
              >
                {t('freeToday.browseWeek')}
              </Link>
            </div>
          </div>
        )}
      </section>

      {flexibleNeighbors.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {t('freeToday.flexibleHeading', { count: flexibleNeighbors.length })}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {t('freeToday.flexibleSubtitle')}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {flexibleNeighbors.map((person) => (
              <NeighborCard
                key={person.id}
                person={person}
                isFavorite={favoritePersonIds.includes(person.id)}
                onSelectNeighbor={onSelectNeighbor}
                onToggleFavorite={onToggleFavoritePerson}
                onSayHello={(p) =>
                  setHelloTarget({
                    id: p.id,
                    name: p.name,
                    avatarUrl: p.avatarUrl,
                    neighborhood: p.neighborhood,
                    spot: p.defaultSpot,
                    time: p.nextTime,
                    nextTimeIso: p.nextTimeIso,
                    openTimes: p.openTimes,
                    isFlexible: true,
                    timezone: p.availability?.timezone,
                    userId: p.userId,
                    isOwnPost: p.isOwnPost,
                  })
                }
              />
            ))}
          </div>
        </section>
      )}

      {todayTables.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Open tables meeting today ({todayTables.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {todayTables.map((place) => (
              <OpenTableCard
                key={place.id}
                place={place}
                isJoined={joinedTableIds.includes(place.id)}
                isWaitlisted={waitlistTableIds.includes(place.id)}
                isFavorite={favoriteTableIds.includes(place.id)}
                onOpenPlace={(p) => navigate(`/tables/${p.id}`)}
                onToggleJoinTable={onToggleJoinTable}
                onToggleWaitlistTable={onToggleWaitlistTable}
                onToggleFavoriteTable={onToggleFavoriteTable}
              />
            ))}
          </div>
        </section>
      )}

      <SayHelloModal
        target={helloTarget}
        onClose={() => setHelloTarget(null)}
        onSendRequest={onSendRequest}
      />
    </main>
  );
};
