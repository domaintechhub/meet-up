import React, { useEffect, useRef, useState } from 'react';
import { Compass, Loader2, MapPin, X } from 'lucide-react';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import {
  ContactMethodType,
  KenyanCity,
  KidsAllowedStatus,
  OpenTable,
  PlaceCategory,
  PriceTier,
} from '../../data/neighbors';
import { generateStableId, isBackendEnabled } from '../../lib/dataService';
import { getNeighborhoodCoords } from '../../lib/geo';
import { formatKesFee } from '../../lib/i18n';
import { sanitizeExternalUrl } from '../../lib/placeInfo';
import { PlaceResult, searchPlaces } from '../../lib/placesSearch';
import { validateOpenTableInput } from '../../lib/validation';
import { getCountyForCity, VenueSizeTier } from '../../lib/venueHierarchy';
import { Modal } from '../Modal';
import { CITIES, PLACE_CATEGORIES } from './OpenTablesFilterBar';

interface HostTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTable: (table: OpenTable) => Promise<boolean> | boolean | void;
  initialPlace?: PlaceResult | null;
}

const MODAL_CITIES = CITIES.filter((c) => c !== 'all') as KenyanCity[];
const MODAL_CATEGORIES = PLACE_CATEGORIES.filter((c) => c.id !== 'all') as Array<{
  id: PlaceCategory;
  label: string;
}>;

function matchKenyanCity(rawCity?: string): KenyanCity {
  if (!rawCity) return 'Nairobi';
  const lower = rawCity.toLowerCase();
  const exact = MODAL_CITIES.find((c) => c.toLowerCase() === lower);
  if (exact) return exact;
  const partial = MODAL_CITIES.find(
    (c) => lower.includes(c.toLowerCase()) || c.toLowerCase().includes(lower),
  );
  return partial ?? 'Nairobi';
}

