import React from 'react';
import { Award, Heart, Star, Users } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { Neighbor } from '../../data/neighbors';
import { useTrustSummary } from '../../hooks/useFollowupData';
import { useConnectorUserIds } from '../../hooks/useInvites';
import { shouldShowAverageRating } from '../../lib/followupService';
import { getMemberAvatarAlt } from '../../lib/placeInfo';
import { SafeImage } from '../SafeImage';
import { HighlightText } from './HighlightText';

export interface EnrichedNeighbor extends Neighbor {
  distanceKm: number | null;
}

interface NeighborCardProps {
  person: EnrichedNeighbor;
  searchQuery?: string;
  isDimmed?: boolean;
  isFavorite: boolean;
  onSelectNeighbor: (person: Neighbor) => void;
  onToggleFavorite: (personId: string) => void;
  onSayHello: (person: EnrichedNeighbor) => void;
}

export const NeighborCard: React.FC<NeighborCardProps> = ({
  person,
  searchQuery = '',
  isDimmed = false,
  isFavorite,
  onSelectNeighbor,
  onToggleFavorite,
  onSayHello,
}) => {
  const t = useT();
  const trustSummary = useTrustSummary('neighbor', person.id);
  const connectorIds = useConnectorUserIds();
  const isConnector = Boolean(
    (person.userId && connectorIds.has(person.userId)) ||
      connectorIds.has(person.id) ||
      (person.isOwnPost && connectorIds.has('local-demo-user')),
  );
  const showRating = shouldShowAverageRating(trustSummary);

  return (
    <article
      data-component-id="card-action"
      data-component-type="card"
      data-component-variant="action"
      className={`person-card h-full bg-light-surface-container-lowest border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-[border-color,opacity,box-shadow] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none ${
        isDimmed
          ? 'opacity-70 border-light-outline-variant hover:opacity-95'
          : 'border-light-outline-variant hover:border-[var(--color-accent)]'
      }`}
    >
      <div className="flex flex-col gap-3">
        <header className="flex items-start justify-between gap-3">
          <button
            type="button"
            data-no-glass="true"
            onClick={() => onSelectNeighbor(person)}
            className="flex items-center gap-3 min-w-0 text-left group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] rounded-md"
          >
            <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
              <SafeImage
                src={person.avatarUrl}
                alt={getMemberAvatarAlt(person.name)}
                width={96}
                height={96}
                fallbackInitials={
                  person.initials ||
                  person.name
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()
                }
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <h2
                className="font-title text-title-lg text-light-on-surface group-hover:text-[var(--color-accent)] transition-colors duration-[var(--theme-transition-duration,250ms)] motion-reduce:transition-none truncate"
                data-design-text-token="title-lg"
              >
                <HighlightText text={person.name} query={searchQuery} />
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant truncate" data-design-text-token="body-sm">
                <HighlightText text={person.distanceLabel} query={searchQuery} />
              </p>
            </div>
          </button>

          <span
            className={`font-label text-label-md px-2.5 py-1 rounded-full shrink-0 transition-[color,background-color] duration-[var(--theme-transition-duration,250ms)] motion-reduce:transition-none ${
              person.freeToday
                ? 'text-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                : 'text-light-on-surface-variant bg-light-surface-container'
            }`}
            data-design-text-token="label-md"
          >
            {person.statusLabel}
          </span>
        </header>

        <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
          <HighlightText text={person.cardBio} query={searchQuery} />
        </p>

        <div className="flex flex-wrap gap-1.5">
          {person.tags.map((tag) => (
            <span
              key={tag}
              className="font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant px-2.5 py-1 rounded-full"
              data-design-text-token="label-sm"
            >
              <HighlightText text={tag} query={searchQuery} />
            </span>
          ))}
        </div>

        {(trustSummary.metCount > 0 || showRating || isConnector) && (
          <div className="flex flex-wrap items-center gap-2 text-light-on-surface-variant font-mono text-[12px]">
            {isConnector && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E4EFDC] text-[#1B4D26] font-label text-[12px] font-semibold">
                <Award className="w-3 h-3" aria-hidden="true" />
                <span>Connector</span>
              </span>
            )}
            {trustSummary.metCount > 0 && (
              <span className="inline-flex items-center gap-1 text-light-tertiary">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Met {trustSummary.metCount} {trustSummary.metCount === 1 ? 'neighbor' : 'neighbors'}
                </span>
              </span>
            )}
            {showRating && trustSummary.avgRating !== null && (
              <span className="inline-flex items-center gap-1 text-amber-800">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span>
                  {trustSummary.avgRating.toFixed(1)} ({trustSummary.reviewCount})
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate" data-design-text-token="mono-sm">
          <HighlightText text={person.nextTime} query={searchQuery} />
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-no-glass="true"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Remove ${person.name} from saved` : `Save ${person.name}`}
            onClick={() => onToggleFavorite(person.id)}
            className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-transparent border-0 shadow-none transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EC4899] rounded-md"
          >
            <Heart
              className={`w-5 h-5 stroke-[2] transition-colors duration-150 ${
                isFavorite
                  ? 'text-[#EC4899] fill-[#EC4899]'
                  : 'text-light-on-surface-variant hover:text-[#EC4899]'
              }`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => onSayHello(person)}
            data-component-id="button-primary"
            data-component-type="button"
            data-component-variant="primary"
            className="say-hello-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] transition-[background-color] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg" data-design-text-token="label-lg">
              {t('browse.sayHello')}
            </span>
          </button>
        </div>
      </footer>
    </article>
  );
};
