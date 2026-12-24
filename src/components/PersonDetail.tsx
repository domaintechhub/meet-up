import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BellPlus,
  BellRing,
  BookOpen,
  Briefcase,
  Cake,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Flag,
  Globe,
  GraduationCap,
  Heart,
  Languages,
  Lightbulb,
  Mail,
  MapPin,
  MessageCircle,
  Music,
  PauseCircle,
  PawPrint,
  Pencil,
  PlayCircle,
  ShieldBan,
  Sun,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { Neighbor } from '../data/neighbors';
import { useFollowupData } from '../hooks/useFollowupData';
import { useConnectorUserIds } from '../hooks/useInvites';
import { useRetentionData } from '../hooks/useRetention';
import {
  DEFAULT_TIMEZONE,
  formatMemberSince,
  formatRecurrenceLabel,
  formatRelativeSlot,
  isNeighborFreeToday,
} from '../lib/dates';
import { generateStableId } from '../lib/dataService';
import { computeTrustSummary } from '../lib/followupService';
import {
  computeDistanceFromReferenceKm,
  extractCityLabel,
  formatDistanceKm,
  getStoredPreferredArea,
  resolveReferenceCoords,
} from '../lib/geo';
import { downloadCalendarIcs } from '../lib/ics';
import { isFollowingTarget } from '../lib/retentionService';
import { isValidEmail, validateMeetupRequestInput } from '../lib/validation';
import { getMemberAvatarAlt } from '../lib/placeInfo';
import {
  loadProfileExtras,
  PROFILE_PROMPT_DEFINITIONS,
  type ProfilePromptKey,
} from '../lib/profileDetails';
import { Coordinates, MeetupRequest } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { MeetupChatPanel } from './MeetupChatPanel';
import { MeetupFollowupCard } from './MeetupFollowupCard';
import { MeetSafelyCard } from './MeetSafelyCard';
import { Modal } from './Modal';
import { ReportBlockModal } from './ReportBlockModal';
import { SafeImage } from './SafeImage';
import { ShareButton } from './ShareButton';
import { TrustAndReviewsSection } from './TrustAndReviewsSection';

