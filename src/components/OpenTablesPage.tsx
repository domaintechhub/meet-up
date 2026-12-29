import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronRight, Coffee, Compass, List, Map as MapIcon, Plus, RefreshCw, WifiOff } from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { OpenTable, PlaceCategory } from '../data/neighbors';
import type { GeolocationStatus, RequestLocationOptions } from '../hooks/useGeolocation';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePlacesSearch } from '../hooks/usePlacesSearch';
import {
  isSameLocalDay,
  isTableEnded,
  isThisWeekendLocalDay,
  isWithinNextDays,
} from '../lib/dates';
import {
  getPlaceCoords,
  getStoredPreferredArea,
  haversineKm,
  MAX_EXACT_DISTANCE_KM,
  PROXIMITY_TIE_BAND_KM,
  resolveReferenceCoords,
  roundCoordsTo001,
  setStoredPreferredArea,
} from '../lib/geo';
import {
  isRecreatedNearbyTableId,
  mergeTablesWithNearbyRecreated,
  recreateNearbyOpenTables,
} from '../lib/nearbyOpenPlaces';
import {
  hasOfficialContactInfo,
  KidsFilterOption,
  matchesKidsFilter,
  TierFilterOption,
} from '../lib/placeInfo';
import { isWithinKenyaBounds } from '../lib/placesSearch';
import type { PlaceReportInput, PlaceResult } from '../lib/placesSearch/types';
import { dedupeTableCardsForDisplay } from '../lib/tableImages';
import { isNonVenuePlaceholder } from '../lib/validation';
import {
  getCountyForCity,
  getVenueSizeInfo,
  groupTablesByHierarchy,
  VENUE_SIZE_META,
  VENUE_SIZE_ORDER,
  VenueSizeTier,
} from '../lib/venueHierarchy';
import type { Coordinates, SavedPlaceRecord } from '../types';
import { OpenTablesJournalHero } from './OpenTablesJournalHero';
import { PaginationControls } from './PaginationControls';
import { HostTableModal } from './tables/HostTableModal';
import { LocationPromptBar, ProximitySecondarySort } from './tables/LocationPromptBar';
import { MobileTablesExploreView } from './tables/MobileTablesExploreView';
import { OpenTableCard } from './tables/OpenTableCard';
import {
  DATE_OPTIONS,
  DateFilterOption,
  FilterBarCounts,
  KIDS_FILTER_OPTIONS,
  OpenTablesFilterBar,
  PLACE_CATEGORIES,
  SIZE_FILTER_OPTIONS,
  TIER_FILTER_OPTIONS,
} from './tables/OpenTablesFilterBar';

const OpenTablesMap = lazy(() =>
  import('./OpenTablesMap').then((m) => ({ default: m.OpenTablesMap })),
);
const MapSearchPrompt = lazy(() =>
  import('./places/MapSearchPrompt').then((m) => ({ default: m.MapSearchPrompt })),
);
const PlaceResultList = lazy(() =>
  import('./places/PlaceResultList').then((m) => ({ default: m.PlaceResultList })),
);

const TABLES_PAGE_SIZE = 12;
const AUTO_EXPAND_RADIUS_STEPS = [2, 5, 10, 25, 50] as const;

interface OpenTablesPageProps {
  tables: OpenTable[];
  joinedTableIds: string[];
  waitlistTableIds: string[];
  favoriteTableIds: string[];
  savedPlaces?: SavedPlaceRecord[];
  userCoords?: Coordinates | null;
  geoStatus?: GeolocationStatus;
  geoError?: string | null;
  onRequestLocation?: (options?: RequestLocationOptions) => void;
  onClearLocation?: () => void;
  externalHostPlace?: PlaceResult | null;
  onClearExternalHostPlace?: () => void;
  onToggleJoinTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleWaitlistTable: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable: (tableId: string) => Promise<boolean> | boolean | void;
  onAddTable: (table: OpenTable) => Promise<boolean> | boolean | void;
  onRegisterRecreatedTables?: (tables: OpenTable[]) => void;
  onToggleSavePlace?: (place: PlaceResult) => Promise<boolean> | boolean | void;
  onReportPlace?: (input: PlaceReportInput) => Promise<boolean> | boolean | void;
  onRequireHostAuth?: (place: PlaceResult) => boolean;
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
}

