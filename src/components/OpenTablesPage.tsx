import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Compass, List, Map as MapIcon } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { OpenTable, PlaceCategory } from '../data/neighbors';
import { isSameLocalDay, isThisWeekendLocalDay, isWithinNextDays } from '../lib/dates';
import { OpenTablesJournalHero } from './OpenTablesJournalHero';
import { OpenTablesMap } from './OpenTablesMap';
import { HostTableModal } from './tables/HostTableModal';
import { OpenTableCard } from './tables/OpenTableCard';
import {
  DATE_OPTIONS,
  DateFilterOption,
  FilterBarCounts,
  KIDS_FILTER_OPTIONS,
  OpenTablesFilterBar,
  PLACE_CATEGORIES,
  TIER_FILTER_OPTIONS,
} from './tables/OpenTablesFilterBar';
import {
  hasOfficialContactInfo,
  KidsFilterOption,
  matchesKidsFilter,
  TierFilterOption,
} from '../lib/placeInfo';
import { dedupeTableCardsForDisplay } from '../lib/tableImages';

interface OpenTablesPageProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoriteTableIds: string[];
  onToggleJoinTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleWaitlistTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
  onAddTable: (table: OpenTable) => Promise<boolean> | boolean | void;
}

export const OpenTablesPage: React.FC<OpenTablesPageProps> = ({
  tables,
  joinedTableIds,
  waitlistTableIds,
  favoriteTableIds,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onAddTable,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const t = useT();

  const searchQuery = searchParams.get('q') ?? '';
  const selectedCity = searchParams.get('city') ?? 'all';
  const rawCategory = searchParams.get('category') ?? 'all';
  const selectedCategory: 'all' | PlaceCategory = PLACE_CATEGORIES.some((c) => c.id === rawCategory)
    ? (rawCategory as 'all' | PlaceCategory)
    : 'all';
  const rawDate = searchParams.get('date') ?? 'all';
  const selectedDate: DateFilterOption = DATE_OPTIONS.some((d) => d.id === rawDate)
    ? (rawDate as DateFilterOption)
    : 'all';
  const rawKids = searchParams.get('kids') ?? 'all';
  const selectedKids: KidsFilterOption = KIDS_FILTER_OPTIONS.some((k) => k.id === rawKids)
    ? (rawKids as KidsFilterOption)
    : 'all';
  const rawTier = searchParams.get('tier') ?? 'all';
  const selectedTier: TierFilterOption = TIER_FILTER_OPTIONS.some((opt) => opt.id === rawTier)
    ? (rawTier as TierFilterOption)
    : 'all';
  const onlyOfficialContact = searchParams.get('contact') === 'official';

  const updateFilterParams = (
    updates: Partial<{
      q: string;
      city: string;
      category: 'all' | PlaceCategory;
      date: DateFilterOption;
      kids: KidsFilterOption;
      tier: TierFilterOption;
      contact: boolean;
    }>,
  ) => {
    const next = new URLSearchParams(searchParams);
    if ('q' in updates) {
      if (updates.q) next.set('q', updates.q);
      else next.delete('q');
    }
    if ('city' in updates) {
      if (updates.city && updates.city !== 'all') next.set('city', updates.city);
      else next.delete('city');
    }
    if ('category' in updates) {
      if (updates.category && updates.category !== 'all') next.set('category', updates.category);
      else next.delete('category');
    }
    if ('date' in updates) {
      if (updates.date && updates.date !== 'all') next.set('date', updates.date);
      else next.delete('date');
    }
    if ('kids' in updates) {
      if (updates.kids && updates.kids !== 'all') next.set('kids', updates.kids);
      else next.delete('kids');
    }
    if ('tier' in updates) {
      if (updates.tier && updates.tier !== 'all') next.set('tier', updates.tier);
      else next.delete('tier');
    }
    if ('contact' in updates) {
      if (updates.contact) next.set('contact', 'official');
      else next.delete('contact');
    }
    setSearchParams(next, { replace: true });
  };

  const baseFilteredTables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tables.filter((item) => {
      const searchable = [
        item.title,
        item.placeName,
        item.city,
        item.area,
        item.category,
        item.description,
        item.whyVisit,
        item.priceTier,
        item.contactMethod,
        item.contactDetail,
        item.kidsAllowed,
        item.familyFriendly,
        ...item.highlights,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesQuery = !q || searchable.includes(q);
      const matchesCity = selectedCity === 'all' || item.city === selectedCity;
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;

      let matchesDate = true;
      if (selectedDate !== 'all') {
        const iso = item.scheduleIso;
        if (selectedDate === 'today') {
          matchesDate = iso ? isSameLocalDay(iso) : item.schedule.toLowerCase().includes('today');
        } else if (selectedDate === 'weekend') {
          matchesDate = iso
            ? isThisWeekendLocalDay(iso)
            : /\b(sat|sun)\b/i.test(item.schedule);
        } else if (selectedDate === 'week') {
          matchesDate = iso ? isWithinNextDays(iso, 7) : true;
        }
      }

      return matchesQuery && matchesCity && matchesCategory && matchesDate;
    });
  }, [tables, searchQuery, selectedCity, selectedCategory, selectedDate]);

  const filterCounts = useMemo<FilterBarCounts>(() => {
    const kidsForCounting = baseFilteredTables.filter(
      (item) =>
        (selectedTier === 'all' || item.priceTier === selectedTier) &&
        (!onlyOfficialContact || hasOfficialContactInfo(item)),
    );
    const tierForCounting = baseFilteredTables.filter(
      (item) =>
        matchesKidsFilter(item, selectedKids) &&
        (!onlyOfficialContact || hasOfficialContactInfo(item)),
    );
    const contactForCounting = baseFilteredTables.filter(
      (item) =>
        matchesKidsFilter(item, selectedKids) &&
        (selectedTier === 'all' || item.priceTier === selectedTier),
    );

    return {
      kids: {
        all: kidsForCounting.length,
        'kids-yes': kidsForCounting.filter((i) => matchesKidsFilter(i, 'kids-yes')).length,
        'family-friendly': kidsForCounting.filter((i) => matchesKidsFilter(i, 'family-friendly'))
          .length,
        'clear-rules': kidsForCounting.filter((i) => matchesKidsFilter(i, 'clear-rules')).length,
      },
      tier: {
        all: tierForCounting.length,
        Cheap: tierForCounting.filter((i) => i.priceTier === 'Cheap').length,
        Common: tierForCounting.filter((i) => i.priceTier === 'Common').length,
        'High-end': tierForCounting.filter((i) => i.priceTier === 'High-end').length,
      },
      officialContact: contactForCounting.filter((i) => hasOfficialContactInfo(i)).length,
    };
  }, [baseFilteredTables, selectedKids, selectedTier, onlyOfficialContact]);

  const filteredTables = useMemo(() => {
    const matched = baseFilteredTables.filter((item) => {
      const matchesKids = matchesKidsFilter(item, selectedKids);
      const matchesTier = selectedTier === 'all' || item.priceTier === selectedTier;
      const matchesContact = !onlyOfficialContact || hasOfficialContactInfo(item);
      return matchesKids && matchesTier && matchesContact;
    });
    return dedupeTableCardsForDisplay(matched);
  }, [baseFilteredTables, selectedKids, selectedTier, onlyOfficialContact]);

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    selectedCity !== 'all' ||
    selectedCategory !== 'all' ||
    selectedDate !== 'all' ||
    selectedKids !== 'all' ||
    selectedTier !== 'all' ||
    onlyOfficialContact;

  const resetFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const handleOpenPlace = (place: OpenTable) => {
    navigate(`/tables/${place.id}`);
  };

  return (
    <>
      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
        <OpenTablesJournalHero
          tables={tables}
          joinedTableIds={joinedTableIds}
          onSelectPlace={handleOpenPlace}
          onToggleJoinTable={onToggleJoinTable}
          onOpenHostModal={() => setIsHostModalOpen(true)}
        />

        <div className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-6 md:py-10 flex flex-col gap-gutter-lg md:gap-gutter-xl">
          <section className="flex flex-col gap-gutter-lg">
            <OpenTablesFilterBar
              searchQuery={searchQuery}
              selectedCity={selectedCity}
              selectedDate={selectedDate}
              selectedCategory={selectedCategory}
              selectedKids={selectedKids}
              selectedTier={selectedTier}
              onlyOfficialContact={onlyOfficialContact}
              filterCounts={filterCounts}
              onChangeSearch={(q) => updateFilterParams({ q })}
              onChangeCity={(city) => updateFilterParams({ city })}
              onChangeDate={(date) => updateFilterParams({ date })}
              onChangeCategory={(category) => updateFilterParams({ category })}
              onChangeKids={(kids) => updateFilterParams({ kids })}
              onChangeTier={(tier) => updateFilterParams({ tier })}
              onToggleOfficialContact={() =>
                updateFilterParams({ contact: !onlyOfficialContact })
              }
            />
          </section>

          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-3">
                <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
                  Showing {filteredTables.length} {filteredTables.length === 1 ? 'place' : 'places'} to visit
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-light-primary hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
                  >
                    <span className="font-label text-label-lg" data-design-text-token="label-lg">
                      Clear filters
                    </span>
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Open tables view mode"
                className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <List className="w-4 h-4" aria-hidden="true" />
                  <span>{t('tables.listView')}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'map'}
                  onClick={() => setViewMode('map')}
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                    viewMode === 'map'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <MapIcon className="w-4 h-4" aria-hidden="true" />
                  <span>{t('tables.mapView')}</span>
                </button>
              </div>
            </div>

            {filteredTables.length > 0 ? (
              viewMode === 'map' ? (
                <OpenTablesMap
                  tables={filteredTables}
                  joinedTableIds={joinedTableIds}
                  waitlistTableIds={waitlistTableIds}
                  onSelectPlace={handleOpenPlace}
                  onToggleJoinTable={onToggleJoinTable}
                  onToggleWaitlistTable={onToggleWaitlistTable}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                  {filteredTables.map((place) => (
                    <OpenTableCard
                      key={place.id}
                      place={place}
                      isJoined={joinedTableIds.includes(place.id)}
                      isWaitlisted={waitlistTableIds.includes(place.id)}
                      isFavorite={favoriteTableIds.includes(place.id)}
                      onOpenPlace={handleOpenPlace}
                      onToggleJoinTable={onToggleJoinTable}
                      onToggleWaitlistTable={onToggleWaitlistTable}
                      onToggleFavoriteTable={onToggleFavoriteTable}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-gutter-md">
                <Compass className="w-9 h-9 text-light-outline" aria-hidden="true" />
                <div className="flex flex-col gap-1 max-w-md">
                  <h3 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    No places match those filters
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    Try clearing a filter or share a favorite Kenyan cafe, park, or cultural spot of your own.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Reset filters
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <HostTableModal
        isOpen={isHostModalOpen}
        onClose={() => setIsHostModalOpen(false)}
        onAddTable={onAddTable}
      />
    </>
  );
};
