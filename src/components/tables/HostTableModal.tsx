import React, { useState } from 'react';
import { X } from 'lucide-react';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import {
  ContactMethodType,
  KenyanCity,
  KidsAllowedStatus,
  OpenTable,
  PlaceCategory,
  PriceTier,
} from '../../data/neighbors';
import { generateStableId } from '../../lib/dataService';
import { getNeighborhoodCoords } from '../../lib/geo';
import { formatKesFee } from '../../lib/i18n';
import { sanitizeExternalUrl } from '../../lib/placeInfo';
import { validateOpenTableInput } from '../../lib/validation';
import { Modal } from '../Modal';
import { CITIES, PLACE_CATEGORIES } from './OpenTablesFilterBar';

interface HostTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTable: (table: OpenTable) => Promise<boolean> | boolean | void;
}

const MODAL_CITIES = CITIES.filter((c) => c !== 'all') as KenyanCity[];
const MODAL_CATEGORIES = PLACE_CATEGORIES.filter((c) => c.id !== 'all') as Array<{
  id: PlaceCategory;
  label: string;
}>;

export const HostTableModal: React.FC<HostTableModalProps> = ({
  isOpen,
  onClose,
  onAddTable,
}) => {
  const { locale } = usePreferences();
  const [hostTitle, setHostTitle] = useState('');
  const [hostPlace, setHostPlace] = useState('');
  const [hostCity, setHostCity] = useState<KenyanCity>('Nairobi');
  const [hostArea, setHostArea] = useState('');
  const [hostCategory, setHostCategory] = useState<PlaceCategory>('Cafes & Chai');
  const [hostSchedule, setHostSchedule] = useState('');
  const [hostEntryFee, setHostEntryFee] = useState('');
  const [hostDescription, setHostDescription] = useState('');
  const [hostPriceTier, setHostPriceTier] = useState<'' | PriceTier>('');
  const [hostKidsAllowed, setHostKidsAllowed] = useState<KidsAllowedStatus>('Likely');
  const [hostContactMethod, setHostContactMethod] = useState<ContactMethodType>(
    'In-person / Phone (WhatsApp common)',
  );
  const [hostContactDetail, setHostContactDetail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const check = validateOpenTableInput({
      placeName: hostPlace,
      title: hostTitle,
      schedule: hostSchedule,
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
    const parsedFee = Number.parseInt(hostEntryFee, 10);
    const entryFeeKes = Number.isFinite(parsedFee) && parsedFee > 0 ? parsedFee : 0;
    const createdAtIso = new Date().toISOString();
    const cleanContactDetail = sanitizeExternalUrl(hostContactDetail) ?? undefined;
    const isKidsConfirmed =
      hostKidsAllowed === 'Yes' || hostKidsAllowed === 'Yes, with supervision + safety rules';

    const newTable: OpenTable = {
      id: generateStableId('table'),
      title: hostTitle.trim(),
      placeName: hostPlace.trim(),
      city: hostCity,
      area: areaLabel,
      address: `${areaLabel}, ${hostCity}`,
      coords: getNeighborhoodCoords(hostCity),
      category: hostCategory,
      locationAndTime: `${hostPlace.trim()}, ${areaLabel} • ${hostSchedule.trim()}`,
      schedule: hostSchedule.trim(),
      scheduleIso: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      goingCount: '1 going',
      goingNum: 1,
      capacity: 10,
      entryFeeKes,
      description: hostDescription.trim(),
      whyVisit: hostDescription.trim(),
      highlights: [hostCategory, 'Open to newcomers', 'Public spot'],
      bestTime: hostSchedule.trim(),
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
      setHostCategory('Cafes & Chai');
      setHostSchedule('');
      setHostEntryFee('');
      setHostDescription('');
      setHostPriceTier('');
      setHostKidsAllowed('Likely');
      setHostContactMethod('In-person / Phone (WhatsApp common)');
      setHostContactDetail('');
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

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Place name</span>
          <input
            type="text"
            required
            value={hostPlace}
            onChange={(e) => setHostPlace(e.target.value)}
            placeholder="e.g. Shamba Cafe & Shop"
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
          />
        </label>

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
              type="text"
              required
              value={hostSchedule}
              onChange={(e) => setHostSchedule(e.target.value)}
              placeholder="e.g. Sat, 11:00 AM"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Kids &amp; family access
            </span>
            <select
              value={hostKidsAllowed}
              onChange={(e) => setHostKidsAllowed(e.target.value as KidsAllowedStatus)}
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              <option value="Yes">Yes (Kids welcome)</option>
              <option value="Yes, with supervision + safety rules">
                Yes (With adult supervision)
              </option>
              <option value="Likely">Likely kid-friendly</option>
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
              <option value="Cheap">Budget (Cheap)</option>
              <option value="Common">Mid-range (Common)</option>
              <option value="High-end">Upscale (High-end)</option>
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