export const HostTableModal: React.FC<HostTableModalProps> = ({
  isOpen,
  onClose,
  onAddTable,
  initialPlace = null,
}) => {
  const { locale } = usePreferences();
  const [hostTitle, setHostTitle] = useState('');
  const [hostPlace, setHostPlace] = useState('');
  const [hostCity, setHostCity] = useState<KenyanCity>('Nairobi');
  const [hostArea, setHostArea] = useState('');
  const [hostAddress, setHostAddress] = useState('');
  const [hostCoords, setHostCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [placeSource, setPlaceSource] = useState<PlaceResult['source'] | undefined>(undefined);
  const [placeSourceId, setPlaceSourceId] = useState<string | undefined>(undefined);
  const [hostCategory, setHostCategory] = useState<PlaceCategory>('Cafes & Chai');
  const [hostScheduleAt, setHostScheduleAt] = useState('');
  const [hostEntryFee, setHostEntryFee] = useState('');
  const [hostDescription, setHostDescription] = useState('');
  const [hostPriceTier, setHostPriceTier] = useState<'' | PriceTier>('');
  const [hostKidsAllowed, setHostKidsAllowed] = useState<KidsAllowedStatus>('Likely');
  const [hostContactMethod, setHostContactMethod] = useState<ContactMethodType>(
    'In-person / Phone (WhatsApp common)',
  );
  const [hostContactDetail, setHostContactDetail] = useState('');
  const [hostCapacity, setHostCapacity] = useState('12');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [lookupResults, setLookupResults] = useState<PlaceResult[]>([]);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);
  const lastInitialPlaceIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      lastInitialPlaceIdRef.current = null;
      setLookupResults([]);
      setLookupError(null);
      return;
    }
    const nextPlaceId = initialPlace?.id ?? null;
    if (wasOpenRef.current && lastInitialPlaceIdRef.current === nextPlaceId) {
      return;
    }
    wasOpenRef.current = true;
    lastInitialPlaceIdRef.current = nextPlaceId;
    if (initialPlace) {
      setHostPlace(initialPlace.name);
      setHostCity(matchKenyanCity(initialPlace.city));
      setHostArea(initialPlace.area || initialPlace.city);
      setHostAddress(initialPlace.address || `${initialPlace.area}, ${initialPlace.city}`);
      setHostCoords(initialPlace.coords);
      setPlaceSource(initialPlace.source);
      setPlaceSourceId(initialPlace.id);
      setHostCategory(initialPlace.category);
      const cleanUrl = sanitizeExternalUrl(initialPlace.website);
      setHostContactDetail(cleanUrl ?? '');
      if (cleanUrl) {
        setHostContactMethod('Website + Phone');
      }
      setFormError(null);
    } else {
      setHostPlace('');
      setHostCity('Nairobi');
      setHostArea('');
      setHostAddress('');
      setHostCoords(null);
      setPlaceSource(undefined);
      setPlaceSourceId(undefined);
      setHostCategory('Cafes & Chai');
      setHostContactDetail('');
      setHostContactMethod('In-person / Phone (WhatsApp common)');
    }
  }, [isOpen, initialPlace]);

  const handleLookupMapPlace = async () => {
    const q = hostPlace.trim();
    if (q.length < 3 || lookupBusy) return;
    setLookupBusy(true);
    setLookupError(null);
    try {
      const res = await searchPlaces({
        query: q,
        near: getNeighborhoodCoords(hostCity),
        radiusKm: 35,
        limit: 4,
        explicitUserTrigger: true,
      });
      setLookupResults(res.results);
      if (res.results.length === 0) {
        setLookupError('No matching Kenyan spots found on the map. You can still enter details manually.');
      }
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Could not search the map right now.',
      );
    } finally {
      setLookupBusy(false);
    }
  };

  const applyLookupPlace = (place: PlaceResult) => {
    setHostPlace(place.name);
    setHostCity(matchKenyanCity(place.city));
    setHostArea(place.area || place.city);
    setHostAddress(place.address);
    setHostCoords(place.coords);
    setPlaceSource(place.source);
    setPlaceSourceId(place.id);
    setHostCategory(place.category);
    const cleanUrl = sanitizeExternalUrl(place.website);
    if (cleanUrl) {
      setHostContactDetail(cleanUrl);
      setHostContactMethod('Website + Phone');
    }
    setLookupResults([]);
    setLookupError(null);
  };

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const startsAtDate = hostScheduleAt ? new Date(hostScheduleAt) : null;
    const hasValidStartsAt = Boolean(startsAtDate && !Number.isNaN(startsAtDate.getTime()));
    const startsAtIso = hasValidStartsAt && startsAtDate ? startsAtDate.toISOString() : undefined;
    const endsAtIso =
      hasValidStartsAt && startsAtDate
        ? new Date(startsAtDate.getTime() + 60 * 60 * 1000).toISOString()
        : undefined;
    const scheduleLabel =
      hasValidStartsAt && startsAtDate
        ? new Intl.DateTimeFormat('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }).format(startsAtDate)
        : '';

    const check = validateOpenTableInput({
      placeName: hostPlace,
      title: hostTitle,
      schedule: scheduleLabel,
      description: hostDescription,
      entryFeeKes: hostEntryFee,
      contactDetail: hostContactDetail,
    });
    if (!check.valid) {
      setFormError(check.error || 'Please check the required fields.');
      return;
    }
    setFormError(null);

    const areaLabel = hostArea.trim() || hostCity;
    if (areaLabel.length > 120) {
      setFormError('Area or neighborhood must be 120 characters or fewer.');
      return;
    }
    const addressLabel = hostAddress.trim() || `${areaLabel}, ${hostCity}`;
    if (addressLabel.length > 240) {
      setFormError('Address must be 240 characters or fewer.');
      return;
    }
    const parsedFee = Number.parseInt(hostEntryFee, 10);
    const entryFeeKes = Number.isFinite(parsedFee) && parsedFee > 0 ? parsedFee : 0;
    const createdAtIso = new Date().toISOString();
    const cleanContactDetail = sanitizeExternalUrl(hostContactDetail) ?? undefined;
    const isKidsConfirmed =
      hostKidsAllowed === 'Yes' || hostKidsAllowed === 'Yes, with supervision + safety rules';

    const parsedCapacity = Number.parseInt(hostCapacity, 10);
    if (hostCapacity.trim() !== '' && (!Number.isFinite(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 500)) {
      setFormError('Estimated capacity must be between 1 and 500 people.');
      return;
    }
    const capacity = Number.isFinite(parsedCapacity) && parsedCapacity >= 2 ? parsedCapacity : 10;
    const venueSize: VenueSizeTier = capacity <= 15 ? 'small' : capacity <= 49 ? 'medium' : 'large';
    const capacityRange =
      venueSize === 'small'
        ? `2 to ${capacity}`
        : venueSize === 'medium'
          ? `16 to ${capacity}`
          : `${capacity}+`;

    const newTable: OpenTable = {
      id: generateStableId('table'),
      title: hostTitle.trim(),
      placeName: hostPlace.trim(),
      city: hostCity,
      county: getCountyForCity(hostCity),
      area: areaLabel,
      address: addressLabel,
      coords: hostCoords ?? getNeighborhoodCoords(hostArea.trim() || hostCity),
      category: hostCategory,
      locationAndTime: `${hostPlace.trim()}, ${areaLabel} • ${scheduleLabel}`.slice(0, 500),
      schedule: scheduleLabel,
      scheduleIso: startsAtIso,
      startsAt: startsAtIso,
      endsAt: endsAtIso,
      timezone: 'Africa/Nairobi',
      goingCount: '1 going',
      goingNum: 1,
      capacity,
      venueSize,
      capacityRange,
      entryFeeKes,
      description: hostDescription.trim(),
      whyVisit: hostDescription.trim().slice(0, 1000),
      highlights: [hostCategory, 'Open to newcomers', 'Public spot'],
      bestTime: scheduleLabel,
      entryInfo:
        entryFeeKes > 0
          ? `${formatKesFee(entryFeeKes, locale)} · Public venue`
          : 'Free entry · Public venue',
      hostName: 'You',
      createdAtIso,
      status: 'open',
      isOwnTable: true,
      priceTier: hostPriceTier || undefined,
      contactMethod: hostContactMethod,
      contactDetail: cleanContactDetail,
      kidsAllowed: hostKidsAllowed,
      familyFriendly: isKidsConfirmed ? 'Yes' : 'Likely',
      safeEnvironment:
        hostKidsAllowed === 'Yes, with supervision + safety rules'
          ? 'Yes (rules; verify)'
          : 'Verify; public space',
      placeSource,
      placeSourceId,
    };

    setIsSubmitting(true);
    try {
      const ok = await onAddTable(newTable);
      if (ok === false) {
        return;
      }
      setHostTitle('');
      setHostPlace('');
      setHostCity('Nairobi');
      setHostArea('');
      setHostAddress('');
      setHostCoords(null);
      setPlaceSource(undefined);
      setPlaceSourceId(undefined);
      setHostCategory('Cafes & Chai');
      setHostScheduleAt('');
      setHostEntryFee('');
      setHostDescription('');
      setHostPriceTier('');
      setHostKidsAllowed('Likely');
      setHostContactMethod('In-person / Phone (WhatsApp common)');
      setHostContactDetail('');
      setHostCapacity('12');
      setFormError(null);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not publish open table.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="host-table-title"
      maxWidthClass="max-w-lg"
      panelClassName="gap-gutter-lg max-h-[90vh] overflow-y-auto"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="host-table-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
            Share a Kenyan hangout spot
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
            Recommend a cafe, park, or community spot and invite neighbors to pull up a chair.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleCreateTable} className="flex flex-col gap-gutter-md">
        {formError && (
          <p
            role="alert"
            className="rounded-md bg-light-surface-container-low border border-light-error/40 px-3.5 py-2.5 font-body text-body-sm text-light-error"
          >
            {formError}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Place name</span>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={hostPlace}
                onChange={(e) => {
                  setHostPlace(e.target.value);
                  if (placeSourceId) {
                    setPlaceSource(undefined);
                    setPlaceSourceId(undefined);
                    setHostCoords(null);
                  }
                }}
                placeholder="e.g. Shamba Cafe & Shop"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
              />
              {hostPlace.trim().length >= 3 && (
                <button
                  type="button"
                  onClick={() => void handleLookupMapPlace()}
                  disabled={lookupBusy}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-primary hover:bg-light-surface-container font-label text-label-sm cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {lookupBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Compass className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Find on map</span>
                </button>
              )}
            </div>
          </label>

          {placeSourceId && (
            <p className="font-body text-body-sm text-light-tertiary flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Linked to real map location ({hostAddress || `${hostArea}, ${hostCity}`})</span>
            </p>
          )}

          {lookupError && (
            <p className="font-body text-body-sm text-light-on-surface-variant">{lookupError}</p>
          )}

          {lookupResults.length > 0 && (
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Select a place from OpenStreetMap
                </span>
                {!isBackendEnabled() && (
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-body text-[12px] text-light-outline underline hover:text-light-primary"
                  >
                    © OpenStreetMap contributors
                  </a>
                )}
              </div>
              {lookupResults.map((place) => (
                <button
                  key={`${place.source}:${place.id}`}
                  type="button"
                  onClick={() => applyLookupPlace(place)}
                  className="w-full text-left px-2.5 py-2 rounded-md hover:bg-light-surface-container-lowest flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface truncate">
                      {place.name}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {place.area}, {place.city} · {place.category}
                    </p>
                  </div>
                  <span className="font-label text-label-sm text-light-primary shrink-0">Use</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">City</span>
            <select
              value={hostCity}
              onChange={(e) => setHostCity(e.target.value as KenyanCity)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              {MODAL_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Estate or area</span>
            <input
              type="text"
              value={hostArea}
              onChange={(e) => setHostArea(e.target.value)}
              placeholder="e.g. Loresho"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Activity or table title</span>
            <input
              type="text"
              required
              value={hostTitle}
              onChange={(e) => setHostTitle(e.target.value)}
              placeholder="e.g. Weekend Chai & Chess"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">When</span>
            <input
              type="datetime-local"
              required
              value={hostScheduleAt}
              onChange={(e) => setHostScheduleAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Category</span>
            <select
              value={hostCategory}
              onChange={(e) => setHostCategory(e.target.value as PlaceCategory)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              {MODAL_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Entry fee (KES, optional)
            </span>
            <input
              type="number"
              min={0}
              step={50}
              value={hostEntryFee}
              onChange={(e) => setHostEntryFee(e.target.value)}
              placeholder="0 for free entry"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-mono text-mono-sm tabular-nums"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            Estimated capacity (people)
          </span>
          <input
            type="number"
            min={2}
            max={500}
            value={hostCapacity}
            onChange={(e) => setHostCapacity(e.target.value)}
            placeholder="e.g. 12 for small, 30 for medium, 80 for large"
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-mono text-mono-sm tabular-nums"
          />
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Automatically groups under {getCountyForCity(hostCity)} and sorts smallest to largest.
          </span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Meetups, friendly &amp; couples
            </span>
            <select
              value={hostKidsAllowed}
              onChange={(e) => setHostKidsAllowed(e.target.value as KidsAllowedStatus)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              <option value="Yes">Yes (Meetups, friendly &amp; couples welcome)</option>
              <option value="Yes, with supervision + safety rules">
                Yes (Follow venue guidelines)
              </option>
              <option value="Likely">Likely friendly &amp; couples-friendly</option>
              <option value="Verify">Confirm on arrival</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Budget tier (optional)
            </span>
            <select
              value={hostPriceTier}
              onChange={(e) => setHostPriceTier(e.target.value as '' | PriceTier)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              <option value="">Not specified</option>
              <option value="Cheap">Budget</option>
              <option value="Common">Mid-range</option>
              <option value="High-end">Upscale</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Contact method</span>
            <select
              value={hostContactMethod}
              onChange={(e) => setHostContactMethod(e.target.value as ContactMethodType)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              <option value="In-person / Phone (WhatsApp common)">
                In-person / WhatsApp
              </option>
              <option value="Website + Phone">Website + Phone</option>
              <option value="Email + Website + Phone">Email + Website + Phone</option>
              <option value="Unknown / verify">Confirm locally</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Official website (optional)
            </span>
            <input
              type="url"
              value={hostContactDetail}
              onChange={(e) => setHostContactDetail(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Why visit &amp; what to bring</span>
          <textarea
            rows={3}
            required
            value={hostDescription}
            onChange={(e) => setHostDescription(e.target.value)}
            placeholder="Describe the vibe of this spot and what neighbors can enjoy there..."
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
          />
        </label>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">Cancel</span>
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">{isSubmitting ? 'Publishing...' : 'Publish place'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
