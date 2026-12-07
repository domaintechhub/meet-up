import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Lightbulb, Pencil, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { KENYA_NEIGHBORHOODS, Neighbor } from '../../data/neighbors';
import {
  buildTimestampFromDayAndTime,
  computeNeighborSummaryFromAvailability,
  DAY_PART_OPTIONS,
  DURATION_OPTIONS,
  formatMemberSince,
  getTimeSlotForDayPart,
  getUpcomingDayOptions,
  getUserTimeZone,
  RECURRENCE_OPTIONS,
  TIME_SLOT_OPTIONS,
} from '../../lib/dates';
import { generateStableId } from '../../lib/dataService';
import {
  computeNeighborDistanceKm,
  formatDistanceKm,
  getNeighborhoodCoords,
  roundToApproximateCoords,
} from '../../lib/geo';
import {
  clearQuickPostDraft,
  loadQuickPostDraft,
  saveQuickPostDraft,
} from '../../lib/postDraft';
import { isValidKenyanPhoneOrEmail } from '../../lib/validation';
import {
  AvailabilityDayPart,
  AvailabilityDuration,
  AvailabilityMode,
  AvailabilityRecurrence,
  Coordinates,
  NeighborAvailability,
} from '../../types';
import { Modal } from '../Modal';
import { ShareButton } from '../ShareButton';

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
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const dayOptions = useMemo(() => getUpcomingDayOptions(7), []);
  const timezone = useMemo(() => getUserTimeZone(), []);
  const initialDraft = useMemo(() => loadQuickPostDraft(userId), [userId]);

  const [postName, setPostName] = useState(initialDraft?.name ?? '');
  const [postNeighborhood, setPostNeighborhood] = useState(initialDraft?.neighborhood ?? '');
  const [postBio, setPostBio] = useState(initialDraft?.bio ?? '');
  const [postTopic, setPostTopic] = useState(initialDraft?.topic ?? 'Coffee');
  const [availabilityMode, setAvailabilityMode] = useState<AvailabilityMode>('slots');
  const [recurrence, setRecurrence] = useState<AvailabilityRecurrence>('this_week');
  const [dayPart, setDayPart] = useState<AvailabilityDayPart>('exact');
  const [duration, setDuration] = useState<AvailabilityDuration>('1 hr');
  const [postDayKey, setPostDayKey] = useState(initialDraft?.dayKey ?? '');
  const [postTimeSlot, setPostTimeSlot] = useState(initialDraft?.timeSlot ?? '');
  const [postContact, setPostContact] = useState(initialDraft?.contact ?? '');
  const [postErrors, setPostErrors] = useState<QuickPostErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publishedCard, setPublishedCard] = useState<Neighbor | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const neighborhoodRef = useRef<HTMLSelectElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const dayRef = useRef<HTMLSelectElement>(null);
  const timeRef = useRef<HTMLSelectElement>(null);
  const contactRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen || publishedCard) return;
    saveQuickPostDraft(userId, {
      name: postName,
      neighborhood: postNeighborhood,
      bio: postBio,
      topic: postTopic,
      dayKey: postDayKey,
      timeSlot: postTimeSlot,
      contact: postContact,
    });
  }, [
    isOpen,
    postBio,
    postContact,
    postDayKey,
    postName,
    postNeighborhood,
    postTimeSlot,
    postTopic,
    publishedCard,
    userId,
  ]);

  const getFieldError = (
    field: 'name' | 'neighborhood' | 'bio' | 'schedule' | 'contact',
    values?: {
      name?: string;
      neighborhood?: string;
      bio?: string;
      dayKey?: string;
      timeSlot?: string;
      contact?: string;
    },
  ): string | undefined => {
    const valName = (values?.name ?? postName).trim();
    const valHood = values?.neighborhood ?? postNeighborhood;
    const valBio = (values?.bio ?? postBio).trim();
    const valDay = values?.dayKey ?? postDayKey;
    const valTime = values?.timeSlot ?? postTimeSlot;
    const valContact = values?.contact ?? postContact;

    switch (field) {
      case 'name':
        if (valName.length < 2) {
          return 'Enter your name or nickname (at least 2 characters).';
        }
        if (valName.length > 80) {
          return `Keep your name under 80 characters (${valName.length}/80).`;
        }
        return undefined;
      case 'neighborhood':
        if (!valHood) {
          return 'Select your neighborhood.';
        }
        return undefined;
      case 'bio':
        if (valBio.length < 20) {
          return `Write at least 20 characters (${valBio.length}/20).`;
        }
        if (valBio.length > 280) {
          return `Keep intro under 280 characters (${valBio.length}/280).`;
        }
        return undefined;
      case 'schedule':
        if (availabilityMode === 'flexible') return undefined;
        if (!valDay || (dayPart === 'exact' && !valTime)) {
          return 'Pick a day and time (or Morning/Afternoon/Evening), or choose Flexible.';
        }
        return undefined;
      case 'contact': {
        const contactCheck = isValidKenyanPhoneOrEmail(valContact);
        if (!contactCheck.valid) {
          return 'Enter a valid email or Kenyan phone (+254..., 07xx..., or 01xx...).';
        }
        return undefined;
      }
    }
  };

  const handleFieldBlur = (
    field: 'name' | 'neighborhood' | 'bio' | 'schedule-day' | 'schedule-time' | 'contact',
  ) => {
    if (field === 'schedule-day') {
      if (availabilityMode === 'flexible') return;
      if (!postDayKey) {
        setPostErrors((prev) => ({
          ...prev,
          schedule: 'Pick a day within the next 7 days and a time preference.',
        }));
      } else if (dayPart !== 'exact' || postTimeSlot) {
        setPostErrors((prev) => ({ ...prev, schedule: undefined }));
      }
      return;
    }
    if (field === 'schedule-time') {
      setPostErrors((prev) => ({ ...prev, schedule: getFieldError('schedule') }));
      return;
    }
    setPostErrors((prev) => ({ ...prev, [field]: getFieldError(field) }));
  };

  const focusFirstInvalid = (errs: QuickPostErrors) => {
    if (errs.name) {
      nameRef.current?.focus();
      return;
    }
    if (errs.neighborhood) {
      neighborhoodRef.current?.focus();
      return;
    }
    if (errs.bio) {
      bioRef.current?.focus();
      return;
    }
    if (errs.schedule) {
      if (!postDayKey) {
        dayRef.current?.focus();
      } else {
        timeRef.current?.focus();
      }
      return;
    }
    if (errs.contact) {
      contactRef.current?.focus();
    }
  };

  const handleClose = () => {
    if (publishedCard) {
      setPublishedCard(null);
      setPostBio('');
      setPostDayKey('');
      setPostTimeSlot('');
    }
    onClose();
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const errs: QuickPostErrors = {};
    const nameErr = getFieldError('name');
    if (nameErr) errs.name = nameErr;
    const hoodErr = getFieldError('neighborhood');
    if (hoodErr) errs.neighborhood = hoodErr;
    const bioErr = getFieldError('bio');
    if (bioErr) errs.bio = bioErr;
    const scheduleErr = getFieldError('schedule');
    if (scheduleErr) errs.schedule = scheduleErr;
    const contactErr = getFieldError('contact');
    if (contactErr) errs.contact = contactErr;

    if (Object.keys(errs).length > 0) {
      setPostErrors(errs);
      focusFirstInvalid(errs);
      return;
    }

    const trimmedName = postName.trim();
    const trimmedBio = postBio.trim();
    const contactCheck = isValidKenyanPhoneOrEmail(postContact);

    const initials = trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const resolvedTime = getTimeSlotForDayPart(dayPart, postTimeSlot);
    const structuredAvailability: NeighborAvailability =
      availabilityMode === 'flexible'
        ? { mode: 'flexible', recurrence, timezone, slots: [] }
        : {
            mode: 'slots',
            recurrence,
            timezone,
            slots: [
              {
                dayKey: postDayKey,
                dayPart,
                timeSlot: resolvedTime,
                duration,
                iso: buildTimestampFromDayAndTime(postDayKey, resolvedTime),
              },
            ],
          };
    const summary = computeNeighborSummaryFromAvailability(structuredAvailability);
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
      statusLabel: summary.statusLabel,
      freeToday: summary.freeToday,
      cardBio: trimmedBio,
      fullBio: trimmedBio,
      tags: [postTopic === 'Coffee' ? 'Coffee & chai' : postTopic],
      detailInterests: [postTopic === 'Coffee' ? 'Coffee & chai' : postTopic],
      topics: [postTopic],
      nextTimeIso: summary.nextTimeIso,
      nextTime: summary.nextTime,
      defaultSpot: postNeighborhood,
      openTimes: summary.openTimes,
      availability: structuredAvailability,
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
      clearQuickPostDraft(userId);
      setPostName(trimmedName);
      setPostErrors({});
      setPublishedCard(newNeighbor);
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

  const nameLen = postName.trim().length;
  const bioLen = postBio.trim().length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      titleId="post-modal-title"
      id="post-modal"
      maxWidthClass="max-w-lg"
      panelClassName="gap-gutter-lg"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="post-modal-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
            {publishedCard ? 'Your card is live' : 'Post your details'}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
            {publishedCard
              ? `Neighbors in ${publishedCard.neighborhood} can now send you an intro note.`
              : 'Share what you are up for so neighbors across Kenya can invite you to meet up.'}
          </p>
        </div>
        <button
          id="close-post-modal"
          type="button"
          onClick={handleClose}
          data-component-id="button-icon"
          data-component-type="button"
          data-component-variant="icon"
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {publishedCard ? (
        <div role="status" aria-live="polite" className="flex flex-col gap-gutter-md">
          <div className="rounded-lg bg-light-surface-container-low border border-light-tertiary/40 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-light-tertiary">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="font-title text-title-sm">{publishedCard.name}</span>
              </div>
              <span className="font-label text-label-sm bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-0.5 rounded-full text-light-tertiary">
                {publishedCard.statusLabel}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {publishedCard.neighborhood} &middot; {publishedCard.nextTime}
            </p>
            <p className="font-body text-body-md text-light-on-surface">
              {publishedCard.cardBio}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ShareButton
              label="Share my card"
              title={`Meet ${publishedCard.name} on ThirdPlace`}
              text={`${publishedCard.name} is free ${publishedCard.nextTime} in ${publishedCard.neighborhood}: "${publishedCard.cardBio}"`}
              url={`/people/${publishedCard.id}`}
            />
            <Link
              to={`/people/${publishedCard.id}`}
              onClick={handleClose}
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
            >
              View my card
            </Link>
            <Link
              to={`/post?edit=${publishedCard.id}`}
              onClick={handleClose}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>Edit</span>
            </Link>
            <Link
              to="/free-today"
              onClick={handleClose}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
            >
              <Sparkles className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>See neighbors free today</span>
            </Link>
          </div>
        </div>
      ) : (
        <form id="post-details-form" noValidate onSubmit={handlePostSubmit} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="input-name" className="font-label text-label-md text-light-on-surface">
                  Your name <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {nameLen} / 80
                </span>
              </div>
              <input
                ref={nameRef}
                id="input-name"
                type="text"
                value={postName}
                onChange={(e) => {
                  const val = e.target.value;
                  setPostName(val);
                  if (postErrors.name) {
                    setPostErrors((prev) => ({
                      ...prev,
                      name: getFieldError('name', { name: val }),
                    }));
                  }
                }}
                onBlur={() => handleFieldBlur('name')}
                aria-invalid={Boolean(postErrors.name)}
                aria-describedby={postErrors.name ? 'input-name-error' : 'input-name-hint'}
                placeholder="First name or nickname"
                className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md ${
                  postErrors.name
                    ? 'border-light-error focus:border-light-error focus:ring-light-error'
                    : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                }`}
              />
              {postErrors.name ? (
                <p id="input-name-error" role="alert" className="font-body text-body-sm text-light-error">
                  {postErrors.name}
                </p>
              ) : (
                <p id="input-name-hint" className="font-body text-body-sm text-light-on-surface-variant">
                  2–80 characters.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="input-neighborhood" className="font-label text-label-md text-light-on-surface">
                Neighborhood <span aria-hidden="true" className="text-light-primary">*</span>
              </label>
              <select
                ref={neighborhoodRef}
                id="input-neighborhood"
                value={postNeighborhood}
                onChange={(e) => {
                  const val = e.target.value;
                  setPostNeighborhood(val);
                  if (postErrors.neighborhood) {
                    setPostErrors((prev) => ({
                      ...prev,
                      neighborhood: getFieldError('neighborhood', { neighborhood: val }),
                    }));
                  }
                }}
                onBlur={() => handleFieldBlur('neighborhood')}
                aria-invalid={Boolean(postErrors.neighborhood)}
                aria-describedby={
                  postErrors.neighborhood ? 'input-neighborhood-error' : 'input-neighborhood-hint'
                }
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
              {postErrors.neighborhood ? (
                <p id="input-neighborhood-error" role="alert" className="font-body text-body-sm text-light-error">
                  {postErrors.neighborhood}
                </p>
              ) : (
                <p id="input-neighborhood-hint" className="font-body text-body-sm text-light-on-surface-variant">
                  Approximate area only.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="input-bio" className="font-label text-label-md text-light-on-surface">
                What would you like to meet up for? <span aria-hidden="true" className="text-light-primary">*</span>
              </label>
              <span
                className={`font-mono text-mono-sm tabular-nums ${
                  bioLen > 280
                    ? 'text-light-error'
                    : bioLen >= 20
                      ? 'text-light-tertiary'
                      : 'text-light-on-surface-variant'
                }`}
              >
                {bioLen} / 280
              </span>
            </div>
            <textarea
              ref={bioRef}
              id="input-bio"
              rows={3}
              value={postBio}
              onChange={(e) => {
                const val = e.target.value;
                setPostBio(val);
                if (postErrors.bio) {
                  setPostErrors((prev) => ({
                    ...prev,
                    bio: getFieldError('bio', { bio: val }),
                  }));
                }
              }}
              onBlur={() => handleFieldBlur('bio')}
              aria-invalid={Boolean(postErrors.bio)}
              aria-describedby={postErrors.bio ? 'input-bio-error' : 'input-bio-hint'}
              placeholder="Share 20–280 characters about the coffee, walk, or games you'd enjoy..."
              className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md ${
                postErrors.bio
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            {postErrors.bio ? (
              <p id="input-bio-error" role="alert" className="font-body text-body-sm text-light-error">
                {postErrors.bio}
              </p>
            ) : (
              <p id="input-bio-hint" className="font-body text-body-sm text-light-on-surface-variant">
                20–280 characters. Example: &ldquo;Slow Saturday kahawa in Kilimani before a Karura walk.&rdquo;
              </p>
            )}
          </div>

          <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 flex items-start gap-2">
            <Lightbulb className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-body-sm text-light-on-surface-variant">
              <strong className="text-light-on-surface font-semibold">What makes a good card:</strong>{' '}
              Mention a specific activity and pace so it is easy for neighbors to say hello.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p id="input-schedule-hint" className="font-body text-body-sm text-light-on-surface-variant">
                7-day window ({timezone}): pick a slot or choose Flexible.
              </p>
              <button
                type="button"
                aria-pressed={availabilityMode === 'flexible'}
                onClick={() => {
                  setAvailabilityMode((m) => (m === 'flexible' ? 'slots' : 'flexible'));
                  setPostErrors((prev) => ({ ...prev, schedule: undefined }));
                }}
                className={`min-h-[34px] px-3 py-1 rounded-full border font-label text-label-sm cursor-pointer transition-colors ${
                  availabilityMode === 'flexible'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant'
                }`}
              >
                Flexible, ask me
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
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
                  Repeats
                </span>
                <select
                  id="input-recurrence"
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as AvailabilityRecurrence)}
                  className="w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                >
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {availabilityMode === 'slots' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Day <span aria-hidden="true" className="text-light-primary">*</span>
                  </span>
                  <select
                    ref={dayRef}
                    id="input-day"
                    value={postDayKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPostDayKey(val);
                      if (postErrors.schedule && val && (dayPart !== 'exact' || postTimeSlot)) {
                        setPostErrors((prev) => ({ ...prev, schedule: undefined }));
                      }
                    }}
                    onBlur={() => handleFieldBlur('schedule-day')}
                    aria-invalid={Boolean(postErrors.schedule && !postDayKey)}
                    aria-describedby={postErrors.schedule ? 'input-schedule-error' : 'input-schedule-hint'}
                    className={`w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-body text-body-sm ${
                      postErrors.schedule && !postDayKey
                        ? 'border-light-error focus:border-light-error focus:ring-light-error'
                        : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                    }`}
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
                  <span className="font-label text-label-sm text-light-on-surface">
                    Window
                  </span>
                  <select
                    id="input-day-part"
                    value={dayPart}
                    onChange={(e) => setDayPart(e.target.value as AvailabilityDayPart)}
                    className="w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-sm"
                  >
                    {DAY_PART_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Time {dayPart === 'exact' && <span aria-hidden="true" className="text-light-primary">*</span>}
                  </span>
                  {dayPart === 'exact' ? (
                    <select
                      ref={timeRef}
                      id="input-time"
                      value={postTimeSlot}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPostTimeSlot(val);
                        if (postErrors.schedule && postDayKey && val) {
                          setPostErrors((prev) => ({ ...prev, schedule: undefined }));
                        }
                      }}
                      onBlur={() => handleFieldBlur('schedule-time')}
                      aria-invalid={Boolean(postErrors.schedule && !postTimeSlot)}
                      aria-describedby={postErrors.schedule ? 'input-schedule-error' : 'input-schedule-hint'}
                      className={`w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-mono text-mono-sm tabular-nums ${
                        postErrors.schedule && !postTimeSlot
                          ? 'border-light-error focus:border-light-error focus:ring-light-error'
                          : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                      }`}
                    >
                      <option value="">Time...</option>
                      {TIME_SLOT_OPTIONS.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="px-3 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface-variant">
                      {DAY_PART_OPTIONS.find((p) => p.value === dayPart)?.label}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Duration
                  </span>
                  <select
                    id="input-duration"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value as AvailabilityDuration)}
                    className="w-full px-3 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-sm"
                  >
                    {DURATION_OPTIONS.map((dur) => (
                      <option key={dur} value={dur}>
                        {dur}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {postErrors.schedule && (
              <p id="input-schedule-error" role="alert" className="font-body text-body-sm text-light-error">
                {postErrors.schedule}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="input-contact" className="font-label text-label-md text-light-on-surface">
              Private email or Kenyan phone <span aria-hidden="true" className="text-light-primary">*</span>
            </label>
            <input
              ref={contactRef}
              id="input-contact"
              type="text"
              value={postContact}
              onChange={(e) => {
                const val = e.target.value;
                setPostContact(val);
                if (postErrors.contact) {
                  setPostErrors((prev) => ({
                    ...prev,
                    contact: getFieldError('contact', { contact: val }),
                  }));
                }
              }}
              onBlur={() => handleFieldBlur('contact')}
              aria-invalid={Boolean(postErrors.contact)}
              aria-describedby={postErrors.contact ? 'input-contact-error' : 'input-contact-hint'}
              placeholder="Email or +254 / 07xx / 01xx number (kept private)"
              className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md ${
                postErrors.contact
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            {postErrors.contact ? (
              <p id="input-contact-error" role="alert" className="font-body text-body-sm text-light-error">
                {postErrors.contact}
              </p>
            ) : (
              <p id="input-contact-hint" className="font-body text-body-sm text-light-on-surface-variant">
                Format: email or +254 / 07xx / 01xx mobile. Never shown publicly.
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
              onClick={handleClose}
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
      )}
    </Modal>
  );
};
