// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrustAndReviewsSection } from '../components/TrustAndReviewsSection';
import {
  canSubmitMeetupReview,
  computeTrustSummary,
  flagReview,
  getLocalReviews,
  shouldShowAverageRating,
  submitMeetupFollowup,
  submitMeetupReview,
} from './followupService';
import { clearAllThirdPlaceStorage } from './storageKeys';
import type { MeetupFollowup, MeetupRequest, MeetupReview } from '../types';

function makeRequest(overrides: Partial<MeetupRequest> = {}): MeetupRequest {
  return {
    id: 'req-1',
    personId: 'person-1',
    personName: 'Wanjiku',
    neighborhood: 'Kilimani, Nairobi',
    spot: 'Arbor Place',
    slotLabel: 'Today · 10:30 AM',
    slotIso: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    note: 'Looking forward to coffee!',
    createdAtIso: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    status: 'accepted',
    ...overrides,
  };
}

describe('I9: Post-meetup check-in, eligibility, and rating thresholds', () => {
  beforeEach(() => {
    clearAllThirdPlaceStorage();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    clearAllThirdPlaceStorage();
  });

  it('blocks reviews for pending, declined, or future unconfirmed requests, and unlocks after past slot or didMeet', async () => {
    const pendingReq = makeRequest({ id: 'req-pending', status: 'pending' });
    expect(canSubmitMeetupReview(pendingReq, []).allowed).toBe(false);

    const declinedReq = makeRequest({ id: 'req-declined', status: 'declined' });
    expect(canSubmitMeetupReview(declinedReq, []).allowed).toBe(false);

    const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const futureReq = makeRequest({ id: 'req-future', status: 'accepted', slotIso: futureIso });
    expect(canSubmitMeetupReview(futureReq, []).allowed).toBe(false);

    await expect(
      submitMeetupReview({
        request: futureReq,
        followups: [],
        targetType: 'neighbor',
        targetId: 'person-1',
        rating: 5,
        comment: 'Great meetup!',
      }),
    ).rejects.toThrow(/scheduled meetup time/i);

    const followup = await submitMeetupFollowup({
      request: futureReq,
      didMeet: true,
      feedback: 'We met early!',
      userId: 'user-a',
    });
    expect(followup.didMeet).toBe(true);
    expect(canSubmitMeetupReview(futureReq, [followup]).allowed).toBe(true);

    const pastReq = makeRequest({ id: 'req-past', status: 'accepted' });
    expect(canSubmitMeetupReview(pastReq, []).allowed).toBe(true);
  });

  it('shows Met N count immediately, hides average rating under 3 reviews, and shows rounded average at 3+ reviews', () => {
    const followups: MeetupFollowup[] = [
      {
        id: 'f-1',
        requestId: 'req-1',
        userId: 'u-1',
        neighborId: 'person-1',
        didMeet: true,
        feedback: '',
        createdAtIso: new Date().toISOString(),
      },
      {
        id: 'f-2',
        requestId: 'req-1',
        userId: 'u-2',
        neighborId: 'person-1',
        didMeet: true,
        feedback: '',
        createdAtIso: new Date().toISOString(),
      },
      {
        id: 'f-3',
        requestId: 'req-2',
        userId: 'u-3',
        neighborId: 'person-1',
        didMeet: true,
        feedback: '',
        createdAtIso: new Date().toISOString(),
      },
    ];

    const twoReviews: MeetupReview[] = [
      {
        id: 'r-1',
        authorUserId: 'u-1',
        requestId: 'req-1',
        targetType: 'neighbor',
        targetId: 'person-1',
        rating: 5,
        comment: 'Very welcoming!',
        isFlagged: false,
        isHidden: false,
        createdAtIso: new Date().toISOString(),
      },
      {
        id: 'r-2',
        authorUserId: 'u-2',
        requestId: 'req-2',
        targetType: 'neighbor',
        targetId: 'person-1',
        rating: 4,
        comment: 'Nice walk.',
        isFlagged: false,
        isHidden: false,
        createdAtIso: new Date().toISOString(),
      },
    ];

    const summaryBelowThreshold = computeTrustSummary(
      'neighbor',
      'person-1',
      twoReviews,
      followups,
    );
    expect(summaryBelowThreshold.metCount).toBe(2);
    expect(summaryBelowThreshold.reviewCount).toBe(2);
    expect(summaryBelowThreshold.avgRating).toBeNull();
    expect(shouldShowAverageRating(summaryBelowThreshold)).toBe(false);

    const threeReviews: MeetupReview[] = [
      ...twoReviews,
      {
        id: 'r-3',
        authorUserId: 'u-3',
        requestId: 'req-3',
        targetType: 'neighbor',
        targetId: 'person-1',
        rating: 4,
        comment: 'Great conversation!',
        isFlagged: false,
        isHidden: false,
        createdAtIso: new Date().toISOString(),
      },
      {
        id: 'r-hidden',
        authorUserId: 'u-4',
        requestId: 'req-4',
        targetType: 'neighbor',
        targetId: 'person-1',
        rating: 1,
        comment: 'Hidden spam review',
        isFlagged: true,
        isHidden: true,
        createdAtIso: new Date().toISOString(),
      },
    ];

    const summaryAtThreshold = computeTrustSummary(
      'neighbor',
      'person-1',
      threeReviews,
      followups,
    );
    expect(summaryAtThreshold.reviewCount).toBe(3);
    expect(summaryAtThreshold.avgRating).toBe(4.3);
    expect(shouldShowAverageRating(summaryAtThreshold)).toBe(true);
  });

  it('renders Met N neighbors and flags reviews properly in TrustAndReviewsSection', async () => {
    const req1 = makeRequest({ id: 'req-a' });
    const req2 = makeRequest({ id: 'req-b' });
    const req3 = makeRequest({ id: 'req-c' });

    const r1 = await submitMeetupReview({
      request: req1,
      followups: [],
      targetType: 'neighbor',
      targetId: 'person-1',
      rating: 5,
      comment: 'Warm host at Arbor Place.',
      userId: 'u-1',
      authorName: 'Kamau',
    });

    const lowSummary = computeTrustSummary('neighbor', 'person-1', [r1], [
      {
        id: 'f-a',
        requestId: 'req-a',
        userId: 'u-1',
        neighborId: 'person-1',
        didMeet: true,
        feedback: '',
        createdAtIso: new Date().toISOString(),
      },
    ]);

    const { rerender } = render(
      <TrustAndReviewsSection
        targetLabel="Wanjiku"
        summary={lowSummary}
        reviews={[r1]}
      />,
    );

    expect(screen.getByText(/Met 1 neighbor/i)).toBeInTheDocument();
    expect(screen.getByText(/Average rating appears once 3 reviews/i)).toBeInTheDocument();
    expect(screen.queryByText(/5\.0 \(1\)/)).not.toBeInTheDocument();

    const r2 = await submitMeetupReview({
      request: req2,
      followups: [],
      targetType: 'neighbor',
      targetId: 'person-1',
      rating: 4,
      comment: 'Punctual and friendly.',
      userId: 'u-2',
      authorName: 'Amina',
    });
    const r3 = await submitMeetupReview({
      request: req3,
      followups: [],
      targetType: 'neighbor',
      targetId: 'person-1',
      rating: 4,
      comment: 'Enjoyed the Karura walk.',
      userId: 'u-3',
      authorName: 'Otieno',
    });

    const allReviews = [r1, r2, r3];
    const highSummary = computeTrustSummary('neighbor', 'person-1', allReviews, []);

    rerender(
      <TrustAndReviewsSection
        targetLabel="Wanjiku"
        summary={highSummary}
        reviews={allReviews}
      />,
    );

    expect(screen.getByText('4.3 (3)')).toBeInTheDocument();

    const flagButtons = screen.getAllByRole('button', { name: /Flag/i });
    fireEvent.click(flagButtons[0]);

    await waitFor(() => {
      const stored = getLocalReviews();
      expect(stored.some((rev) => rev.isFlagged)).toBe(true);
    });

    await flagReview(r2.id, 'Moderator check');
    expect(getLocalReviews().find((rev) => rev.id === r2.id)?.isFlagged).toBe(true);
  });
});
