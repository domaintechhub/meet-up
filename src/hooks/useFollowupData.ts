import { useCallback, useEffect, useMemo, useState } from 'react';
import { isBackendEnabled } from '../lib/dataService';
import {
  computeTrustSummary,
  fetchFollowupsAndReviews,
  FOLLOWUP_UPDATED_EVENT,
  getLocalFollowups,
  getLocalReviews,
} from '../lib/followupService';
import type { MeetupFollowup, MeetupReview, TrustSummary } from '../types';

interface FollowupStoreSnapshot {
  followups: MeetupFollowup[];
  reviews: MeetupReview[];
  loading: boolean;
}

const listeners = new Set<() => void>();
let inFlightPromise: Promise<void> | null = null;
let hasFetchedRemote = false;
let windowListenerBound = false;

let snapshot: FollowupStoreSnapshot = {
  followups: [],
  reviews: [],
  loading: false,
};
let initialized = false;

function ensureInitialized() {
  if (initialized) return;
  initialized = true;
  snapshot = {
    followups: getLocalFollowups(),
    reviews: getLocalReviews(),
    loading: false,
  };
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

async function reloadSharedFollowups(forceRemote = false): Promise<void> {
  ensureInitialized();
  if (!isBackendEnabled()) {
    snapshot = {
      followups: getLocalFollowups(),
      reviews: getLocalReviews(),
      loading: false,
    };
    notifyListeners();
    return;
  }

  if (inFlightPromise) {
    return inFlightPromise;
  }
  if (hasFetchedRemote && !forceRemote) {
    return;
  }

  snapshot = { ...snapshot, loading: true };
  notifyListeners();

  inFlightPromise = fetchFollowupsAndReviews()
    .then((data) => {
      hasFetchedRemote = true;
      snapshot = {
        followups: data.followups,
        reviews: data.reviews,
        loading: false,
      };
    })
    .catch(() => {
      snapshot = { ...snapshot, loading: false };
    })
    .finally(() => {
      inFlightPromise = null;
      notifyListeners();
    });

  return inFlightPromise;
}

function bindSharedWindowListener() {
  if (windowListenerBound || typeof window === 'undefined') return;
  windowListenerBound = true;
  window.addEventListener(FOLLOWUP_UPDATED_EVENT, () => {
    void reloadSharedFollowups(true);
  });
}

export function useFollowupData() {
  ensureInitialized();
  const [state, setState] = useState<FollowupStoreSnapshot>(() => snapshot);

  useEffect(() => {
    bindSharedWindowListener();
    const handleChange = () => {
      setState(snapshot);
    };
    listeners.add(handleChange);
    // Sync in case store updated before mount effect ran.
    setState(snapshot);
    if (isBackendEnabled() && !hasFetchedRemote) {
      void reloadSharedFollowups(false);
    }
    return () => {
      listeners.delete(handleChange);
    };
  }, []);

  const reload = useCallback(() => reloadSharedFollowups(true), []);

  return {
    followups: state.followups,
    reviews: state.reviews,
    loading: state.loading,
    reload,
  };
}

export function useTrustSummary(
  targetType: 'neighbor' | 'table',
  targetId: string,
): TrustSummary {
  const { followups, reviews } = useFollowupData();
  return useMemo(
    () => computeTrustSummary(targetType, targetId, reviews, followups),
    [targetType, targetId, reviews, followups],
  );
}

