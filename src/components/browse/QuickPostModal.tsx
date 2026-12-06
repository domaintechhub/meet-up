import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { KENYA_NEIGHBORHOODS, Neighbor } from '../../data/neighbors';
import {
  buildTimestampFromDayAndTime,
  computeStatusBadge,
  formatMemberSince,
  formatRelativeSlot,
  getUpcomingDayOptions,
  isSameLocalDay,
  TIME_SLOT_OPTIONS,
} from '../../lib/dates';
import { generateStableId } from '../../lib/dataService';
import {
  computeNeighborDistanceKm,
  formatDistanceKm,
  getNeighborhoodCoords,
  roundToApproximateCoords,
} from '../../lib/geo';
import { isValidKenyanPhoneOrEmail } from '../../lib/validation';
import { Coordinates } from '../../types';
import { Modal } from '../Modal';

type QuickPostErrors = Partial<
  Record<'name' | 'neighborhood' | 'bio' | 'schedule' | 'contact' | 'submit', string>
>;

interface QuickPostModalProps {
  isOpen: boolean;
  userCoords: Coordinates | null;
  onClose: () => void;
  onAddNeighbor: (neighbor: Neighbor) => Promise<boolean> | boolean | void;
}

export const QuickPostModal: React.FC<QuickPostModalProps> = ({
  isOpen,
  userCoords,
  onClose,
  onAddNeighbor,
}) => {
  const dayOptions = useMemo(() => getUpcomingDayOptions(7), []);
  const [postName, setPostName] = useState('');
  const [postNeighborhood, setPostNeighborhood] = useState('');
  const [postBio, setPostBio] = useState('');
  const [postTopic, setPostTopic] = useState('Coffee');
  const [postDayKey, setPostDayKey] = useState('');
  const [postTimeSlot, setPostTimeSlot] = useState('');
  const [postContact, setPostContact] = useState('');
  const [postErrors, setPostErrors] = useState<QuickPostErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const errs: QuickPostErrors = {};
    const trimmedName = postName.trim();
    const trimmedBio = postBio.trim();

    if (trimmedName.length < 2) {
      errs.name = 'Enter your name or nickname.';
    }
    if (!postNeighborhood) {
      errs.neighborhood = 'Select your neighborhood.';
    }
    if (trimmedBio.length < 20) {
      errs.bio = `Write at least 20 characters (${trimmedBio.length}/20).`;
    } else if (trimmedBio.length > 280) {
      errs.bio = `Keep intro under 280 characters (${trimmedBio.length}/280).`;
    }
    if (!postDayKey || !postTimeSlot) {
      errs.schedule = 'Pick both a day and a time slot.';
    }
    const contactCheck = isValidKenyanPhoneOrEmail(postContact);
    if (!contactCheck.valid) {
      errs.contact = 'Enter a valid email or Kenyan phone (+254 / 07xx / 01xx).';
    }

    if (Object.keys(errs).length > 0) {
      setPostErrors(errs);
      return;
    }

    const initials = trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const nextTimeIso = buildTimestampFromDayAndTime(postDayKey, postTimeSlot);
    const relativeLabel = formatRelativeSlot(nextTimeIso);
    const isToday = isSameLocalDay(nextTimeIso);
    const memberSinceIso = new Date().toISOString();
    const coords = roundToApproximateCoords(getNeighborhoodCoords(postNeighborhood));
    const km = computeNeighborDistanceKm(postNeighborhood, coords, userCoords);

    const newNeighbor: Neighbor = {
      id: generateStableId('neighbor'),
      name: trimmedName,
      initials,
      neighborhood: postNeighborhood,
      coords,
      distanceLabel: `${postNeighborhood} · ${formatDistanceKm(km)} · approx. area`,
      memberSinceIso,
      memberSince: `${postNeighborhood} · ${formatMemberSince(memberSinceIso)}`,
      createdAtIso: memberSinceIso,
      status: 'active',
      statusLabel: computeStatusBadge(nextTimeIso),
      freeToday: isToday,
      cardBio: trimmedBio,
      fullBio: trimmedBio,
      tags: [postTopic === 'Coffee' ? 'Coffee & chai' : postTopic],
      detailInterests: [postTopic === 'Coffee' ? 'Coffee & chai' : postTopic],
      topics: [postTopic],
      nextTimeIso,
      nextTime: relativeLabel,
      defaultSpot: postNeighborhood,
      openTimes: [{ slot: relativeLabel, iso: nextTimeIso, duration: 'Open' }],
      favoriteSpots: [{ name: `${postNeighborhood} Cafe`, address: `${postNeighborhood} • Neighborhood spot` }],
      isOwnPost: true,
      contactEmail: contactCheck.kind === 'email' ? contactCheck.normalized : undefined,
      contactPhone: contactCheck.kind === 'phone' ? contactCheck.normalized : undefined,
    };

    setIsSubmitting(true);
    setPostErrors((prev) => ({ ...prev, submit: undefined }));
    try {
      const ok = await onAddNeighbor(newNeighbor);
      if (ok === false) {
        return;
      }
      setPostName('');
      setPostNeighborhood('');
      setPostBio('');
      setPostTopic('Coffee');
      setPostDayKey('');
      setPostTimeSlot('');
      setPostContact('');
      setPostErrors({});
      onClose();
    } catch (err) {
      setPostErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error ? err.message : 'Could not publish your card right now.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="post-modal-title"
      id="post-modal"
      maxWidthClass="max-w-lg"
      panelClassName="gap-gutter-lg"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="post-modal-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
            Post your details
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
            Share what you are up for so neighbors across Kenya can invite you to meet up.
          </p>
        </div>
        <button
          id="close-post-modal"
          type="button"
          onClick={onClose}
          data-component-id="button-icon"
          data-component-type="button"
          data-component-variant="icon"
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form id="post-details-form" noValidate onSubmit={handlePostSubmit} className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="input-name" className="font-label text-label-md text-light-on-surface">
              Your name <span aria-hidden="true" className="text-light-primary">*</span>
            </label>
            <input
              id="input-name"
              type="text"
              value={postName}
              onChange={(e) => {
                setPostName(e.target.value);
                if (postErrors.name) setPostErrors((prev) => ({ ...prev, name: undefined }));
              }}
              aria-invalid={Boolean(postErrors.name)}
              aria-describedby={postErrors.name ? 'input-name-error' : undefined}
              placeholder="First name or nickname"
              className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md ${
                postErrors.name
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            {postErrors.name && (
              <p id="input-name-error" role="alert" className="font-body text-body-sm text-light-error">
                {postErrors.name}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="input-neighborhood" className="font-label text-label-md text-light-on-surface">
              Neighborhood <span aria-hidden="true" className="text-light-primary">*</span>
            </label>
            <select
              id="input-neighborhood"
              value={postNeighborhood}
              onChange={(e) => {
                setPostNeighborhood(e.target.value);
                if (postErrors.neighborhood) setPostErrors((prev) => ({ ...prev, neighborhood: undefined }));
              }}
              aria-invalid={Boolean(postErrors.neighborhood)}
              aria-describedby={postErrors.neighborhood ? 'input-neighborhood-error' : undefined}
              className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-body text-body-md ${
                postErrors.neighborhood
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            >
              <option value="">Choose a neighborhood...</option>
              {KENYA_NEIGHBORHOODS.map((hood) => (
                <option key={hood} value={hood}>
                  {hood}
                </option>
              ))}
            </select>
            {postErrors.neighborhood && (
              <p id="input-neighborhood-error" role="alert" className="font-body text-body-sm text-light-error">
                {postErrors.neighborhood}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="input-bio" className="font-label text-label-md text-light-on-surface">
              What would you like to meet up for? <span aria-hidden="true" className="text-light-primary">*</span>
            </label>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {postBio.trim().length} / 280
            </span>
          </div>
          <textarea
            id="input-bio"
            rows={3}
            value={postBio}
            onChange={(e) => {
              setPostBio(e.target.value);
              if (postErrors.bio) setPostErrors((prev) => ({ ...prev, bio: undefined }));
            }}
            aria-invalid={Boolean(postErrors.bio)}
            aria-describedby={postErrors.bio ? 'input-bio-error' : undefined}
            placeholder="Share 20–280 characters about the coffee, walk, or games you'd enjoy..."
            className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md ${
              postErrors.bio
                ? 'border-light-error focus:border-light-error focus:ring-light-error'
                : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
            }`}
          />
          {postErrors.bio && (
            <p id="input-bio-error" role="alert" className="font-body text-body-sm text-light-error">
              {postErrors.bio}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Main activity
            </span>
            <select
              id="input-topic"
              value={postTopic}
              onChange={(e) => setPostTopic(e.target.value)}
              className="w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              <option value="Coffee">Coffee &amp; chai</option>
              <option value="Walks">Nature walks</option>
              <option value="Board games">Board games &amp; Bao</option>
              <option value="Co-working">Co-working</option>
              <option value="Books">Books &amp; film</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Day <span aria-hidden="true" className="text-light-primary">*</span>
            </span>
            <select
              id="input-day"
              value={postDayKey}
              onChange={(e) => {
                setPostDayKey(e.target.value);
                if (postErrors.schedule) setPostErrors((prev) => ({ ...prev, schedule: undefined }));
              }}
              aria-invalid={Boolean(postErrors.schedule && !postDayKey)}
              className="w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
            >
              <option value="">Choose day...</option>
              {dayOptions.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.shortLabel}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Time <span aria-hidden="true" className="text-light-primary">*</span>
            </span>
            <select
              id="input-time"
              value={postTimeSlot}
              onChange={(e) => {
                setPostTimeSlot(e.target.value);
                if (postErrors.schedule) setPostErrors((prev) => ({ ...prev, schedule: undefined }));
              }}
              aria-invalid={Boolean(postErrors.schedule && !postTimeSlot)}
              className="w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-mono text-mono-sm tabular-nums"
            >
              <option value="">Time...</option>
              {TIME_SLOT_OPTIONS.map((slot) => (
                <option key={slot.value} value={slot.value}>
                  {slot.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {postErrors.schedule && (
          <p role="alert" className="font-body text-body-sm text-light-error -mt-2">
            {postErrors.schedule}
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="input-contact" className="font-label text-label-md text-light-on-surface">
            Private email or Kenyan phone <span aria-hidden="true" className="text-light-primary">*</span>
          </label>
          <input
            id="input-contact"
            type="text"
            value={postContact}
            onChange={(e) => {
              setPostContact(e.target.value);
              if (postErrors.contact) setPostErrors((prev) => ({ ...prev, contact: undefined }));
            }}
            aria-invalid={Boolean(postErrors.contact)}
            aria-describedby={postErrors.contact ? 'input-contact-error' : undefined}
            placeholder="Email or +254 / 07xx / 01xx number (kept private)"
            className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md ${
              postErrors.contact
                ? 'border-light-error focus:border-light-error focus:ring-light-error'
                : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
            }`}
          />
          {postErrors.contact && (
            <p id="input-contact-error" role="alert" className="font-body text-body-sm text-light-error">
              {postErrors.contact}
            </p>
          )}
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low border border-light-outline-variant rounded-md px-3 py-2">
          <strong className="text-light-on-surface font-semibold">Public:</strong> Name, neighborhood, bio &amp; open time.{' '}
          <strong className="text-light-on-surface font-semibold">Private:</strong> Your email or phone stays hidden until you accept.
        </p>

        {postErrors.submit && (
          <p role="alert" className="font-body text-body-sm text-light-error bg-light-error-container/40 border border-light-error/30 rounded-md px-3 py-2">
            {postErrors.submit}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm pt-2">
          <button
            id="cancel-post-modal"
            type="button"
            onClick={onClose}
            data-component-id="button-secondary"
            data-component-type="button"
            data-component-variant="secondary"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg" data-design-text-token="label-lg">
              Cancel
            </span>
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            data-component-id="button-primary"
            data-component-type="button"
            data-component-variant="primary"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg" data-design-text-token="label-lg">
              {isSubmitting ? 'Publishing...' : 'Publish my card'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
