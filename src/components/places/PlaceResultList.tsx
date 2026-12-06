import React from 'react';
import { AlertCircle, Compass, RefreshCw, ShieldAlert } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import type { PlacesErrorKind, PlacesSearchState } from '../../hooks/usePlacesSearch';
import type { PlaceReportInput, PlaceResult } from '../../lib/placesSearch/types';
import type { Coordinates, SavedPlaceRecord } from '../../types';
import { CityFallbackPicker } from './CityFallbackPicker';
import { PlaceResultCard } from './PlaceResultCard';

interface PlaceResultListProps {
  state: PlacesSearchState;
  results: PlaceResult[];
  areaLabel: string;
  attribution: string;
  errorKind: PlacesErrorKind | null;
  errorMessage?: string | null;
  pendingPrivacyNotice?: boolean;
  savedPlaces: SavedPlaceRecord[];
  heading?: string;
  onConfirmPrivacy?: () => void;
  onSelectCityFallback: (cityLabel: string, coords: Coordinates, freeTextArea?: string) => void;
  onWidenArea: () => void;
  onSearchAllKenya: () => void;
  onHostCustomPlace: () => void;
  onRetry: () => void;
  onViewOnMap?: (place: PlaceResult) => void;
  onToggleSavePlace: (place: PlaceResult) => void;
  onHostAtPlace: (place: PlaceResult) => void;
  onReportPlace: (input: PlaceReportInput) => Promise<boolean> | boolean | void;
}

export const PlaceResultList: React.FC<PlaceResultListProps> = ({
  state,
  results,
  areaLabel,
  attribution,
  errorKind,
  errorMessage,
  pendingPrivacyNotice = false,
  savedPlaces,
  heading,
  onConfirmPrivacy,
  onSelectCityFallback,
  onWidenArea,
  onSearchAllKenya,
  onHostCustomPlace,
  onRetry,
  onViewOnMap,
  onToggleSavePlace,
  onHostAtPlace,
  onReportPlace,
}) => {
  const t = useT();

  if (pendingPrivacyNotice && onConfirmPrivacy) {
    return (
      <section
        aria-live="polite"
        className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-md text-light-on-surface">
            {t('places.privacyNotice')}
          </p>
        </div>
        <button
          type="button"
          onClick={onConfirmPrivacy}
          className="min-h-[42px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer shrink-0"
        >
          {t('places.privacyConfirm')}
        </button>
      </section>
    );
  }

  if (state === 'idle') return null;

  if (state === 'loading') {
    return (
      <section aria-live="polite" className="flex flex-col gap-3">
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t('places.loading', { area: areaLabel })}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-44 rounded-xl border border-light-outline-variant bg-light-surface-container-low animate-pulse p-5 flex flex-col justify-between"
            >
              <div className="h-4 w-1/3 rounded bg-light-surface-container" />
              <div className="h-5 w-2/3 rounded bg-light-surface-container" />
              <div className="h-9 w-1/2 rounded bg-light-surface-container" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (state === 'denied') {
    return <CityFallbackPicker onSelectCity={onSelectCityFallback} />;
  }

  if (state === 'rateLimited' || state === 'error') {
    const resolvedError =
      state === 'rateLimited' || errorKind === 'rateLimited'
        ? t('places.rateLimitedError')
        : errorKind === 'offline'
          ? t('places.offlineError')
          : errorKind === 'outsideKenya'
            ? t('places.outsideKenya')
            : errorMessage || t('places.providerError');

    return (
      <section
        role="alert"
        className="bg-light-surface-container-low border border-light-error/30 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-md text-light-on-surface">{resolvedError}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer shrink-0"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>{t('places.retry')}</span>
        </button>
      </section>
    );
  }

  if (state === 'filtered-out') {
    return (
      <section
        aria-live="polite"
        className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-5 flex flex-col items-start gap-3"
      >
        <p className="font-body text-body-md text-light-on-surface">{t('places.filteredOut')}</p>
        <button
          type="button"
          onClick={onHostCustomPlace}
          className="min-h-[40px] px-4 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
        >
          {t('places.hostCustom')}
        </button>
      </section>
    );
  }

  if (state === 'empty') {
    return (
      <section
        aria-live="polite"
        className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3"
      >
        <div className="flex items-start gap-2.5">
          <Compass className="w-5 h-5 text-light-outline shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-md text-light-on-surface">
            {t('places.emptyMessage', { area: areaLabel })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onWidenArea}
            className="min-h-[40px] px-3.5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
          >
            {t('places.widenArea')}
          </button>
          <button
            type="button"
            onClick={onSearchAllKenya}
            className="min-h-[40px] px-3.5 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
          >
            {t('places.searchAllKenya')}
          </button>
          <button
            type="button"
            onClick={onHostCustomPlace}
            className="min-h-[40px] px-3.5 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
          >
            {t('places.hostCustom')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          {heading && (
            <h2 className="font-title text-title-lg text-light-on-surface">{heading}</h2>
          )}
          <p className="font-mono text-mono-sm text-light-on-surface-variant">
            {t('places.foundCount', { n: results.length, area: areaLabel })}
          </p>
        </div>
        <span className="font-body text-body-sm text-light-outline">{attribution}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {results.map((place) => {
          const isSaved = savedPlaces.some(
            (s) => s.placeId === place.id && s.source === place.source,
          );
          return (
            <PlaceResultCard
              key={`${place.source}:${place.id}`}
              place={place}
              isSaved={isSaved}
              onViewOnMap={onViewOnMap}
              onToggleSavePlace={onToggleSavePlace}
              onHostAtPlace={onHostAtPlace}
              onReportPlace={onReportPlace}
            />
          );
        })}
      </div>
    </section>
  );
};