interface PersonDetailProps {
  person: Neighbor;
  userCoords?: Coordinates | null;
  isFavorite: boolean;
  isBlocked: boolean;
  existingRequest?: MeetupRequest | null;
  onToggleFavorite: () => Promise<boolean> | boolean | void;
  onBlockPerson: () => Promise<boolean> | boolean | void;
  onUnblockPerson: () => Promise<boolean> | boolean | void;
  onReportPerson: (reason: string, note: string, alsoBlock: boolean) => Promise<boolean> | boolean | void;
  onTogglePauseOwnPost?: (person: Neighbor) => Promise<boolean> | boolean | void;
  onDeleteOwnPost?: (personId: string) => Promise<boolean> | boolean | void;
  onBack: () => void;
  onSendRequest: (request: MeetupRequest) => Promise<boolean> | boolean | void;
  onNotify: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const PersonDetail: React.FC<PersonDetailProps> = ({
  person,
  userCoords = null,
  isFavorite,
  isBlocked,
  existingRequest = null,
  onToggleFavorite,
  onBlockPerson,
  onUnblockPerson,
  onReportPerson,
  onTogglePauseOwnPost,
  onDeleteOwnPost,
  onBack,
  onSendRequest,
  onNotify,
}) => {
  const t = useT();
  const auth = useOptionalAuth();
  const { followups, reviews, reload: reloadFollowups } = useFollowupData();
  const { follows, toggleFollowTarget } = useRetentionData(auth?.user?.id);
  const ownProfileExtras = useMemo(
    () => (person.isOwnPost ? loadProfileExtras(person.id) : null),
    [person.id, person.isOwnPost],
  );
  const isFollowingHost = isFollowingTarget(follows, 'host', person.name);
  const [followBusy, setFollowBusy] = useState(false);
  const connectorIds = useConnectorUserIds();
  const isConnector = Boolean(
    (person.userId && connectorIds.has(person.userId)) ||
      connectorIds.has(person.id) ||
      (person.isOwnPost && connectorIds.has('local-demo-user')),
  );
  const trustSummary = useMemo(
    () => computeTrustSummary('neighbor', person.id, reviews, followups),
    [person.id, reviews, followups],
  );
  const personReviews = useMemo(
    () =>
      reviews.filter(
        (r) => !r.isHidden && r.targetType === 'neighbor' && r.targetId === person.id,
      ),
    [reviews, person.id],
  );
  const firstName = person.name.split(' ')[0];
  const computedSlots = useMemo(
    () =>
      person.openTimes.map((item) => ({
        ...item,
        slot: item.iso ? formatRelativeSlot(item.iso, item.slot) : item.slot,
      })),
    [person.openTimes],
  );
  const isFlexible = person.availability?.mode === 'flexible';
  const computedNextTime = isFlexible
    ? 'Flexible, ask me'
    : person.nextTimeIso
      ? formatRelativeSlot(person.nextTimeIso, person.nextTime)
      : person.nextTime;
  const computedFreeToday = isFlexible ? false : isNeighborFreeToday(person);
  const referenceCoords = resolveReferenceCoords(userCoords, getStoredPreferredArea());
  const computedDistanceKm = computeDistanceFromReferenceKm(
    person.neighborhood,
    person.coords,
    referenceCoords,
  );
  const computedDistance =
    computedDistanceKm === null
      ? extractCityLabel(person.neighborhood)
      : formatDistanceKm(computedDistanceKm, person.neighborhood);
  const computedMemberSince = person.memberSinceIso
    ? formatMemberSince(person.memberSinceIso)
    : person.memberSince;

  const initialSlotObj = computedSlots[0];
  const initialSlot = initialSlotObj?.slot || computedNextTime;
  const initialSlotIso = initialSlotObj?.iso || person.nextTimeIso;
  const initialSpot = person.favoriteSpots[0]?.name || person.defaultSpot;

  const [selectedSlot, setSelectedSlot] = useState(initialSlot);
  const [selectedSlotIso, setSelectedSlotIso] = useState(initialSlotIso);
  const [selectedSpot, setSelectedSpot] = useState(initialSpot);
  const [introNote, setIntroNote] = useState(
    `Jambo ${firstName}, I'm nearby in ${person.neighborhood} and would love to meet at ${initialSpot} (${initialSlot}) if you're still free!`,
  );
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [lastSentRequest, setLastSentRequest] = useState<MeetupRequest | null>(null);
  const [safetyModalMode, setSafetyModalMode] = useState<'report' | 'block' | null>(null);
  const [isTogglingPause, setIsTogglingPause] = useState(false);
  const [ownerActionError, setOwnerActionError] = useState<string | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeletingOwnCard, setIsDeletingOwnCard] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const activeRequest = existingRequest || lastSentRequest;
  const hasBlockingRequest = Boolean(
    activeRequest && (activeRequest.status === 'pending' || activeRequest.status === 'accepted'),
  );
  const canSendRequest = !person.isOwnPost && !hasBlockingRequest;

