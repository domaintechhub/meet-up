import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Star, Trash2 } from 'lucide-react';
import {
  canSubmitMeetupReview,
  deleteOwnReview,
  emitFollowupUpdated,
  submitMeetupFollowup,
  submitMeetupReview,
} from '../lib/followupService';
import type { MeetupFollowup, MeetupRequest, MeetupReview } from '../types';

interface MeetupFollowupCardProps {
  request: MeetupRequest;
  followups: MeetupFollowup[];
  reviews: MeetupReview[];
  currentUserId?: string;
  currentUserName?: string;
  onUpdated?: () => void;
  onNotify?: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const MeetupFollowupCard: React.FC<MeetupFollowupCardProps> = ({
  request,
  followups,
  reviews,
  currentUserId,
  currentUserName,
  onUpdated,
  onNotify,
}) => {
  const effectiveUserId = currentUserId || 'local-demo-user';
  const existingFollowup = useMemo(
    () =>
      followups.find(
        (f) => f.requestId === request.id && (!currentUserId || f.userId === effectiveUserId),
      ) ?? null,
    [followups, request.id, currentUserId, effectiveUserId],
  );
  const existingReview = useMemo(
    () =>
      reviews.find(
        (r) => r.requestId === request.id && (!currentUserId || r.authorUserId === effectiveUserId),
      ) ?? null,
    [reviews, request.id, currentUserId, effectiveUserId],
  );

  const [didMeetChoice, setDidMeetChoice] = useState<boolean | null>(
    existingFollowup ? existingFollowup.didMeet : null,
  );
  const [feedback, setFeedback] = useState(existingFollowup?.feedback ?? '');
  const [savingFollowup, setSavingFollowup] = useState(false);

  const [rating, setRating] = useState<number>(existingReview?.rating ?? 5);
  const [comment, setComment] = useState(existingReview?.comment ?? '');
  const [savingReview, setSavingReview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (request.status !== 'accepted') return null;

  const reviewEligibility = canSubmitMeetupReview(request, followups);

  const handleSaveFollowup = async (didMeet: boolean) => {
    setSavingFollowup(true);
    setErrorMsg(null);
    try {
      await submitMeetupFollowup({
        request,
        didMeet,
        feedback,
        userId: effectiveUserId,
      });
      setDidMeetChoice(didMeet);
      emitFollowupUpdated();
      onUpdated?.();
      onNotify?.(
        didMeet ? 'Thanks for checking in! Glad you met up.' : 'Check-in saved.',
        'success',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save check-in.');
    } finally {
      setSavingFollowup(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReview(true);
    setErrorMsg(null);
    try {
      await submitMeetupReview({
        request,
        followups,
        targetType: 'neighbor',
        targetId: request.personId,
        rating,
        comment,
        userId: effectiveUserId,
        authorName: currentUserName,
      });
      emitFollowupUpdated();
      onUpdated?.();
      onNotify?.(existingReview ? 'Review updated.' : 'Review published.', 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteReview = async () => {
    if (!existingReview) return;
    setSavingReview(true);
    setErrorMsg(null);
    try {
      await deleteOwnReview(existingReview.id, effectiveUserId);
      setComment('');
      emitFollowupUpdated();
      onUpdated?.();
      onNotify?.('Review removed.', 'info');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove review.');
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <div className="mt-2 pt-3 border-t border-light-outline-variant/70 flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-label text-label-md text-light-on-surface">
            Post-meetup check-in: Did you meet?
          </p>
          {existingFollowup && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-light-tertiary">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{existingFollowup.didMeet ? 'Met' : 'Not yet'}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={savingFollowup}
            onClick={() => void handleSaveFollowup(true)}
            className={`min-h-[36px] px-3 py-1 rounded-md border font-label text-label-sm cursor-pointer ${
              didMeetChoice === true
                ? 'bg-light-tertiary text-light-on-tertiary border-light-tertiary'
                : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            Yes, we met
          </button>
          <button
            type="button"
            disabled={savingFollowup}
            onClick={() => void handleSaveFollowup(false)}
            className={`min-h-[36px] px-3 py-1 rounded-md border font-label text-label-sm cursor-pointer ${
              didMeetChoice === false
                ? 'bg-light-surface-container text-light-on-surface border-light-outline'
                : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            Not yet / didn&apos;t happen
          </button>
        </div>

        <label className="sr-only" htmlFor={`followup-feedback-${request.id}`}>
          Optional private feedback
        </label>
        <input
          id={`followup-feedback-${request.id}`}
          type="text"
          maxLength={500}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Optional note on how it went (private)..."
          className="w-full px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-sm"
        />
      </div>

      {reviewEligibility.allowed ? (
        <form
          onSubmit={(e) => void handleSubmitReview(e)}
          className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              {existingReview ? 'Your review' : `Review ${request.personName}`}
            </span>
            <div className="flex items-center gap-1" role="group" aria-label="Rating out of 5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  aria-pressed={rating === star}
                  onClick={() => setRating(star)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      star <= rating
                        ? 'text-amber-500 fill-amber-500'
                        : 'text-light-outline'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            maxLength={400}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share a short, kind note about meeting up..."
            className="w-full px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-light-outline">
              {comment.trim().length}/400
            </span>
            <div className="flex items-center gap-2">
              {existingReview && (
                <button
                  type="button"
                  disabled={savingReview}
                  onClick={() => void handleDeleteReview()}
                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-light-error hover:bg-light-surface-container font-label text-label-sm cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}
              <button
                type="submit"
                disabled={savingReview || comment.trim().length < 6}
                className="min-h-[36px] px-3.5 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm disabled:opacity-50 cursor-pointer"
              >
                {savingReview ? 'Saving...' : existingReview ? 'Update review' : 'Submit review'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <p className="font-body text-body-sm text-light-on-surface-variant inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-light-outline shrink-0" aria-hidden="true" />
          <span>{reviewEligibility.reason}</span>
        </p>
      )}

      {errorMsg && (
        <p role="alert" className="font-body text-body-sm text-light-error">
          {errorMsg}
        </p>
      )}
    </div>
  );
};
