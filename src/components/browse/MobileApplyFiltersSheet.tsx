import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LocateFixed, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { KENYA_NEIGHBORHOODS } from '../../data/neighbors';
import { loadProfileExtras } from '../../lib/profileDetails';
import type { Neighbor } from '../../types';
import { TOPIC_OPTIONS } from './BrowseFilterBar';

export interface AdvancedNeighborFilters {
  ageMin: number;
  ageMax: number;
  includeNoAge: boolean;
  hasBio: boolean;
  hasPhoto: boolean;
  hasEducation: boolean;
  hasPets: boolean;
  hasWork: boolean;
  hasLanguages: boolean;
}

export const DEFAULT_ADVANCED_FILTERS: AdvancedNeighborFilters = {
  ageMin: 18,
  ageMax: 80,
  includeNoAge: true,
  hasBio: false,
  hasPhoto: false,
  hasEducation: false,
  hasPets: false,
  hasWork: false,
  hasLanguages: false,
};

export const DISTANCE_STEPS = [2, 5, 10, 25, 50] as const;

const EDUCATION_RE =
  /\b(university|college|campus|school|student|graduat|degree|diploma|masters|phd|uon|ku|jkuat|strathmore|usiu|moi|egerton|maseno|kca|mku|daystar|zetech)\b/i;
const PET_RE =
  /\b(pet|pets|dog|dogs|cat|cats|puppy|kitten|husky|shepherd|labrador|ginger cat|furry)\b/i;

function decadeToAgeRange(decadeRaw: string, nowYear = new Date().getUTCFullYear()): [number, number] | null {
  const match = decadeRaw.match(/(19[3-9]0|20[0-1]0)/);
  if (!match) return null;
  const startYear = Number(match[1]);
  const minAge = Math.max(18, nowYear - (startYear + 9));
  const maxAge = Math.max(minAge, nowYear - startYear);
  return [minAge, maxAge];
}

export function getNeighborExtras(person: Neighbor) {
  const byId = loadProfileExtras(person.id);
  const byUser = person.userId ? loadProfileExtras(person.userId) : null;
  const prompts = {
    ...(byUser?.prompts ?? {}),
    ...(byId.prompts ?? {}),
  };
  return prompts;
}

export function countActiveMobileFilters(params: {
  selectedNeighborhood: string;
  freeTodayOnly: boolean;
  selectedTopics: string[];
  radiusKm: number | null;
  hasExplicitRadius: boolean;
  advanced: AdvancedNeighborFilters;
}): number {
  let count = 0;
  if (params.selectedNeighborhood !== 'all') count += 1;
  if (params.freeTodayOnly) count += 1;
  if (params.selectedTopics.length > 0) count += params.selectedTopics.length;
  if (params.hasExplicitRadius && params.radiusKm !== null) count += 1;
  if (params.advanced.ageMin > 18 || params.advanced.ageMax < 80) count += 1;
  if (params.advanced.hasBio) count += 1;
  if (params.advanced.hasPhoto) count += 1;
  if (params.advanced.hasEducation) count += 1;
  if (params.advanced.hasPets) count += 1;
  if (params.advanced.hasWork) count += 1;
  if (params.advanced.hasLanguages) count += 1;
  return count;
}

export function matchesAdvancedNeighborFilters(
  person: Neighbor,
  filters: AdvancedNeighborFilters,
): boolean {
  const textBlob = [person.cardBio, person.fullBio, ...person.tags, ...person.detailInterests]
    .filter(Boolean)
    .join(' ');
  const prompts = getNeighborExtras(person);

  if (filters.hasBio && (person.cardBio || person.fullBio || '').trim().length < 20) {
    return false;
  }
  if (filters.hasPhoto && !person.avatarUrl?.trim()) {
    return false;
  }
  if (filters.hasEducation && !prompts.school?.trim() && !EDUCATION_RE.test(textBlob)) {
    return false;
  }
  if (filters.hasPets && !prompts.pets?.trim() && !PET_RE.test(textBlob)) {
    return false;
  }
  if (filters.hasWork && !prompts.work?.trim()) {
    return false;
  }
  if (filters.hasLanguages && !prompts.languages?.trim()) {
    return false;
  }

  const ageFilterActive = filters.ageMin > 18 || filters.ageMax < 80;
  if (ageFilterActive) {
    const decadeRange = prompts.decade ? decadeToAgeRange(prompts.decade) : null;
    if (!decadeRange) {
      if (!filters.includeNoAge) return false;
    } else {
      const [personMin, personMax] = decadeRange;
      if (personMax < filters.ageMin || personMin > filters.ageMax) {
        return false;
      }
    }
  }

  return true;
}

