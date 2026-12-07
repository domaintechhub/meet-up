import React, { useState } from 'react';
import { Flag, Star, Users } from 'lucide-react';
import { emitFollowupUpdated, flagReview, shouldShowAverageRating } from '../lib/followupService';
import type { MeetupReview, TrustSummary } from '../types';

interface TrustAndReviewsSectionProps {
  targetLabel: string;
  summary: TrustSummary;
  reviews: MeetupReview[];
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const TrustAndReviewsSection: React.FC<TrustAndReviewsSectionProps> = ({
  targetLabel,
  summary,
  reviews,
  onNotify,
}) => {
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const visibleReviews = reviews.filter((r) => !r.isHidden);
  const showRating = shouldShowAverageRating(summary);

  if (summary.metCount === 0 && visibleReviews.length === 0) {
    return null;
  }

  const handleFlag = async (reviewId: string) => {
    setFlaggingId(reviewId);
    try {
      await flagReview(reviewId, `Flagged on ${targetLabel}`);
      emitFollowupUpdated();
      onNotify?.('Review flagged for moderator review.', 'info');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Sign in to flag a review.',
        'error',
      );
    } finally {
      setFlaggingId(null);
    }
  };

  return (
    <section
      aria-label={`Community trust and reviews for ${targetLabel}`}
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Meetup history &amp; reviews
          </h2>
          {summary.metCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-tertiary">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Met {summary.metCount} {summary.metCount === 1 ? 'neighbor' : 'neighbors'}
              </span>
            </span>
          )}
          {showRating && summary.avgRating !== null && (
            <span className="inline-flex items-center gap-1 font-mono text-mono-sm px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
              <span>
                {summary.avgRating.toFixed(1)} ({summary.reviewCount})
              </span>
            </span>
          )}
        </div>
        {!showRating && summary.reviewCount > 0 && (
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Average rating appears once 3 reviews are shared
          </span>
        )}
      </div>

      {visibleReviews.length > 0 && (
        <ul className="flex flex-col gap-3">
          {visibleReviews.map((rev) => (
            <li
              key={rev.id}
              className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3.5 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          star <= rev.rating
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-light-outline-variant'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="font-label text-label-sm text-light-on-surface">
                    {rev.authorName || 'Neighbor'}
                  </span>
                  <span className="font-mono text-[11px] text-light-outline">
                    {new Date(rev.createdAtIso).toLocaleDateString('en-KE')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={flaggingId === rev.id || rev.isFlagged}
                  onClick={() => void handleFlag(rev.id)}
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant hover:text-light-error disabled:opacity-50 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{rev.isFlagged ? 'Flagged' : 'Flag'}</span>
                </button>
              </div>
              <p className="font-body text-body-md text-light-on-surface">{rev.comment}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