  const lastPersonIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastPersonIdRef.current === person.id) return;
    lastPersonIdRef.current = person.id;
    const slotObj = computedSlots[0];
    const slot = slotObj?.slot || computedNextTime;
    const spot = person.favoriteSpots[0]?.name || person.defaultSpot;
    setSelectedSlot(slot);
    setSelectedSlotIso(slotObj?.iso || person.nextTimeIso);
    setSelectedSpot(spot);
    setIntroNote(
      `Jambo ${person.name.split(' ')[0]}, I'm nearby in ${person.neighborhood} and would love to meet at ${spot} (${slot}) if you're still free!`,
    );
    setIsConfirmOpen(false);
    setLastSentRequest(null);
  }, [person, computedSlots, computedNextTime]);

  const updateDefaultNote = (slot: string, spot: string) => {
    setIntroNote(
      `Jambo ${firstName}, I'm nearby in ${person.neighborhood} and would love to meet at ${spot} (${slot}) if you're still free!`,
    );
  };

  const handleSelectSlot = (slot: string, iso?: string) => {
    setSelectedSlot(slot);
    setSelectedSlotIso(iso || person.nextTimeIso);
    updateDefaultNote(slot, selectedSpot);
  };

  const handleChangeSpot = (spot: string) => {
    setSelectedSpot(spot);
    updateDefaultNote(selectedSlot, spot);
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSendRequest) return;
    const check = validateMeetupRequestInput({
      personId: person.id,
      spot: selectedSpot,
      slotLabel: selectedSlot,
      note: introNote,
    });
    if (!check.valid) return;
    setIsConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    if (isSubmittingRequest || !canSendRequest) return;
    const check = validateMeetupRequestInput({
      personId: person.id,
      spot: selectedSpot,
      slotLabel: selectedSlot,
      note: introNote,
    });
    if (!check.valid) return;
    const newRequest: MeetupRequest = {
      id: generateStableId('req'),
      personId: person.id,
      personName: person.name,
      personAvatarUrl: person.avatarUrl,
      neighborhood: person.neighborhood,
      spot: selectedSpot,
      slotLabel: selectedSlot,
      slotIso: selectedSlotIso || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      note: introNote.trim(),
      createdAtIso: new Date().toISOString(),
      status: 'pending',
      recipientUserId: person.userId,
      direction: 'sent',
    };
    setIsSubmittingRequest(true);
    try {
      const ok = await onSendRequest(newRequest);
      setIsConfirmOpen(false);
      if (ok !== false) {
        setLastSentRequest(newRequest);
      }
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const promptIcons: Record<ProfilePromptKey, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
    decade: Cake,
    work: Briefcase,
    dreamDestination: Globe,
    pets: PawPrint,
    school: GraduationCap,
    favSong: Music,
    funFact: Lightbulb,
    spendTooMuchTime: Clock,
    uselessSkill: Wand2,
    obsessedWith: Heart,
    languages: Languages,
    biographyTitle: BookOpen,
    whereILive: MapPin,
  };
  const filledOwnPrompts = ownProfileExtras
    ? PROFILE_PROMPT_DEFINITIONS.filter((def) => {
        const val =
          def.key === 'whereILive'
            ? person.neighborhood || ownProfileExtras.prompts.whereILive
            : ownProfileExtras.prompts[def.key];
        return Boolean(val && val.trim());
      })
    : [];

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 flex flex-col gap-gutter-lg focus:outline-none"
    >
      {/* Mobile Own Profile Summary matching Edit Profile Sheet aesthetic */}
      {person.isOwnPost && ownProfileExtras && (
        <section className="md:hidden -mx-4 -mt-6 px-5 pt-6 pb-6 bg-white border-b border-black/[0.08] flex flex-col gap-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] inline-flex items-center gap-1.5 -ml-2 px-2 font-label text-[15px] text-[#444444] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <Link
              to={`/post?edit=${encodeURIComponent(person.id)}`}
              className="min-h-[40px] px-4 rounded-full bg-[#222222] text-white inline-flex items-center gap-1.5 font-title text-[14px] font-semibold"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </Link>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="w-[128px] h-[128px] rounded-full bg-[#EBEAE6] flex items-center justify-center overflow-hidden">
              {person.avatarUrl ? (
                <SafeImage
                  src={person.avatarUrl}
                  alt={getMemberAvatarAlt(person.name)}
                  width={128}
                  height={128}
                  eager
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span className="font-title text-[56px] leading-none font-semibold text-[#1B4D26]">
                  {(person.name.trim()[0] || 'T').toUpperCase()}
                </span>
              )}
            </div>
            <h2 className="mt-4 font-title text-[24px] font-semibold text-[#222222]">
              {person.name}
            </h2>
            <p className="mt-0.5 font-body text-[14px] text-[#666666]">
              {person.neighborhood} · {computedMemberSince}
            </p>
          </div>

          {filledOwnPrompts.length > 0 && (
            <div className="divide-y divide-black/[0.08] border-t border-black/[0.08]">
              {filledOwnPrompts.map((def) => {
                const Icon = promptIcons[def.key];
                const val =
                  def.key === 'whereILive'
                    ? person.neighborhood || ownProfileExtras.prompts.whereILive
                    : ownProfileExtras.prompts[def.key];
                return (
                  <div key={def.key} className="py-3.5 flex items-center gap-3.5">
                    <Icon className="w-5 h-5 text-[#222222] shrink-0" strokeWidth={1.6} />
                    <div className="min-w-0">
                      <p className="font-body text-[12px] text-[#717171]">{def.label}</p>
                      <p className="font-body text-[15px] text-[#222222]">{val}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <h3 className="font-title text-[18px] font-semibold text-[#222222]">About me</h3>
            <p className="mt-1.5 font-body text-[15px] leading-[22px] text-[#4D4D4D]">
              {person.fullBio}
            </p>
          </div>

          {ownProfileExtras.showTravelStamps && (
            <div>
              <h3 className="font-title text-[18px] font-semibold text-[#222222]">
                My travel stamps
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-full aspect-[1.28/1] rounded-[18px] border border-[#D4D4D0] bg-white flex flex-col items-center justify-center px-2">
                    <Globe
                      className={`w-9 h-9 ${ownProfileExtras.travelStamps[0] ? 'text-[#1B4D26]' : 'text-[#A8A8A4]'}`}
                      strokeWidth={1.35}
                    />
                    {ownProfileExtras.travelStamps[0] && (
                      <span className="mt-1 font-title text-[12px] font-semibold text-[#222222] truncate max-w-full">
                        {ownProfileExtras.travelStamps[0]}
                      </span>
                    )}
                  </div>
                  <span className="font-body text-[13px] text-[#666666]">
                    {ownProfileExtras.travelStamps[0] || 'Next destination'}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-full aspect-[1.28/1] rounded-full border border-[#D4D4D0] bg-white flex flex-col items-center justify-center px-2">
                    <Sun
                      className={`w-9 h-9 ${ownProfileExtras.travelStamps[1] ? 'text-[#1B4D26]' : 'text-[#A8A8A4]'}`}
                      strokeWidth={1.35}
                    />
                    {ownProfileExtras.travelStamps[1] && (
                      <span className="mt-1 font-title text-[12px] font-semibold text-[#222222] truncate max-w-full">
                        {ownProfileExtras.travelStamps[1]}
                      </span>
                    )}
                  </div>
                  <span className="font-body text-[13px] text-[#666666]">
                    {ownProfileExtras.travelStamps[1] || 'Next destination'}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div>
            <h3 className="font-title text-[18px] font-semibold text-[#222222]">My interests</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {person.detailInterests.map((interest) => (
                <span
                  key={interest}
                  className="px-3.5 py-1.5 rounded-full bg-[#F0F4ED] border border-[#C6DAB6] font-body text-[13px] text-[#1B4D26]"
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}
      {/* Back Navigation */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-full cursor-pointer"
        >
          <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          <span data-design-text-token="label-lg">{t('person.backToNeighbors')}</span>
        </button>
      </div>

      {person.isOwnPost && person.status === 'paused' && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <PauseCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-title text-title-sm text-amber-950">
                Your neighbor card is paused
              </p>
              <p className="font-body text-body-sm text-amber-900">
                It is hidden from the public directory until you resume it.
              </p>
            </div>
          </div>
          {onTogglePauseOwnPost && (
            <button
              type="button"
              disabled={isTogglingPause}
              onClick={async () => {
                setIsTogglingPause(true);
                setOwnerActionError(null);
                try {
                  const ok = await onTogglePauseOwnPost(person);
                  if (ok === false) {
                    setOwnerActionError('Could not resume your neighbor card.');
                  }
                } catch (err) {
                  setOwnerActionError(
                    err instanceof Error ? err.message : 'Could not resume your neighbor card.',
                  );
                } finally {
                  setIsTogglingPause(false);
                }
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 disabled:opacity-60 font-label text-label-md cursor-pointer shrink-0"
            >
              <PlayCircle className="w-4 h-4" aria-hidden="true" />
              <span>{isTogglingPause ? 'Resuming...' : 'Resume card'}</span>
            </button>
          )}
        </div>
      )}

      {isBlocked && (
        <div
          role="status"
          className="bg-light-surface-container-low border border-light-error/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <ShieldBan className="w-5 h-5 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-title text-title-sm text-light-on-surface">
                You blocked {person.name}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                This profile is hidden from your Browse directory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onUnblockPerson}
            className="min-h-[40px] px-4 py-1.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer shrink-0"
          >
            Unblock profile
          </button>
        </div>
      )}

      {/* Two-Column Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        {/* Left Column: Person Profile & Meetup Details */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Profile Header Card */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-3.5 sm:gap-gutter-md">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden shrink-0 border border-light-outline-variant">
                  <SafeImage
                    src={person.avatarUrl}
                    alt={getMemberAvatarAlt(person.name)}
                    width={160}
                    height={160}
                    eager
                    fallbackInitials={
                      person.initials ||
                      person.name
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()
                    }
                    className="w-full h-full object-cover object-top"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">
                      {person.name}
                    </h1>
                    {person.isSample && (
                      <span className="font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 text-light-on-surface-variant bg-light-surface-container">
                        Sample
                      </span>
                    )}
                    <span
                      className={`font-label text-label-md px-2.5 py-1 rounded-full shrink-0 ${
                        computedFreeToday
                          ? 'text-light-tertiary bg-light-surface-container-low'
                          : 'text-light-on-surface-variant bg-light-surface-container'
                      }`}
                      data-design-text-token="label-md"
                    >
                      {computedFreeToday ? 'Free today' : person.statusLabel}
                    </span>
                    {isConnector && (
                      <span className="inline-flex items-center gap-1 font-label text-label-sm px-2.5 py-1 rounded-full bg-[#E4EFDC] text-[#1B4D26] shrink-0">
                        <Award className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Connector</span>
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                    {person.neighborhood} · {computedDistance} (approximate area) · {computedMemberSince}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!person.isOwnPost && (
                  <button
                    type="button"
                    aria-pressed={isFollowingHost}
                    disabled={followBusy}
                    onClick={async () => {
                      if (followBusy) return;
                      setFollowBusy(true);
                      try {
                        const res = await toggleFollowTarget('host', person.name);
                        onNotify(
                          res.following
                            ? `Following ${person.name} for future meetup updates.`
                            : `Unfollowed ${person.name}.`,
                          res.following ? 'success' : 'info',
                        );
                      } catch (err) {
                        onNotify(
                          err instanceof Error ? err.message : 'Could not update follow status.',
                          'error',
                        );
                      } finally {
                        setFollowBusy(false);
                      }
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors font-label text-label-md cursor-pointer disabled:opacity-60 ${
                      isFollowingHost
                        ? 'bg-[#E4EFDC] text-[#1B4D26] border-[#2E7D32]'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {isFollowingHost ? (
                      <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <BellPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {isFollowingHost ? t('retention.followingHost') : t('retention.followHost')}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={isFavorite}
                  onClick={onToggleFavorite}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors font-label text-label-md cursor-pointer ${
                    isFavorite
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                  <span>{isFavorite ? 'Saved' : 'Save'}</span>
                </button>
                <ShareButton
                  title={`Meet ${person.name} in ${person.neighborhood} · ThirdPlace Kenya`}
                  text={`${person.name} is free for ${person.tags.slice(0, 2).join(', ')} (${computedNextTime}) around ${person.neighborhood}.`}
                  onNotify={(msg) => onNotify(msg, 'info')}
                />
              </div>
            </div>

            {/* Bio & What I'm up for */}
            <div className="flex flex-col gap-gutter-sm pt-4 border-t border-light-outline-variant">
              <h2 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                About {firstName}
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty" data-design-text-token="body-lg">
                {person.fullBio}
              </p>
            </div>

            {/* Interests */}
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                Interests &amp; topics
              </h2>
              <div className="flex flex-wrap gap-gutter-sm">
                {person.detailInterests.map((interest) => (
                  <span
                    key={interest}
                    className="font-label text-label-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant px-3 py-1.5 rounded-full"
                    data-design-text-token="label-md"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>

            {/* Trust & Safety Actions (hidden on own profile) */}
            {!person.isOwnPost && (
              <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {t('person.somethingFeelsOff')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSafetyModalMode('report')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 transition-colors font-label text-label-md cursor-pointer"
                  >
                    <Flag className="w-4 h-4" aria-hidden="true" />
                    <span>{t('person.report')}</span>
                  </button>
                  {isBlocked ? (
                    <button
                      type="button"
                      onClick={onUnblockPerson}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors font-label text-label-md cursor-pointer"
                    >
                      <ShieldBan className="w-4 h-4" aria-hidden="true" />
                      <span>Unblock</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSafetyModalMode('block')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 transition-colors font-label text-label-md cursor-pointer"
                    >
                      <ShieldBan className="w-4 h-4" aria-hidden="true" />
                      <span>{t('person.block')}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Availability & Favorite Meetup Spots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {/* When I'm Free */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  {isFlexible ? 'Flexible schedule' : 'Open times'}
                </h2>
                <Calendar className="w-5 h-5 text-light-tertiary" aria-hidden="true" />
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                {isFlexible
                  ? 'Flexible, ask me: propose a time that works for you.'
                  : `${formatRecurrenceLabel(person.availability?.recurrence)} · ${person.availability?.timezone || DEFAULT_TIMEZONE}. Pick a slot to pre-fill your note.`}
              </p>
              <div className="flex flex-col gap-gutter-sm" role="radiogroup" aria-label="Available meetup times">
                {computedSlots.map((item) => {
                  const isSelected = selectedSlot === item.slot;
                  return (
                    <button
                      key={item.iso || item.slot}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectSlot(item.slot, item.iso)}
                      className={`slot-btn min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-md border transition-colors duration-state-change cursor-pointer ${
                        isSelected
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">
                        {item.slot}
                      </span>
                      <span
                        className={`font-label text-label-md ${isSelected ? '' : 'text-light-on-surface-variant'}`}
                        data-design-text-token="label-md"
                      >
                        {isSelected ? 'Selected' : item.duration === 'Selected' ? 'Open' : item.duration}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Preferred Spots */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-light-on-surface" data-design-text-token="title-lg">
                  Favorite local spots
                </h2>
                <MapPin className="w-5 h-5 text-light-primary" aria-hidden="true" />
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                Easy public places around {person.neighborhood}.
              </p>
              <ul className="flex flex-col gap-gutter-sm">
                {person.favoriteSpots.map((spot) => (
                  <li
                    key={spot.name}
                    className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-0.5"
                  >
                    <span className="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">
                      {spot.name}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
                      {spot.address}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <TrustAndReviewsSection
            targetLabel={person.name}
            summary={trustSummary}
            reviews={personReviews}
            onNotify={onNotify}
          />
        </div>

        {/* Right Column: Suggest a Meetup Card */}
        <aside className="lg:col-span-4 bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-gutter-md">
          {person.isOwnPost ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                  This is your neighbor card
                </h2>
                <span
                  className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                    person.status === 'paused'
                      ? 'bg-amber-50 text-amber-900 border border-amber-300'
                      : 'bg-light-surface-container-lowest text-light-tertiary border border-light-tertiary/30'
                  }`}
                >
                  {person.status === 'paused' ? 'Paused' : 'Active'}
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                Neighbors can send you a short intro note from here. Your phone or email stays hidden unless you accept their request in My activity.
              </p>

              {ownerActionError && (
                <div
                  role="alert"
                  className="rounded-md bg-light-error-container/50 border border-light-error/40 px-3 py-2 text-light-error font-body text-body-sm"
                >
                  {ownerActionError}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Link
                  to={`/post?edit=${encodeURIComponent(person.id)}`}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                  <span>Edit card</span>
                </Link>

                {onTogglePauseOwnPost && (
                  <button
                    type="button"
                    disabled={isTogglingPause}
                    onClick={async () => {
                      setIsTogglingPause(true);
                      setOwnerActionError(null);
                      try {
                        const ok = await onTogglePauseOwnPost(person);
                        if (ok === false) {
                          setOwnerActionError('Could not update card visibility right now.');
                        }
                      } catch (err) {
                        setOwnerActionError(
                          err instanceof Error ? err.message : 'Could not update card visibility.',
                        );
                      } finally {
                        setIsTogglingPause(false);
                      }
                    }}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container disabled:opacity-60 font-label text-label-lg cursor-pointer"
                  >
                    {person.status === 'paused' ? (
                      <PlayCircle className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
                    ) : (
                      <PauseCircle className="w-4 h-4 text-light-primary" aria-hidden="true" />
                    )}
                    <span>
                      {isTogglingPause
                        ? 'Saving...'
                        : person.status === 'paused'
                          ? 'Resume card'
                          : 'Pause card'}
                    </span>
                  </button>
                )}

                {onDeleteOwnPost && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setIsDeleteConfirmOpen(true);
                    }}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-light-error/40 bg-light-surface-container-lowest text-light-error hover:bg-red-50 font-label text-label-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Delete card</span>
                  </button>
                )}

                <Link
                  to="/me"
                  className="min-h-[40px] inline-flex items-center justify-center px-4 py-2 rounded-md text-light-primary hover:bg-light-surface-container font-label text-label-md"
                >
                  Manage requests in {t('nav.myActivity')}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                  {t('person.suggestMeetup')}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
                  Send {firstName} a short intro note. Their contact details are only shared if they accept.
                </p>
              </div>

              <form id="meetup-request-form" onSubmit={handleOpenConfirm} className="flex flex-col gap-gutter-md">
                <label
                  data-component-id="input-field-text"
                  data-component-type="input-field"
                  data-component-variant="text"
                  className="flex flex-col gap-1.5"
                >
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Time slot
                  </span>
                  <input
                    id="selected-slot-input"
                    type="text"
                    readOnly
                    value={selectedSlot}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-mono text-mono-sm tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Preferred spot
                  </span>
                  <select
                    id="spot-select"
                    value={selectedSpot}
                    onChange={(e) => handleChangeSpot(e.target.value)}
                    disabled={!canSendRequest}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md disabled:opacity-60"
                  >
                    {person.favoriteSpots.map((spot) => (
                      <option key={spot.name} value={spot.name}>
                        {spot.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                    Your intro note
                  </span>
                  <textarea
                    id="intro-note"
                    rows={4}
                    required
                    disabled={!canSendRequest}
                    value={introNote}
                    onChange={(e) => setIntroNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md disabled:opacity-60"
                  />
                </label>

                {activeRequest && (() => {
                  const whatsappDigits = (person.contactPhone || '').replace(/[^\d]/g, '');
                  const whatsappHref = whatsappDigits
                    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                        `Jambo ${firstName}, thanks for accepting my meetup request on ThirdPlace for ${activeRequest.slotLabel} at ${activeRequest.spot}!`,
                      )}`
                    : null;
                  const contactEmail = person.contactEmail?.trim().toLowerCase() ?? '';
                  const emailHref =
                    contactEmail && isValidEmail(contactEmail)
                      ? `mailto:${encodeURIComponent(contactEmail)}?subject=${encodeURIComponent(
                          `ThirdPlace meetup at ${activeRequest.spot}`,
                        )}`
                      : null;

                  const bannerTitle =
                    activeRequest.status === 'accepted'
                      ? `${firstName} accepted your meetup request`
                      : activeRequest.status === 'declined'
                        ? `${firstName} declined this request`
                        : activeRequest.status === 'cancelled'
                          ? 'You cancelled your previous request'
                          : `Meetup request sent to ${firstName}`;

                  const bannerBody =
                    activeRequest.status === 'accepted'
                      ? 'You can coordinate final details below or add this hangout to your calendar.'
                      : activeRequest.status === 'declined'
                        ? 'You can suggest another time or explore other neighbors nearby.'
                        : activeRequest.status === 'cancelled'
                          ? 'Want to pick a new time? Send a fresh request below.'
                          : `Saved to ${t('nav.myActivity')}. You will be able to message ${firstName} once they accept.`;

                  return (
                    <div
                      id="request-sent-banner"
                      role="status"
                      className={`rounded-lg bg-light-surface-container-lowest border p-4 flex flex-col gap-3 ${
                        activeRequest.status === 'declined'
                          ? 'border-light-error/40'
                          : activeRequest.status === 'cancelled'
                            ? 'border-light-outline-variant'
                            : 'border-light-tertiary'
                      }`}
                    >
                      <div
                        className={`flex items-start gap-2.5 ${
                          activeRequest.status === 'declined'
                            ? 'text-light-error'
                            : activeRequest.status === 'cancelled'
                              ? 'text-light-on-surface-variant'
                              : 'text-light-tertiary'
                        }`}
                      >
                        <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="flex flex-col gap-1">
                          <p className="font-title text-title-sm text-light-on-surface">
                            {bannerTitle}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {bannerBody}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeRequest.status === 'accepted' && whatsappHref && (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 font-label text-label-md"
                          >
                            <MessageCircle className="w-4 h-4" aria-hidden="true" />
                            <span>{t('person.messageWhatsApp')}</span>
                          </a>
                        )}

                        {activeRequest.status === 'accepted' && emailHref && (
                          <a
                            href={emailHref}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-light-tertiary text-light-on-tertiary hover:opacity-90 font-label text-label-md"
                          >
                            <Mail className="w-4 h-4" aria-hidden="true" />
                            <span>Email {firstName}</span>
                          </a>
                        )}

                        {activeRequest.status !== 'declined' && activeRequest.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadCalendarIcs({
                                id: activeRequest.id,
                                title: `Meetup with ${person.name}`,
                                location: `${activeRequest.spot}, ${person.neighborhood}`,
                                description: activeRequest.note,
                                startIso: activeRequest.slotIso,
                              })
                            }
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                          >
                            <CalendarPlus className="w-4 h-4 text-light-primary" aria-hidden="true" />
                            <span>Add to calendar</span>
                          </button>
                        )}
                        <Link
                          to="/me"
                          className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
                        >
                          {t('nav.myActivity')}
                        </Link>
                      </div>

                      {activeRequest.status !== 'pending' && (
                        <MeetupChatPanel
                          request={activeRequest}
                          currentUserId={auth?.user?.id}
                          blockedIds={isBlocked ? [person.id] : []}
                          onNotify={onNotify}
                        />
                      )}

                      {activeRequest.status === 'accepted' && (
                        <MeetupFollowupCard
                          request={activeRequest}
                          followups={followups}
                          reviews={reviews}
                          currentUserId={auth?.user?.id}
                          onUpdated={() => void reloadFollowups()}
                          onNotify={onNotify}
                        />
                      )}
                    </div>
                  );
                })()}

                <button
                  id="submit-meetup-btn"
                  data-component-id="button-primary"
                  data-component-type="button"
                  data-component-variant="primary"
                  type="submit"
                  disabled={!canSendRequest}
                  className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer ${
                    !canSendRequest ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    {activeRequest?.status === 'accepted'
                      ? 'Request accepted'
                      : activeRequest?.status === 'pending'
                        ? t('person.requestSent')
                        : t('person.sendRequest')}
                  </span>
                </button>
              </form>
            </>
          )}
        </aside>
      </div>

      {/* Confirmation Step Modal */}
      <Modal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        titleId="confirm-request-title"
        maxWidthClass="max-w-lg"
        panelClassName="gap-4"
      >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-mono-sm text-light-tertiary">Review meetup request</p>
                <h2 id="confirm-request-title" className="font-headline text-headline-md text-light-on-surface mt-0.5">
                  Confirm request to {firstName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                aria-label="Close confirmation dialog"
                className="w-11 h-11 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-2.5">
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant block">Time</span>
                <span className="font-mono text-mono-sm text-light-on-surface">{selectedSlot}</span>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant block">Public spot</span>
                <span className="font-body text-body-md text-light-on-surface">{selectedSpot}</span>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant block">Your note</span>
                <p className="font-body text-body-md text-light-on-surface mt-0.5">&ldquo;{introNote}&rdquo;</p>
              </div>
            </div>

            <MeetSafelyCard compact />

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
              >
                Edit details
              </button>
              <button
                type="button"
                disabled={isSubmittingRequest}
                onClick={() => void handleConfirmSend()}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg cursor-pointer"
              >
                {isSubmittingRequest ? 'Sending...' : 'Confirm & send request'}
              </button>
            </div>
      </Modal>
      {safetyModalMode && (
        <ReportBlockModal
          mode={safetyModalMode}
          personName={person.name}
          onClose={() => setSafetyModalMode(null)}
          onSubmitReport={(reason, note, alsoBlock) => {
            void onReportPerson(reason, note, alsoBlock);
            setSafetyModalMode(null);
          }}
          onConfirmBlock={() => {
            void onBlockPerson();
            setSafetyModalMode(null);
          }}
        />
      )}
      {onDeleteOwnPost && (
        <ConfirmActionModal
          isOpen={isDeleteConfirmOpen}
          onClose={() => {
            setIsDeleteConfirmOpen(false);
            setDeleteError(null);
          }}
          onConfirm={async () => {
            if (isDeletingOwnCard) return;
            setIsDeletingOwnCard(true);
            setDeleteError(null);
            try {
              const ok = await onDeleteOwnPost(person.id);
              if (ok === false) {
                setDeleteError('Could not remove your neighbor card right now.');
                return;
              }
              setIsDeleteConfirmOpen(false);
              onBack();
            } catch (err) {
              setDeleteError(
                err instanceof Error ? err.message : 'Could not remove your neighbor card.',
              );
            } finally {
              setIsDeletingOwnCard(false);
            }
          }}
          title="Delete this neighbor card?"
          description={`Removing ${person.name}'s card permanently deletes it and its private contact info, revokes shared contact access, and politely cancels any pending requests tied to this card.`}
          confirmLabel="Delete card"
          busy={isDeletingOwnCard}
          errorMessage={deleteError}
        />
      )}
    </main>
  );
};
