import { useCallback, useEffect, useRef, useState } from 'react';
import { isBackendEnabled } from '../lib/dataService';
import {
  computeTrustSummary,
  fetchFollowupsAndReviews,
  FOLLOWUP_UPDATED_EVENT,
  getLocalFollowups,
  getLocalReviews,
} from '../lib/followupService';
import type { MeetupFollowup, MeetupReview, TrustSummary } from '../types';

export function useFollowupData() {
  const [followups, setFollowups] = useState<MeetupFollowup[]>(() => getLocalFollowups());
  const [reviews, setReviews] = useState<MeetupReview[]>(() => getLocalReviews());
  const [loading, setLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!isBackendEnabled()) {
      if (mountedRef.current) {
        setFollowups(getLocalFollowups());
        setReviews(getLocalReviews());
      }
      return;
    }
    if (mountedRef.current) {
      setLoading(true);
    }
    try {
      const data = await fetchFollowupsAndReviews();
      if (!mountedRef.current) return;
      setFollowups(data.followups);
      setReviews(data.reviews);
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isBackendEnabled()) {
      void reload();
    }
    if (typeof window === 'undefined') return;
    const handler = () => {
      void reload();
    };
    window.addEventListener(FOLLOWUP_UPDATED_EVENT, handler);
    return () => window.removeEventListener(FOLLOWUP_UPDATED_EVENT, handler);
  }, [reload]);

  return { followups, reviews, loading, reload };
}

export function useTrustSummary(
  targetType: 'neighbor' | 'table',
  targetId: string,
): TrustSummary {
  const { followups, reviews } = useFollowupData();
  return computeTrustSummary(targetType, targetId, reviews, followups);
}
