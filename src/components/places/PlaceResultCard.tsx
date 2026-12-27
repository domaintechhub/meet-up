import React, { useState } from 'react';
import {
  Bookmark,
  Clock,
  ExternalLink,
  Flag,
  MapPin,
  Navigation,
  PlusCircle,
  Share2,
  Star,
} from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { formatDistanceKm } from '../../lib/geo';
import { isPlaceOpenNow, PlaceResult } from '../../lib/placesSearch';
import { formatDomainLabel, sanitizeExternalUrl } from '../../lib/placeInfo';
import { buildWhatsAppShareUrl } from '../../lib/share';

interface PlaceResultCardProps {
  place: PlaceResult;
  isSaved: boolean;
  onViewOnMap?: (place: PlaceResult) => void;
  onToggleSavePlace: (place: PlaceResult) => void;
  onHostAtPlace: (place: PlaceResult) => void;
  onReportPlace: (input: {
    placeSource: PlaceResult['source'];
    placeSourceId: string;
    placeName: string;
    reason: string;
    note?: string;
  }) => Promise<boolean> | boolean | void;
}

const REPORT_REASONS = [
  'Place is permanently closed',
  'Not suitable for community meetups',
  'Wrong location or name on the map',
  'Duplicate listing',
] as const;

export const PlaceResultCard: React.FC<PlaceResultCardProps> = ({
  place,
  isSaved,
  onViewOnMap,
  onToggleSavePlace,
  onHostAtPlace,
  onReportPlace,
}) => {
  const t = useT();
  const [isReporting, setIsReporting] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportNote, setReportNote] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  const openStatus = isPlaceOpenNow(place.openingHours);
  const safeWebsite = sanitizeExternalUrl(place.website);
  const mapsUrl =
    sanitizeExternalUrl(place.googleMapsUri) ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${place.coords.lat},${place.coords.lng}`,
    )}`;
  const whatsAppUrl = buildWhatsAppShareUrl({
    title: place.name,
    text: `${place.name} (${place.area}, ${place.city}) · found on ThirdPlace Kenya`,
    url: mapsUrl,
  });

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReport) return;
    setSubmittingReport(true);
    try {
      const ok = await onReportPlace({
        placeSource: place.source,
        placeSourceId: place.id,
        placeName: place.name,
        reason: reportReason,
        note: reportNote.trim() || undefined,
      });
      if (ok !== false) {
        setReportSent(true);
        setIsReporting(false);
        setReportNote('');
      }
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <article className="bg-light-surface-container-lowest border border-dashed border-light-outline rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-label text-label-sm px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant">
              {t('places.fromMapBadge')}
            </span>
            <span className="font-label text-label-sm px-2.5 py-0.5 rounded-full bg-light-surface-container-low text-light-primary border border-light-outline-variant">
              {place.category}
            </span>
            {place.existingTablesCount && place.existingTablesCount > 0 && (
              <span className="font-label text-label-sm px-2.5 py-0.5 rounded-full bg-light-tertiary/10 text-light-tertiary border border-light-tertiary/30">
                {place.existingTablesCount === 1
                  ? t('places.tableHereCount')
                  : t('places.tablesHereCount', { count: place.existingTablesCount })}
              </span>
            )}
          </div>

          {openStatus && (
            <span
              className={`inline-flex items-center gap-1 font-label text-label-sm px-2 py-0.5 rounded-full ${
                openStatus === 'open'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
              }`}
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>{openStatus === 'open' ? t('places.openNow') : t('places.closedNow')}</span>
            </span>
          )}
        </div>

        <div>
          <h3 className="font-title text-title-lg text-light-on-surface">{place.name}</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant flex flex-wrap items-center gap-1.5 mt-0.5">
            <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
            <span>
              {place.area}, {place.city}
            </span>
            {typeof place.distanceKm === 'number' && (
              <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
                · {formatDistanceKm(place.distanceKm, place.city)}
              </span>
            )}
            {typeof place.rating === 'number' && place.rating > 0 && (
              <span className="inline-flex items-center gap-0.5 font-mono text-mono-sm text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full tabular-nums">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span>{place.rating.toFixed(1)}</span>
                {typeof place.userRatingCount === 'number' && place.userRatingCount > 0 && (
                  <span className="text-amber-700/80">({place.userRatingCount})</span>
                )}
              </span>
            )}
          </p>
        </div>

        {place.address && (
          <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
            {place.address}
          </p>
        )}

        {safeWebsite && (
          <a
            href={safeWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-body text-body-sm text-light-primary hover:underline underline-offset-2 self-start"
          >
            <span>{formatDomainLabel(safeWebsite)}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="flex flex-col gap-2.5 pt-2.5 border-t border-light-outline-variant/70">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onHostAtPlace(place)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer transition-colors"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>{t('places.hostHere')}</span>
          </button>

          <button
            type="button"
            aria-pressed={isSaved}
            onClick={() => onToggleSavePlace(place)}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-label text-label-md cursor-pointer transition-colors ${
              isSaved
                ? 'bg-light-surface-container-low text-light-tertiary border-light-tertiary'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{isSaved ? t('places.savedPlace') : t('places.savePlace')}</span>
          </button>

          {onViewOnMap && (
            <button
              type="button"
              onClick={() => onViewOnMap(place)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-md cursor-pointer transition-colors"
            >
              <MapPin className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>{t('places.viewOnMap')}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-light-on-surface-variant hover:text-light-primary font-label text-label-sm"
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('places.directions')}</span>
            </a>

            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-light-on-surface-variant hover:text-light-primary font-label text-label-sm"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('places.shareWhatsApp')}</span>
            </a>

            {!reportSent && (
              <button
                type="button"
                onClick={() => setIsReporting((prev) => !prev)}
                className="inline-flex items-center gap-1 text-light-on-surface-variant hover:text-light-error font-label text-label-sm cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('places.reportWrong')}</span>
              </button>
            )}
            {reportSent && (
              <span className="font-label text-label-sm text-light-tertiary">
                {t('places.reportSubmitted')}
              </span>
            )}
          </div>

          <span className="font-body text-[12px] text-light-outline">{place.attribution}</span>
        </div>

        {isReporting && (
          <form
            onSubmit={handleSubmitReport}
            className="mt-1 p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2"
          >
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                {t('places.reportWrong')}
              </span>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <input
              type="text"
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
              maxLength={240}
              placeholder="Optional note..."
              className="w-full px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsReporting(false)}
                className="px-3 py-1 rounded-md font-label text-label-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-3 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer disabled:opacity-60"
              >
                {submittingReport ? 'Sending...' : 'Submit report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
};
