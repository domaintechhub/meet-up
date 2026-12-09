import { readStorage, writeStorage } from '../hooks/useLocalStorage';
import { STORAGE_KEYS } from './storageKeys';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import { supabaseRequest } from './supabaseResilient';
import type { MeetupFollowup, MeetupRequest, MeetupReview, TrustSummary } from '../types';

function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase);
}

export const MIN_REVIEWS_FOR_RATING = 3;
export const FOLLOWUP_UPDATED_EVENT = 'thirdplace:followup-updated';

export function emitFollowupUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FOLLOWUP_UPDATED_EVENT));
  }
}

export function shouldShowAverageRating(summary: TrustSummary): boolean {
  return summary.reviewCount >= MIN_REVIEWS_FOR_RATING && summary.avgRating !== null;
}

export function canSubmitMeetupReview(
  request: MeetupRequest,
  followups: MeetupFollowup[],
  nowMs = Date.now(),
): { allowed: boolean; reason?: string } {
  if (request.status !== 'accepted') {
    return {
      allowed: false,
      reason: 'Only accepted meetups can be reviewed.',
    };
  }
  const hasDidMeetFollowup = followups.some(
    (item) => item.requestId === request.id && item.didMeet,
  );
  if (hasDidMeetFollowup) {
    return { allowed: true };
  }
  const slotMs = new Date(request.slotIso).getTime();
  if (Number.isFinite(slotMs) && slotMs <= nowMs) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: 'Available after your scheduled meetup time or once you confirm you met.',
  };
}

export function computeTrustSummary(
  targetType: 'neighbor' | 'table',
  targetId: string,
  reviews: MeetupReview[],
  followups: MeetupFollowup[],
): TrustSummary {
  const seenMeetups = new Set<string>();
  for (const item of followups) {
    if (!item.didMeet) continue;
    if (targetType === 'neighbor' && item.neighborId === targetId) {
      seenMeetups.add(item.requestId);
    } else if (targetType === 'table' && item.tableId === targetId) {
      seenMeetups.add(item.requestId);
    }
  }

  const visibleReviews = reviews.filter(
    (rev) => !rev.isHidden && rev.targetType === targetType && rev.targetId === targetId,
  );
  const reviewCount = visibleReviews.length;
  const avgRating =
    reviewCount >= MIN_REVIEWS_FOR_RATING
      ? Number(
          (
            visibleReviews.reduce((acc, rev) => acc + rev.rating, 0) / reviewCount
          ).toFixed(1),
        )
      : null;

  return {
    metCount: seenMeetups.size,
    reviewCount,
    avgRating,
  };
}

