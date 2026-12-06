import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Camera, CheckCircle2, Shield, Trash2 } from 'lucide-react';
import { KENYA_NEIGHBORHOODS, Neighbor } from '../data/neighbors';
import {
  buildTimestampFromDayAndTime,
  computeStatusBadge,
  formatMemberSince,
  formatRelativeSlot,
  getUpcomingDayOptions,
  isSameLocalDay,
  TIME_SLOT_OPTIONS,
} from '../lib/dates';
import { generateStableId, uploadProfilePhoto } from '../lib/dataService';
import {
  computeNeighborDistanceKm,
  formatDistanceKm,
  getNeighborhoodCoords,
  roundToApproximateCoords,
} from '../lib/geo';
import { compressProfilePhoto } from '../lib/imageUpload';
import { isValidKenyanPhoneOrEmail } from '../lib/validation';

interface PostDetailsProps {
  onBack: () => void;
  onPublishNeighbor: (neighbor: Neighbor) => Promise<boolean> | boolean | void;
}

const INTEREST_OPTIONS = [
  { id: 'Coffee & chai', label: 'Coffee & chai' },
  { id: 'Nature walks', label: 'Nature walks' },
  { id: 'Board games & Bao', label: 'Board games & Bao' },
  { id: 'Co-working', label: 'Co-working' },
  { id: 'Books & film', label: 'Books & film' },
  { id: 'Sketching', label: 'Sketching' },
];

type FormErrors = Partial<
  Record<'name' | 'neighborhood' | 'bio' | 'interests' | 'schedule' | 'contact' | 'photo' | 'submit', string>
>;

