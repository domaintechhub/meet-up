import { useCallback, useEffect, useRef, useState } from 'react';
import {
  hasAcceptedPlacesPrivacyNotice,
  setAcceptedPlacesPrivacyNotice,
} from '../lib/dataService';
import {
  PlacesProvider,
  PlacesSearchError,
  PlacesSearchParams,
  PlaceResult,
  roundCoordsTo3Decimals,
  searchPlaces,
} from '../lib/placesSearch';
import type { Coordinates, OpenTable, PlaceCategory } from '../types';

export type PlacesSearchState =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'filtered-out'
  | 'denied'
  | 'error'
  | 'rateLimited';

export type PlacesErrorKind = 'offline' | 'rateLimited' | 'outsideKenya' | 'provider';

interface UsePlacesSearchOptions {
  localTables?: OpenTable[];
  allTables?: OpenTable[];
  providerOverride?: PlacesProvider;
}

interface PendingNearRequest {
  near: Coordinates;
  radiusKm?: number;
  categories?: PlaceCategory[];
  limit?: number;
  areaLabel?: string;
}

export function usePlacesSearch(options: UsePlacesSearchOptions = {}) {
  const { localTables, allTables, providerOverride } = options;

  const [state, setState] = useState<PlacesSearchState>('idle');
  const [searchMode, setSearchMode] = useState<'idle' | 'near' | 'text'>('idle');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [totalBeforeFilter, setTotalBeforeFilter] = useState(0);
  const [attribution, setAttribution] = useState('© OpenStreetMap contributors');
  const [areaLabel, setAreaLabel] = useState('Kenya');
  const [errorKind, setErrorKind] = useState<PlacesErrorKind | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchedRadiusKm, setSearchedRadiusKm] = useState<number | null>(null);
  const [pendingPrivacyRequest, setPendingPrivacyRequest] =
    useState<PendingNearRequest | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const lastParamsRef = useRef<
    (Omit<PlacesSearchParams, 'localTables' | 'allTables' | 'signal'> & {
      areaLabel?: string;
    }) | null
  >(null);

  const cancelInFlight = useCallback(() => {
    if (debounceTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cancelInFlight();
  }, [cancelInFlight]);

  const executeSearch = useCallback(
    async (
      params: Omit<PlacesSearchParams, 'localTables' | 'allTables' | 'signal'> & {
        areaLabel?: string;
      },
    ) => {
      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestIdRef.current;

      const nextArea = params.areaLabel || (params.query ? `"${params.query}"` : 'Kenya');
      setAreaLabel(nextArea);
      setPendingPrivacyRequest(null);
      setErrorKind(null);
      setErrorMessage(null);
      setSearchMode(params.query ? 'text' : 'near');
      setState('loading');
      lastParamsRef.current = params;

      try {
        const res = await searchPlaces(
          {
            ...params,
            near: params.near ? roundCoordsTo3Decimals(params.near) : undefined,
            localTables,
            allTables,
            explicitUserTrigger: true,
            signal: controller.signal,
          },
          providerOverride,
        );

        if (reqId !== requestIdRef.current) return;

        setResults(res.results);
        setTotalBeforeFilter(res.totalBeforeFilter);
        setAttribution(res.attribution);
        setSearchedRadiusKm(params.radiusKm ?? null);

        if (res.results.length > 0) {
          setState('success');
        } else if (res.totalBeforeFilter > 0) {
          setState('filtered-out');
        } else {
          setState('empty');
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        if (err instanceof PlacesSearchError && err.code === 'ABORTED') {
          return;
        }

        setResults([]);
        if (err instanceof PlacesSearchError) {
          if (err.code === 'RATE_LIMITED') {
            setErrorKind('rateLimited');
            setErrorMessage(err.message);
            setState('rateLimited');
            return;
          }
          if (err.code === 'OFFLINE') {
            setErrorKind('offline');
            setErrorMessage(err.message);
            setState('error');
            return;
          }
          if (err.code === 'OUTSIDE_KENYA') {
            setErrorKind('outsideKenya');
            setErrorMessage(err.message);
            setState('error');
            return;
          }
          setErrorKind('provider');
          setErrorMessage(err.message);
          setState('error');
          return;
        }

        setErrorKind('provider');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to complete map search right now.',
        );
        setState('error');
      }
    },
    [allTables, cancelInFlight, localTables, providerOverride],
  );

  const searchText = useCallback(
    (
      query: string,
      opts?: {
        near?: Coordinates;
        radiusKm?: number;
        categories?: PlaceCategory[];
        limit?: number;
        areaLabel?: string;
        debounceMs?: number;
      },
    ) => {
      const trimmed = query.trim();
      if (trimmed.length < 3) return;
      const delay = opts?.debounceMs ?? 0;
      const run = () =>
        void executeSearch({
          query: trimmed,
          near: opts?.near,
          radiusKm: opts?.radiusKm,
          categories: opts?.categories,
          limit: opts?.limit,
          areaLabel: opts?.areaLabel || trimmed,
        });

      if (delay > 0 && typeof window !== 'undefined') {
        cancelInFlight();
        debounceTimerRef.current = window.setTimeout(run, delay);
      } else {
        run();
      }
    },
    [cancelInFlight, executeSearch],
  );

  const searchNear = useCallback(
    (
      near: Coordinates,
      opts?: {
        radiusKm?: number;
        categories?: PlaceCategory[];
        limit?: number;
        areaLabel?: string;
        requirePrivacyConsent?: boolean;
      },
    ) => {
      const rounded = roundCoordsTo3Decimals(near);
      if (opts?.requirePrivacyConsent && !hasAcceptedPlacesPrivacyNotice()) {
        setPendingPrivacyRequest({
          near: rounded,
          radiusKm: opts.radiusKm,
          categories: opts.categories,
          limit: opts.limit,
          areaLabel: opts.areaLabel || 'your area',
        });
        setAreaLabel(opts.areaLabel || 'your area');
        return;
      }

      void executeSearch({
        near: rounded,
        radiusKm: opts?.radiusKm ?? 10,
        categories: opts?.categories,
        limit: opts?.limit,
        areaLabel: opts?.areaLabel || 'your area',
      });
    },
    [executeSearch],
  );

  const confirmPrivacyAndSearch = useCallback(() => {
    setAcceptedPlacesPrivacyNotice();
    const pending = pendingPrivacyRequest;
    setPendingPrivacyRequest(null);
    if (!pending) return;
    void executeSearch({
      near: pending.near,
      radiusKm: pending.radiusKm ?? 10,
      categories: pending.categories,
      limit: pending.limit,
      areaLabel: pending.areaLabel || 'your area',
    });
  }, [executeSearch, pendingPrivacyRequest]);

  const markPermissionDenied = useCallback(() => {
    cancelInFlight();
    setResults([]);
    setPendingPrivacyRequest(null);
    setErrorKind(null);
    setErrorMessage(null);
    setState('denied');
  }, [cancelInFlight]);

  const widenSearch = useCallback(() => {
    const prev = lastParamsRef.current;
    if (!prev) return;
    void executeSearch({
      ...prev,
      radiusKm: 50,
      areaLabel: prev.areaLabel ? `${prev.areaLabel} (50 km)` : '50 km around you',
    });
  }, [executeSearch]);

  const searchAllKenya = useCallback(() => {
    const prev = lastParamsRef.current;
    const query = prev?.query || 'cafe';
    void executeSearch({
      query,
      radiusKm: 50,
      categories: prev?.categories,
      limit: prev?.limit,
      areaLabel: 'Kenya',
    });
  }, [executeSearch]);

  const retry = useCallback(() => {
    if (!lastParamsRef.current) return;
    void executeSearch(lastParamsRef.current);
  }, [executeSearch]);

  const reset = useCallback(() => {
    cancelInFlight();
    requestIdRef.current++;
    setState('idle');
    setSearchMode('idle');
    setResults([]);
    setTotalBeforeFilter(0);
    setSearchedRadiusKm(null);
    setErrorKind(null);
    setErrorMessage(null);
    setPendingPrivacyRequest(null);
  }, [cancelInFlight]);

  return {
    state,
    searchMode,
    results,
    totalBeforeFilter,
    attribution,
    areaLabel,
    searchedRadiusKm,
    errorKind,
    errorMessage,
    pendingPrivacyNotice: Boolean(pendingPrivacyRequest),
    searchText,
    searchNear,
    confirmPrivacyAndSearch,
    markPermissionDenied,
    widenSearch,
    searchAllKenya,
    retry,
    reset,
  };
}
