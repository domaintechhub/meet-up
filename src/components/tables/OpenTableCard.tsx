import React from 'react';
import { Armchair, CheckCircle2, Heart, MapPin, Star, Users } from 'lucide-react';
import { usePreferences, useT } from '../../contexts/AppPreferencesContext';
import { OpenTable } from '../../data/neighbors';
import { useTrustSummary } from '../../hooks/useFollowupData';
import { shouldShowAverageRating } from '../../lib/followupService';
import { formatProximityLabel } from '../../lib/geo';
import { formatKesFee } from '../../lib/i18n';
import { isTableEnded } from '../../lib/dates';
import {
  formatContactMethodShort,
  formatKidsAllowedShort,
  formatPriceTierLabel,
  getHonestPlaceDescription,
  getHonestVenueAlt,
  isOsmSuggestedPlace,
  sanitizeExternalUrl,
} from '../../lib/placeInfo';
import { getVenueSizeInfo } from '../../lib/venueHierarchy';
import { SafeImage } from '../SafeImage';

interface OpenTableCardProps {
  place: OpenTable;
  distanceKm?: number | null;
  headingTag?: 'h2' | 'h3' | 'h4' | 'h5';
  isJoined: boolean;
  isWaitlisted: boolean;
  isFavorite: boolean;
  onOpenPlace: (place: OpenTable) => void;
  onToggleJoinTable: (tableId: string) => void;
  onToggleWaitlistTable: (tableId: string) => void;
  onToggleFavoriteTable: (tableId: string) => void;
}

