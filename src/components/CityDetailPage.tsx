import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BellPlus,
  BellRing,
  ChevronDown,
  Clock,
  Compass,
  MapPin,
  Navigation,
} from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { MeetupRequest, Neighbor, OpenTable } from '../data/neighbors';
import { CITY_GUIDES, getCityGuideBySlug } from '../data/menuPages';
import { useRetentionData } from '../hooks/useRetention';
import {
  computeDistanceFromReferenceKm,
  formatNeighborLocationLabel,
  getStoredPreferredArea,
  resolveReferenceCoords,
} from '../lib/geo';
import { isFollowingTarget } from '../lib/retentionService';
import { dedupeTableCardsForDisplay } from '../lib/tableImages';
import { Coordinates, SavedPlaceRecord } from '../types';
import type { PlaceReportInput, PlaceResult } from '../lib/placesSearch/types';
import { EnrichedNeighbor, NeighborCard } from './browse/NeighborCard';
import { HelloTarget, SayHelloModal } from './browse/SayHelloModal';
import { SafeImage } from './SafeImage';
import { aiIllustrationAlt } from '../lib/placeInfo';
import { OpenTableCard } from './tables/OpenTableCard';
import { CityPlaceDiscovery } from './CityPlaceDiscovery';

interface CityDetailPageProps {
  neighbors: Neighbor[];
  tables: OpenTable[];
  savedPlaces?: SavedPlaceRecord[];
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
  onHostAtPlace?: (place: PlaceResult) => void;
  onToggleSavePlace?: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onReportPlace?: (input: PlaceReportInput) => Promise<boolean> | boolean | void;
}