export interface MobileFiltersPayload {
  neighborhood: string;
  freeTodayOnly: boolean;
  topics: string[];
  radiusKm: number | null;
  advanced: AdvancedNeighborFilters;
}

interface MobileApplyFiltersSheetProps {
  isOpen: boolean;
  initialNeighborhood: string;
  initialFreeToday: boolean;
  initialTopics: string[];
  initialRadiusKm: number | null;
  initialAdvanced: AdvancedNeighborFilters;
  hasReferenceLocation: boolean;
  onRequestLocation?: () => void;
  onApply: (payload: MobileFiltersPayload) => void;
  onClose: () => void;
}

const PREFERENCE_TOGGLES: Array<{
  key: keyof Pick<
    AdvancedNeighborFilters,
    'hasBio' | 'hasPhoto' | 'hasEducation' | 'hasPets' | 'hasWork' | 'hasLanguages'
  >;
  label: string;
  description: string;
}> = [
  { key: 'hasBio', label: 'Has bio', description: 'Only profiles with an intro' },
  { key: 'hasPhoto', label: 'Has photo', description: 'Profiles with a photo uploaded' },
  { key: 'hasEducation', label: 'Education listed', description: 'School, campus, or study mentioned' },
  { key: 'hasPets', label: 'Has pets', description: 'Mentions a dog, cat, or pet' },
  { key: 'hasWork', label: 'Work listed', description: 'Shares what they do' },
  { key: 'hasLanguages', label: 'Languages listed', description: 'Shares languages spoken' },
];

