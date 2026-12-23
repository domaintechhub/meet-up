import React, { useEffect, useState } from 'react';
import { LocateFixed, MapPin, ShieldCheck, X } from 'lucide-react';
import type { GeolocationStatus } from '../../hooks/useGeolocation';
import { KENYA_AREA_CENTERS, resolveManualLocationQuery } from '../../lib/geo';

export type ProximitySecondarySort = 'distance' | 'size' | 'relevance';

interface LocationPromptBarProps {
  hasDeviceLocation: boolean;
  preferredArea: string | null;
  geoStatus: GeolocationStatus;
  geoError?: string | null;
  secondarySort: ProximitySecondarySort;
  onChangeSecondarySort: (mode: ProximitySecondarySort) => void;
  onRequestLocation?: () => void;
  onClearLocation?: () => void;
  onSelectPreferredArea: (area: string | null) => void;
}

export const LocationPromptBar: React.FC<LocationPromptBarProps> = ({
  hasDeviceLocation,
  preferredArea,
  geoStatus,
  geoError = null,
  secondarySort,
  onChangeSecondarySort,
  onRequestLocation,
  onClearLocation,
  onSelectPreferredArea,
}) => {
  const [manualInput, setManualInput] = useState(preferredArea ?? '');
  const [manualError, setManualError] = useState<string | null>(null);
  const [isEditingArea, setIsEditingArea] = useState(false);

  useEffect(() => {
    setManualInput(preferredArea ?? '');
  }, [preferredArea]);

  const hasActiveLocation = hasDeviceLocation || Boolean(preferredArea);
  const isUnavailableOrDenied =
    geoStatus === 'denied' || geoStatus === 'unsupported' || geoStatus === 'error';
  const activeAreaLabel = preferredArea
    ? KENYA_AREA_CENTERS.find((a) => a.id === preferredArea)?.label ?? preferredArea
    : null;

  const handleApplyManualLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualInput.trim();
    if (!trimmed) {
      setManualError('Enter a Kenyan town or neighborhood (for example Kilimani, Nyali, or Thika).');
      return;
    }
    const matched = resolveManualLocationQuery(trimmed);
    if (!matched) {
      setManualError(
        `No town or neighborhood matched "${trimmed}". Try Nairobi, Kilimani, Mombasa, Kisumu, Nakuru, Eldoret, or Thika.`,
      );
      return;
    }
    setManualError(null);
    onSelectPreferredArea(matched.id);
    setManualInput(matched.label);
    setIsEditingArea(false);
  };

  const handleClearAll = () => {
    setManualInput('');
    setManualError(null);
    setIsEditingArea(false);
    onSelectPreferredArea(null);
    if (onClearLocation) {
      onClearLocation();
    }
  };

  return (
    <div
      className={`rounded-2xl border p-3.5 md:p-4 flex flex-col gap-3 ${
        hasActiveLocation
          ? 'bg-[#F1F8F3] border-[#B7D7BF]'
          : 'bg-light-surface-container-lowest border-light-outline-variant/90'
      }`}
    >
      {hasActiveLocation && !isEditingArea ? (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1B4D26] text-white shrink-0">
              {hasDeviceLocation ? (
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
              ) : (
                <MapPin className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="font-label text-[14px] font-semibold text-light-on-surface">
                {hasDeviceLocation
                  ? 'Sorted nearest to your current location'
                  : `Sorted nearest to ${activeAreaLabel}`}
              </p>
              <p className="inline-flex items-center gap-1 font-body text-[12.5px] text-light-on-surface-variant">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1B4D26] shrink-0" aria-hidden="true" />
                <span>
                  {hasDeviceLocation
                    ? 'On-device only. Never stored or shared. Updates when you move 250m+.'
                    : 'Used on your device only for distance sorting.'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5">
              <label
                htmlFor="proximity-secondary-sort"
                className="font-label text-[12.5px] font-medium text-light-on-surface-variant whitespace-nowrap"
              >
                Tie-break:
              </label>
              <select
                id="proximity-secondary-sort"
                value={secondarySort}
                onChange={(e) => onChangeSecondarySort(e.target.value as ProximitySecondarySort)}
                className="min-h-[38px] px-3 py-1.5 rounded-full border border-[#B7D7BF] bg-white text-light-on-surface font-label text-[13px] font-medium cursor-pointer focus:border-[#1B4D26] focus:outline-none"
              >
                <option value="distance">Nearest exact</option>
                <option value="size">Size (small to large)</option>
                <option value="relevance">Meetup match</option>
              </select>
            </div>

            {!hasDeviceLocation && onRequestLocation && (
              <button
                type="button"
                data-no-glass="true"
                onClick={onRequestLocation}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#1B4D26]/30 bg-white text-[#1B4D26] hover:bg-[#E8F5EC] font-label text-[13px] font-medium cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Use GPS</span>
              </button>
            )}

            <button
              type="button"
              data-no-glass="true"
              onClick={() => setIsEditingArea(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-full border border-light-outline-variant bg-white text-light-on-surface hover:bg-light-surface-container font-label text-[13px] font-medium cursor-pointer"
            >
              Change area
            </button>

            <button
              type="button"
              data-no-glass="true"
              aria-label="Clear location sorting"
              onClick={handleClearAll}
              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-light-on-surface-variant hover:text-light-on-surface hover:bg-white/70 font-label text-[13px] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 max-w-xl">
              <p className="font-label text-[14px] font-semibold text-light-on-surface">
                {isUnavailableOrDenied
                  ? 'Location access is off. Showing venues grouped by major city.'
                  : 'Sort venues by distance from you'}
              </p>
              <p className="inline-flex items-start gap-1.5 font-body text-[12.5px] text-light-on-surface-variant">
                <ShieldCheck
                  className="w-3.5 h-3.5 text-[#1B4D26] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  {isUnavailableOrDenied && geoError
                    ? `${geoError} Your precise location is never stored or shared.`
                    : 'Allow location for nearest-first sorting, or type your town below. Used client-side only and never stored or shared.'}
                </span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              {onRequestLocation && (
                <button
                  type="button"
                  data-no-glass="true"
                  disabled={geoStatus === 'loading'}
                  onClick={() => {
                    setIsEditingArea(false);
                    setManualError(null);
                    onRequestLocation();
                  }}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#1B4D26] text-white border border-[#1B4D26] hover:bg-[#256433] disabled:opacity-60 font-label text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{geoStatus === 'loading' ? 'Locating...' : 'Use my location'}</span>
                </button>
              )}

              <form onSubmit={handleApplyManualLocation} className="flex items-center gap-1.5">
                <label htmlFor="manual-location-input" className="sr-only">
                  Type your town or neighborhood
                </label>
                <input
                  id="manual-location-input"
                  type="text"
                  list="kenya-location-suggestions"
                  value={manualInput}
                  onChange={(e) => {
                    setManualInput(e.target.value);
                    if (manualError) setManualError(null);
                  }}
                  placeholder="Type town or estate..."
                  className="min-w-0 flex-1 sm:w-[190px] h-[42px] px-3.5 rounded-full bg-light-surface-container-low text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-[#1B4D26] focus:outline-none font-body text-[13.5px]"
                />
                <datalist id="kenya-location-suggestions">
                  {KENYA_AREA_CENTERS.map((area) => (
                    <option key={area.id} value={area.label} />
                  ))}
                </datalist>
                <button
                  type="submit"
                  data-no-glass="true"
                  className="h-[42px] px-4 rounded-full border border-light-outline-variant bg-white text-light-on-surface hover:border-[#1B4D26] hover:text-[#1B4D26] font-label text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Set
                </button>
                {isEditingArea && (
                  <button
                    type="button"
                    data-no-glass="true"
                    onClick={() => {
                      setIsEditingArea(false);
                      setManualError(null);
                    }}
                    className="h-[42px] px-2.5 rounded-full text-light-on-surface-variant hover:text-light-on-surface font-label text-[13px] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </form>
            </div>
          </div>

          {manualError && (
            <p role="alert" className="font-body text-[12.5px] text-light-error">
              {manualError}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
