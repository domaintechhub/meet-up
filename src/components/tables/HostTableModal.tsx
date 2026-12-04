import React, { useState } from 'react';
import { X } from 'lucide-react';
import { usePreferences } from '../../contexts/AppPreferencesContext';
import { KenyanCity, OpenTable, PlaceCategory } from '../../data/neighbors';
import { generateStableId } from '../../lib/dataService';
import { getNeighborhoodCoords } from '../../lib/geo';
import { formatKesFee } from '../../lib/i18n';
import { validateOpenTableInput } from '../../lib/validation';
import { Modal } from '../Modal';

interface HostTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTable: (table: OpenTable) => void;
}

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

  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateOpenTableInput({
      placeName: hostPlace,
      title: hostTitle,
      schedule: hostSchedule,
      description: hostDescription,
      entryFeeKes: hostEntryFee,
    });
    if (!check.valid) return;

    const areaLabel = hostArea.trim() || hostCity;
    const parsedFee = Number.parseInt(hostEntryFee, 10);
    const entryFeeKes = Number.isFinite(parsedFee) && parsedFee > 0 ? parsedFee : 0;
    const createdAtIso = new Date().toISOString();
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
      entryInfo: entryFeeKes > 0 ? `${formatKesFee(entryFeeKes, locale)} · Public venue` : 'Free entry · Public venue',
      hostName: 'You',
      createdAtIso,
      status: 'open',
      isOwnTable: true,
    };

    onAddTable(newTable);
    setHostTitle('');
    setHostPlace('');
    setHostCity('Nairobi');
    setHostArea('');
    setHostCategory('Cafes & Chai');
    setHostSchedule('');
    setHostEntryFee('');
    setHostDescription('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="host-table-title"
      maxWidthClass="max-w-lg"
      panelClassName="gap-gutter-lg"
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
              <option value="Nairobi">Nairobi</option>
              <option value="Mombasa">Mombasa</option>
              <option value="Kisumu">Kisumu</option>
              <option value="Nakuru">Nakuru</option>
              <option value="Eldoret">Eldoret</option>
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
              <option value="Cafes & Chai">Cafes &amp; Chai</option>
              <option value="Parks & Trails">Parks &amp; Trails</option>
              <option value="Markets & Music">Markets &amp; Music</option>
              <option value="Lakeside & Coast">Lakeside &amp; Coast</option>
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
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">Publish place</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
