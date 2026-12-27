import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Lightbulb,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { KENYA_NEIGHBORHOODS, Neighbor } from '../data/neighbors';
import {
  buildTimestampFromDayAndTime,
  computeNeighborSummaryFromAvailability,
  DAY_PART_OPTIONS,
  DEFAULT_TIMEZONE,
  DURATION_OPTIONS,
  formatMemberSince,
  formatRecurrenceLabel,
  formatTimeOnly,
  getTimeSlotForDayPart,
  getUpcomingDayOptions,
  getUserTimeZone,
  RECURRENCE_OPTIONS,
  TIME_SLOT_OPTIONS,
  toLocalDateKey,
} from '../lib/dates';
import { generateStableId, uploadProfilePhoto } from '../lib/dataService';
import {
  computeNeighborDistanceKm,
  formatDistanceKm,
  getNeighborhoodCoords,
  roundToApproximateCoords,
} from '../lib/geo';
import { ACCEPTED_IMAGE_TYPES, compressProfilePhoto } from '../lib/imageUpload';
import {
  clearPostDraft,
  loadPostDraft,
  PostFormDraftSlot,
  savePostDraft,
} from '../lib/postDraft';
import {
  isDisallowedPrivateVenue,
  isValidKenyanPhoneOrEmail,
} from '../lib/validation';
import { getMemberAvatarAlt } from '../lib/placeInfo';
import { useIsMobile } from '../hooks/useIsMobile';
import { loadProfileExtras, saveProfileExtras, type ProfileExtras } from '../lib/profileDetails';
import type {
  AvailabilityDayPart,
  AvailabilityDuration,
  AvailabilityMode,
  AvailabilityRecurrence,
  AvailabilitySlotItem,
  NeighborAvailability,
} from '../types';
import { MobileEditProfileSheet } from './MobileEditProfileSheet';
import { ShareButton } from './ShareButton';

interface PostDetailsProps {
  editingNeighbor?: Neighbor | null;
  editUnavailableMessage?: string | null;
  onBack: () => void;
  onPublishNeighbor: (neighbor: Neighbor) => Promise<boolean> | boolean | void;
  onUpdateNeighbor?: (personId: string, updates: Partial<Neighbor>) => Promise<boolean> | boolean | void;
}

const INTEREST_OPTIONS = [
  { id: 'Coffee & chai', label: 'Coffee & chai' },
  { id: 'Nature walks', label: 'Nature walks' },
  { id: 'Board games & Bao', label: 'Board games & Bao' },
  { id: 'Co-working', label: 'Co-working' },
  { id: 'Books & film', label: 'Books & film' },
  { id: 'Sketching', label: 'Sketching' },
];

type FieldErrorKey =
  | 'name'
  | 'neighborhood'
  | 'bio'
  | 'interests'
  | 'schedule'
  | 'spot'
  | 'contact'
  | 'photo'
  | 'submit';

type FormErrors = Partial<Record<FieldErrorKey, string>>;