export const OpenTablesPage: React.FC<OpenTablesPageProps> = ({
  tables,
  joinedTableIds,
  waitlistTableIds,
  favoriteTableIds,
  savedPlaces = [],
  userCoords = null,
  geoStatus = 'idle',
  geoError = null,
  onRequestLocation,
  onClearLocation,
  externalHostPlace = null,
  onClearExternalHostPlace,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onAddTable,
  onRegisterRecreatedTables,
  onToggleSavePlace,
  onReportPlace,
  onRequireHostAuth,
  syncIssue = false,
  syncLoading = false,
  onRetrySync,
}) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [hostInitialPlace, setHostInitialPlace] = useState<PlaceResult | null>(null);
  const [nearMeRequested, setNearMeRequested] = useState(false);
  const [focusedMapPlace, setFocusedMapPlace] = useState<PlaceResult | null>(null);
  const [dataSaverNearPrompt, setDataSaverNearPrompt] = useState(false);
  const [preferredArea, setPreferredArea] = useState<string | null>(() => getStoredPreferredArea());
  const [showElsewhere, setShowElsewhere] = useState(false);
  const [groupByLocation, setGroupByLocation] = useState(true);
  const [secondarySort, setSecondarySort] = useState<ProximitySecondarySort>('distance');
  const [currentPage, setCurrentPage] = useState(1);
  const [autoExpandedNotice, setAutoExpandedNotice] = useState<string | null>(null);
  const lastAutoSearchKeyRef = useRef<string | null>(null);
  const autoExpandStateRef = useRef<{
    contextKey: string;
    initialRadius: number | null;
    maxTriedRadius: number;
  }>({ contextKey: '', initialRadius: null, maxTriedRadius: 0 });
  const { dataSaver } = usePreferences();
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
  const rawSize = searchParams.get('size') ?? 'all';
  const selectedSize: 'all' | VenueSizeTier = SIZE_FILTER_OPTIONS.some((opt) => opt.id === rawSize)
    ? (rawSize as 'all' | VenueSizeTier)
    : 'all';
  const onlyOfficialContact = searchParams.get('contact') === 'official';

  const safeUserCoords = useMemo(
    () => (userCoords ? roundCoordsTo001(userCoords) : null),
    [userCoords],
  );
  const referenceCoords = useMemo(
    () => resolveReferenceCoords(safeUserCoords, preferredArea),
    [safeUserCoords, preferredArea],
  );
  const hasReferenceLocation = Boolean(referenceCoords);

  const rawRadius = searchParams.get('radius');
  const radiusKm: number | null = useMemo(() => {
    if (rawRadius === 'any') return null;
    if (rawRadius) {
      const parsed = Number(rawRadius);
      if ([2, 5, 10, 25, 50].includes(parsed)) return parsed;
    }
    return nearMeRequested || hasReferenceLocation ? 10 : null;
  }, [rawRadius, nearMeRequested, hasReferenceLocation]);

  // Geolocation is requested strictly on explicit user click ("Find places near me").

  useEffect(() => {
    if (geoStatus === 'denied' || geoStatus === 'unsupported' || geoStatus === 'error') {
      setNearMeRequested(false);
    }
  }, [geoStatus]);

  const isNearMeActive =
    Boolean(safeUserCoords) &&
    geoStatus !== 'denied' &&
    geoStatus !== 'unsupported' &&
    geoStatus !== 'error';

  useEffect(() => {
    if (externalHostPlace) {
      setHostInitialPlace(externalHostPlace);
      setIsHostModalOpen(true);
      onClearExternalHostPlace?.();
    }
  }, [externalHostPlace, onClearExternalHostPlace]);

  const updateFilterParams = (
    updates: Partial<{
      q: string;
      city: string;
      category: 'all' | PlaceCategory;
      date: DateFilterOption;
      kids: KidsFilterOption;
      tier: TierFilterOption;
      size: 'all' | VenueSizeTier;
      contact: boolean;
      radius: number | null | 'default';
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
    if ('size' in updates) {
      if (updates.size && updates.size !== 'all') next.set('size', updates.size);
      else next.delete('size');
    }
    if ('contact' in updates) {
      if (updates.contact) next.set('contact', 'official');
      else next.delete('contact');
    }
    if ('radius' in updates) {
      if (updates.radius === 'default') next.delete('radius');
      else if (updates.radius === null) next.set('radius', 'any');
      else next.set('radius', String(updates.radius));
    }
    setSearchParams(next, { replace: true });
  };

  const handleChangePreferredArea = (area: string | null) => {
    setPreferredArea(area);
    setStoredPreferredArea(area);
    setShowElsewhere(false);
    setAutoExpandedNotice(null);
    lastAutoSearchKeyRef.current = null;
    autoExpandStateRef.current = { contextKey: '', initialRadius: null, maxTriedRadius: 0 };
  };

  const placesSearch = usePlacesSearch({
    localTables: tables,
    allTables: tables,
  });

  // Automatically trigger live nearby lookup whenever a user is near a location or sets an area
  useEffect(() => {
    if (nearMeRequested && (geoStatus === 'denied' || geoStatus === 'unsupported')) {
      placesSearch.markPermissionDenied();
      setDataSaverNearPrompt(false);
      return;
    }

    if (!referenceCoords) return;

    if (!isWithinKenyaBounds(referenceCoords)) {
      setDataSaverNearPrompt(false);
      return;
    }

    const activeRadius = radiusKm ?? 50;

    if (dataSaver) {
      setDataSaverNearPrompt(true);
      return;
    }

    const searchKey = `${referenceCoords.lat.toFixed(2)},${referenceCoords.lng.toFixed(2)}:${activeRadius}:${selectedCategory}`;
    if (lastAutoSearchKeyRef.current === searchKey) {
      return;
    }
    lastAutoSearchKeyRef.current = searchKey;
    setDataSaverNearPrompt(false);

    placesSearch.searchNear(referenceCoords, {
      radiusKm: activeRadius,
      categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
      areaLabel: preferredArea || 'your area',
      requirePrivacyConsent: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    nearMeRequested,
    geoStatus,
    referenceCoords,
    dataSaver,
    radiusKm,
    selectedCategory,
    preferredArea,
  ]);

  // Recreate real OpenTable cards from nearby/text map results so they appear directly in the grid.
  // Keep Google Maps results strictly in-memory (do not persist them to localStorage).
  const baseNonRecreatedTables = useMemo(
    () => tables.filter((t) => !isRecreatedNearbyTableId(t.id)),
    [tables],
  );
  const recreatedFromSearch = useMemo(() => {
    if (placesSearch.searchMode === 'idle' || placesSearch.results.length === 0) {
      return [] as OpenTable[];
    }
    return recreateNearbyOpenTables(placesSearch.results, baseNonRecreatedTables, referenceCoords);
  }, [placesSearch.searchMode, placesSearch.results, baseNonRecreatedTables, referenceCoords]);

  useEffect(() => {
    if (recreatedFromSearch.length > 0 && onRegisterRecreatedTables) {
      const persistable = recreatedFromSearch.filter((item) => item.placeSource !== 'google');
      if (persistable.length > 0) {
        onRegisterRecreatedTables(persistable);
      }
    }
  }, [onRegisterRecreatedTables, recreatedFromSearch]);

  const effectiveTables = useMemo(
    () => mergeTablesWithNearbyRecreated(tables, recreatedFromSearch),
    [tables, recreatedFromSearch],
  );

  const baseFilteredTables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveTables.filter((item) => {
      if (isTableEnded(item) || isNonVenuePlaceholder(item.placeName)) return false;
      const searchable = [
        item.title,
        item.placeName,
        item.city,
        getCountyForCity(item.city, item.county),
        item.area,
        item.address,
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
  }, [effectiveTables, searchQuery, selectedCity, selectedCategory, selectedDate]);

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

  const {
    filteredTables,
    isGroupedByDistance,
    nearYouTables,
    elsewhereTables,
    distanceByTableId,
  } = useMemo(() => {
    const matched = baseFilteredTables.filter((item) => {
      const matchesKids = matchesKidsFilter(item, selectedKids);
      const matchesTier = selectedTier === 'all' || item.priceTier === selectedTier;
      const matchesSize = selectedSize === 'all' || getVenueSizeInfo(item).size === selectedSize;
      const matchesContact = !onlyOfficialContact || hasOfficialContactInfo(item);
      return matchesKids && matchesTier && matchesSize && matchesContact;
    });
    const deduped = dedupeTableCardsForDisplay(matched);
    const orderedDeduped = groupByLocation
      ? [...deduped].sort((a, b) => {
          const countyA = getCountyForCity(a.city, a.county);
          const countyB = getCountyForCity(b.city, b.county);
          if (countyA !== countyB) {
            if (countyA === 'Nationwide') return 1;
            if (countyB === 'Nationwide') return -1;
            return countyA.localeCompare(countyB);
          }
          const cityCmp = a.city.localeCompare(b.city);
          if (cityCmp !== 0) return cityCmp;
          const areaA = a.area?.trim() || a.city;
          const areaB = b.area?.trim() || b.city;
          const areaCmp = areaA.localeCompare(areaB);
          if (areaCmp !== 0) return areaCmp;
          const sizeA = getVenueSizeInfo(a);
          const sizeB = getVenueSizeInfo(b);
          const sizeDiff = VENUE_SIZE_ORDER[sizeA.size] - VENUE_SIZE_ORDER[sizeB.size];
          if (sizeDiff !== 0) return sizeDiff;
          const capDiff = sizeA.maxCapacity - sizeB.maxCapacity;
          if (capDiff !== 0) return capDiff;
          return a.placeName.localeCompare(b.placeName);
        })
      : deduped;
    const distances = new Map<string, number>();

    if (referenceCoords) {
      const queryTerms = searchQuery
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter((term) => term.length >= 2);

      const scoreRelevance = (tbl: OpenTable): number => {
        let score = 0;
        if (selectedCategory !== 'all' && tbl.category === selectedCategory) {
          score += 10;
        }
        if (queryTerms.length > 0) {
          const titleLower = `${tbl.placeName} ${tbl.title}`.toLowerCase();
          const metaLower = `${tbl.category} ${tbl.highlights.join(' ')} ${tbl.whyVisit}`.toLowerCase();
          for (const term of queryTerms) {
            if (titleLower.includes(term)) score += 4;
            else if (metaLower.includes(term)) score += 2;
          }
        }
        if (tbl.category === 'Cafes & Chai') score += 1;
        return score;
      };

      const withDistance = orderedDeduped
        .map((tbl) => {
          const coords = getPlaceCoords(tbl.city, tbl.area, tbl.coords);
          const km = haversineKm(referenceCoords, coords);
          distances.set(tbl.id, km);
          return {
            table: tbl,
            distanceKm: km,
            band: Math.floor(km / PROXIMITY_TIE_BAND_KM),
            relevance: secondarySort === 'relevance' ? scoreRelevance(tbl) : 0,
            sizeInfo: secondarySort === 'size' ? getVenueSizeInfo(tbl) : null,
          };
        })
        .sort((a, b) => {
          if (secondarySort === 'size') {
            if (a.band !== b.band) return a.band - b.band;
            const sa = a.sizeInfo!;
            const sb = b.sizeInfo!;
            const tierDiff = VENUE_SIZE_ORDER[sa.size] - VENUE_SIZE_ORDER[sb.size];
            if (tierDiff !== 0) return tierDiff;
            const capDiff = sa.maxCapacity - sb.maxCapacity;
            if (capDiff !== 0) return capDiff;
            return a.distanceKm - b.distanceKm;
          }
          if (secondarySort === 'relevance') {
            if (a.band !== b.band) return a.band - b.band;
            if (b.relevance !== a.relevance) return b.relevance - a.relevance;
            return a.distanceKm - b.distanceKm;
          }
          return a.distanceKm - b.distanceKm;
        });

      const maxKm = radiusKm ?? MAX_EXACT_DISTANCE_KM;
      const nearYou = withDistance.filter((item) => item.distanceKm <= maxKm).map((item) => item.table);
      const elsewhere = withDistance.filter((item) => item.distanceKm > maxKm).map((item) => item.table);

      return {
        filteredTables: withDistance.map((item) => item.table),
        isGroupedByDistance: true,
        nearYouTables: rawRadius === 'any' ? withDistance.map((item) => item.table) : nearYou,
        elsewhereTables: rawRadius === 'any' ? ([] as OpenTable[]) : elsewhere,
        distanceByTableId: distances,
      };
    }

    return {
      filteredTables: orderedDeduped,
      isGroupedByDistance: false,
      nearYouTables: orderedDeduped,
      elsewhereTables: [] as OpenTable[],
      distanceByTableId: distances,
    };
  }, [
    baseFilteredTables,
    selectedKids,
    selectedTier,
    selectedSize,
    onlyOfficialContact,
    groupByLocation,
    secondarySort,
    selectedCategory,
    searchQuery,
    referenceCoords,
    radiusKm,
    rawRadius,
  ]);

  // Automatically expand the search radius step-by-step (2 -> 5 -> 10 -> 25 -> 50 km)
  // when live nearby search finds no places within the current radius.
  useEffect(() => {
    if (!referenceCoords || !isWithinKenyaBounds(referenceCoords) || dataSaver) return;
    if (placesSearch.searchMode !== 'near') return;
    if (
      placesSearch.state === 'idle' ||
      placesSearch.state === 'loading' ||
      placesSearch.state === 'denied' ||
      placesSearch.state === 'error' ||
      placesSearch.state === 'rateLimited'
    ) {
      return;
    }

    const currentRadius = radiusKm ?? 50;
    if (placesSearch.searchedRadiusKm !== currentRadius) {
      return;
    }

    const contextKey = `${referenceCoords.lat.toFixed(2)},${referenceCoords.lng.toFixed(2)}:${selectedCategory}`;
    if (autoExpandStateRef.current.contextKey !== contextKey) {
      autoExpandStateRef.current = {
        contextKey,
        initialRadius: null,
        maxTriedRadius: currentRadius,
      };
    }

    const noLivePlacesInRadius =
      placesSearch.state === 'empty' ||
      placesSearch.state === 'filtered-out' ||
      (placesSearch.state === 'success' && nearYouTables.length === 0);

    if (!noLivePlacesInRadius || currentRadius >= 50) return;

    const nextRadius = AUTO_EXPAND_RADIUS_STEPS.find(
      (step) => step > currentRadius && step > autoExpandStateRef.current.maxTriedRadius,
    );
    if (!nextRadius) return;

    const initialRadius = autoExpandStateRef.current.initialRadius ?? currentRadius;
    autoExpandStateRef.current = {
      contextKey,
      initialRadius,
      maxTriedRadius: nextRadius,
    };

    setAutoExpandedNotice(
      `No places found within ${initialRadius} km. Expanded search radius automatically to ${nextRadius} km.`,
    );
    updateFilterParams({ radius: nextRadius });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    referenceCoords,
    dataSaver,
    selectedCategory,
    radiusKm,
    placesSearch.searchMode,
    placesSearch.state,
    placesSearch.searchedRadiusKm,
    nearYouTables.length,
  ]);

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    selectedCity !== 'all' ||
    selectedCategory !== 'all' ||
    selectedDate !== 'all' ||
    selectedKids !== 'all' ||
    selectedTier !== 'all' ||
    selectedSize !== 'all' ||
    onlyOfficialContact ||
    nearMeRequested ||
    rawRadius !== null;

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    selectedCity,
    selectedCategory,
    selectedDate,
    selectedKids,
    selectedTier,
    selectedSize,
    onlyOfficialContact,
    groupByLocation,
    nearMeRequested,
    radiusKm,
    preferredArea,
    viewMode,
  ]);

  const activeTotalTables = isGroupedByDistance ? nearYouTables.length : filteredTables.length;
  const maxPage = Math.max(1, Math.ceil(activeTotalTables / TABLES_PAGE_SIZE));
  const safePage = Math.min(currentPage, maxPage);
  const pageStart = (safePage - 1) * TABLES_PAGE_SIZE;
  const pagedNearYouTables = useMemo(
    () => nearYouTables.slice(pageStart, pageStart + TABLES_PAGE_SIZE),
    [nearYouTables, pageStart],
  );
  const pagedFilteredTables = useMemo(
    () => filteredTables.slice(pageStart, pageStart + TABLES_PAGE_SIZE),
    [filteredTables, pageStart],
  );
  const pagedHierarchyGroups = useMemo(
    () => groupTablesByHierarchy(pagedFilteredTables),
    [pagedFilteredTables],
  );

  const closestFallbackTables = useMemo(
    () => (isGroupedByDistance && nearYouTables.length === 0 ? elsewhereTables.slice(0, 6) : []),
    [isGroupedByDistance, nearYouTables.length, elsewhereTables],
  );

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    document.getElementById('open-tables-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetFilters = () => {
    setSearchParams({}, { replace: true });
    setNearMeRequested(false);
    setDataSaverNearPrompt(false);
    setFocusedMapPlace(null);
    setShowElsewhere(false);
    setAutoExpandedNotice(null);
    setCurrentPage(1);
    lastAutoSearchKeyRef.current = null;
    autoExpandStateRef.current = { contextKey: '', initialRadius: null, maxTriedRadius: 0 };
    placesSearch.reset();
  };

  const handleOpenPlace = (place: OpenTable) => {
    navigate(`/tables/${place.id}`);
  };

  const handleTriggerMapSearchForQuery = () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) return;
    const areaHint = selectedCity !== 'all' ? selectedCity : 'Kenya';
    placesSearch.searchText(trimmed, {
      near: referenceCoords ?? undefined,
      radiusKm: radiusKm ?? undefined,
      categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
      areaLabel: areaHint,
    });
  };

  const handleToggleNearMe = () => {
    if (isNearMeActive || nearMeRequested) {
      setNearMeRequested(false);
      setDataSaverNearPrompt(false);
      setAutoExpandedNotice(null);
      lastAutoSearchKeyRef.current = null;
      autoExpandStateRef.current = { contextKey: '', initialRadius: null, maxTriedRadius: 0 };
      placesSearch.reset();
      if (safeUserCoords) {
        onClearLocation?.();
      }
      return;
    }
    setAutoExpandedNotice(null);
    lastAutoSearchKeyRef.current = null;
    autoExpandStateRef.current = { contextKey: '', initialRadius: null, maxTriedRadius: 0 };
    if (safeUserCoords) {
      setNearMeRequested(true);
    } else if (onRequestLocation) {
      setNearMeRequested(true);
      onRequestLocation({ silent: false });
    }
  };

  const handleHostAtPlace = (place: PlaceResult) => {
    if (onRequireHostAuth && !onRequireHostAuth(place)) {
      return;
    }
    setHostInitialPlace(place);
    setIsHostModalOpen(true);
  };

  const handleHostCustom = () => {
    setHostInitialPlace(null);
    setIsHostModalOpen(true);
  };

  const handleViewOnMap = (place: PlaceResult) => {
    setFocusedMapPlace(place);
    setViewMode('map');
  };

  const trimmedQuery = searchQuery.trim();
  const shouldShowMapPrompt = trimmedQuery.length >= 3 && filteredTables.length < 3;
  const shouldHideDuplicateNearPlaceCards =
    placesSearch.searchMode === 'near' &&
    placesSearch.state === 'success' &&
    recreatedFromSearch.length > 0;
  const shouldHideSilentAutoNearErrors =
    placesSearch.searchMode === 'near' &&
    !nearMeRequested &&
    (placesSearch.state === 'error' ||
      placesSearch.state === 'rateLimited' ||
      placesSearch.state === 'empty' ||
      placesSearch.state === 'filtered-out');

  const handleResetMobileFilters = () => {
    updateFilterParams({
      q: '',
      city: 'all',
      category: 'all',
      date: 'all',
      kids: 'all',
      tier: 'all',
      size: 'all',
      contact: false,
      radius: 'default',
    });
  };

  if (isMobile && viewMode === 'list') {
    return (
      <>
        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 w-full flex flex-col focus:outline-none">
          <MobileTablesExploreView
            tables={filteredTables}
            allTables={effectiveTables}
            distanceByTableId={distanceByTableId}
            searchQuery={searchQuery}
            selectedCity={selectedCity}
            selectedCategory={selectedCategory}
            selectedDate={selectedDate}
            joinedTableIds={joinedTableIds}
            favoriteTableIds={favoriteTableIds}
            nearMeActive={isNearMeActive}
            hasActiveFilters={hasFilters}
            syncIssue={syncIssue}
            syncLoading={syncLoading}
            onRetrySync={onRetrySync}
            onChangeSearchQuery={(q) => updateFilterParams({ q })}
            onChangeCity={(city) => updateFilterParams({ city })}
            onChangeCategory={(category) => updateFilterParams({ category })}
            onChangeDate={(date) => updateFilterParams({ date })}
            onToggleNearMe={onRequestLocation ? handleToggleNearMe : undefined}
            onResetFilters={handleResetMobileFilters}
            onOpenPlace={handleOpenPlace}
            onToggleFavoriteTable={onToggleFavoriteTable}
            onOpenMap={() => setViewMode('map')}
            onOpenHostModal={handleHostCustom}
          />
        </main>

        <HostTableModal
          isOpen={isHostModalOpen}
          onClose={() => {
            setIsHostModalOpen(false);
            setHostInitialPlace(null);
          }}
          onAddTable={onAddTable}
          initialPlace={hostInitialPlace}
        />
      </>
    );
  }

  if (isMobile && viewMode === 'map') {
    return (
      <>
        <main
          id="main-content"
          tabIndex={-1}
          data-testid="mobile-tables-map-view"
          className="flex-1 min-w-0 w-full flex flex-col bg-white focus:outline-none"
        >
          <header className="sticky top-0 z-30 bg-white border-b border-black/[0.08] px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-3">
            <button
              type="button"
              data-no-glass="true"
              onClick={() => setViewMode('list')}
              aria-label="Back to Explore tables"
              className="min-h-[44px] px-3 rounded-full bg-[#F2F2F0] text-[#222222] font-title text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-[0.98] transition-transform"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Explore</span>
            </button>

            <div className="min-w-0 text-center flex-1">
              <h1 className="font-title text-[16px] leading-[20px] font-semibold text-[#222222] truncate">
                Map
              </h1>
              <p className="font-mono text-[11px] leading-[14px] text-[#717171] tabular-nums truncate">
                {filteredTables.length} {filteredTables.length === 1 ? 'spot' : 'spots'}
              </p>
            </div>

            <button
              type="button"
              data-no-glass="true"
              onClick={handleHostCustom}
              className="min-h-[44px] px-3.5 rounded-full bg-[#1B4D26] text-white font-title text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-[0.98] transition-transform"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Host</span>
            </button>
          </header>

          <div className="flex-1 px-4 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col gap-3">
            {filteredTables.length > 0 ? (
              <Suspense
                fallback={
                  <div className="min-h-[380px] rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
                    Loading Kenya map...
                  </div>
                }
              >
                <OpenTablesMap
                  tables={filteredTables}
                  joinedTableIds={joinedTableIds}
                  waitlistTableIds={waitlistTableIds}
                  favoriteTableIds={favoriteTableIds}
                  onSelectPlace={handleOpenPlace}
                  onToggleJoinTable={onToggleJoinTable}
                  onToggleWaitlistTable={onToggleWaitlistTable}
                  onToggleFavoriteTable={onToggleFavoriteTable}
                  mapPlaces={placesSearch.results}
                  savedPlaces={savedPlaces}
                  focusedPlace={focusedMapPlace}
                  isSearchingArea={placesSearch.state === 'loading'}
                  onSearchArea={(center, searchRadiusKm) =>
                    placesSearch.searchNear(center, {
                      radiusKm: searchRadiusKm,
                      categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
                      areaLabel: 'this map area',
                    })
                  }
                  onHostAtPlace={handleHostAtPlace}
                  onToggleSavePlace={onToggleSavePlace}
                />
              </Suspense>
            ) : syncLoading && effectiveTables.length === 0 ? (
              <div className="rounded-2xl border border-black/[0.08] bg-[#F7F7F5] p-6 text-center flex flex-col items-center gap-3">
                <RefreshCw className="w-7 h-7 text-[#1B4D26] animate-spin" aria-hidden="true" />
                <p className="font-title text-[16px] font-semibold text-[#222222]">
                  Loading open tables…
                </p>
                <p className="font-body text-[14px] text-[#555555]">
                  Checking public meetups and cafes across Kenya.
                </p>
              </div>
            ) : syncIssue && effectiveTables.length === 0 ? (
              <div className="rounded-2xl border border-black/[0.08] bg-[#F7F7F5] p-6 text-center flex flex-col items-center gap-3">
                <WifiOff className="w-8 h-8 text-[#8B4513]" aria-hidden="true" />
                <p className="font-title text-[16px] font-semibold text-[#222222]">
                  Having trouble loading tables
                </p>
                <p className="font-body text-[14px] text-[#555555]">
                  {hasFilters
                    ? "We couldn't reach ThirdPlace right now. Retry loading tables, or clear your filters."
                    : "We couldn't reach ThirdPlace right now. Check your connection and retry."}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {onRetrySync && (
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={onRetrySync}
                      className="min-h-[44px] px-5 rounded-full bg-[#1B4D26] text-white font-label text-label-md inline-flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                  {hasFilters && (
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={handleResetMobileFilters}
                      className="min-h-[44px] px-5 rounded-full border border-[#D4D4D0] bg-white text-[#222222] font-label text-label-md cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>
            ) : !hasFilters && effectiveTables.length === 0 ? (
              <div className="rounded-2xl border border-black/[0.08] bg-[#F7F7F5] p-6 text-center flex flex-col items-center gap-3">
                <Coffee className="w-8 h-8 text-[#1B4D26]" aria-hidden="true" />
                <p className="font-title text-[16px] font-semibold text-[#222222]">
                  No open tables yet
                </p>
                <p className="font-body text-[14px] text-[#555555]">
                  No public meetups are listed right now. Host the first table at a local cafe or park.
                </p>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={handleHostCustom}
                  className="min-h-[44px] px-5 rounded-full bg-[#1B4D26] text-white font-label text-label-md inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Host a table</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-black/[0.08] bg-[#F7F7F5] p-6 text-center flex flex-col items-center gap-3">
                <p className="font-title text-[16px] font-semibold text-[#222222]">
                  No spots match your current filters
                </p>
                <p className="font-body text-[14px] text-[#555555]">
                  Return to Explore or clear filters to see open tables on the map.
                </p>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={handleResetMobileFilters}
                  className="min-h-[44px] px-5 rounded-full bg-[#1B4D26] text-white font-label text-label-md cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </main>

        <HostTableModal
          isOpen={isHostModalOpen}
          onClose={() => {
            setIsHostModalOpen(false);
            setHostInitialPlace(null);
          }}
          onAddTable={onAddTable}
          initialPlace={hostInitialPlace}
        />
      </>
    );
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
        <OpenTablesJournalHero
          tables={effectiveTables}
          joinedTableIds={joinedTableIds}
          favoriteTableIds={favoriteTableIds}
          onSelectPlace={handleOpenPlace}
          onToggleJoinTable={onToggleJoinTable}
          onToggleFavoriteTable={onToggleFavoriteTable}
          onOpenHostModal={handleHostCustom}
        />

        <div className="w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-4 md:pt-10 md:pb-16 flex flex-col gap-gutter-lg md:gap-gutter-xl">
          <section className="flex flex-col gap-gutter-lg">
            <OpenTablesFilterBar
              searchQuery={searchQuery}
              selectedCity={selectedCity}
              selectedDate={selectedDate}
              selectedCategory={selectedCategory}
              selectedKids={selectedKids}
              selectedTier={selectedTier}
              selectedSize={selectedSize}
              groupByLocation={groupByLocation}
              onlyOfficialContact={onlyOfficialContact}
              filterCounts={filterCounts}
              nearMeActive={isNearMeActive}
              geoStatus={geoStatus}
              radiusKm={radiusKm}
              preferredArea={preferredArea}
              onToggleNearMe={onRequestLocation ? handleToggleNearMe : undefined}
              onChangeRadius={(nextRadius) => {
                setAutoExpandedNotice(null);
                if (referenceCoords) {
                  autoExpandStateRef.current = {
                    contextKey: `${referenceCoords.lat.toFixed(2)},${referenceCoords.lng.toFixed(2)}:${selectedCategory}`,
                    initialRadius: null,
                    maxTriedRadius: nextRadius ?? 50,
                  };
                }
                updateFilterParams({ radius: nextRadius });
              }}
              onChangePreferredArea={handleChangePreferredArea}
              onChangeSearch={(q) => updateFilterParams({ q })}
              onSubmitSearch={() => {
                if (filteredTables.length === 0 && searchQuery.trim().length >= 3) {
                  handleTriggerMapSearchForQuery();
                }
              }}
              onChangeCity={(city) => updateFilterParams({ city })}
              onChangeDate={(date) => updateFilterParams({ date })}
              onChangeCategory={(category) => updateFilterParams({ category })}
              onChangeKids={(kids) => updateFilterParams({ kids })}
              onChangeTier={(tier) => updateFilterParams({ tier })}
              onChangeSize={(size) => updateFilterParams({ size })}
              onToggleGroupByLocation={() => setGroupByLocation((prev) => !prev)}
              onToggleOfficialContact={() =>
                updateFilterParams({ contact: !onlyOfficialContact })
              }
            />
            <LocationPromptBar
              hasDeviceLocation={Boolean(safeUserCoords)}
              preferredArea={preferredArea}
              geoStatus={geoStatus}
              geoError={geoError}
              secondarySort={secondarySort}
              onChangeSecondarySort={(mode) => {
                setSecondarySort(mode);
                setCurrentPage(1);
              }}
              onRequestLocation={
                onRequestLocation
                  ? () => {
                      setNearMeRequested(true);
                      setAutoExpandedNotice(null);
                      lastAutoSearchKeyRef.current = null;
                      onRequestLocation({ silent: false });
                    }
                  : undefined
              }
              onClearLocation={() => {
                setNearMeRequested(false);
                setDataSaverNearPrompt(false);
                setAutoExpandedNotice(null);
                setShowElsewhere(false);
                lastAutoSearchKeyRef.current = null;
                placesSearch.reset();
                onClearLocation?.();
              }}
              onSelectPreferredArea={handleChangePreferredArea}
            />
          </section>

          <section id="open-tables-results" className="flex flex-col gap-gutter-lg scroll-mt-16">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-3">
                <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
                  {isGroupedByDistance
                    ? `Showing ${nearYouTables.length} ${nearYouTables.length === 1 ? 'place' : 'places'} near you${elsewhereTables.length > 0 ? ` · ${elsewhereTables.length} elsewhere in Kenya` : ''}`
                    : `Showing ${filteredTables.length} ${filteredTables.length === 1 ? 'place' : 'places'} to visit`}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-md text-light-primary hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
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
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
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
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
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
                <Suspense
                  fallback={
                    <div className="min-h-[420px] rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
                      Loading Kenya map...
                    </div>
                  }
                >
                  <OpenTablesMap
                    tables={filteredTables}
                    joinedTableIds={joinedTableIds}
                    waitlistTableIds={waitlistTableIds}
                    favoriteTableIds={favoriteTableIds}
                    onSelectPlace={handleOpenPlace}
                    onToggleJoinTable={onToggleJoinTable}
                    onToggleWaitlistTable={onToggleWaitlistTable}
                    onToggleFavoriteTable={onToggleFavoriteTable}
                    mapPlaces={placesSearch.results}
                    savedPlaces={savedPlaces}
                    focusedPlace={focusedMapPlace}
                    isSearchingArea={placesSearch.state === 'loading'}
                    onSearchArea={(center, searchRadiusKm) =>
                      placesSearch.searchNear(center, {
                        radiusKm: searchRadiusKm,
                        categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
                        areaLabel: 'this map area',
                      })
                    }
                    onHostAtPlace={handleHostAtPlace}
                    onToggleSavePlace={onToggleSavePlace}
                  />
                </Suspense>
              ) : isGroupedByDistance ? (
                <div className="flex flex-col gap-8">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <h2 className="font-title text-title-lg text-light-on-surface">
                          Near you {radiusKm !== null ? `(within ${radiusKm} km)` : ''}
                        </h2>
                        {autoExpandedNotice && (
                          <p role="status" className="font-body text-body-sm text-light-primary">
                            {autoExpandedNotice}
                          </p>
                        )}
                        {shouldHideDuplicateNearPlaceCards && (
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            Includes {recreatedFromSearch.length} recreated open{' '}
                            {recreatedFromSearch.length === 1 ? 'place' : 'places'} near{' '}
                            {preferredArea || 'your location'} · {placesSearch.attribution}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {rawRadius !== 'any' && elsewhereTables.length > 0 && (
                          <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => updateFilterParams({ radius: null })}
                            className="min-h-[38px] px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:border-light-primary font-label text-[12.5px] font-medium cursor-pointer"
                          >
                            Sort all Kenya by distance
                          </button>
                        )}
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {nearYouTables.length} {nearYouTables.length === 1 ? 'place' : 'places'}
                        </span>
                      </div>
                    </div>

                    {nearYouTables.length > 0 ? (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                          {pagedNearYouTables.map((place) => (
                            <OpenTableCard
                              key={place.id}
                              place={place}
                              headingTag="h3"
                              distanceKm={distanceByTableId.get(place.id) ?? null}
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
                        <PaginationControls
                          currentPage={safePage}
                          totalItems={nearYouTables.length}
                          pageSize={TABLES_PAGE_SIZE}
                          itemLabel="places"
                          onPageChange={handlePageChange}
                        />
                      </>
                    ) : (
                      <div className="flex flex-col gap-5">
                        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {placesSearch.state === 'loading'
                              ? `Searching for open places within ${radiusKm ?? 50} km of your area...`
                              : `No places listed within ${radiusKm ?? MAX_EXACT_DISTANCE_KM} km of your chosen area.${
                                  closestFallbackTables.length > 0
                                    ? ' Showing the closest recommended places below.'
                                    : ''
                                }`}
                          </p>
                          <button
                            type="button"
                            onClick={() => updateFilterParams({ radius: null })}
                            className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container cursor-pointer"
                          >
                            Show any distance
                          </button>
                        </div>

                        {closestFallbackTables.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                            {closestFallbackTables.map((place) => (
                              <OpenTableCard
                                key={place.id}
                                place={place}
                                distanceKm={distanceByTableId.get(place.id) ?? null}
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
                        )}
                      </div>
                    )}
                  </div>

                  {elsewhereTables.length > 0 && (
                    <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-4">
                      <button
                        type="button"
                        aria-expanded={showElsewhere}
                        onClick={() => setShowElsewhere((prev) => !prev)}
                        className="self-start inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
                      >
                        {showElsewhere ? (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>Elsewhere in Kenya ({elsewhereTables.length})</span>
                      </button>

                      {showElsewhere && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                          {elsewhereTables.map((place) => (
                            <OpenTableCard
                              key={place.id}
                              place={place}
                              distanceKm={distanceByTableId.get(place.id) ?? null}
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
                      )}
                    </div>
                  )}
                </div>
              ) : groupByLocation ? (
                <div className="flex flex-col gap-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant/60">
                    <p className="font-mono text-[12px] text-light-on-surface-variant">
                      Grouped by County, City/Town, and Neighborhood · Sorted smallest to largest
                    </p>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-light-on-surface-variant">
                      {(['small', 'medium', 'large'] as const).map((tier) => (
                        <span key={tier} className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${VENUE_SIZE_META[tier].dotClass}`}
                            aria-hidden="true"
                          />
                          <span>
                            {VENUE_SIZE_META[tier].label} ({VENUE_SIZE_META[tier].defaultRange})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {pagedHierarchyGroups.map((countyGroup) => (
                    <section key={countyGroup.county} className="flex flex-col gap-6">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-light-outline-variant">
                        <h2 className="font-headline text-[24px] leading-[30px] text-light-on-surface">
                          {countyGroup.county}
                        </h2>
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                          <span>
                            {countyGroup.count} {countyGroup.count === 1 ? 'place' : 'places'} on this page
                          </span>
                          <span className="inline-flex items-center gap-2">
                            {(['small', 'medium', 'large'] as const).map((tier) =>
                              countyGroup.sizeCounts[tier] > 0 ? (
                                <span
                                  key={tier}
                                  className="inline-flex items-center gap-1"
                                  title={`${VENUE_SIZE_META[tier].label}: ${countyGroup.sizeCounts[tier]}`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full ${VENUE_SIZE_META[tier].dotClass}`}
                                    aria-hidden="true"
                                  />
                                  <span>{countyGroup.sizeCounts[tier]}</span>
                                </span>
                              ) : null,
                            )}
                          </span>
                        </div>
                      </div>

                      {countyGroup.cities.map((cityGroup) => (
                        <div key={`${countyGroup.county}:${cityGroup.city}`} className="flex flex-col gap-5">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-title text-[19px] leading-[24px] text-light-primary">
                              {cityGroup.city}
                            </h3>
                            <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                              {cityGroup.count} {cityGroup.count === 1 ? 'spot' : 'spots'}
                            </span>
                          </div>

                          {cityGroup.neighborhoods.map((hoodGroup) => (
                            <div
                              key={`${countyGroup.county}:${cityGroup.city}:${hoodGroup.neighborhood}`}
                              className="flex flex-col gap-3"
                            >
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <h4 className="font-label text-[14px] font-semibold tracking-wide text-light-on-surface">
                                  {hoodGroup.neighborhood}
                                </h4>
                                <span className="font-mono text-[11px] text-light-tertiary">
                                  Smallest to largest
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                                {hoodGroup.tables.map((place) => (
                                  <OpenTableCard
                                    key={place.id}
                                    place={place}
                                    headingTag="h5"
                                    distanceKm={distanceByTableId.get(place.id) ?? null}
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
                            </div>
                          ))}
                        </div>
                      ))}
                    </section>
                  ))}

                  <PaginationControls
                    currentPage={safePage}
                    totalItems={filteredTables.length}
                    pageSize={TABLES_PAGE_SIZE}
                    itemLabel="places"
                    onPageChange={handlePageChange}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                    {pagedFilteredTables.map((place) => (
                      <OpenTableCard
                        key={place.id}
                        place={place}
                        distanceKm={distanceByTableId.get(place.id) ?? null}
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
                  <PaginationControls
                    currentPage={safePage}
                    totalItems={filteredTables.length}
                    pageSize={TABLES_PAGE_SIZE}
                    itemLabel="places"
                    onPageChange={handlePageChange}
                  />
                </div>
              )
            ) : placesSearch.state === 'loading' ? null : syncLoading && effectiveTables.length === 0 ? (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-8 text-center flex flex-col items-center gap-gutter-md">
                <RefreshCw className="w-8 h-8 text-light-primary animate-spin" aria-hidden="true" />
                <div className="flex flex-col gap-1 max-w-md">
                  <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    Loading open tables…
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    Checking public meetups and cafes across Kenya.
                  </p>
                </div>
              </div>
            ) : syncIssue && effectiveTables.length === 0 ? (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-8 text-center flex flex-col items-center gap-gutter-md">
                <WifiOff className="w-9 h-9 text-light-outline" aria-hidden="true" />
                <div className="flex flex-col gap-1 max-w-md">
                  <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    Having trouble loading tables
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    {hasFilters
                      ? "We couldn't reach ThirdPlace right now. Retry loading tables, or clear your filters."
                      : "We couldn't reach ThirdPlace right now. Check your connection and retry."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {onRetrySync && (
                    <button
                      type="button"
                      onClick={onRetrySync}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span className="font-label text-label-lg" data-design-text-token="label-lg">
                        Retry
                      </span>
                    </button>
                  )}
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                    >
                      <span className="font-label text-label-lg" data-design-text-token="label-lg">
                        Reset filters
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : !hasFilters && effectiveTables.length === 0 ? (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-8 text-center flex flex-col items-center gap-gutter-md">
                <Coffee className="w-9 h-9 text-light-primary" aria-hidden="true" />
                <div className="flex flex-col gap-1 max-w-md">
                  <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    No open tables yet
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    No public meetups are listed right now. Search the real map below or host the first Kenyan spot.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleHostCustom}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Host a table
                  </span>
                </button>
              </div>
            ) : (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-8 text-center flex flex-col items-center gap-gutter-md">
                <Compass className="w-9 h-9 text-light-outline" aria-hidden="true" />
                <div className="flex flex-col gap-1 max-w-md">
                  <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                    No places match those filters
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    Try clearing a filter, search the real map below, or share a Kenyan spot of your own.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Reset filters
                  </span>
                </button>
              </div>
            )}

            {dataSaverNearPrompt && referenceCoords && (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="font-body text-body-md text-light-on-surface">
                  {t('places.dataSaverTapHint')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDataSaverNearPrompt(false);
                    placesSearch.searchNear(referenceCoords, {
                      radiusKm: radiusKm ?? 50,
                      categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
                      areaLabel: preferredArea || 'your area',
                      requirePrivacyConsent: false,
                    });
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer shrink-0"
                >
                  {t('places.nearYouHeading')}
                </button>
              </div>
            )}

            <Suspense fallback={null}>
              {shouldShowMapPrompt && placesSearch.state === 'idle' && (
                <MapSearchPrompt
                  query={trimmedQuery}
                  onSearchMap={handleTriggerMapSearchForQuery}
                />
              )}

              {!shouldHideDuplicateNearPlaceCards && !shouldHideSilentAutoNearErrors && (
                <PlaceResultList
                  state={placesSearch.state}
                  results={placesSearch.results}
                  areaLabel={placesSearch.areaLabel}
                  attribution={placesSearch.attribution}
                  errorKind={placesSearch.errorKind}
                  errorMessage={placesSearch.errorMessage}
                  pendingPrivacyNotice={placesSearch.pendingPrivacyNotice}
                  savedPlaces={savedPlaces}
                  heading={nearMeRequested ? t('places.nearYouHeading') : undefined}
                  onConfirmPrivacy={placesSearch.confirmPrivacyAndSearch}
                  onSelectCityFallback={(cityLabel, coords, freeText) => {
                    if (freeText) {
                      placesSearch.searchText(freeText, {
                        near: coords,
                        radiusKm: 20,
                        categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
                        areaLabel: cityLabel,
                      });
                    } else {
                      placesSearch.searchNear(coords, {
                        radiusKm: 15,
                        categories: selectedCategory !== 'all' ? [selectedCategory] : undefined,
                        areaLabel: cityLabel,
                      });
                    }
                  }}
                  onWidenArea={placesSearch.widenSearch}
                  onSearchAllKenya={placesSearch.searchAllKenya}
                  onHostCustomPlace={handleHostCustom}
                  onRetry={placesSearch.retry}
                  onViewOnMap={handleViewOnMap}
                  onToggleSavePlace={(place) => onToggleSavePlace?.(place)}
                  onHostAtPlace={handleHostAtPlace}
                  onReportPlace={onReportPlace ?? (() => false)}
                />
              )}
            </Suspense>
          </section>
        </div>
      </main>

      <HostTableModal
        isOpen={isHostModalOpen}
        onClose={() => {
          setIsHostModalOpen(false);
          setHostInitialPlace(null);
        }}
        onAddTable={onAddTable}
        initialPlace={hostInitialPlace}
      />
    </>
  );
};
