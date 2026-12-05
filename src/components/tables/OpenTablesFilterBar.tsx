import React from 'react';
import { Search } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { PlaceCategory } from '../../data/neighbors';

export type DateFilterOption = 'all' | 'today' | 'weekend' | 'week';

export const CITIES = [
  'all',
  'Nairobi',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Eldoret',
  'Diani',
  'Kwale',
  'Kilifi',
  'Watamu',
  'Malindi',
  'Lamu',
  'Naivasha',
  'Narok',
  'Kajiado',
  'Nyeri',
  'Nanyuki',
  'Nyahururu',
  'Kericho',
  'Baringo',
  'Iten',
  'Samburu',
  'Machakos',
  'Kiambu',
  'Kakamega',
  'Kitale',
  'Kisii',
  'Homa Bay',
  'Migori',
  'Siaya',
  'Bungoma',
  'Voi',
  'Meru',
  'Embu',
  'Isiolo',
  'Marsabit',
  'Lodwar',
  'Garissa',
  'Kitui',
  'Makueni',
  'Mandera',
  'Tana River',
  'Kenya',
] as const;

export const DATE_OPTIONS: Array<{ id: DateFilterOption; label: string }> = [
  { id: 'all', label: 'Any day' },
  { id: 'today', label: 'Today' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'week', label: 'Next 7 days' },
];

export const PLACE_CATEGORIES: Array<{ id: 'all' | PlaceCategory; label: string }> = [
  { id: 'all', label: 'All places' },
  { id: 'Cafes & Chai', label: 'Cafes & Chai' },
  { id: 'Parks & Trails', label: 'Parks & Trails' },
  { id: 'Markets & Music', label: 'Markets & Music' },
  { id: 'Lakeside & Coast', label: 'Lakeside & Coast' },
  { id: 'Culture & Heritage', label: 'Culture & Heritage' },
];

interface OpenTablesFilterBarProps {
  searchQuery: string;
  selectedCity: string;
  selectedDate: DateFilterOption;
  selectedCategory: 'all' | PlaceCategory;
  onChangeSearch: (q: string) => void;
  onChangeCity: (city: string) => void;
  onChangeDate: (date: DateFilterOption) => void;
  onChangeCategory: (category: 'all' | PlaceCategory) => void;
}

export const OpenTablesFilterBar: React.FC<OpenTablesFilterBarProps> = ({
  searchQuery,
  selectedCity,
  selectedDate,
  selectedCategory,
  onChangeSearch,
  onChangeCity,
  onChangeDate,
  onChangeCategory,
}) => {
  const t = useT();

  return (
    <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4 md:p-5 flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
        <div className="md:col-span-6">
          <label className="flex flex-col w-full">
            <span className="sr-only font-label text-label-md">Search places or activities</span>
            <div className="relative flex items-center">
              <Search
                className="w-5 h-5 text-light-outline absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder={t('tables.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
              />
            </div>
          </label>
        </div>

        <div className="md:col-span-3">
          <label className="sr-only" htmlFor="city-select">
            City
          </label>
          <select
            id="city-select"
            value={selectedCity}
            onChange={(e) => onChangeCity(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
          >
            {CITIES.map((city) => (
              <option key={city} value={city}>
                {city === 'all' ? t('tables.allCities') : city}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="sr-only" htmlFor="date-select">
            Date
          </label>
          <select
            id="date-select"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value as DateFilterOption)}
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
          >
            {DATE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible"
        role="group"
        aria-label="Filter by place type"
      >
        {PLACE_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChangeCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              <span className="font-label text-label-md" data-design-text-token="label-md">
                {cat.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
