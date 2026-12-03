import React from 'react';
import { Heart } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { Neighbor } from '../../data/neighbors';
import { SafeImage } from '../SafeImage';

export interface EnrichedNeighbor extends Neighbor {
  distanceKm: number;
}

interface NeighborCardProps {
  person: EnrichedNeighbor;
  isFavorite: boolean;
  onSelectNeighbor: (person: Neighbor) => void;
  onToggleFavorite: (personId: string) => void;
  onSayHello: (person: EnrichedNeighbor) => void;
}

export const NeighborCard: React.FC<NeighborCardProps> = ({
  person,
  isFavorite,
  onSelectNeighbor,
  onToggleFavorite,
  onSayHello,
}) => {
  const t = useT();

  return (
    <article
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
            <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
              <SafeImage
                src={person.avatarUrl}
                alt={`Portrait of ${person.name}`}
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

      <footer className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate" data-design-text-token="mono-sm">
          {person.nextTime}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Remove ${person.name} from saved` : `Save ${person.name}`}
            onClick={() => onToggleFavorite(person.id)}
            className={`w-11 h-11 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
              isFavorite
                ? 'bg-light-surface-container-low text-light-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSayHello(person)}
            data-component-id="button-primary"
            data-component-type="button"
            data-component-variant="primary"
            className="say-hello-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change shrink-0 cursor-pointer"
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