export const OpenTableCard: React.FC<OpenTableCardProps> = ({
  place,
  distanceKm = null,
  headingTag = 'h2',
  isJoined,
  isWaitlisted,
  isFavorite,
  onOpenPlace,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
}) => {
  const { locale } = usePreferences();
  const t = useT();
  const trustSummary = useTrustSummary('table', place.id);
  const showRating = shouldShowAverageRating(trustSummary);

  const isSuggestedPlace = isOsmSuggestedPlace(place);
  const isEnded = !isSuggestedPlace && isTableEnded(place);
  const displayGoing = place.goingNum;
  const capacity = place.capacity ?? 10;
  const spotsLeft = Math.max(0, capacity - displayGoing);
  const isFull = !isSuggestedPlace && spotsLeft === 0 && !isJoined;

  const tierLabel = formatPriceTierLabel(place.priceTier);
  const kidsLabel = formatKidsAllowedShort(place.kidsAllowed);
  const contactUrl = sanitizeExternalUrl(place.contactDetail);
  const rawContactNote =
    place.contactDetail && !contactUrl ? place.contactDetail.trim() : null;
  const contactLabel = rawContactNote
    ? rawContactNote
    : formatContactMethodShort(place.contactMethod, place.contactDetail);
  const visitorMetaParts = [kidsLabel, contactLabel].filter((v): v is string => Boolean(v));
  const sizeInfo = getVenueSizeInfo(place);
  const HeadingTag = headingTag;
  const shortAddress = place.address?.trim();
  const hasDistinctAddress = Boolean(
    shortAddress &&
      shortAddress.toLowerCase() !== `${place.area}, ${place.city}`.toLowerCase() &&
      shortAddress.toLowerCase() !== place.area.toLowerCase() &&
      shortAddress.toLowerCase() !== place.city.toLowerCase(),
  );
  const distanceLabel =
    distanceKm !== null && distanceKm !== undefined && Number.isFinite(distanceKm)
      ? formatProximityLabel(distanceKm)
      : null;

  return (
    <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden flex flex-col justify-between hover:border-light-outline transition-colors duration-state-change">
      <div className="flex flex-col">
        <div className="relative">
          <button
            type="button"
            data-no-glass="true"
            onClick={() => onOpenPlace(place)}
            className="aspect-[4/3] w-full bg-light-surface-container-low overflow-hidden text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary block"
          >
            <SafeImage
              src={place.imageUrl}
              alt={getHonestVenueAlt(place)}
              width={800}
              height={600}
              fallbackLabel={place.placeName}
              className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-surface-enter"
            />
          </button>
          <button
            type="button"
            data-no-glass="true"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Remove ${place.placeName} from saved` : `Save ${place.placeName}`}
            onClick={() => onToggleFavoriteTable(place.id)}
            className="absolute top-2.5 right-2.5 w-11 h-11 inline-flex items-center justify-center bg-transparent border-0 shadow-none transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-white rounded-md"
          >
            <Heart
              className={`w-6 h-6 stroke-[2] transition-colors duration-150 ${
                isFavorite
                  ? 'text-[#EC4899] fill-[#EC4899] drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]'
                  : 'text-white fill-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-label text-label-md text-light-tertiary truncate" data-design-text-token="label-md">
                {place.area}, {place.city}
              </span>
              {distanceLabel && (
                <span className="inline-flex items-center rounded-full bg-[#E8F5EC] border border-[#B7D7BF] px-2 py-0.5 font-mono text-[11px] font-medium leading-4 text-[#1B4D26] tabular-nums shrink-0">
                  {distanceLabel}
                </span>
              )}
            </div>
            <span
              className={`font-mono text-mono-sm px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                isFull || isEnded
                  ? 'bg-light-surface-container text-light-error'
                  : 'text-light-on-surface-variant'
              }`}
              data-design-text-token="mono-sm"
            >
              {isSuggestedPlace
                ? 'Public place'
                : isEnded
                  ? 'Ended'
                  : isFull
                    ? t('tables.full')
                    : `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`}
            </span>
          </div>

          <div>
            <button
              type="button"
              data-no-glass="true"
              onClick={() => onOpenPlace(place)}
              className="text-left group cursor-pointer"
            >
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                {place.isSample && (
                  <span className="inline-block rounded-full bg-light-surface-container px-2 py-0.5 text-xs text-light-on-surface-variant">
                    Sample
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] leading-4 tabular-nums ${sizeInfo.badgeClass}`}
                  title={`Estimated capacity: ${sizeInfo.range} people`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${sizeInfo.dotClass}`} aria-hidden="true" />
                  <span>
                    {sizeInfo.label} · {sizeInfo.range}
                  </span>
                </span>
              </div>
              <HeadingTag
                className="font-title text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors duration-state-change"
                data-design-text-token="title-lg"
              >
                {place.placeName}
              </HeadingTag>
            </button>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5" data-design-text-token="body-sm">
              {isSuggestedPlace
                ? 'Suggested public place · not a hosted event'
                : `${place.title} · ${place.schedule}`}
            </p>
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
            {getHonestPlaceDescription(place, place.whyVisit)}
          </p>

          <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
            {place.highlights.join(' · ')}
          </p>

          <div className="flex flex-col gap-1">
            {hasDistinctAddress && (
              <p className="inline-flex items-start gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                <MapPin className="w-3.5 h-3.5 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
                <span className="line-clamp-1">{shortAddress}</span>
              </p>
            )}
            {isSuggestedPlace ? (
              <p className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                {place.entryFeeKes && place.entryFeeKes > 0
                  ? `${formatKesFee(place.entryFeeKes, locale)}${tierLabel ? ` · ${tierLabel}` : ''}`
                  : 'Suggested public place · confirm pricing onsite'}
              </p>
            ) : (
              <p className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                {formatKesFee(place.entryFeeKes, locale)}
                {tierLabel ? ` · ${tierLabel}` : ''}
              </p>
            )}
            {visitorMetaParts.length > 0 && (
              <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                {visitorMetaParts.join(' · ')}
              </p>
            )}
            {(trustSummary.metCount > 0 || showRating) && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] pt-0.5">
                {trustSummary.metCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-light-tertiary">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Met {trustSummary.metCount}{' '}
                      {trustSummary.metCount === 1 ? 'neighbor' : 'neighbors'}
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
        </div>
      </div>

      <footer className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenPlace(place)}
          className="min-h-[44px] inline-flex items-center px-3 py-1.5 -ml-3 rounded-full font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change whitespace-nowrap cursor-pointer"
          data-design-text-token="label-md"
        >
          <span>{t('tables.visitorInfo')}</span>
        </button>

        {isSuggestedPlace ? (
          <button
            type="button"
            onClick={() => onToggleFavoriteTable(place.id)}
            aria-pressed={isFavorite}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-md border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              isFavorite
                ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                : 'bg-light-primary text-light-on-primary border-light-primary hover:bg-light-primary-container'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
            <span className="font-label text-label-md" data-design-text-token="label-md">
              {isFavorite ? 'Place saved' : 'Save place'}
            </span>
          </button>
        ) : place.isOwnTable ? (
          <span className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-md border border-light-tertiary bg-light-surface-container-low text-light-tertiary font-label text-label-md whitespace-nowrap shrink-0">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>You&apos;re hosting</span>
          </span>
        ) : isEnded ? (
          <span className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container text-light-on-surface-variant font-label text-label-md whitespace-nowrap shrink-0">
            Event ended
          </span>
        ) : isFull ? (
          <button
            type="button"
            onClick={() => onToggleWaitlistTable(place.id)}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-md border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              isWaitlisted
                ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                : 'bg-light-on-surface text-light-surface border-light-on-surface hover:opacity-90'
            }`}
          >
            <span className="font-label text-label-md">
              {isWaitlisted ? t('tables.onWaitlist') : t('tables.joinWaitlist')}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onToggleJoinTable(place.id)}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-md border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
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
            <span className="font-label text-label-md" data-design-text-token="label-md">
              {isJoined ? t('tables.seatSaved') : t('tables.saveSeat')}
            </span>
          </button>
        )}
      </footer>
    </article>
  );
};