export const PostDetails: React.FC<PostDetailsProps> = ({ onBack, onPublishNeighbor }) => {
  const dayOptions = useMemo(() => getUpcomingDayOptions(7), []);

  const [name, setName] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [bio, setBio] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [dayKey, setDayKey] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [spot, setSpot] = useState('');
  const [contact, setContact] = useState('');
  const [photoFile, setPhotoFile] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | undefined>(undefined);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const previewUrlRef = useRef<string | undefined>(undefined);

  const [errors, setErrors] = useState<FormErrors>({});
  const [publishedNeighborhood, setPublishedNeighborhood] = useState<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = photoPreviewUrl;
  }, [photoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearPhotoSelection = () => {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoFile(null);
    setPhotoPreviewUrl(undefined);
  };

  const toggleInterest = (interestId: string) => {
    setSelectedInterests((prev) => {
      const next = prev.includes(interestId)
        ? prev.filter((item) => item !== interestId)
        : [...prev, interestId];
      if (next.length > 0 && errors.interests) {
        setErrors((e) => ({ ...e, interests: undefined }));
      }
      return next;
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingPhoto(true);
    setErrors((prev) => ({ ...prev, photo: undefined }));
    try {
      const compressedBlob = await compressProfilePhoto(file, 800);
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
      const previewUrl = URL.createObjectURL(compressedBlob);
      setPhotoFile(compressedBlob);
      setPhotoPreviewUrl(previewUrl);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        photo: err instanceof Error ? err.message : 'Could not process image.',
      }));
    } finally {
      setIsCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const previewTimestampIso =
    dayKey && timeSlot ? buildTimestampFromDayAndTime(dayKey, timeSlot) : '';
  const previewTimeLabel = previewTimestampIso
    ? formatRelativeSlot(previewTimestampIso)
    : 'Pick day & time';
  const previewIsToday = previewTimestampIso ? isSameLocalDay(previewTimestampIso) : false;

  const displayName = name.trim() || 'Your name';
  const initials =
    displayName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'TP';
  const displayNeighborhood = neighborhood || 'Your neighborhood';
  const displaySpot = spot.trim();
  const displayLocation = displaySpot
    ? `${displayNeighborhood} • ${displaySpot}`
    : `${displayNeighborhood} • Nearby`;
  const displayBio = bio.trim() || 'Tell neighbors what you would like to meet up for...';
  const displayTags = selectedInterests.length ? selectedInterests : ['Pick interests'];

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (name.trim().length < 2) {
      nextErrors.name = 'Please enter your name or nickname (at least 2 characters).';
    }
    if (!neighborhood) {
      nextErrors.neighborhood = 'Please select your neighborhood.';
    }
    const trimmedBio = bio.trim();
    if (trimmedBio.length < 20) {
      nextErrors.bio = `Please write at least 20 characters (${trimmedBio.length}/20).`;
    } else if (trimmedBio.length > 280) {
      nextErrors.bio = `Please keep your intro under 280 characters (${trimmedBio.length}/280).`;
    }
    if (selectedInterests.length === 0) {
      nextErrors.interests = 'Select at least one activity or interest.';
    }
    if (!dayKey || !timeSlot) {
      nextErrors.schedule = 'Choose both a day and a time slot when you are free.';
    }
    const contactCheck = isValidKenyanPhoneOrEmail(contact);
    if (!contactCheck.valid) {
      nextErrors.contact =
        'Enter a valid email address or Kenyan phone number (+254..., 07xx..., or 01xx...).';
    }
    return nextErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors((prev) => ({ ...prev, submit: undefined }));
    try {
      const contactCheck = isValidKenyanPhoneOrEmail(contact);
      const nextTimeIso = buildTimestampFromDayAndTime(dayKey, timeSlot);
      const relativeLabel = formatRelativeSlot(nextTimeIso);
      const isToday = isSameLocalDay(nextTimeIso);
      const memberSinceIso = new Date().toISOString();
      const coords = roundToApproximateCoords(getNeighborhoodCoords(neighborhood));
      const km = computeNeighborDistanceKm(neighborhood, coords, null);

      const topicMap: Record<string, string> = {
        'Coffee & chai': 'Coffee',
        'Nature walks': 'Walks',
        'Board games & Bao': 'Board games',
        'Co-working': 'Co-working',
        'Books & film': 'Books',
        Sketching: 'Coffee',
      };
      const mappedTopics = Array.from(new Set(selectedInterests.map((t) => topicMap[t] || t)));
      const trimmedName = name.trim();
      const trimmedBio = bio.trim();
      const uploadedAvatarUrl = photoFile ? await uploadProfilePhoto(photoFile) : undefined;

      const published = await onPublishNeighbor({
        id: generateStableId('neighbor'),
        name: trimmedName,
        initials,
        avatarUrl: uploadedAvatarUrl,
        neighborhood,
        coords,
        distanceLabel: `${neighborhood} · ${formatDistanceKm(km)} · approx. area`,
        memberSinceIso,
        memberSince: `${neighborhood} · ${formatMemberSince(memberSinceIso)}`,
        createdAtIso: memberSinceIso,
        status: 'active',
        statusLabel: computeStatusBadge(nextTimeIso),
        freeToday: isToday,
        cardBio: trimmedBio,
        fullBio: trimmedBio,
        tags: selectedInterests,
        detailInterests: selectedInterests,
        topics: mappedTopics,
        nextTimeIso,
        nextTime: relativeLabel,
        defaultSpot: displaySpot || neighborhood,
        openTimes: [{ slot: relativeLabel, iso: nextTimeIso, duration: 'Open' }],
        favoriteSpots: [
          {
            name: displaySpot || `${neighborhood} Spot`,
            address: `${neighborhood} • Preferred local spot`,
          },
        ],
        isOwnPost: true,
        contactEmail: contactCheck.kind === 'email' ? contactCheck.normalized : undefined,
        contactPhone: contactCheck.kind === 'phone' ? contactCheck.normalized : undefined,
      });

      if (published === false) {
        return;
      }

      setPublishedNeighborhood(neighborhood);
      setErrors({});
      setName('');
      setNeighborhood('');
      setBio('');
      setSelectedInterests([]);
      setDayKey('');
      setTimeSlot('');
      setSpot('');
      setContact('');
      clearPhotoSelection();
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : 'Could not publish your neighbor card right now. Please try again.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const bioLength = bio.trim().length;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-5 md:py-10 flex flex-col gap-gutter-lg focus:outline-none"
    >
      {/* Back Link & Page Title */}
      <div className="flex flex-col gap-gutter-md">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-full cursor-pointer"
          >
            <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
            <span data-design-text-token="label-lg">Back to all neighbors</span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <h1
            className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance"
            data-design-text-token="headline-lg"
          >
            Share your details to meet up nearby
          </h1>
          <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty" data-design-text-token="body-lg">
            Tell neighbors across Kenya what you are into and when you are free. Your contact info stays private until you accept a meetup note.
          </p>
        </div>
      </div>

      {/* Two-Column Form + Live Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        {/* Left Column: Profile Creation Form */}
        <form
          id="create-profile-form"
          noValidate
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-lg"
        >
          {/* Section 1: Basics */}
          <fieldset className="flex flex-col gap-gutter-md">
            <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
              1. Who you are
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="field-name" className="font-label text-label-md text-light-on-surface">
                  Your name <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <input
                  id="field-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'field-name-error' : 'field-name-hint'}
                  placeholder="First name or nickname"
                  className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md transition-colors duration-state-change ${
                    errors.name
                      ? 'border-light-error focus:border-light-error focus:ring-light-error'
                      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                  }`}
                />
                {errors.name ? (
                  <p id="field-name-error" role="alert" className="font-body text-body-sm text-light-error">
                    {errors.name}
                  </p>
                ) : (
                  <p id="field-name-hint" className="font-body text-body-sm text-light-on-surface-variant">
                    First name or nickname neighbors can call you
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="field-neighborhood" className="font-label text-label-md text-light-on-surface">
                  Neighborhood <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <select
                  id="field-neighborhood"
                  value={neighborhood}
                  onChange={(e) => {
                    setNeighborhood(e.target.value);
                    if (errors.neighborhood) setErrors((prev) => ({ ...prev, neighborhood: undefined }));
                  }}
                  aria-invalid={Boolean(errors.neighborhood)}
                  aria-describedby={errors.neighborhood ? 'field-neighborhood-error' : 'field-neighborhood-hint'}
                  className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-body text-body-md transition-colors duration-state-change ${
                    errors.neighborhood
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
                {errors.neighborhood ? (
                  <p id="field-neighborhood-error" role="alert" className="font-body text-body-sm text-light-error">
                    {errors.neighborhood}
                  </p>
                ) : (
                  <p id="field-neighborhood-hint" className="font-body text-body-sm text-light-on-surface-variant">
                    Used to calculate approximate distance
                  </p>
                )}
              </div>
            </div>

            {/* Optional Profile Photo Upload */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface">
                Profile photo (optional)
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors cursor-pointer font-label text-label-md">
                  <Camera className="w-4 h-4 text-light-primary" aria-hidden="true" />
                  <span>{isCompressingPhoto ? 'Resizing photo...' : photoPreviewUrl ? 'Change photo' : 'Upload photo'}</span>
                  <input
                    id="field-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    disabled={isCompressingPhoto}
                    aria-describedby={errors.photo ? 'field-photo-error' : 'field-photo-hint'}
                    className="sr-only"
                  />
                </label>

                {photoPreviewUrl && (
                  <button
                    type="button"
                    onClick={clearPhotoSelection}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-light-error hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {errors.photo ? (
                <p id="field-photo-error" role="alert" className="font-body text-body-sm text-light-error">
                  {errors.photo}
                </p>
              ) : (
                <p id="field-photo-hint" className="font-body text-body-sm text-light-on-surface-variant">
                  Resized in your browser to max 800px WebP before saving.
                </p>
              )}
            </div>

            {/* Bio with live 20–280 counter */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="field-bio" className="font-label text-label-md text-light-on-surface">
                  What would you like to meet up for? <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <span
                  className={`font-mono text-mono-sm tabular-nums ${
                    bioLength > 280
                      ? 'text-light-error'
                      : bioLength >= 20
                        ? 'text-light-tertiary'
                        : 'text-light-on-surface-variant'
                  }`}
                >
                  {bioLength} / 280
                </span>
              </div>
              <textarea
                id="field-bio"
                rows={3}
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  if (errors.bio) setErrors((prev) => ({ ...prev, bio: undefined }));
                }}
                aria-invalid={Boolean(errors.bio)}
                aria-describedby={errors.bio ? 'field-bio-error' : 'field-bio-hint'}
                placeholder="Share a short intro (20–280 characters) about the coffee, walk, or game table you'd enjoy..."
                className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md transition-colors duration-state-change ${
                  errors.bio
                    ? 'border-light-error focus:border-light-error focus:ring-light-error'
                    : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                }`}
              />
              {errors.bio ? (
                <p id="field-bio-error" role="alert" className="font-body text-body-sm text-light-error">
                  {errors.bio}
                </p>
              ) : (
                <p id="field-bio-hint" className="font-body text-body-sm text-light-on-surface-variant">
                  Between 20 and 280 characters.
                </p>
              )}
            </div>
          </fieldset>

          {/* Section 2: Interests */}
          <fieldset className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant">
            <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
              2. Activities &amp; interests <span aria-hidden="true" className="text-light-primary">*</span>
            </legend>
            <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
              Pick at least one topic so neighbors can find you by interest.
            </p>

            <div
              className="flex flex-wrap gap-gutter-sm"
              role="group"
              aria-label="Select interests"
              aria-describedby={errors.interests ? 'field-interests-error' : undefined}
            >
              {INTEREST_OPTIONS.map((option) => {
                const selected = selectedInterests.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInterest(option.id)}
                    data-component-id={selected ? 'chip-filter-selected' : 'chip-action'}
                    data-component-type="chip"
                    data-component-variant="filter"
                    className={`interest-toggle inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full border transition-colors duration-state-change cursor-pointer ${
                      selected
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span className="font-label text-label-md" data-design-text-token="label-md">
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.interests && (
              <p id="field-interests-error" role="alert" className="font-body text-body-sm text-light-error">
                {errors.interests}
              </p>
            )}
          </fieldset>

          {/* Section 3: Availability & Preferred Spot */}
          <fieldset className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant">
            <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
              3. When &amp; where you are free
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="field-day" className="font-label text-label-md text-light-on-surface">
                  Day <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <select
                  id="field-day"
                  value={dayKey}
                  onChange={(e) => {
                    setDayKey(e.target.value);
                    if (errors.schedule) setErrors((prev) => ({ ...prev, schedule: undefined }));
                  }}
                  aria-invalid={Boolean(errors.schedule && !dayKey)}
                  aria-describedby={errors.schedule ? 'field-schedule-error' : undefined}
                  className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-body text-body-md transition-colors duration-state-change ${
                    errors.schedule && !dayKey
                      ? 'border-light-error focus:border-light-error focus:ring-light-error'
                      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                  }`}
                >
                  <option value="">Choose a day...</option>
                  {dayOptions.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="field-time-slot" className="font-label text-label-md text-light-on-surface">
                  Time slot <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <select
                  id="field-time-slot"
                  value={timeSlot}
                  onChange={(e) => {
                    setTimeSlot(e.target.value);
                    if (errors.schedule) setErrors((prev) => ({ ...prev, schedule: undefined }));
                  }}
                  aria-invalid={Boolean(errors.schedule && !timeSlot)}
                  aria-describedby={errors.schedule ? 'field-schedule-error' : undefined}
                  className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-mono text-mono-sm tabular-nums transition-colors duration-state-change ${
                    errors.schedule && !timeSlot
                      ? 'border-light-error focus:border-light-error focus:ring-light-error'
                      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                  }`}
                >
                  <option value="">Choose a time...</option>
                  {TIME_SLOT_OPTIONS.map((slot) => (
                    <option key={slot.value} value={slot.value}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {errors.schedule && (
              <p id="field-schedule-error" role="alert" className="font-body text-body-sm text-light-error -mt-2">
                {errors.schedule}
              </p>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-spot" className="font-label text-label-md text-light-on-surface">
                Favorite local spot (optional)
              </label>
              <input
                id="field-spot"
                type="text"
                value={spot}
                onChange={(e) => setSpot(e.target.value)}
                placeholder="Neighborhood cafe, park gate, or bookshop"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md transition-colors duration-state-change"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-contact" className="font-label text-label-md text-light-on-surface">
                Email or Kenyan phone for meetup replies <span aria-hidden="true" className="text-light-primary">*</span>
              </label>
              <input
                id="field-contact"
                type="text"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (errors.contact) setErrors((prev) => ({ ...prev, contact: undefined }));
                }}
                aria-invalid={Boolean(errors.contact)}
                aria-describedby={errors.contact ? 'field-contact-error' : 'field-contact-hint'}
                placeholder="Email address or +254 / 07xx / 01xx number"
                className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md transition-colors duration-state-change ${
                  errors.contact
                    ? 'border-light-error focus:border-light-error focus:ring-light-error'
                    : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                }`}
              />
              {errors.contact ? (
                <p id="field-contact-error" role="alert" className="font-body text-body-sm text-light-error">
                  {errors.contact}
                </p>
              ) : (
                <p id="field-contact-hint" className="font-body text-body-sm text-light-on-surface-variant">
                  Kept private and never shown on your public card.
                </p>
              )}
            </div>
          </fieldset>

          {/* Public vs Private Notice */}
          <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3.5 flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-body-sm text-light-on-surface-variant">
              <strong className="text-light-on-surface font-semibold">Public on directory:</strong>{' '}
              Your name, optional photo, neighborhood, bio, interests &amp; open time.{' '}
              <strong className="text-light-on-surface font-semibold">Kept private:</strong>{' '}
              Your email or phone is never shown publicly and is only shared if you accept a meetup request.
            </p>
          </div>

          {/* Submit Error */}
          {errors.submit && (
            <div
              role="alert"
              className="rounded-md bg-light-error-container/50 border border-light-error/40 p-3.5 text-light-error font-body text-body-sm"
            >
              {errors.submit}
            </div>
          )}

          {/* Confirmation Banner */}
          {publishedNeighborhood && (
            <div
              id="publish-banner"
              role="status"
              className="rounded-md bg-light-surface-container-low border border-light-tertiary p-4 flex items-center gap-3 text-light-tertiary"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <p className="font-body text-body-md" data-design-text-token="body-md">
                Your details are live in the {publishedNeighborhood} directory. Neighbors can now send you an intro note.
              </p>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={onBack}
              data-component-id="button-secondary"
              data-component-type="button"
              data-component-variant="secondary"
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                Cancel
              </span>
            </button>
            <button
              id="publish-btn"
              type="submit"
              disabled={isSubmitting}
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg" data-design-text-token="label-lg">
                {isSubmitting ? 'Publishing...' : 'Publish my details'}
              </span>
            </button>
          </div>
        </form>

        {/* Right Column: Live Directory Card Preview */}
        <aside className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
              Live directory preview
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
              Updates as you type
            </span>
          </div>

          <article
            data-component-id="card-action"
            data-component-type="card"
            data-component-variant="action"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-3">
              <header className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {photoPreviewUrl ? (
                    <img
                      src={photoPreviewUrl}
                      alt="Uploaded profile preview"
                      width={48}
                      height={48}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover object-top shrink-0 border border-light-outline-variant"
                    />
                  ) : (
                    <div
                      id="preview-initials"
                      className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-title text-title-md shrink-0 border border-light-outline-variant"
                    >
                      {initials}
                    </div>
                  )}
                  <div>
                    <h3 id="preview-name" className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                      {displayName}
                    </h3>
                    <p id="preview-location" className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                      {displayLocation}
                    </p>
                  </div>
                </div>
                <span
                  id="preview-badge"
                  className="font-label text-label-md text-light-tertiary bg-light-surface-container-low px-2.5 py-1 rounded-full shrink-0"
                  data-design-text-token="label-md"
                >
                  {previewIsToday ? 'Free today' : 'Available'}
                </span>
              </header>

              <p id="preview-bio" className="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                {displayBio}
              </p>

              <div id="preview-tags" className="flex flex-wrap gap-1.5">
                {displayTags.map((tag) => (
                  <span
                    key={tag}
                    className="font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant px-2.5 py-1 rounded-full"
                    data-design-text-token="label-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant">
              <span id="preview-time" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
                {previewTimeLabel}
              </span>
              <span className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-primary text-light-on-primary opacity-90">
                <span className="font-label text-label-lg" data-design-text-token="label-lg">
                  Say hello
                </span>
              </span>
            </footer>
          </article>

          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex items-start gap-3">
            <Shield className="w-5 h-5 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty" data-design-text-token="body-sm">
              You can pause or remove your card anytime. Only your first name, neighborhood, and availability are shown publicly.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
};
