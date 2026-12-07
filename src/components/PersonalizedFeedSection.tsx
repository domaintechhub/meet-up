import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, Calendar, MapPin, Sparkles, Users } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { useRetentionData } from '../hooks/useRetention';
import { buildPersonalizedFeed } from '../lib/retentionService';
import { SafeImage } from './SafeImage';

interface PersonalizedFeedSectionProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  onSelectNeighbor: (person: Neighbor) => void;
}

export const PersonalizedFeedSection: React.FC<PersonalizedFeedSectionProps> = ({
  neighbors,
  openTables,
  onSelectNeighbor,
}) => {
  const t = useT();
  const auth = useOptionalAuth();
  const { follows } = useRetentionData(auth?.user?.id);

  const feed = useMemo(
    () =>
      buildPersonalizedFeed({
        neighbors,
        openTables,
        follows,
        maxNeighbors: 3,
        maxTables: 2,
      }),
    [follows, neighbors, openTables],
  );

  if (feed.matchedNeighbors.length === 0 && feed.matchedTables.length === 0) {
    return null;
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
                {feed.usingFollows
                  ? `Following ${[...feed.followedAreas, ...feed.followedHosts].slice(0, 3).join(' · ')}`
                  : feed.preferredArea
                    ? `Near ${feed.preferredArea}`
                    : 'This week across Kenya'}
              </span>
            </span>
            <h2 className="font-headline text-headline-sm sm:text-headline-md text-light-on-surface">
              {feed.usingFollows
                ? t('retention.forYouHeading')
                : t('retention.recommendedHeading')}
            </h2>
          </div>

          <Link
            to="/settings"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-primary transition-colors"
          >
            <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('retention.manageFollows')}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {feed.matchedNeighbors.length > 0 && (
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {feed.matchedNeighbors.map((person) => (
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
                        alt={person.name}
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
                      <p className="font-mono text-[11px] text-light-tertiary truncate">
                        {person.neighborhood}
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
              ))}
            </div>
          )}

          {feed.matchedTables.length > 0 && (
            <div className="lg:col-span-5 flex flex-col gap-3">
              {feed.matchedTables.map((table) => (
                <Link
                  key={table.id}
                  to={`/tables/${table.id}`}
                  className="rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary p-3.5 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-light-tertiary">
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {table.area}, {table.city}
                      </span>
                    </span>
                    <p className="font-title text-title-sm text-light-on-surface truncate">
                      {table.placeName}
                    </p>
                    <span className="inline-flex items-center gap-1 font-body text-body-sm text-light-on-surface-variant truncate">
                      <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {table.schedule} · Host: {table.hostName}
                      </span>
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
