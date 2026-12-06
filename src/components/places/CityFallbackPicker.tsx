import React, { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { getNeighborhoodCoords } from '../../lib/geo';
import type { Coordinates } from '../../types';

const POPULAR_CITIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret'] as const;

interface CityFallbackPickerProps {
  onSelectCity: (cityLabel: string, coords: Coordinates, freeTextArea?: string) => void;
}

export const CityFallbackPicker: React.FC<CityFallbackPickerProps> = ({ onSelectCity }) => {
  const t = useT();
  const [customArea, setCustomArea] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customArea.trim();
    if (!cleaned) return;
    const coords = getNeighborhoodCoords(cleaned);
    onSelectCity(cleaned, coords, cleaned);
  };

  return (
    <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-5 flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <MapPin className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-title text-title-md text-light-on-surface">
            {t('places.permissionDenied')}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            {t('places.chooseCity')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {POPULAR_CITIES.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => onSelectCity(city, getNeighborhoodCoords(city))}
            className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:border-light-primary hover:text-light-primary font-label text-label-md transition-colors cursor-pointer"
          >
            {city}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 pt-1">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={customArea}
            onChange={(e) => setCustomArea(e.target.value)}
            placeholder={t('places.customAreaPlaceholder')}
            aria-label={t('places.chooseCity')}
            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
          />
        </div>
        <button
          type="submit"
          disabled={customArea.trim().length < 2}
          className="min-h-[42px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-md cursor-pointer shrink-0"
        >
          {t('places.searchThisCity')}
        </button>
      </form>
    </div>
  );
};