function parseInitialDayAndTime(iso?: string): { dayKey: string; timeSlot: string } {
  if (!iso) return { dayKey: '', timeSlot: '' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { dayKey: '', timeSlot: '' };
  const dayKey = toLocalDateKey(d);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { dayKey, timeSlot: `${hh}:${mm}` };
}

function createEmptySlot(): PostFormDraftSlot {
  return {
    dayKey: '',
    dayPart: 'exact',
    timeSlot: '',
    duration: '1 hr',
  };
}

function deriveInitialSlots(neighbor: Neighbor | null): PostFormDraftSlot[] {
  if (!neighbor) return [createEmptySlot()];
  if (neighbor.availability?.slots?.length) {
    return neighbor.availability.slots.slice(0, 7).map((s) => ({
      dayKey: s.dayKey,
      dayPart: s.dayPart || 'exact',
      timeSlot: s.timeSlot,
      duration: s.duration || '1 hr',
    }));
  }
  if (neighbor.openTimes?.length) {
    const mapped = neighbor.openTimes
      .slice(0, 7)
      .map((ot) => {
        const parsed = parseInitialDayAndTime(ot.iso);
        const dur: AvailabilityDuration =
          ot.duration === '30 min' || ot.duration === '2 hr' ? ot.duration : '1 hr';
        return {
          dayKey: parsed.dayKey,
          dayPart: ot.dayPart || ('exact' as AvailabilityDayPart),
          timeSlot: parsed.timeSlot,
          duration: dur,
        };
      })
      .filter((s) => s.dayKey);
    if (mapped.length > 0) return mapped;
  }
  const parsed = parseInitialDayAndTime(neighbor.nextTimeIso);
  return [
    {
      dayKey: parsed.dayKey,
      dayPart: 'exact',
      timeSlot: parsed.timeSlot,
      duration: '1 hr',
    },
  ];
}

export const PostDetails: React.FC<PostDetailsProps> = ({
  editingNeighbor = null,
  editUnavailableMessage = null,
  onBack,
  onPublishNeighbor,
  onUpdateNeighbor,
}) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const isMobile = useIsMobile();
  const isEditing = Boolean(editingNeighbor);
  const profileScopeId = editingNeighbor?.id || userId || 'local';
  const [profileExtras, setProfileExtras] = useState<ProfileExtras>(() =>
    loadProfileExtras(profileScopeId),
  );
  useEffect(() => {
    setProfileExtras(loadProfileExtras(profileScopeId));
  }, [profileScopeId]);
  const handleUpdateExtras = (next: ProfileExtras) => {
    setProfileExtras(next);
    saveProfileExtras(profileScopeId, next);
    if (userId && profileScopeId !== userId) {
      saveProfileExtras(userId, next);
    }
  };
  const baseDayOptions = useMemo(() => getUpcomingDayOptions(7), []);
  const detectedTimezone = useMemo(() => getUserTimeZone(), []);
  const timezoneOptions = useMemo(
    () =>
      Array.from(
        new Set([DEFAULT_TIMEZONE, detectedTimezone, editingNeighbor?.availability?.timezone].filter(Boolean)),
      ) as string[],
    [detectedTimezone, editingNeighbor?.availability?.timezone],
  );

  const initialDraft = useMemo(
    () => (editingNeighbor ? null : loadPostDraft(userId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const initialEditSlots = useMemo(
    () => deriveInitialSlots(editingNeighbor),
    [editingNeighbor],
  );

  const [name, setName] = useState(editingNeighbor?.name ?? initialDraft?.name ?? '');
  const [neighborhood, setNeighborhood] = useState(
    editingNeighbor?.neighborhood ?? initialDraft?.neighborhood ?? '',
  );
  const [bio, setBio] = useState(
    editingNeighbor?.cardBio || editingNeighbor?.fullBio || initialDraft?.bio || '',
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    editingNeighbor?.tags?.length
      ? editingNeighbor.tags
      : editingNeighbor?.detailInterests?.length
        ? editingNeighbor.detailInterests
        : initialDraft?.selectedInterests ?? [],
  );

  const [availabilityMode, setAvailabilityMode] = useState<AvailabilityMode>(
    editingNeighbor?.availability?.mode ?? initialDraft?.availabilityMode ?? 'slots',
  );
  const [recurrence, setRecurrence] = useState<AvailabilityRecurrence>(
    editingNeighbor?.availability?.recurrence ?? initialDraft?.recurrence ?? 'this_week',
  );
  const [timezone, setTimezone] = useState<string>(
    editingNeighbor?.availability?.timezone ?? initialDraft?.timezone ?? detectedTimezone ?? DEFAULT_TIMEZONE,
  );
  const [slots, setSlots] = useState<PostFormDraftSlot[]>(() => {
    if (editingNeighbor) return initialEditSlots;
    if (initialDraft?.slots?.length) return initialDraft.slots;
    if (initialDraft?.dayKey || initialDraft?.timeSlot) {
      return [
        {
          dayKey: initialDraft.dayKey,
          dayPart: 'exact',
          timeSlot: initialDraft.timeSlot,
          duration: '1 hr',
        },
      ];
    }
    return [createEmptySlot()];
  });

  const [spot, setSpot] = useState(
    editingNeighbor
      ? editingNeighbor.favoriteSpots?.[0]?.name ||
          (editingNeighbor.defaultSpot !== editingNeighbor.neighborhood
            ? editingNeighbor.defaultSpot
            : '') ||
          ''
      : initialDraft?.spot ?? '',
  );
  const [contact, setContact] = useState(
    editingNeighbor
      ? editingNeighbor.contactPhone || editingNeighbor.contactEmail || ''
      : initialDraft?.contact ?? '',
  );
  const [photoFile, setPhotoFile] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | undefined>(
    editingNeighbor?.avatarUrl,
  );
  const [photoObjectUrl, setPhotoObjectUrl] = useState<string | undefined>(undefined);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [restoredDraftNotice, setRestoredDraftNotice] = useState(
    Boolean(!editingNeighbor && initialDraft),
  );
  const previewUrlRef = useRef<string | undefined>(undefined);
  const hydratedUserIdRef = useRef<string | null>(userId);
  const lastEditedNeighborIdRef = useRef<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const neighborhoodSelectRef = useRef<HTMLSelectElement>(null);
  const bioTextareaRef = useRef<HTMLTextAreaElement>(null);
  const firstInterestRef = useRef<HTMLButtonElement>(null);
  const daySelectRef = useRef<HTMLSelectElement>(null);
  const timeSlotSelectRef = useRef<HTMLSelectElement>(null);
  const spotInputRef = useRef<HTMLInputElement>(null);
  const contactInputRef = useRef<HTMLInputElement>(null);

  const [errors, setErrors] = useState<FormErrors>({});
  const [publishedCard, setPublishedCard] = useState<Neighbor | null>(null);
  const [publishedNeighborhood, setPublishedNeighborhood] = useState<string | null>(null);
  const [updatedCardId, setUpdatedCardId] = useState<string | null>(null);

  const primarySlot = slots[0] ?? createEmptySlot();

  useEffect(() => {
    if (!editingNeighbor) {
      lastEditedNeighborIdRef.current = null;
      return;
    }
    if (lastEditedNeighborIdRef.current === editingNeighbor.id) return;
    lastEditedNeighborIdRef.current = editingNeighbor.id;
    setName(editingNeighbor.name);
    setNeighborhood(editingNeighbor.neighborhood);
    setBio(editingNeighbor.cardBio || editingNeighbor.fullBio || '');
    setSelectedInterests(
      editingNeighbor.tags?.length ? editingNeighbor.tags : editingNeighbor.detailInterests ?? [],
    );
    setAvailabilityMode(editingNeighbor.availability?.mode ?? 'slots');
    setRecurrence(editingNeighbor.availability?.recurrence ?? 'this_week');
    setTimezone(editingNeighbor.availability?.timezone ?? detectedTimezone ?? DEFAULT_TIMEZONE);
    setSlots(deriveInitialSlots(editingNeighbor));
    setSpot(
      editingNeighbor.favoriteSpots?.[0]?.name ||
        (editingNeighbor.defaultSpot !== editingNeighbor.neighborhood
          ? editingNeighbor.defaultSpot
          : '') ||
        '',
    );
    setContact(editingNeighbor.contactPhone || editingNeighbor.contactEmail || '');
    setPhotoFile(null);
    setPhotoPreviewUrl(editingNeighbor.avatarUrl);
    setUpdatedCardId(null);
    setPublishedNeighborhood(null);
    setPublishedCard(null);
    setRestoredDraftNotice(false);
    setErrors({});
  }, [detectedTimezone, editingNeighbor]);

  useEffect(() => {
    if (isEditing || publishedCard) return;
    if (hydratedUserIdRef.current !== userId) {
      hydratedUserIdRef.current = userId;
      const saved = loadPostDraft(userId);
      const isFormCurrentlyEmpty =
        !name.trim() &&
        !neighborhood &&
        !bio.trim() &&
        selectedInterests.length === 0 &&
        !primarySlot.dayKey &&
        !primarySlot.timeSlot &&
        !spot.trim() &&
        !contact.trim();
      if (saved && isFormCurrentlyEmpty) {
        setName(saved.name);
        setNeighborhood(saved.neighborhood);
        setBio(saved.bio);
        setSelectedInterests(saved.selectedInterests);
        setAvailabilityMode(saved.availabilityMode ?? 'slots');
        setRecurrence(saved.recurrence ?? 'this_week');
        setTimezone(saved.timezone ?? detectedTimezone ?? DEFAULT_TIMEZONE);
        if (saved.slots?.length) {
          setSlots(saved.slots);
        } else if (saved.dayKey || saved.timeSlot) {
          setSlots([
            {
              dayKey: saved.dayKey,
              dayPart: 'exact',
              timeSlot: saved.timeSlot,
              duration: '1 hr',
            },
          ]);
        }
        setSpot(saved.spot);
        setContact(saved.contact);
        setRestoredDraftNotice(true);
      }
    }
  }, [
    bio,
    contact,
    detectedTimezone,
    isEditing,
    name,
    neighborhood,
    primarySlot.dayKey,
    primarySlot.timeSlot,
    publishedCard,
    selectedInterests.length,
    spot,
    userId,
  ]);

  useEffect(() => {
    if (isEditing || publishedCard) return;
    savePostDraft(userId, {
      name,
      neighborhood,
      bio,
      selectedInterests,
      dayKey: primarySlot.dayKey,
      timeSlot: primarySlot.timeSlot,
      availabilityMode,
      recurrence,
      timezone,
      slots,
      spot,
      contact,
    });
  }, [
    availabilityMode,
    bio,
    contact,
    isEditing,
    name,
    neighborhood,
    primarySlot.dayKey,
    primarySlot.timeSlot,
    publishedCard,
    recurrence,
    selectedInterests,
    slots,
    spot,
    timezone,
    userId,
  ]);

  const dayOptions = useMemo(() => {
    const extraKeys = slots
      .map((s) => s.dayKey)
      .filter((k) => k && !baseDayOptions.some((d) => d.key === k));
    if (extraKeys.length === 0) return baseDayOptions;
    const extras = Array.from(new Set(extraKeys)).map((k) => {
      const d = new Date(`${k}T12:00:00`);
      const label = Number.isNaN(d.getTime())
        ? k
        : new Intl.DateTimeFormat('en-KE', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }).format(d);
      return { key: k, label, shortLabel: label };
    });
    return [...extras, ...baseDayOptions];
  }, [baseDayOptions, slots]);

  const timeOptions = useMemo(() => {
    const extraTimes = slots
      .map((s) => s.timeSlot)
      .filter((t) => t && !TIME_SLOT_OPTIONS.some((opt) => opt.value === t));
    if (extraTimes.length === 0) return TIME_SLOT_OPTIONS;
    const extras = Array.from(new Set(extraTimes)).map((t) => {
      const d = new Date(`2026-01-01T${t}:00`);
      const label = Number.isNaN(d.getTime()) ? t : formatTimeOnly(d);
      return { value: t, label };
    });
    return [...extras, ...TIME_SLOT_OPTIONS];
  }, [slots]);

  useEffect(() => {
    previewUrlRef.current = photoObjectUrl;
  }, [photoObjectUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearPhotoSelection = () => {
    if (photoObjectUrl) {
      URL.revokeObjectURL(photoObjectUrl);
    }
    setPhotoFile(null);
    setPhotoObjectUrl(undefined);
    setPhotoPreviewUrl(undefined);
  };

  const handleDiscardDraft = () => {
    clearPostDraft(userId);
    setName('');
    setNeighborhood('');
    setBio('');
    setSelectedInterests([]);
    setAvailabilityMode('slots');
    setRecurrence('this_week');
    setTimezone(detectedTimezone ?? DEFAULT_TIMEZONE);
    setSlots([createEmptySlot()]);
    setSpot('');
    setContact('');
    clearPhotoSelection();
    setErrors({});
    setRestoredDraftNotice(false);
  };

  const updateSlotAt = (index: number, patch: Partial<PostFormDraftSlot>) => {
    setSlots((prev) => {
      const next = prev.map((item, idx) => {
        if (idx !== index) return item;
        const merged = { ...item, ...patch };
        if (patch.dayPart && patch.dayPart !== 'exact') {
          merged.timeSlot = getTimeSlotForDayPart(patch.dayPart, merged.timeSlot);
        }
        return merged;
      });
      if (errors.schedule) {
        const allValid = next.every(
          (s) => Boolean(s.dayKey) && (s.dayPart !== 'exact' || Boolean(s.timeSlot)),
        );
        if (allValid) {
          setErrors((e) => ({ ...e, schedule: undefined }));
        }
      }
      return next;
    });
  };

  const handleAddSlot = () => {
    setSlots((prev) => (prev.length >= 7 ? prev : [...prev, createEmptySlot()]));
  };

  const handleRemoveSlot = (index: number) => {
    setSlots((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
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
      if (photoObjectUrl) {
        URL.revokeObjectURL(photoObjectUrl);
      }
      const previewUrl = URL.createObjectURL(compressedBlob);
      setPhotoFile(compressedBlob);
      setPhotoObjectUrl(previewUrl);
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

  const buildStructuredAvailability = (
    overrideMode?: AvailabilityMode,
    overrideSlots?: PostFormDraftSlot[],
  ): NeighborAvailability => {
    const mode = overrideMode ?? availabilityMode;
    const activeSlots = overrideSlots ?? slots;
    if (mode === 'flexible') {
      return {
        mode: 'flexible',
        recurrence,
        timezone,
        slots: [],
      };
    }
    const items: AvailabilitySlotItem[] = activeSlots
      .filter((s) => Boolean(s.dayKey) && (s.dayPart !== 'exact' || Boolean(s.timeSlot)))
      .slice(0, 7)
      .map((s) => {
        const resolvedTime = getTimeSlotForDayPart(s.dayPart, s.timeSlot);
        return {
          dayKey: s.dayKey,
          dayPart: s.dayPart,
          timeSlot: resolvedTime,
          duration: s.duration,
          iso: buildTimestampFromDayAndTime(s.dayKey, resolvedTime),
        };
      });
    return {
      mode: 'slots',
      recurrence,
      timezone,
      slots: items,
    };
  };

  const getFieldError = (
    field: 'name' | 'neighborhood' | 'bio' | 'interests' | 'schedule' | 'spot' | 'contact',
    values?: {
      name?: string;
      neighborhood?: string;
      bio?: string;
      selectedInterests?: string[];
      availabilityMode?: AvailabilityMode;
      slots?: PostFormDraftSlot[];
      spot?: string;
      contact?: string;
    },
  ): string | undefined => {
    const valName = (values?.name ?? name).trim();
    const valNeighborhood = values?.neighborhood ?? neighborhood;
    const valBio = (values?.bio ?? bio).trim();
    const valInterests = values?.selectedInterests ?? selectedInterests;
    const valMode = values?.availabilityMode ?? availabilityMode;
    const valSlots = values?.slots ?? slots;
    const valContact = values?.contact ?? contact;

    switch (field) {
      case 'name':
        if (valName.length < 2) {
          return 'Please enter your name or nickname (at least 2 characters).';
        }
        if (valName.length > 80) {
          return `Please keep your name under 80 characters (${valName.length}/80).`;
        }
        return undefined;
      case 'neighborhood':
        if (!valNeighborhood) {
          return 'Please select your neighborhood.';
        }
        return undefined;
      case 'bio':
        if (valBio.length < 8) {
          return `Please write at least 8 characters (${valBio.length}/8).`;
        }
        if (valBio.length > 280) {
          return `Please keep your intro under 280 characters (${valBio.length}/280).`;
        }
        return undefined;
      case 'interests':
        if (valInterests.length === 0) {
          return 'Select at least one activity or interest.';
        }
        return undefined;
      case 'schedule': {
        if (valMode === 'flexible') return undefined;
        const missing = valSlots.some(
          (s) => !s.dayKey || (s.dayPart === 'exact' && !s.timeSlot),
        );
        if (missing) {
          return 'Choose a day and time (or pick Morning / Afternoon / Evening) for each slot, or switch to Flexible.';
        }
        return undefined;
      }
      case 'spot': {
        const valSpot = (values?.spot ?? spot).trim();
        if (valSpot && isDisallowedPrivateVenue(valSpot)) {
          return 'Please pick a public venue (café, park, or library), not a home or private address.';
        }
        if (valSpot && (valSpot.length < 2 || valSpot.length > 120)) {
          return 'Preferred public spot must be between 2 and 120 characters.';
        }
        return undefined;
      }
      case 'contact': {
        const contactCheck = isValidKenyanPhoneOrEmail(valContact);
        if (!contactCheck.valid) {
          return 'Enter a valid email address or Kenyan phone number (+254..., 07xx..., or 01xx...).';
        }
        return undefined;
      }
    }
  };

  const handleFieldBlur = (
    field:
      | 'name'
      | 'neighborhood'
      | 'bio'
      | 'interests'
      | 'schedule-day'
      | 'schedule-time'
      | 'spot'
      | 'contact',
  ) => {
    if (field === 'schedule-day') {
      if (availabilityMode === 'flexible') return;
      if (!primarySlot.dayKey) {
        setErrors((prev) => ({
          ...prev,
          schedule: 'Choose a day within the next 7 days and a time preference.',
        }));
      } else if (primarySlot.dayPart !== 'exact' || primarySlot.timeSlot) {
        setErrors((prev) => ({ ...prev, schedule: getFieldError('schedule') }));
      }
      return;
    }
    if (field === 'schedule-time') {
      setErrors((prev) => ({ ...prev, schedule: getFieldError('schedule') }));
      return;
    }
    const msg = getFieldError(field);
    setErrors((prev) => ({ ...prev, [field]: msg }));
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    const nameErr = getFieldError('name');
    if (nameErr) nextErrors.name = nameErr;
    const hoodErr = getFieldError('neighborhood');
    if (hoodErr) nextErrors.neighborhood = hoodErr;
    const bioErr = getFieldError('bio');
    if (bioErr) nextErrors.bio = bioErr;
    const interestsErr = getFieldError('interests');
    if (interestsErr) nextErrors.interests = interestsErr;
    const scheduleErr = getFieldError('schedule');
    if (scheduleErr) nextErrors.schedule = scheduleErr;
    const spotErr = getFieldError('spot');
    if (spotErr) nextErrors.spot = spotErr;
    const contactErr = getFieldError('contact');
    if (contactErr) nextErrors.contact = contactErr;
    return nextErrors;
  };

  const focusFirstInvalidField = (validationErrors: FormErrors) => {
    if (validationErrors.name) {
      nameInputRef.current?.focus();
      return;
    }
    if (validationErrors.neighborhood) {
      neighborhoodSelectRef.current?.focus();
      return;
    }
    if (validationErrors.bio) {
      bioTextareaRef.current?.focus();
      return;
    }
    if (validationErrors.interests) {
      firstInterestRef.current?.focus();
      return;
    }
    if (validationErrors.schedule) {
      if (!primarySlot.dayKey) {
        daySelectRef.current?.focus();
      } else {
        timeSlotSelectRef.current?.focus();
      }
      return;
    }
    if (validationErrors.spot) {
      spotInputRef.current?.focus();
      return;
    }
    if (validationErrors.contact) {
      contactInputRef.current?.focus();
    }
  };

  const previewAvailability = buildStructuredAvailability();
  const hasCompletePreviewSlot =
    availabilityMode === 'flexible' || previewAvailability.slots.length > 0;
  const previewSummary = hasCompletePreviewSlot
    ? computeNeighborSummaryFromAvailability(previewAvailability)
    : null;
  const previewTimeLabel = previewSummary ? previewSummary.nextTime : 'Pick day & time';
  const previewIsToday = previewSummary ? previewSummary.freeToday : false;
  const previewBadgeLabel = previewSummary ? previewSummary.statusLabel : 'Available';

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

  const submitForm = async () => {
    if (isSubmitting) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstInvalidField(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors((prev) => ({ ...prev, submit: undefined }));
    try {
      const contactCheck = isValidKenyanPhoneOrEmail(contact);
      const structuredAvailability = buildStructuredAvailability();
      const summary = computeNeighborSummaryFromAvailability(structuredAvailability);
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
      const uploadedAvatarUrl = photoFile
        ? await uploadProfilePhoto(photoFile)
        : photoPreviewUrl;

      if (isEditing && editingNeighbor && onUpdateNeighbor) {
        const updated = await onUpdateNeighbor(editingNeighbor.id, {
          name: trimmedName,
          initials,
          avatarUrl: uploadedAvatarUrl,
          neighborhood,
          coords,
          distanceLabel: `${neighborhood} · ${formatDistanceKm(km)} · approx. area`,
          statusLabel: summary.statusLabel,
          freeToday: summary.freeToday,
          cardBio: trimmedBio,
          fullBio: trimmedBio,
          tags: selectedInterests,
          detailInterests: selectedInterests,
          topics: mappedTopics,
          nextTimeIso: summary.nextTimeIso,
          nextTime: summary.nextTime,
          defaultSpot: displaySpot || neighborhood,
          openTimes: summary.openTimes,
          availability: structuredAvailability,
          favoriteSpots: [
            {
              name: displaySpot || `${neighborhood} Spot`,
              address: `${neighborhood} • Preferred local spot`,
            },
          ],
          contactEmail: contactCheck.kind === 'email' ? contactCheck.normalized : undefined,
          contactPhone: contactCheck.kind === 'phone' ? contactCheck.normalized : undefined,
        });

        if (updated === false) {
          return;
        }

        saveProfileExtras(editingNeighbor.id, {
          ...profileExtras,
          prompts: {
            ...profileExtras.prompts,
            ...(neighborhood ? { whereILive: neighborhood } : {}),
          },
        });
        setUpdatedCardId(editingNeighbor.id);
        setPublishedNeighborhood(neighborhood);
        setErrors({});
        return;
      }

      const newNeighbor: Neighbor = {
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
        statusLabel: summary.statusLabel,
        freeToday: summary.freeToday,
        cardBio: trimmedBio,
        fullBio: trimmedBio,
        tags: selectedInterests,
        detailInterests: selectedInterests,
        topics: mappedTopics,
        nextTimeIso: summary.nextTimeIso,
        nextTime: summary.nextTime,
        defaultSpot: displaySpot || neighborhood,
        openTimes: summary.openTimes,
        availability: structuredAvailability,
        favoriteSpots: [
          {
            name: displaySpot || `${neighborhood} Spot`,
            address: `${neighborhood} • Preferred local spot`,
          },
        ],
        isOwnPost: true,
        contactEmail: contactCheck.kind === 'email' ? contactCheck.normalized : undefined,
        contactPhone: contactCheck.kind === 'phone' ? contactCheck.normalized : undefined,
      };

      const published = await onPublishNeighbor(newNeighbor);

      if (published === false) {
        return;
      }

      clearPostDraft(userId);
      saveProfileExtras(newNeighbor.id, {
        ...profileExtras,
        prompts: {
          ...profileExtras.prompts,
          ...(neighborhood ? { whereILive: neighborhood } : {}),
        },
      });
      if (userId) {
        saveProfileExtras(userId, {
          ...profileExtras,
          prompts: {
            ...profileExtras.prompts,
            ...(neighborhood ? { whereILive: neighborhood } : {}),
          },
        });
      }
      setRestoredDraftNotice(false);
      setName(trimmedName);
      setPublishedNeighborhood(neighborhood);
      setPublishedCard(newNeighbor);
      setErrors({});
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : isEditing
              ? 'Could not update your neighbor card right now. Please try again.'
              : 'Could not publish your neighbor card right now. Please try again.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitForm();
  };

  const handleStartAnotherCard = () => {
    setPublishedCard(null);
    setPublishedNeighborhood(null);
    setBio('');
    setSelectedInterests([]);
    setAvailabilityMode('slots');
    setRecurrence('this_week');
    setSlots([createEmptySlot()]);
    setSpot('');
    clearPhotoSelection();
    setErrors({});
  };

  const nameLength = name.trim().length;
  const bioLength = bio.trim().length;

  const firstMobileError =
    errors.submit ||
    errors.name ||
    errors.neighborhood ||
    errors.bio ||
    errors.interests ||
    errors.schedule ||
    errors.spot ||
    errors.contact ||
    null;

  if (isMobile && !publishedCard && !updatedCardId) {
    const mobileScheduleSlot = (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAvailabilityMode('slots')}
            className={`min-h-[44px] rounded-xl border font-title text-[14px] cursor-pointer ${
              availabilityMode === 'slots'
                ? 'bg-[#222222] border-[#222222] text-white'
                : 'bg-white border-[#D4D4D0] text-[#222222]'
            }`}
          >
            Specific times
          </button>
          <button
            type="button"
            onClick={() => setAvailabilityMode('flexible')}
            className={`min-h-[44px] rounded-xl border font-title text-[14px] cursor-pointer ${
              availabilityMode === 'flexible'
                ? 'bg-[#222222] border-[#222222] text-white'
                : 'bg-white border-[#D4D4D0] text-[#222222]'
            }`}
          >
            Flexible
          </button>
        </div>
        {availabilityMode === 'slots' && (
          <div className="flex flex-col gap-2.5">
            <select
              value={primarySlot.dayKey}
              onChange={(e) => updateSlotAt(0, { dayKey: e.target.value })}
              aria-label="Open day"
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#C6C6C2] bg-white font-body text-[15px] text-[#222222]"
            >
              <option value="">Choose a day (next 7 days)</option>
              {baseDayOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={primarySlot.timeSlot}
              onChange={(e) =>
                updateSlotAt(0, { dayPart: 'exact', timeSlot: e.target.value })
              }
              aria-label="Open time slot"
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#C6C6C2] bg-white font-body text-[15px] text-[#222222]"
            >
              <option value="">Choose a time</option>
              {TIME_SLOT_OPTIONS.map((slotOpt) => (
                <option key={slotOpt.value} value={slotOpt.value}>
                  {slotOpt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    );

    return (
      <MobileEditProfileSheet
        title="Edit Profile"
        displayName={name || user?.user_metadata?.full_name || ''}
        initials={initials}
        avatarUrl={photoPreviewUrl}
        isCompressingPhoto={isCompressingPhoto}
        photoError={errors.photo}
        onPhotoChange={handlePhotoChange}
        onRemovePhoto={photoPreviewUrl ? clearPhotoSelection : undefined}
        neighborhood={neighborhood}
        onNeighborhoodChange={(value) => {
          setNeighborhood(value);
          if (errors.neighborhood) {
            setErrors((prev) => ({ ...prev, neighborhood: undefined }));
          }
        }}
        bio={bio}
        onBioChange={(value) => {
          setBio(value);
          if (errors.bio) {
            setErrors((prev) => ({ ...prev, bio: undefined }));
          }
        }}
        selectedInterests={selectedInterests}
        interestOptions={INTEREST_OPTIONS}
        onToggleInterest={toggleInterest}
        extras={profileExtras}
        onUpdateExtras={handleUpdateExtras}
        cardDetails={{
          showCardFields: true,
          name,
          onNameChange: (value) => {
            setName(value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          },
          spot,
          onSpotChange: (value) => {
            setSpot(value);
            if (errors.spot) setErrors((prev) => ({ ...prev, spot: undefined }));
          },
          contact,
          onContactChange: (value) => {
            setContact(value);
            if (errors.contact) setErrors((prev) => ({ ...prev, contact: undefined }));
          },
          scheduleSummary: hasCompletePreviewSlot ? previewTimeLabel : 'Choose open days and times',
          scheduleSlot: mobileScheduleSlot,
        }}
        errorMessage={firstMobileError}
        saving={isSubmitting}
        doneLabel={isEditing ? 'Save changes' : 'Publish card'}
        onDone={() => {
          void submitForm();
        }}
        onClose={onBack}
      />
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-gutter-lg focus:outline-none"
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
            {isEditing
              ? 'Edit your neighbor card'
              : publishedCard
                ? 'Your neighbor card is live'
                : 'Share your details to meet up nearby'}
          </h1>
          <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty" data-design-text-token="body-lg">
            {isEditing
              ? 'Update your photo, interests, open hours, favorite spot, or private reply contact.'
              : publishedCard
                ? `Neighbors in ${publishedCard.neighborhood} can now send you a meetup note. Share your card or explore who is free today.`
                : 'Tell neighbors across Kenya what you are into and when you are free. Your contact info stays private until you accept a meetup note.'}
          </p>
        </div>
      </div>

      {editUnavailableMessage && (
        <div
          role="alert"
          className="rounded-lg bg-light-error-container/50 border border-light-error/40 p-4 text-light-error font-body text-body-md flex flex-wrap items-center justify-between gap-3"
        >
          <span>{editUnavailableMessage}</span>
          <Link
            to="/me"
            className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md"
          >
            Go to My activity
          </Link>
        </div>
      )}

      {/* Post-Publish Confirmation Screen */}
      {publishedCard && !isEditing ? (
        <section
          id="publish-confirmation"
          role="status"
          aria-live="polite"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-5 sm:p-8 flex flex-col gap-gutter-lg max-w-3xl"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-light-surface-container-low border border-light-tertiary/40 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-light-tertiary" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Published to {publishedCard.neighborhood}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Your card is active for {publishedCard.name}. Your contact info stays private until you accept an intro note.
              </p>
            </div>
          </div>

          <article
            aria-label="Published card preview"
            className="bg-light-surface-container-low/60 border border-light-outline-variant rounded-lg p-5 flex flex-col gap-4"
          >
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {publishedCard.avatarUrl ? (
                  <img
                    src={publishedCard.avatarUrl}
                    alt={getMemberAvatarAlt(publishedCard.name)}
                    width={48}
                    height={48}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover object-top shrink-0 border border-light-outline-variant"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-title text-title-md shrink-0 border border-light-outline-variant">
                    {publishedCard.initials}
                  </div>
                )}
                <div>
                  <h3 className="font-title text-title-lg text-light-on-surface">
                    {publishedCard.name}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {publishedCard.defaultSpot && publishedCard.defaultSpot !== publishedCard.neighborhood
                      ? `${publishedCard.neighborhood} • ${publishedCard.defaultSpot}`
                      : `${publishedCard.neighborhood} • Nearby`}
                  </p>
                </div>
              </div>
              <span className="font-label text-label-md text-light-tertiary bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 rounded-full shrink-0">
                {publishedCard.statusLabel}
              </span>
            </header>

            <p className="font-body text-body-md text-light-on-surface-variant">
              {publishedCard.cardBio}
            </p>

            <div className="flex flex-wrap gap-1.5">
              {publishedCard.tags.map((tag) => (
                <span
                  key={tag}
                  className="font-label text-label-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant px-2.5 py-1 rounded-full"
                >
                  {tag}
                </span>
              ))}
            </div>

            <footer className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {publishedCard.nextTime}
              </span>
              <span className="font-label text-label-sm text-light-tertiary">
                {formatRecurrenceLabel(publishedCard.availability?.recurrence)} &middot;{' '}
                {publishedCard.availability?.timezone || DEFAULT_TIMEZONE}
              </span>
            </footer>
          </article>

          <div className="flex flex-wrap items-center gap-3">
            <ShareButton
              label="Share my card"
              title={`Meet ${publishedCard.name} on ThirdPlace`}
              text={`${publishedCard.name} is free ${publishedCard.nextTime} in ${publishedCard.neighborhood}: "${publishedCard.cardBio}"`}
              url={`/people/${publishedCard.id}`}
            />

            <Link
              to={`/people/${publishedCard.id}`}
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-md"
            >
              View my card
            </Link>

            <Link
              to={`/post?edit=${publishedCard.id}`}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors font-label text-label-md"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>Edit</span>
            </Link>

            <Link
              to="/free-today"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors font-label text-label-md"
            >
              <Sparkles className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>See neighbors free today</span>
            </Link>

            <button
              type="button"
              onClick={handleStartAnotherCard}
              className="min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-md text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Post another time
            </button>
          </div>
        </section>
      ) : (
        /* Two-Column Form + Live Card Preview */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          {/* Left Column: Profile Creation Form */}
          <form
            id="create-profile-form"
            noValidate
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-lg"
          >
            {!isEditing && restoredDraftNotice && (
              <div
                role="status"
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Draft restored automatically so you will not lose your progress.
                </span>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="min-h-[44px] px-2.5 inline-flex items-center font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  Clear draft
                </button>
              </div>
            )}

            {/* Section 1: Basics */}
            <fieldset className="flex flex-col gap-gutter-md">
              <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
                1. Who you are
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="field-name" className="font-label text-label-md text-light-on-surface">
                      Your name <span aria-hidden="true" className="text-light-primary">*</span>
                    </label>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        nameLength > 80
                          ? 'text-light-error'
                          : nameLength >= 2
                            ? 'text-light-tertiary'
                            : 'text-light-on-surface-variant'
                      }`}
                    >
                      {nameLength} / 80
                    </span>
                  </div>
                  <input
                    ref={nameInputRef}
                    id="field-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (errors.name) {
                        setErrors((prev) => ({
                          ...prev,
                          name: getFieldError('name', { name: val }),
                        }));
                      }
                    }}
                    onBlur={() => handleFieldBlur('name')}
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
                      2–80 characters. First name or nickname neighbors can call you.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="field-neighborhood" className="font-label text-label-md text-light-on-surface">
                    Neighborhood <span aria-hidden="true" className="text-light-primary">*</span>
                  </label>
                  <select
                    ref={neighborhoodSelectRef}
                    id="field-neighborhood"
                    value={neighborhood}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNeighborhood(val);
                      if (errors.neighborhood) {
                        setErrors((prev) => ({
                          ...prev,
                          neighborhood: getFieldError('neighborhood', { neighborhood: val }),
                        }));
                      }
                    }}
                    onBlur={() => handleFieldBlur('neighborhood')}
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
                      Used only for approximate distance (never your exact address).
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
                    <span>{isCompressingPhoto ? 'Optimizing photo...' : photoPreviewUrl ? 'Change photo' : 'Upload photo'}</span>
                    <input
                      id="field-photo"
                      type="file"
                      accept={ACCEPTED_IMAGE_TYPES}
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
                    {photoFile
                      ? `Optimized as ${photoFile.type === 'image/webp' ? 'WebP' : photoFile.type === 'image/png' ? 'PNG' : 'JPEG'} (${Math.max(1, Math.round(photoFile.size / 1024))} KB) in your browser.`
                      : 'Upload any photo format (JPG, PNG, HEIC, GIF, AVIF, BMP, TIFF, SVG, etc.) — optimized automatically inside your browser.'}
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
                  ref={bioTextareaRef}
                  id="field-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBio(val);
                    if (errors.bio) {
                      setErrors((prev) => ({
                        ...prev,
                        bio: getFieldError('bio', { bio: val }),
                      }));
                    }
                  }}
                  onBlur={() => handleFieldBlur('bio')}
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
                    Minimum 20, maximum 280 characters. Mention a concrete activity or pace.
                  </p>
                )}
              </div>
            </fieldset>

            {/* Section 2: Interests */}
            <fieldset className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant">
              <legend className="font-title text-title-lg text-light-on-surface mb-1" data-design-text-token="title-lg">
                2. Activities &amp; interests <span aria-hidden="true" className="text-light-primary">*</span>
              </legend>
              <p id="field-interests-hint" className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                Pick at least 1 topic so neighbors can find you by interest.
              </p>

              <div
                id="field-interests-group"
                className="flex flex-wrap gap-gutter-sm"
                role="group"
                aria-label="Select interests"
                aria-invalid={Boolean(errors.interests)}
                aria-describedby={errors.interests ? 'field-interests-error' : 'field-interests-hint'}
              >
                {INTEREST_OPTIONS.map((option, idx) => {
                  const selected = selectedInterests.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      ref={idx === 0 ? firstInterestRef : undefined}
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

            {/* Section 3: Flexible & Recurring Availability + Preferred Spot */}
            <fieldset className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <legend className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  3. When &amp; where you are free
                </legend>
                {availabilityMode === 'slots' && (
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {slots.length} / 7 slots
                  </span>
                )}
              </div>

              <p id="field-schedule-hint" className="font-body text-body-sm text-light-on-surface-variant">
                7-day window: pick up to 7 days/times, set weekly recurrence, or choose &ldquo;Flexible, ask me&rdquo;.
              </p>

              {/* Mode toggle: Specific slots vs Flexible, ask me */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Availability mode">
                <button
                  type="button"
                  aria-pressed={availabilityMode === 'slots'}
                  onClick={() => {
                    setAvailabilityMode('slots');
                    setErrors((prev) => ({ ...prev, schedule: undefined }));
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-md border font-label text-label-md cursor-pointer transition-colors ${
                    availabilityMode === 'slots'
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  Pick open times
                </button>
                <button
                  type="button"
                  aria-pressed={availabilityMode === 'flexible'}
                  onClick={() => {
                    setAvailabilityMode('flexible');
                    setErrors((prev) => ({ ...prev, schedule: undefined }));
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-md border font-label text-label-md cursor-pointer transition-colors ${
                    availabilityMode === 'flexible'
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  Flexible, ask me
                </button>
              </div>

              {/* Recurrence & Timezone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="field-recurrence" className="font-label text-label-md text-light-on-surface">
                    Repeats
                  </label>
                  <select
                    id="field-recurrence"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as AvailabilityRecurrence)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                  >
                    {RECURRENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="field-timezone" className="font-label text-label-md text-light-on-surface">
                    Timezone
                  </label>
                  <select
                    id="field-timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-mono text-mono-sm"
                  >
                    {timezoneOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {availabilityMode === 'flexible' ? (
                <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3.5 font-body text-body-sm text-light-on-surface-variant">
                  Your card will display <strong className="text-light-on-surface font-semibold">Flexible, ask me</strong>. Neighbors can propose a day and time when they say hello.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {slots.map((slotItem, idx) => {
                    const isFirst = idx === 0;
                    const dayId = isFirst ? 'field-day' : `field-day-${idx}`;
                    const partId = isFirst ? 'field-day-part' : `field-day-part-${idx}`;
                    const timeId = isFirst ? 'field-time-slot' : `field-time-slot-${idx}`;
                    const durId = isFirst ? 'field-duration' : `field-duration-${idx}`;

                    return (
                      <div
                        key={idx}
                        className="rounded-lg bg-light-surface-container-low/50 border border-light-outline-variant p-3.5 flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            Open window #{idx + 1}
                          </span>
                          {slots.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(idx)}
                              className="min-h-[44px] px-2.5 inline-flex items-center gap-1 text-light-error hover:underline font-label text-label-sm cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="flex flex-col gap-1">
                            <label htmlFor={dayId} className="font-label text-label-sm text-light-on-surface">
                              Day <span aria-hidden="true" className="text-light-primary">*</span>
                            </label>
                            <select
                              ref={isFirst ? daySelectRef : undefined}
                              id={dayId}
                              value={slotItem.dayKey}
                              onChange={(e) => updateSlotAt(idx, { dayKey: e.target.value })}
                              onBlur={isFirst ? () => handleFieldBlur('schedule-day') : undefined}
                              aria-invalid={Boolean(errors.schedule && !slotItem.dayKey)}
                              aria-describedby={errors.schedule ? 'field-schedule-error' : 'field-schedule-hint'}
                              className={`w-full min-h-[44px] px-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-body text-body-sm ${
                                errors.schedule && !slotItem.dayKey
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

                          <div className="flex flex-col gap-1">
                            <label htmlFor={partId} className="font-label text-label-sm text-light-on-surface">
                              Window
                            </label>
                            <select
                              id={partId}
                              value={slotItem.dayPart}
                              onChange={(e) =>
                                updateSlotAt(idx, { dayPart: e.target.value as AvailabilityDayPart })
                              }
                              className="w-full min-h-[44px] px-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-sm"
                            >
                              {DAY_PART_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            {slotItem.dayPart === 'exact' ? (
                              <>
                                <label htmlFor={timeId} className="font-label text-label-sm text-light-on-surface">
                                  Time slot <span aria-hidden="true" className="text-light-primary">*</span>
                                </label>
                                <select
                                  ref={isFirst ? timeSlotSelectRef : undefined}
                                  id={timeId}
                                  value={slotItem.timeSlot}
                                  onChange={(e) => updateSlotAt(idx, { timeSlot: e.target.value })}
                                  onBlur={isFirst ? () => handleFieldBlur('schedule-time') : undefined}
                                  aria-invalid={Boolean(errors.schedule && !slotItem.timeSlot)}
                                  aria-describedby={errors.schedule ? 'field-schedule-error' : 'field-schedule-hint'}
                                  className={`w-full min-h-[44px] px-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border focus:ring-1 focus:outline-none font-mono text-mono-sm tabular-nums ${
                                    errors.schedule && !slotItem.timeSlot
                                      ? 'border-light-error focus:border-light-error focus:ring-light-error'
                                      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                                  }`}
                                >
                                  <option value="">Choose a time...</option>
                                  {timeOptions.map((slot) => (
                                    <option key={slot.value} value={slot.value}>
                                      {slot.label}
                                    </option>
                                  ))}
                                </select>
                              </>
                            ) : (
                              <>
                                <span className="font-label text-label-sm text-light-on-surface">
                                  Time slot
                                </span>
                                <div
                                  id={timeId}
                                  className="min-h-[44px] flex items-center px-3 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface-variant"
                                >
                                  {DAY_PART_OPTIONS.find((p) => p.value === slotItem.dayPart)?.label}
                                </div>
                              </>
                            )}
                          </div>

                          <div className="flex flex-col gap-1">
                            <label htmlFor={durId} className="font-label text-label-sm text-light-on-surface">
                              Duration
                            </label>
                            <select
                              id={durId}
                              value={slotItem.duration}
                              onChange={(e) =>
                                updateSlotAt(idx, { duration: e.target.value as AvailabilityDuration })
                              }
                              className="w-full min-h-[44px] px-3 py-2 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-sm"
                            >
                              {DURATION_OPTIONS.map((dur) => (
                                <option key={dur} value={dur}>
                                  {dur}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {slots.length < 7 && (
                    <div>
                      <button
                        type="button"
                        onClick={handleAddSlot}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                        <span>Add another time slot</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {errors.schedule && (
                <p id="field-schedule-error" role="alert" className="font-body text-body-sm text-light-error -mt-1">
                  {errors.schedule}
                </p>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="field-spot" className="font-label text-label-md text-light-on-surface">
                  Favorite public spot (optional)
                </label>
                <input
                  ref={spotInputRef}
                  id="field-spot"
                  type="text"
                  value={spot}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSpot(val);
                    if (errors.spot || isDisallowedPrivateVenue(val)) {
                      setErrors((prev) => ({
                        ...prev,
                        spot: getFieldError('spot', { spot: val }),
                      }));
                    }
                  }}
                  onBlur={() => handleFieldBlur('spot')}
                  aria-invalid={Boolean(errors.spot)}
                  aria-describedby={errors.spot ? 'field-spot-error' : 'field-spot-hint'}
                  placeholder="Neighborhood café, park gate, or bookshop"
                  className={`w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border focus:ring-1 focus:outline-none font-body text-body-md transition-colors duration-state-change ${
                    errors.spot
                      ? 'border-light-error focus:border-light-error focus:ring-light-error'
                      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                  }`}
                />
                {errors.spot ? (
                  <p id="field-spot-error" role="alert" className="font-body text-body-sm text-light-error">
                    {errors.spot}
                  </p>
                ) : (
                  <p id="field-spot-hint" className="font-body text-body-sm text-light-on-surface-variant">
                    Public venues only. Never enter a home or private residential address.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="field-contact" className="font-label text-label-md text-light-on-surface">
                  Email or Kenyan phone for meetup replies <span aria-hidden="true" className="text-light-primary">*</span>
                </label>
                <input
                  ref={contactInputRef}
                  id="field-contact"
                  type="text"
                  value={contact}
                  onChange={(e) => {
                    const val = e.target.value;
                    setContact(val);
                    if (errors.contact) {
                      setErrors((prev) => ({
                        ...prev,
                        contact: getFieldError('contact', { contact: val }),
                      }));
                    }
                  }}
                  onBlur={() => handleFieldBlur('contact')}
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
                    Format: email (name@example.com) or Kenyan mobile (+254..., 07xx..., 01xx...). Kept private and never shown publicly.
                  </p>
                )}
              </div>
            </fieldset>

            {/* Public vs Private Notice */}
            <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3.5 flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-body-sm text-light-on-surface-variant">
                <strong className="text-light-on-surface font-semibold">Public on directory:</strong>{' '}
                Your name, optional photo, neighborhood, bio, interests &amp; open times ({timezone}).{' '}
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

            {/* Edit Confirmation Banner */}
            {publishedNeighborhood && updatedCardId && (
              <div
                id="publish-banner"
                role="status"
                className="rounded-md bg-light-surface-container-low border border-light-tertiary p-4 flex flex-wrap items-center justify-between gap-3 text-light-tertiary"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <p className="font-body text-body-md" data-design-text-token="body-md">
                    Saved changes to your card in {publishedNeighborhood}.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/people/${updatedCardId}`}
                    className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-md bg-light-tertiary text-light-on-tertiary font-label text-label-md"
                  >
                    View updated card
                  </Link>
                  <Link
                    to="/me"
                    className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md"
                  >
                    Back to My activity
                  </Link>
                </div>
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
                  {isSubmitting
                    ? isEditing
                      ? 'Saving...'
                      : 'Publishing...'
                    : isEditing
                      ? 'Save changes'
                      : 'Publish my details'}
                </span>
              </button>
            </div>
          </form>

          {/* Right Column: Live Directory Card Preview & Writing Tip */}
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
                    className={`font-label text-label-md px-2.5 py-1 rounded-full shrink-0 ${
                      previewIsToday
                        ? 'text-light-tertiary bg-light-surface-container-low'
                        : 'text-light-on-surface-variant bg-light-surface-container'
                    }`}
                    data-design-text-token="label-md"
                  >
                    {previewBadgeLabel}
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

            {/* What makes a good card tip + concrete example */}
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                <h3 className="font-title text-title-sm text-light-on-surface">
                  What makes a good card
                </h3>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Share one specific activity, the vibe, and a spot you like so it is easy for a neighbor to start a conversation.
              </p>
              <blockquote className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface italic">
                &ldquo;Good example: Grabbing Saturday morning kahawa in Kilimani before a slow walk in Arboretum. Love books, design, and discovering local food spots.&rdquo;
              </blockquote>
            </div>

            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-4 flex items-start gap-3">
              <Shield className="w-5 h-5 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-body-sm text-light-on-surface-variant text-pretty" data-design-text-token="body-sm">
                You can pause, edit, or remove your card anytime. Only your first name, neighborhood, and availability are shown publicly.
              </p>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};
