import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { Coordinates, LocalSpot, OpenTimeSlot } from '../../types';

interface TagChipsEditorProps {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  helperText?: string;
}

export const TagChipsEditor: React.FC<TagChipsEditorProps> = ({
  label,
  values,
  onChange,
  placeholder = 'Type and press Enter',
  helperText,
}) => {
  const [draft, setDraft] = useState('');

  const addDraft = () => {
    const parts = draft
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && !values.includes(part));
    if (parts.length > 0) {
      onChange([...values, ...parts]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <label className="block font-label text-label-md text-light-on-surface">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addDraft();
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md"
        />
        <button
          type="button"
          onClick={addDraft}
          className="min-h-[44px] px-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {values.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant font-body text-body-sm"
            >
              <span>{tag}</span>
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                className="w-7 h-7 rounded-full hover:bg-light-surface-container-high inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      {helperText && <p className="font-body text-body-sm text-light-on-surface-variant">{helperText}</p>}
    </div>
  );
};

interface OpenTimesEditorProps {
  values: OpenTimeSlot[];
  onChange: (next: OpenTimeSlot[]) => void;
}

export const OpenTimesEditor: React.FC<OpenTimesEditorProps> = ({ values, onChange }) => {
  const addSlot = () => {
    onChange([...values, { slot: '', duration: '45 mins', iso: '' }]);
  };

  const updateSlot = (index: number, patch: Partial<OpenTimeSlot>) => {
    onChange(values.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-light-on-surface">Open time slots</span>
        <button
          type="button"
          onClick={addSlot}
          className="min-h-[38px] px-3 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add slot</span>
        </button>
      </div>

      {values.length === 0 && (
        <p className="font-body text-body-sm text-light-on-surface-variant italic">
          No open time slots configured.
        </p>
      )}

      <div className="space-y-2">
        {values.map((item, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 sm:grid-cols-[1fr_120px_1fr_auto] gap-2 p-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low"
          >
            <input
              type="text"
              value={item.slot}
              onChange={(e) => updateSlot(idx, { slot: e.target.value })}
              placeholder="e.g. Sat 10:00 AM"
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            />
            <input
              type="text"
              value={item.duration}
              onChange={(e) => updateSlot(idx, { duration: e.target.value })}
              placeholder="Duration"
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            />
            <input
              type="text"
              value={item.iso ?? ''}
              onChange={(e) => updateSlot(idx, { iso: e.target.value })}
              placeholder="ISO (optional)"
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
            />
            <button
              type="button"
              aria-label={`Remove slot ${idx + 1}`}
              onClick={() => onChange(values.filter((_, i) => i !== idx))}
              className="min-h-[40px] min-w-[40px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface FavoriteSpotsEditorProps {
  values: LocalSpot[];
  onChange: (next: LocalSpot[]) => void;
}

export const FavoriteSpotsEditor: React.FC<FavoriteSpotsEditorProps> = ({ values, onChange }) => {
  const addSpot = () => {
    onChange([...values, { name: '', address: '' }]);
  };

  const updateSpot = (index: number, patch: Partial<LocalSpot>) => {
    onChange(values.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-light-on-surface">Favorite spots</span>
        <button
          type="button"
          onClick={addSpot}
          className="min-h-[38px] px-3 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-md inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add spot</span>
        </button>
      </div>

      {values.length === 0 && (
        <p className="font-body text-body-sm text-light-on-surface-variant italic">
          No favorite spots added.
        </p>
      )}

      <div className="space-y-2">
        {values.map((spot, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 p-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low"
          >
            <input
              type="text"
              value={spot.name}
              onChange={(e) => updateSpot(idx, { name: e.target.value })}
              placeholder="Spot name"
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            />
            <input
              type="text"
              value={spot.address}
              onChange={(e) => updateSpot(idx, { address: e.target.value })}
              placeholder="Street / neighborhood"
              className="min-h-[40px] px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm"
            />
            <button
              type="button"
              aria-label={`Remove spot ${idx + 1}`}
              onClick={() => onChange(values.filter((_, i) => i !== idx))}
              className="min-h-[40px] min-w-[40px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface CoordsEditorProps {
  value?: Coordinates;
  onChange: (next?: Coordinates) => void;
}

export const CoordsEditor: React.FC<CoordsEditorProps> = ({ value, onChange }) => {
  const latStr = value ? String(value.lat) : '';
  const lngStr = value ? String(value.lng) : '';

  const handleChange = (nextLat: string, nextLng: string) => {
    if (!nextLat.trim() && !nextLng.trim()) {
      onChange(undefined);
      return;
    }
    const lat = Number(nextLat);
    const lng = Number(nextLng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      onChange({ lat, lng });
    } else {
      onChange({
        lat: Number.isFinite(lat) ? lat : 0,
        lng: Number.isFinite(lng) ? lng : 0,
      });
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-light-on-surface">
          Coordinates (optional)
        </span>
        {value && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
          >
            Clear coords
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <input
          type="number"
          step="any"
          value={latStr}
          onChange={(e) => handleChange(e.target.value, lngStr)}
          placeholder="Lat (e.g. -1.2921)"
          className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
        />
        <input
          type="number"
          step="any"
          value={lngStr}
          onChange={(e) => handleChange(latStr, e.target.value)}
          placeholder="Lng (e.g. 36.8219)"
          className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm"
        />
      </div>
    </div>
  );
};