export const MobileApplyFiltersSheet: React.FC<MobileApplyFiltersSheetProps> = ({
  isOpen,
  initialNeighborhood,
  initialFreeToday,
  initialTopics,
  initialRadiusKm,
  initialAdvanced,
  hasReferenceLocation,
  onRequestLocation,
  onApply,
  onClose,
}) => {
  const [neighborhood, setNeighborhood] = useState(initialNeighborhood);
  const [freeTodayOnly, setFreeTodayOnly] = useState(initialFreeToday);
  const [topics, setTopics] = useState<string[]>(initialTopics);
  const [radiusKm, setRadiusKm] = useState<number | null>(initialRadiusKm);
  const [advanced, setAdvanced] = useState<AdvancedNeighborFilters>(initialAdvanced);

  useEffect(() => {
    if (!isOpen) return;
    setNeighborhood(initialNeighborhood);
    setFreeTodayOnly(initialFreeToday);
    setTopics(initialTopics);
    setRadiusKm(initialRadiusKm);
    setAdvanced(initialAdvanced);
  }, [isOpen, initialNeighborhood, initialFreeToday, initialTopics, initialRadiusKm, initialAdvanced]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const toggleTopic = (topicId: string) => {
    setTopics((prev) =>
      prev.includes(topicId) ? prev.filter((item) => item !== topicId) : [...prev, topicId],
    );
  };

  const togglePreference = (
    key: keyof Pick<
      AdvancedNeighborFilters,
      'hasBio' | 'hasPhoto' | 'hasEducation' | 'hasPets' | 'hasWork' | 'hasLanguages'
    >,
  ) => {
    setAdvanced((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleReset = () => {
    setNeighborhood('all');
    setFreeTodayOnly(false);
    setTopics([]);
    setRadiusKm(null);
    setAdvanced(DEFAULT_ADVANCED_FILTERS);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply({
      neighborhood,
      freeTodayOnly,
      topics,
      radiusKm,
      advanced,
    });
    onClose();
  };

  const distanceIndex = radiusKm === null ? DISTANCE_STEPS.length : Math.max(0, DISTANCE_STEPS.indexOf(radiusKm as (typeof DISTANCE_STEPS)[number]));

  const selectableTopics = TOPIC_OPTIONS.filter((opt) => opt.id !== 'all');

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Apply filters"
      data-testid="mobile-apply-filters-sheet"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[80] bg-[#160F0E]/80 flex items-end"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-h-[90dvh] bg-[#231917] text-[#FFF8F6] border-t border-[#DDC0BA]/20 rounded-t-3xl flex flex-col overflow-hidden"
      >
        <div className="w-10 h-1 rounded-full bg-[#DDC0BA]/35 mx-auto mt-3 shrink-0" />
        <div className="px-5 py-3 flex items-center justify-between border-b border-[#DDC0BA]/15 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#A3CE91]" aria-hidden="true" />
            <h2 className="font-title text-title-md text-[#FFF8F6]">Filters</h2>
          </div>
          <button
            type="button"
            data-no-glass="true"
            onClick={onClose}
            aria-label="Close filters"
            className="w-11 h-11 rounded-full bg-[#362825] text-[#FFF8F6] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-6">
          {/* Location */}
          <section className="flex flex-col gap-2">
            <label htmlFor="mobile-filter-location" className="font-title text-[14px] font-semibold text-[#FFF8F6]">
              Location
            </label>
            <select
              id="mobile-filter-location"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#362825] border border-[#DDC0BA]/25 text-[#FFF8F6] font-body text-[15px] focus:border-[#A3CE91] focus:outline-none"
            >
              <option value="all">All areas</option>
              {KENYA_NEIGHBORHOODS.map((hood) => (
                <option key={hood} value={hood}>
                  {hood}
                </option>
              ))}
            </select>
          </section>

          {/* Max distance */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="mobile-filter-distance" className="font-title text-[14px] font-semibold text-[#FFF8F6]">
                Max distance
              </label>
              <span className="font-mono text-[12px] text-[#A3CE91] tabular-nums">
                {radiusKm === null ? 'Any distance' : `Within ${radiusKm} km`}
              </span>
            </div>
            <input
              id="mobile-filter-distance"
              type="range"
              min={0}
              max={DISTANCE_STEPS.length}
              step={1}
              value={distanceIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setRadiusKm(idx >= DISTANCE_STEPS.length ? null : DISTANCE_STEPS[idx]);
              }}
              className="w-full accent-[#2E7D32] cursor-pointer"
            />
            <div className="flex items-center justify-between font-mono text-[11px] text-[#FADCD5]/65">
              <span>2 km</span>
              <span>10 km</span>
              <span>50 km</span>
              <span>Any</span>
            </div>
            {!hasReferenceLocation && onRequestLocation && (
              <button
                type="button"
                data-no-glass="true"
                onClick={onRequestLocation}
                className="self-start min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#362825] border border-[#DDC0BA]/25 text-[#FFF8F6] font-label text-[12px] cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5 text-[#A3CE91]" aria-hidden="true" />
                <span>Use my location for distance</span>
              </button>
            )}
          </section>

          {/* Age range */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-title text-[14px] font-semibold text-[#FFF8F6]">Age range</span>
              <span className="font-mono text-[12px] text-[#A3CE91] tabular-nums">
                {advanced.ageMin}–{advanced.ageMax === 80 ? '80+' : advanced.ageMax}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-[12px] text-[#FADCD5]/75">Min age</span>
                <input
                  aria-label="Minimum age"
                  type="range"
                  min={18}
                  max={80}
                  step={1}
                  value={advanced.ageMin}
                  onChange={(e) => {
                    const nextMin = Math.min(Number(e.target.value), advanced.ageMax);
                    setAdvanced((prev) => ({ ...prev, ageMin: nextMin }));
                  }}
                  className="w-full accent-[#2E7D32] cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-[12px] text-[#FADCD5]/75">Max age</span>
                <input
                  aria-label="Maximum age"
                  type="range"
                  min={18}
                  max={80}
                  step={1}
                  value={advanced.ageMax}
                  onChange={(e) => {
                    const nextMax = Math.max(Number(e.target.value), advanced.ageMin);
                    setAdvanced((prev) => ({ ...prev, ageMax: nextMax }));
                  }}
                  className="w-full accent-[#2E7D32] cursor-pointer"
                />
              </label>
            </div>
            <label className="flex items-center gap-2.5 min-h-[38px] cursor-pointer">
              <input
                type="checkbox"
                checked={advanced.includeNoAge}
                onChange={(e) =>
                  setAdvanced((prev) => ({ ...prev, includeNoAge: e.target.checked }))
                }
                className="w-4 h-4 accent-[#2E7D32]"
              />
              <span className="font-body text-[13px] text-[#FADCD5]/85">
                Include neighbors who don&apos;t share age decade
              </span>
            </label>
            <p className="font-body text-[12px] text-[#FADCD5]/60">
              Exact birthdays stay private. Uses optional birth decade when listed.
            </p>
          </section>

          {/* Availability */}
          <section className="flex flex-col gap-2">
            <span className="font-title text-[14px] font-semibold text-[#FFF8F6]">Availability</span>
            <button
              type="button"
              data-no-glass="true"
              aria-pressed={freeTodayOnly}
              onClick={() => setFreeTodayOnly((prev) => !prev)}
              className={`min-h-[44px] w-full px-4 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                freeTodayOnly
                  ? 'bg-[#1B4D26] border-[#2E7D32] text-white'
                  : 'bg-[#362825] border-[#DDC0BA]/20 text-[#FFF8F6]'
              }`}
            >
              <span className="font-body text-[14px] font-medium">Free today only</span>
              <span className="font-mono text-[11px] uppercase">
                {freeTodayOnly ? 'On' : 'Off'}
              </span>
            </button>
          </section>

          {/* Interests */}
          <section className="flex flex-col gap-2">
            <span className="font-title text-[14px] font-semibold text-[#FFF8F6]">Interests</span>
            <div className="flex flex-wrap gap-2">
              {selectableTopics.map((topic) => {
                const active = topics.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    data-no-glass="true"
                    aria-pressed={active}
                    onClick={() => toggleTopic(topic.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full border font-label text-[13px] cursor-pointer ${
                      active
                        ? 'bg-[#FFF8F6] text-[#231917] border-[#FFF8F6]'
                        : 'bg-[#362825] text-[#FFF8F6]/85 border-[#DDC0BA]/20'
                    }`}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Other preferences */}
          <section className="flex flex-col gap-2 pb-2">
            <span className="font-title text-[14px] font-semibold text-[#FFF8F6]">
              Other preferences
            </span>
            <div className="grid grid-cols-1 gap-2">
              {PREFERENCE_TOGGLES.map((item) => {
                const active = advanced[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-no-glass="true"
                    aria-pressed={active}
                    onClick={() => togglePreference(item.key)}
                    className={`min-h-[52px] px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer ${
                      active
                        ? 'bg-[#1B4D26] border-[#2E7D32] text-white'
                        : 'bg-[#2F2320] border-[#DDC0BA]/15 text-[#FFF8F6]'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block font-body text-[14px] font-medium">
                        {item.label}
                      </span>
                      <span className="block font-body text-[12px] text-[#FADCD5]/70">
                        {item.description}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] uppercase shrink-0">
                      {active ? 'On' : 'Off'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <footer className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#DDC0BA]/15 flex items-center justify-between gap-3 bg-[#231917] shrink-0">
          <button
            type="button"
            data-no-glass="true"
            onClick={handleReset}
            className="min-h-[46px] px-3 inline-flex items-center gap-1.5 font-label text-[14px] text-[#FADCD5] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            data-no-glass="true"
            className="flex-1 min-h-[48px] px-6 rounded-full bg-light-primary text-light-on-primary font-title text-[15px] font-semibold cursor-pointer"
          >
            Apply filters
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  );
};
