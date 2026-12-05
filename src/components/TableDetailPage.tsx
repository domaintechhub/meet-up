import React, { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Armchair,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  Users,
} from 'lucide-react';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { formatKesFee } from '../lib/i18n';
import { downloadCalendarIcs } from '../lib/ics';
import {
  formatContactMethodDetail,
  formatDomainLabel,
  formatFamilyEnvDetail,
  formatKidsAllowedDetail,
  formatPriceTierLabel,
  formatSafeEnvDetail,
  sanitizeExternalUrl,
} from '../lib/placeInfo';
import { MeetSafelyCard } from './MeetSafelyCard';
import { SafeImage } from './SafeImage';
import { ShareButton } from './ShareButton';

interface TableDetailPageProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoriteTableIds: string[];
  neighbors: Neighbor[];
  onToggleJoinTable: (tableId: string) => void;
  onToggleWaitlistTable: (tableId: string) => void;
  onToggleFavoriteTable: (tableId: string) => void;
  onNotify: (message: string, variant?: 'success' | 'info') => void;
}

export const TableDetailPage: React.FC<TableDetailPageProps> = ({
  tables,
  joinedTableIds,
  waitlistTableIds,
  favoriteTableIds,
  neighbors,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onNotify,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale } = usePreferences();

  const place = useMemo(() => tables.find((t) => t.id === id), [tables, id]);

  const matchingNeighbors = useMemo(() => {
    if (!place) return [];
    return neighbors.filter(
      (n) =>
        n.neighborhood.toLowerCase().includes(place.area.toLowerCase()) ||
        n.neighborhood.toLowerCase().includes(place.city.toLowerCase()) ||
        n.name === place.hostName,
    );
  }, [place, neighbors]);

  if (!place) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-10 flex flex-col items-center justify-center text-center gap-4 focus:outline-none"
      >
        <Compass className="w-10 h-10 text-light-outline" aria-hidden="true" />
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          We couldn&rsquo;t find that open table
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          This hangout spot may have wrapped up or the link may be out of date.
        </p>
        <Link
          to="/tables"
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to all open tables</span>
        </Link>
      </main>
    );
  }

  const isJoined = joinedTableIds.includes(place.id);
  const isWaitlisted = waitlistTableIds.includes(place.id);
  const isFavorite = favoriteTableIds.includes(place.id);
  const displayGoing = place.goingNum + (isJoined ? 1 : 0);
  const capacity = place.capacity ?? 10;
  const spotsLeft = Math.max(0, capacity - displayGoing);
  const isFull = spotsLeft === 0 && !isJoined;
  const priceTierLabel = formatPriceTierLabel(place.priceTier);
  const officialUrl = sanitizeExternalUrl(place.contactDetail);
  const hasExtendedVisitorInfo = Boolean(
    place.priceTier ||
      place.contactMethod ||
      officialUrl ||
      place.kidsAllowed ||
      place.familyFriendly ||
      place.safeEnvironment,
  );

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-5 md:py-10 flex flex-col gap-gutter-lg focus:outline-none"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate('/tables')}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-full cursor-pointer"
        >
          <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Back to open tables</span>
        </button>
      </div>

      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden flex flex-col">
        {place.imageUrl && (
          <div className="aspect-[16/8] max-h-[420px] w-full bg-light-surface-container-low overflow-hidden">
            <SafeImage
              src={place.imageUrl}
              alt={`${place.placeName} in ${place.area}, ${place.city}`}
              width={1200}
              height={600}
              eager
              fallbackLabel={place.placeName}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-5 sm:p-8 flex flex-col gap-gutter-lg">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-mono-sm text-light-tertiary">
                {place.category} · {place.area}, {place.city}
              </p>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {place.placeName}
              </h1>
              <p className="font-title text-title-md text-light-primary">
                {place.title} · {place.schedule}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <span
                className={`font-mono text-mono-sm px-3 py-2 rounded-full border tabular-nums ${
                  isFull
                    ? 'bg-light-surface-container text-light-error border-light-error/30'
                    : 'text-light-tertiary bg-light-surface-container-low border-light-outline-variant'
                }`}
              >
                {isFull
                  ? `Full (${displayGoing}/${capacity})`
                  : `${displayGoing} going · ${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`}
              </span>

              <button
                type="button"
                aria-pressed={isFavorite}
                onClick={() => onToggleFavoriteTable(place.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors font-label text-label-md cursor-pointer ${
                  isFavorite
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                <span>{isFavorite ? 'Saved' : 'Save'}</span>
              </button>

              <ShareButton
                title={`${place.title} at ${place.placeName} · ThirdPlace Kenya`}
                text={`Join "${place.title}" at ${place.placeName} (${place.area}, ${place.city}) · ${place.schedule}.`}
                onNotify={(msg) => onNotify(msg, 'info')}
              />

              {isFull ? (
                <button
                  type="button"
                  onClick={() => onToggleWaitlistTable(place.id)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border transition-colors duration-state-change cursor-pointer ${
                    isWaitlisted
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-on-surface text-light-surface border-light-on-surface hover:opacity-90'
                  }`}
                >
                  <span className="font-label text-label-lg">
                    {isWaitlisted ? 'On waitlist' : 'Join waitlist'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleJoinTable(place.id)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border transition-colors duration-state-change cursor-pointer ${
                    isJoined
                      ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                      : 'bg-light-primary text-light-on-primary border-light-primary hover:bg-light-primary-container'
                  }`}
                >
                  {isJoined ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Armchair className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span className="font-label text-label-lg">
                    {isJoined ? 'Seat saved' : 'Save my seat at this table'}
                  </span>
                </button>
              )}

              {isJoined && (
                <button
                  type="button"
                  onClick={() =>
                    downloadCalendarIcs({
                      id: place.id,
                      title: `${place.title} at ${place.placeName}`,
                      location: place.address,
                      description: `${place.description} Hosted by ${place.hostName}.`,
                      startIso: place.scheduleIso,
                      durationMinutes: 90,
                    })
                  }
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors font-label text-label-md cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                  <span>Add to calendar</span>
                </button>
              )}
            </div>
          </div>

          <p className="font-body text-body-lg text-light-on-surface-variant max-w-3xl text-pretty">
            {place.whyVisit}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4">
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">Location</span>
              <span className="font-body text-body-md text-light-on-surface flex items-start gap-1.5 mt-0.5">
                <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>{place.address}</span>
              </span>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">Best time to go</span>
              <span className="font-body text-body-md text-light-on-surface mt-0.5 block">{place.bestTime}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">Entry &amp; ordering</span>
              <span className="font-body text-body-md text-light-on-surface mt-0.5 block">
                {formatKesFee(place.entryFeeKes, locale)}
                {priceTierLabel ? ` · ${priceTierLabel}` : ''} · {place.entryInfo}
              </span>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">Host</span>
              <span className="font-body text-body-md text-light-on-surface mt-0.5 block">{place.hostName}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="font-title text-title-md text-light-on-surface">
              What to expect at the table
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-3xl text-pretty">
              {place.description} Hosted by {place.hostName}.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {place.highlights.map((highlight) => (
                <span
                  key={highlight}
                  className="font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant px-3 py-1 rounded-full"
                >
                  {highlight}
                </span>
              ))}
            </div>
          </div>

          {hasExtendedVisitorInfo && (
            <section
              aria-label="Family suitability and contact details"
              className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md"
            >
              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-light-tertiary shrink-0" aria-hidden="true" />
                  <h2 className="font-title text-title-sm text-light-on-surface">
                    Kids, family &amp; environment
                  </h2>
                </div>
                <dl className="divide-y divide-light-outline-variant/60 text-body-sm font-body">
                  <div className="py-2 first:pt-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-light-on-surface-variant">Kids allowed</dt>
                    <dd className="text-light-on-surface font-medium sm:text-right">
                      {formatKidsAllowedDetail(place.kidsAllowed)}
                    </dd>
                  </div>
                  <div className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-light-on-surface-variant">Family setting</dt>
                    <dd className="text-light-on-surface font-medium sm:text-right">
                      {formatFamilyEnvDetail(place.familyFriendly)}
                    </dd>
                  </div>
                  <div className="py-2 last:pb-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-light-on-surface-variant">Safety &amp; rules</dt>
                    <dd className="text-light-on-surface font-medium sm:text-right">
                      {formatSafeEnvDetail(place.safeEnvironment)}
                    </dd>
                  </div>
                </dl>
                <p className="font-body text-body-sm text-light-on-surface-variant pt-1">
                  {place.kidsVerifyNote ||
                    'Details are community-compiled. Confirm current age rules or opening conditions before visiting.'}
                </p>
              </div>

              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <h2 className="font-title text-title-sm text-light-on-surface">
                    Contact &amp; verification
                  </h2>
                </div>
                <dl className="divide-y divide-light-outline-variant/60 text-body-sm font-body">
                  <div className="py-2 first:pt-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-light-on-surface-variant">Contact method</dt>
                    <dd className="text-light-on-surface font-medium sm:text-right">
                      {formatContactMethodDetail(place.contactMethod)}
                    </dd>
                  </div>
                  <div className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-light-on-surface-variant">Official link</dt>
                    <dd className="sm:text-right">
                      {officialUrl ? (
                        <a
                          href={officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:underline underline-offset-4"
                        >
                          <span>{formatDomainLabel(officialUrl)}</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      ) : place.contactMethod === 'Website + Phone' ||
                        place.contactMethod === 'Email + Website + Phone' ? (
                        <span className="text-light-on-surface-variant">
                          Website &amp; phone directory channel (confirm current link locally)
                        </span>
                      ) : (
                        <span className="text-light-on-surface-variant">
                          No official website listed yet
                        </span>
                      )}
                    </dd>
                  </div>
                  {priceTierLabel && (
                    <div className="py-2 last:pb-0 flex flex-col sm:flex-row sm:justify-between gap-1">
                      <dt className="text-light-on-surface-variant">Budget tier</dt>
                      <dd className="text-light-on-surface font-medium sm:text-right">
                        {priceTierLabel}
                      </dd>
                    </div>
                  )}
                </dl>
                <p className="font-body text-body-sm text-light-on-surface-variant pt-1">
                  {place.contactVerifyNote ||
                    'Not independently verified. Check the official website or confirm by phone/WhatsApp before travelling.'}
                </p>
              </div>
            </section>
          )}

          <MeetSafelyCard />

          {matchingNeighbors.length > 0 && (
            <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-2.5">
              <h2 className="font-title text-title-md text-light-on-surface">
                Neighbors who hang out nearby
              </h2>
              <div className="flex flex-wrap gap-2.5">
                {matchingNeighbors.map((person) => (
                  <Link
                    key={person.id}
                    to={`/people/${person.id}`}
                    className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change"
                  >
                    <span className="font-label text-label-md text-light-on-surface">{person.name}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">View profile</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
    </main>
  );
};