function mapRowToFollowup(row: Record<string, unknown>): MeetupFollowup {
  return {
    id: String(row.id),
    requestId: String(row.request_id || row.requestId || ''),
    userId: String(row.user_id || row.userId || ''),
    neighborId: row.neighbor_id ? String(row.neighbor_id) : undefined,
    tableId: row.table_id ? String(row.table_id) : undefined,
    didMeet: Boolean(row.did_meet ?? row.didMeet),
    feedback: typeof row.feedback === 'string' ? row.feedback : '',
    createdAtIso: String(row.created_at || row.createdAtIso || new Date().toISOString()),
    updatedAtIso: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapRowToReview(row: Record<string, unknown>): MeetupReview {
  return {
    id: String(row.id),
    authorUserId: String(row.author_user_id || row.authorUserId || ''),
    authorName: typeof row.authorName === 'string' ? row.authorName : undefined,
    requestId: String(row.request_id || row.requestId || ''),
    targetType: row.target_type === 'table' ? 'table' : 'neighbor',
    targetId: String(row.target_id || row.targetId || ''),
    rating: Number(row.rating || 5),
    comment: typeof row.comment === 'string' ? row.comment : '',
    isFlagged: Boolean(row.is_flagged ?? row.isFlagged),
    isHidden: Boolean(row.is_hidden ?? row.isHidden),
    flagReason: row.flag_reason ? String(row.flag_reason) : undefined,
    createdAtIso: String(row.created_at || row.createdAtIso || new Date().toISOString()),
    updatedAtIso: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function getLocalFollowups(): MeetupFollowup[] {
  return readStorage<MeetupFollowup[]>(STORAGE_KEYS.followups, []);
}

export function getLocalReviews(): MeetupReview[] {
  return readStorage<MeetupReview[]>(STORAGE_KEYS.reviews, []);
}

export async function fetchFollowupsAndReviews(): Promise<{
  followups: MeetupFollowup[];
  reviews: MeetupReview[];
}> {
  if (!isBackendEnabled() || !supabase) {
    return {
      followups: getLocalFollowups(),
      reviews: getLocalReviews(),
    };
  }

  const [reviewsRes, { data: sessionData }] = await Promise.all([
    supabaseRequest<{ data: unknown[] | null; error?: unknown }>('fetchFollowupsAndReviews:reviews', (signal) => {
      const query = supabase!
        .from('reviews')
        .select('*')
        .eq('is_hidden', false)
        .order('created_at', { ascending: false })
        .limit(250);
      if (typeof (query as { abortSignal?: (s: AbortSignal) => typeof query }).abortSignal === 'function') {
        return (query as { abortSignal: (s: AbortSignal) => typeof query }).abortSignal(signal);
      }
      return query;
    }),
    supabase.auth.getSession(),
  ]);
  const reviewRows = reviewsRes.data ?? null;

  let followups: MeetupFollowup[] = [];
  if (sessionData.session?.user?.id) {
    const { data: followupRows } = await supabaseRequest<{ data: unknown[] | null }>(
      'fetchFollowupsAndReviews:followups',
      () =>
        supabase!
          .from('meetup_followups')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),
    );
    followups = (followupRows ?? []).map((r) => mapRowToFollowup(r as Record<string, unknown>));
  }

  const reviews = (reviewRows ?? []).map((r) => mapRowToReview(r as Record<string, unknown>));
  return { followups, reviews };
}

export async function submitMeetupFollowup(params: {
  request: MeetupRequest;
  didMeet: boolean;
  feedback?: string;
  userId?: string;
  tableId?: string;
}): Promise<MeetupFollowup> {
  if (params.request.status !== 'accepted') {
    throw new Error('Only accepted meetups can be checked in.');
  }

  const trimmedFeedback = (params.feedback || '').trim().slice(0, 500);
  const effectiveUserId = params.userId || 'local-demo-user';
  const nowIso = new Date().toISOString();

  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('Sign in to save your meetup check-in.');
    }
    const payload = {
      id: `followup-${params.request.id}-${session.user.id.slice(0, 8)}`,
      request_id: params.request.id,
      user_id: session.user.id,
      neighbor_id: params.request.personId,
      table_id: params.tableId ?? null,
      did_meet: params.didMeet,
      feedback: trimmedFeedback,
    };
    const { data, error } = await supabase
      .from('meetup_followups')
      .upsert(payload, { onConflict: 'request_id,user_id' })
      .select('*')
      .single();
    if (error || !data) {
      throw new Error(error?.message || 'Could not save meetup check-in.');
    }
    return mapRowToFollowup(data as Record<string, unknown>);
  }

  const existing = getLocalFollowups();
  const prevIdx = existing.findIndex(
    (item) => item.requestId === params.request.id && item.userId === effectiveUserId,
  );
  const nextRecord: MeetupFollowup = {
    id:
      prevIdx >= 0
        ? existing[prevIdx].id
        : `followup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    requestId: params.request.id,
    userId: effectiveUserId,
    neighborId: params.request.personId,
    tableId: params.tableId,
    didMeet: params.didMeet,
    feedback: trimmedFeedback,
    createdAtIso: prevIdx >= 0 ? existing[prevIdx].createdAtIso : nowIso,
    updatedAtIso: nowIso,
  };
  const nextList =
    prevIdx >= 0
      ? existing.map((item, idx) => (idx === prevIdx ? nextRecord : item))
      : [nextRecord, ...existing];
  writeStorage(STORAGE_KEYS.followups, nextList);
  return nextRecord;
}

export async function submitMeetupReview(params: {
  request: MeetupRequest;
  followups: MeetupFollowup[];
  targetType: 'neighbor' | 'table';
  targetId: string;
  rating: number;
  comment: string;
  userId?: string;
  authorName?: string;
}): Promise<MeetupReview> {
  const eligibility = canSubmitMeetupReview(params.request, params.followups);
  if (!eligibility.allowed) {
    throw new Error(eligibility.reason || 'Review is not eligible yet.');
  }

  const rating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const comment = params.comment.trim().slice(0, 400);
  if (comment.length < 6) {
    throw new Error('Please add a short review note (at least 6 characters).');
  }

  const effectiveUserId = params.userId || 'local-demo-user';
  const nowIso = new Date().toISOString();

  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('Sign in to publish your review.');
    }

    const existingOwn = await supabase
      .from('reviews')
      .select('id')
      .eq('request_id', params.request.id)
      .eq('author_user_id', session.user.id)
      .maybeSingle();

    if (existingOwn.data?.id) {
      const { data, error } = await supabase
        .from('reviews')
        .update({ rating, comment })
        .eq('id', existingOwn.data.id)
        .eq('author_user_id', session.user.id)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Could not update your review.');
      }
      return mapRowToReview(data as Record<string, unknown>);
    }

    const id = `rev-${params.request.id}-${session.user.id.slice(0, 8)}`;
    const { data, error } = await supabase
      .from('reviews')
      .insert({
        id,
        author_user_id: session.user.id,
        request_id: params.request.id,
        target_type: params.targetType,
        target_id: params.targetId,
        rating,
        comment,
      })
      .select('*')
      .single();
    if (error || !data) {
      throw new Error(error?.message || 'Could not publish your review.');
    }
    return mapRowToReview(data as Record<string, unknown>);
  }

  const existing = getLocalReviews();
  const prevIdx = existing.findIndex(
    (rev) => rev.requestId === params.request.id && rev.authorUserId === effectiveUserId,
  );
  const record: MeetupReview = {
    id:
      prevIdx >= 0
        ? existing[prevIdx].id
        : `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    authorUserId: effectiveUserId,
    authorName: params.authorName || 'Neighbor',
    requestId: params.request.id,
    targetType: params.targetType,
    targetId: params.targetId,
    rating,
    comment,
    isFlagged: false,
    isHidden: false,
    createdAtIso: prevIdx >= 0 ? existing[prevIdx].createdAtIso : nowIso,
    updatedAtIso: nowIso,
  };
  const nextList =
    prevIdx >= 0
      ? existing.map((item, idx) => (idx === prevIdx ? record : item))
      : [record, ...existing];
  writeStorage(STORAGE_KEYS.reviews, nextList);
  return record;
}

export async function deleteOwnReview(reviewId: string, userId?: string): Promise<void> {
  const effectiveUserId = userId || 'local-demo-user';
  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) throw new Error('Sign in to delete your review.');
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId)
      .eq('author_user_id', session.user.id);
    if (error) throw new Error(error.message || 'Could not delete review.');
    return;
  }

  const nextList = getLocalReviews().filter(
    (rev) => !(rev.id === reviewId && rev.authorUserId === effectiveUserId),
  );
  writeStorage(STORAGE_KEYS.reviews, nextList);
}

export async function flagReview(reviewId: string, reason: string): Promise<void> {
  const cleanReason = reason.trim().slice(0, 250) || 'Flagged for moderation review';
  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) throw new Error('Sign in to flag a review.');
    const { error } = await supabase.rpc('flag_review', {
      p_review_id: reviewId,
      p_reason: cleanReason,
    });
    if (error) throw new Error(error.message || 'Could not flag review.');
    return;
  }

  const nextList = getLocalReviews().map((rev) =>
    rev.id === reviewId ? { ...rev, isFlagged: true, flagReason: cleanReason } : rev,
  );
  writeStorage(STORAGE_KEYS.reviews, nextList);
}