export const CityDetailPage: React.FC<CityDetailPageProps> = ({
  neighbors,
  tables,
  savedPlaces = [],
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
  onHostAtPlace,
  onToggleSavePlace,
  onReportPlace,
}) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const t = useT();
  const auth = useOptionalAuth();
  const { follows, toggleFollowTarget } = useRetentionData(auth?.user?.id);
  const [helloTarget, setHelloTarget] = useState<HelloTarget | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [isMobileAreasOpen, setIsMobileAreasOpen] = useState(false);

  useEffect(() => {
    setIsMobileAreasOpen(false);
  }, [slug]);

  const guide = useMemo(() => getCityGuideBySlug(slug), [slug]);
  const isFollowingArea = guide
    ? isFollowingTarget(follows, 'neighborhood', guide.neighborhood)
    : false;

  const referenceCoords = useMemo(
    () => resolveReferenceCoords(userCoords, getStoredPreferredArea()),
    [userCoords],
  );

  const localNeighbors: EnrichedNeighbor[] = useMemo(() => {
    if (!guide) return [];
    return neighbors
      .filter((n) => n.neighborhood.toLowerCase() === guide.neighborhood.toLowerCase())
      .map((n) => {
        const km = computeDistanceFromReferenceKm(n.neighborhood, n.coords, referenceCoords);
        return {
          ...n,
          distanceKm: km,
          distanceLabel: formatNeighborLocationLabel(n.neighborhood, km),
        };
      });
  }, [guide, neighbors, referenceCoords]);

  const localTables = useMemo(() => {
    if (!guide) return [];
    const matched = tables.filter((t) => {
      if (t.city.toLowerCase() !== guide.city.toLowerCase()) return false;
      if (guide.city === 'Nairobi') {
        if (guide.slug === 'kilimani') return t.area.toLowerCase().includes('kilimani') || t.area.toLowerCase().includes('state house');
        if (guide.slug === 'westlands') return t.area.toLowerCase().includes('parklands') || t.area.toLowerCase().includes('westlands');
        if (guide.slug === 'lavington') return t.area.toLowerCase().includes('limuru') || t.area.toLowerCase().includes('lavington');
        if (guide.slug === 'karen') return t.area.toLowerCase().includes('karen') || t.area.toLowerCase().includes('state house');
      }
      return true;
    });
    return dedupeTableCardsForDisplay(matched);
  }, [guide, tables]);

  if (!guide) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-12 flex flex-col items-center justify-center text-center gap-4 focus:outline-none"
      >
        <Compass className="w-10 h-10 text-light-outline" aria-hidden="true" />
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Neighborhood guide not found
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Explore all Kenyan cities and neighborhoods available on ThirdPlace Kenya.
        </p>
        <Link
          to="/cities"
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>View all cities</span>
        </Link>
      </main>
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-6 md:gap-10 focus:outline-none"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/cities"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-md sm:text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors rounded-full min-w-0"
          >
            <ArrowLeft className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span className="truncate">All cities &amp; neighborhoods</span>
          </Link>

          <button
            type="button"
            aria-expanded={isMobileAreasOpen}
            aria-controls="mobile-city-chapters"
            onClick={() => setIsMobileAreasOpen((prev) => !prev)}
            className="md:hidden min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Areas</span>
            <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
              {CITY_GUIDES.length}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-light-on-surface-variant transition-transform duration-150 ${
                isMobileAreasOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {isMobileAreasOpen && (
          <nav
            id="mobile-city-chapters"
            aria-label="Neighborhood chapters (mobile)"
            className="md:hidden grid grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto p-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low"
          >
            {CITY_GUIDES.map((item) => {
              const active = item.slug === guide.slug;
              return (
                <Link
                  key={item.slug}
                  to={`/cities/${item.slug}`}
                  onClick={() => setIsMobileAreasOpen(false)}
                  className={`min-h-[44px] flex items-center px-3 py-2 rounded-lg font-label text-label-sm transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface border border-light-outline-variant'
                  }`}
                >
                  <span className="truncate">{item.menuLabel}</span>
                </Link>
              );
            })}
          </nav>
        )}

        <nav aria-label="Neighborhood chapters" className="hidden md:flex md:flex-wrap md:items-center md:gap-1.5">
          {CITY_GUIDES.map((item) => {
            const active = item.slug === guide.slug;
            return (
              <Link
                key={item.slug}
                to={`/cities/${item.slug}`}
                className={`min-h-[38px] inline-flex items-center px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface border border-light-outline-variant'
                }`}
              >
                {item.menuLabel}
              </Link>
            );
          })}
        </nav>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl overflow-hidden">
        <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-mono-sm text-light-tertiary">
                Neighborhood chapter · {guide.city}
              </p>
              <button
                type="button"
                aria-pressed={isFollowingArea}
                disabled={followBusy}
                onClick={async () => {
                  if (followBusy) return;
                  setFollowBusy(true);
                  try {
                    await toggleFollowTarget('neighborhood', guide.neighborhood);
                  } finally {
                    setFollowBusy(false);
                  }
                }}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors font-label text-label-md cursor-pointer disabled:opacity-60 ${
                  isFollowingArea
                    ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                    : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-primary'
                }`}
              >
                {isFollowingArea ? (
                  <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <BellPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isFollowingArea
                    ? t('retention.followingNeighborhood')
                    : t('retention.followNeighborhood')}
                </span>
              </button>
            </div>
            <h1 className="font-headline text-headline-lg-mobile md:text-[42px] md:leading-[48px] text-light-on-surface text-balance">
              {guide.menuLabel}
            </h1>
            <p className="font-title text-title-md text-light-primary text-pretty">{guide.tagline}</p>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-2xl">
              {guide.description}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-light-outline-variant">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                <span>{t('cities.bestHours')}</span>
              </span>
              <span className="font-body text-body-md text-light-on-surface">{guide.bestHours}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant inline-flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                <span>{t('cities.gettingThere')}</span>
              </span>
              <span className="font-body text-body-md text-light-on-surface">{guide.gettingAround}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[240px] lg:min-h-full bg-light-surface-container-low">
          <SafeImage
            src={guide.imageUrl}
            alt={aiIllustrationAlt(`city guide scene for ${guide.menuLabel}`)}
            width={900}
            height={700}
            eager
            fallbackLabel={guide.menuLabel}
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="font-mono text-mono-sm text-light-tertiary">Local neighbors</p>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              People free in {guide.neighborhood} ({localNeighbors.length})
            </h2>
          </div>
          <Link
            to={`/browse?neighborhood=${encodeURIComponent(guide.neighborhood)}`}
            className="min-h-[44px] inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline underline-offset-4"
          >
            <span>Filter in Browse</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {localNeighbors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {localNeighbors.map((person) => (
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
                    userId: p.userId,
                    isOwnPost: p.isOwnPost,
                  })
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-title text-title-md text-light-on-surface">
                No neighbor cards in {guide.neighborhood} right now
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                Post your availability to kick off coffee or walking meetups here.
              </p>
            </div>
            <Link
              to="/post"
              className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shrink-0"
            >
              Post your card
            </Link>
          </div>
        )}
      </section>

      {localTables.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="font-mono text-mono-sm text-light-tertiary">Nearby open tables</p>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Tables welcoming newcomers
              </h2>
            </div>
            <Link
              to={`/tables?city=${encodeURIComponent(guide.city)}`}
              className="min-h-[44px] inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline underline-offset-4"
            >
              <span>See all {guide.city} tables</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {localTables.map((place) => (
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

      {onHostAtPlace && onToggleSavePlace && (
        <CityPlaceDiscovery
          key={guide.slug}
          defaultArea={
            guide.neighborhood && guide.neighborhood !== guide.city
              ? `${guide.neighborhood}, ${guide.city}`
              : guide.city
          }
          cityLabel={guide.city}
          heading={`More local places in ${guide.menuLabel}`}
          existingTables={tables}
          savedPlaces={savedPlaces}
          onHostAtPlace={onHostAtPlace}
          onToggleSavePlace={onToggleSavePlace}
          onReportPlace={onReportPlace}
        />
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Signature public spots in {guide.menuLabel}
          </h2>
          <ul className="divide-y divide-light-outline-variant">
            {guide.signatureSpots.map((spot) => (
              <li key={spot.name} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <p className="font-title text-title-sm text-light-on-surface">{spot.name}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{spot.kind}</p>
                  </div>
                </div>
                {spot.tableId && tables.some((table) => table.id === spot.tableId) && (
                  <Link
                    to={`/tables/${spot.tableId}`}
                    className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary font-label text-label-sm text-light-primary shrink-0"
                  >
                    <span>Table page</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-6 flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-on-surface">Neighborhood notes</h2>
          <ul className="flex flex-col gap-2.5">
            {guide.vibeNotes.map((note, idx) => (
              <li key={note} className="flex items-start gap-2.5 font-body text-body-md text-light-on-surface-variant">
                <span className="font-mono text-mono-sm text-light-primary pt-0.5 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SayHelloModal
        target={helloTarget}
        onClose={() => setHelloTarget(null)}
        onSendRequest={onSendRequest}
      />
    </main>
  );
};
