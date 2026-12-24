import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Cake,
  Calendar,
  Camera,
  Check,
  Clock,
  Globe,
  GraduationCap,
  Heart,
  Languages,
  Lightbulb,
  Mail,
  MapPin,
  Music,
  PawPrint,
  Plus,
  Sun,
  UserRound,
  Wand2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { KENYA_NEIGHBORHOODS } from '../data/neighbors';
import {
  DECADE_OPTIONS,
  PROFILE_PROMPT_DEFINITIONS,
  STAMP_DESTINATION_OPTIONS,
  type ProfileExtras,
  type ProfilePromptDefinition,
  type ProfilePromptKey,
} from '../lib/profileDetails';

export interface MobileEditProfileInterestOption {
  id: string;
  label: string;
}

export interface MobileEditProfileCardDetails {
  name: string;
  onNameChange: (value: string) => void;
  spot?: string;
  onSpotChange?: (value: string) => void;
  contact?: string;
  onContactChange?: (value: string) => void;
  scheduleSummary?: string;
  scheduleSlot?: React.ReactNode;
  showCardFields?: boolean;
}

interface MobileEditProfileSheetProps {
  title?: string;
  displayName: string;
  initials: string;
  avatarUrl?: string;
  isCompressingPhoto?: boolean;
  photoError?: string;
  onPhotoChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto?: () => void;
  neighborhood: string;
  onNeighborhoodChange?: (value: string) => void;
  bio: string;
  onBioChange: (value: string) => void;
  selectedInterests: string[];
  interestOptions: MobileEditProfileInterestOption[];
  onToggleInterest: (interestId: string) => void;
  extras: ProfileExtras;
  onUpdateExtras: (next: ProfileExtras) => void;
  cardDetails?: MobileEditProfileCardDetails;
  errorMessage?: string | null;
  statusMessage?: string | null;
  saving?: boolean;
  doneLabel?: string;
  onDone: () => void;
  onClose: () => void;
  footerExtras?: React.ReactNode;
}

const PROMPT_ICONS: Record<ProfilePromptKey, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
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

type ActiveSheetEditor =
  | { type: 'prompt'; def: ProfilePromptDefinition }
  | { type: 'intro' }
  | { type: 'stamp'; index: 0 | 1 }
  | { type: 'interests' }
  | { type: 'name' }
  | { type: 'spot' }
  | { type: 'contact' }
  | { type: 'schedule' }
  | { type: 'learn-more' }
  | null;

export const MobileEditProfileSheet: React.FC<MobileEditProfileSheetProps> = ({
  title = 'Edit Profile',
  displayName,
  initials,
  avatarUrl,
  isCompressingPhoto = false,
  photoError,
  onPhotoChange,
  onRemovePhoto,
  neighborhood,
  onNeighborhoodChange,
  bio,
  onBioChange,
  selectedInterests,
  interestOptions,
  onToggleInterest,
  extras,
  onUpdateExtras,
  cardDetails,
  errorMessage,
  statusMessage,
  saving = false,
  doneLabel = 'Done',
  onDone,
  onClose,
  footerExtras,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editor, setEditor] = useState<ActiveSheetEditor>(null);
  const [draftValue, setDraftValue] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const primaryInitial = (displayName.trim()[0] || initials[0] || 'T').toUpperCase();

  const openPromptEditor = (def: ProfilePromptDefinition) => {
    const existing =
      def.key === 'whereILive'
        ? neighborhood || extras.prompts.whereILive || ''
        : extras.prompts[def.key] || '';
    setDraftValue(existing);
    setEditor({ type: 'prompt', def });
  };

  const savePromptEditor = (def: ProfilePromptDefinition, nextVal?: string) => {
    const trimmed = (nextVal ?? draftValue).trim();
    if (def.key === 'whereILive' && onNeighborhoodChange) {
      onNeighborhoodChange(trimmed);
    }
    const nextPrompts = { ...extras.prompts };
    if (trimmed) {
      nextPrompts[def.key] = trimmed;
    } else {
      delete nextPrompts[def.key];
    }
    onUpdateExtras({ ...extras, prompts: nextPrompts });
    setEditor(null);
  };

  const openIntroEditor = () => {
    setDraftValue(bio);
    setEditor({ type: 'intro' });
  };

  const saveIntroEditor = () => {
    onBioChange(draftValue);
    setEditor(null);
  };

  const saveStamp = (index: 0 | 1, value: string) => {
    const nextStamps: [string, string] = [extras.travelStamps[0], extras.travelStamps[1]];
    nextStamps[index] = value.trim();
    onUpdateExtras({ ...extras, travelStamps: nextStamps });
    setEditor(null);
  };

  const toggleStampsVisible = () => {
    onUpdateExtras({ ...extras, showTravelStamps: !extras.showTravelStamps });
  };

  const openCardFieldEditor = (type: 'name' | 'spot' | 'contact') => {
    if (!cardDetails) return;
    if (type === 'name') setDraftValue(cardDetails.name);
    if (type === 'spot') setDraftValue(cardDetails.spot || '');
    if (type === 'contact') setDraftValue(cardDetails.contact || '');
    setEditor({ type });
  };

  const saveCardFieldEditor = () => {
    if (!cardDetails || !editor) return;
    if (editor.type === 'name') cardDetails.onNameChange(draftValue);
    if (editor.type === 'spot') cardDetails.onSpotChange?.(draftValue);
    if (editor.type === 'contact') cardDetails.onContactChange?.(draftValue);
    setEditor(null);
  };

  const displayStamps = extras.travelStamps;
  const interestSlots = [0, 1, 2];

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-black/45 md:hidden"
      role="region"
      aria-label={title}
    >
      <div className="h-2.5 shrink-0" aria-hidden="true" />

      <div className="flex-1 flex flex-col bg-[#FFFFFF] rounded-t-[28px] overflow-hidden shadow-[0_-8px_30px_rgba(0,0,0,0.16)]">
        {/* Top Sheet Header */}
        <header className="relative h-[60px] px-4 flex items-center justify-center border-b border-black/[0.06] shrink-0 bg-white">
          <h1 className="font-title text-[17px] leading-[22px] font-semibold text-[#222222] tracking-[-0.01em]">
            {title}
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit profile"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-[44px] h-[44px] flex items-center justify-center rounded-full cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-[#F2F2F0] text-[#222222] flex items-center justify-center">
              <X className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
            </span>
          </button>
        </header>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-8">
          {/* Avatar Section */}
          <div className="flex flex-col items-center">
            <div className="relative mb-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label={avatarUrl ? 'Change profile photo' : 'Add profile photo'}
                className="w-[164px] h-[164px] rounded-full bg-[#EBEAE6] flex items-center justify-center overflow-hidden cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4D26]"
              >
                {avatarUrl && !avatarFailed ? (
                  <img
                    src={avatarUrl}
                    alt={displayName || 'Profile avatar'}
                    width={164}
                    height={164}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="font-title text-[72px] leading-none font-semibold text-[#1B4D26] select-none">
                    {primaryInitial}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isCompressingPhoto}
                className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 min-h-[36px] px-4 py-1.5 rounded-full bg-white border border-black/[0.08] shadow-[0_3px_12px_rgba(0,0,0,0.14)] inline-flex items-center gap-1.5 font-title text-[14px] font-semibold text-[#222222] whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-[15px] h-[15px]" strokeWidth={2.2} aria-hidden="true" />
                <span>
                  {isCompressingPhoto ? 'Saving...' : avatarUrl && !avatarFailed ? 'Edit' : 'Add'}
                </span>
              </button>

              {onPhotoChange && (
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={onPhotoChange}
                  className="hidden"
                />
              )}
            </div>

            {avatarUrl && !avatarFailed && onRemovePhoto && (
              <button
                type="button"
                onClick={onRemovePhoto}
                className="mt-2 min-h-[32px] font-body text-[13px] text-[#717171] underline underline-offset-2 cursor-pointer"
              >
                Remove photo
              </button>
            )}

            {photoError && (
              <p role="alert" className="mt-2 font-body text-[13px] text-[#BA1A1A] text-center">
                {photoError}
              </p>
            )}
          </div>

          {/* Feedback Banners */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-[#FFDAD6]/60 border border-[#BA1A1A]/30 px-3.5 py-2.5 font-body text-[13px] text-[#93000A] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}
          {statusMessage && (
            <div
              role="status"
              className="mt-5 rounded-xl bg-[#E8F5EC] border border-[#1B4D26]/20 px-3.5 py-2.5 font-body text-[13px] text-[#1B4D26] flex items-start gap-2"
            >
              <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* My Profile Section */}
          <section className="mt-8" aria-labelledby="mobile-my-profile-heading">
            <h2
              id="mobile-my-profile-heading"
              className="font-title text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-[#222222]"
            >
              My profile
            </h2>
            <p className="mt-2 font-body text-[15px] leading-[21px] text-[#666666]">
              Neighbors can see your profile and it may appear across ThirdPlace Kenya to help us build trust in our community.{' '}
              <button
                type="button"
                onClick={() => setEditor({ type: 'learn-more' })}
                className="font-medium text-[#222222] underline underline-offset-2 cursor-pointer"
              >
                Learn more
              </button>
            </p>

            <div className="mt-3 divide-y divide-black/[0.08]">
              {PROFILE_PROMPT_DEFINITIONS.map((def) => {
                const Icon = PROMPT_ICONS[def.key];
                const value =
                  def.key === 'whereILive'
                    ? neighborhood || extras.prompts.whereILive || ''
                    : extras.prompts[def.key] || '';

                return (
                  <button
                    key={def.key}
                    type="button"
                    onClick={() => openPromptEditor(def)}
                    className="w-full min-h-[60px] py-4 flex items-center gap-4 text-left active:bg-black/[0.03] transition-colors cursor-pointer"
                  >
                    <Icon
                      className="w-[22px] h-[22px] text-[#222222] shrink-0"
                      strokeWidth={1.6}
                    />
                    <span className="min-w-0 flex-1">
                      {value ? (
                        <>
                          <span className="block font-body text-[12px] leading-[16px] text-[#717171] truncate">
                            {def.label}
                          </span>
                          <span className="block font-body text-[16px] leading-[22px] text-[#222222] truncate">
                            {value}
                          </span>
                        </>
                      ) : (
                        <span className="block font-body text-[16px] leading-[22px] text-[#5F5F5F]">
                          {def.label}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Divider */}
          <hr className="my-7 border-t border-black/[0.08]" />

          {/* About Me Section */}
          <section aria-labelledby="mobile-about-me-heading">
            <h2
              id="mobile-about-me-heading"
              className="font-title text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-[#222222]"
            >
              About me
            </h2>
            <button
              type="button"
              onClick={openIntroEditor}
              className={`mt-3 w-full rounded-2xl border border-dashed px-5 py-6 text-center transition-colors cursor-pointer ${
                bio.trim()
                  ? 'border-[#C6C6C2] bg-[#FAFAF8] text-left'
                  : 'border-[#B8B8B4] bg-white active:bg-[#F7F7F5]'
              }`}
            >
              {bio.trim() ? (
                <div className="flex flex-col gap-2">
                  <p className="font-body text-[15px] leading-[22px] text-[#222222] whitespace-pre-line">
                    {bio.trim()}
                  </p>
                  <span className="self-start font-title text-[14px] font-semibold text-[#222222] underline underline-offset-2">
                    Edit intro
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <span className="font-body text-[15px] text-[#6A6A6A]">
                    Write something fun and punchy.
                  </span>
                  <span className="font-title text-[15px] font-semibold text-[#222222] underline underline-offset-2">
                    Add intro
                  </span>
                </div>
              )}
            </button>
          </section>

          {/* Divider */}
          <hr className="my-7 border-t border-black/[0.08]" />

          {/* My Travel Stamps Section */}
          <section aria-labelledby="mobile-travel-stamps-heading">
            <div className="flex items-center justify-between gap-4">
              <h2
                id="mobile-travel-stamps-heading"
                className="font-title text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-[#222222]"
              >
                My travel stamps
              </h2>
              <button
                type="button"
                role="switch"
                aria-checked={extras.showTravelStamps}
                aria-label="Show travel stamps on profile"
                onClick={toggleStampsVisible}
                className={`relative w-[52px] h-[32px] rounded-full transition-colors shrink-0 cursor-pointer ${
                  extras.showTravelStamps ? 'bg-[#222222]' : 'bg-[#B0B0AC]'
                }`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-[28px] h-[28px] rounded-full bg-white shadow-sm transition-transform ${
                    extras.showTravelStamps ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <p className="mt-1.5 font-body text-[15px] leading-[21px] text-[#666666]">
              Pick the stamps you want other people to see on your profile.
            </p>

            <div className={`mt-4 grid grid-cols-2 gap-3.5 transition-opacity ${extras.showTravelStamps ? 'opacity-100' : 'opacity-50'}`}>
              <button
                type="button"
                onClick={() => {
                  setDraftValue(displayStamps[0]);
                  setEditor({ type: 'stamp', index: 0 });
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer"
              >
                <span className="w-full aspect-[1.28/1] rounded-[18px] border border-[#D4D4D0] bg-white flex flex-col items-center justify-center px-3 active:bg-[#F7F7F5]">
                  <Globe
                    className={`w-10 h-10 ${displayStamps[0] ? 'text-[#1B4D26]' : 'text-[#A8A8A4]'}`}
                    strokeWidth={1.35}
                    aria-hidden="true"
                  />
                  {displayStamps[0] && (
                    <span className="mt-1.5 font-title text-[12px] font-semibold text-[#222222] truncate max-w-full">
                      {displayStamps[0]}
                    </span>
                  )}
                </span>
                <span className="font-body text-[14px] text-[#666666] truncate max-w-full">
                  {displayStamps[0] || 'Next destination'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraftValue(displayStamps[1]);
                  setEditor({ type: 'stamp', index: 1 });
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer"
              >
                <span className="w-full aspect-[1.28/1] rounded-full border border-[#D4D4D0] bg-white flex flex-col items-center justify-center px-3 active:bg-[#F7F7F5]">
                  <Sun
                    className={`w-10 h-10 ${displayStamps[1] ? 'text-[#1B4D26]' : 'text-[#A8A8A4]'}`}
                    strokeWidth={1.35}
                    aria-hidden="true"
                  />
                  {displayStamps[1] && (
                    <span className="mt-1.5 font-title text-[12px] font-semibold text-[#222222] truncate max-w-full">
                      {displayStamps[1]}
                    </span>
                  )}
                </span>
                <span className="font-body text-[14px] text-[#666666] truncate max-w-full">
                  {displayStamps[1] || 'Next destination'}
                </span>
              </button>
            </div>
          </section>

          {/* Divider */}
          <hr className="my-7 border-t border-black/[0.08]" />

          {/* My Interests Section */}
          <section aria-labelledby="mobile-my-interests-heading">
            <h2
              id="mobile-my-interests-heading"
              className="font-title text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-[#222222]"
            >
              My interests
            </h2>
            <p className="mt-1.5 font-body text-[15px] leading-[21px] text-[#666666]">
              Find common ground with other neighbors by adding interests to your profile.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {interestSlots.map((slotIdx) => {
                const picked = selectedInterests[slotIdx];
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => setEditor({ type: 'interests' })}
                    aria-label={picked ? `Edit interest ${picked}` : 'Add interest'}
                    className={`min-h-[44px] px-3 rounded-full flex items-center justify-center font-body text-[13px] transition-colors cursor-pointer ${
                      picked
                        ? 'bg-[#F0F4ED] border border-[#C6DAB6] text-[#1B4D26] font-medium'
                        : 'bg-white border border-dashed border-[#B8B8B4] text-[#444444] active:bg-[#F7F7F5]'
                    }`}
                  >
                    {picked ? (
                      <span className="truncate">{picked}</span>
                    ) : (
                      <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedInterests.length > 3 && (
              <p className="mt-2.5 font-body text-[13px] text-[#666666] text-center">
                +{selectedInterests.length - 3} more selected
              </p>
            )}

            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setEditor({ type: 'interests' })}
                className="min-h-[44px] px-4 font-title text-[15px] font-semibold text-[#222222] underline underline-offset-2 cursor-pointer"
              >
                {selectedInterests.length > 0 ? 'Edit interests' : 'Add interests'}
              </button>
            </div>
          </section>

          {/* Required Meetup Card Details */}
          {cardDetails?.showCardFields && (
            <>
              <hr className="my-7 border-t border-black/[0.08]" />
              <section aria-labelledby="mobile-meetup-details-heading">
                <h2
                  id="mobile-meetup-details-heading"
                  className="font-title text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-[#222222]"
                >
                  Meetup card details
                </h2>
                <p className="mt-1.5 font-body text-[14px] leading-[20px] text-[#666666]">
                  Required to appear in Browse. Your contact info stays private until you accept a note.
                </p>

                <div className="mt-3 divide-y divide-black/[0.08]">
                  <button
                    type="button"
                    onClick={() => openCardFieldEditor('name')}
                    className="w-full min-h-[60px] py-4 flex items-center gap-4 text-left active:bg-black/[0.03] cursor-pointer"
                  >
                    <UserRound className="w-[22px] h-[22px] text-[#222222] shrink-0" strokeWidth={1.6} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-body text-[12px] text-[#717171]">Display name</span>
                      <span className="block font-body text-[16px] text-[#222222] truncate">
                        {cardDetails.name.trim() || 'Add your name'}
                      </span>
                    </span>
                  </button>

                  {cardDetails.scheduleSlot && (
                    <button
                      type="button"
                      onClick={() => setEditor({ type: 'schedule' })}
                      className="w-full min-h-[60px] py-4 flex items-center gap-4 text-left active:bg-black/[0.03] cursor-pointer"
                    >
                      <Calendar className="w-[22px] h-[22px] text-[#222222] shrink-0" strokeWidth={1.6} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-body text-[12px] text-[#717171]">When I&apos;m free</span>
                        <span className="block font-body text-[16px] text-[#222222] truncate">
                          {cardDetails.scheduleSummary || 'Choose open days and times'}
                        </span>
                      </span>
                    </button>
                  )}

                  {cardDetails.onSpotChange && (
                    <button
                      type="button"
                      onClick={() => openCardFieldEditor('spot')}
                      className="w-full min-h-[60px] py-4 flex items-center gap-4 text-left active:bg-black/[0.03] cursor-pointer"
                    >
                      <MapPin className="w-[22px] h-[22px] text-[#222222] shrink-0" strokeWidth={1.6} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-body text-[12px] text-[#717171]">Favorite public spot</span>
                        <span className="block font-body text-[16px] text-[#222222] truncate">
                          {cardDetails.spot?.trim() || 'Optional café, park, or library'}
                        </span>
                      </span>
                    </button>
                  )}

                  {cardDetails.onContactChange && (
                    <button
                      type="button"
                      onClick={() => openCardFieldEditor('contact')}
                      className="w-full min-h-[60px] py-4 flex items-center gap-4 text-left active:bg-black/[0.03] cursor-pointer"
                    >
                      <Mail className="w-[22px] h-[22px] text-[#222222] shrink-0" strokeWidth={1.6} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-body text-[12px] text-[#717171]">Private reply contact</span>
                        <span className="block font-body text-[16px] text-[#222222] truncate">
                          {cardDetails.contact?.trim() || 'Email or Kenyan phone'}
                        </span>
                      </span>
                    </button>
                  )}
                </div>
              </section>
            </>
          )}

          {footerExtras && (
            <>
              <hr className="my-7 border-t border-black/[0.08]" />
              {footerExtras}
            </>
          )}
        </div>

        {/* Sticky Bottom Done Bar */}
        <footer className="shrink-0 bg-white border-t border-black/[0.08] px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={saving}
            onClick={onDone}
            className="w-full min-h-[52px] rounded-xl bg-[#222222] hover:bg-[#111111] active:scale-[0.99] text-white font-title text-[16px] font-semibold transition-all disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : doneLabel}
          </button>
        </footer>
      </div>

      {/* Sub-Editor Bottom Sheet */}
      {editor && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 flex items-end"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditor(null);
          }}
        >
          <div className="w-full max-h-[85vh] bg-white rounded-t-[24px] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-black/[0.08] flex items-center justify-between gap-3">
              <h3 className="font-title text-[17px] font-semibold text-[#222222] truncate">
                {editor.type === 'prompt'
                  ? editor.def.label
                  : editor.type === 'intro'
                    ? 'About me'
                    : editor.type === 'stamp'
                      ? 'Pick a stamp'
                      : editor.type === 'interests'
                        ? 'My interests'
                        : editor.type === 'name'
                          ? 'Display name'
                          : editor.type === 'spot'
                            ? 'Favorite public spot'
                            : editor.type === 'contact'
                              ? 'Private reply contact'
                              : editor.type === 'schedule'
                                ? "When I'm free"
                                : 'How profile info works'}
              </h3>
              <button
                type="button"
                onClick={() => setEditor(null)}
                aria-label="Close dialog"
                className="w-9 h-9 rounded-full bg-[#F2F2F0] flex items-center justify-center text-[#222222] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {editor.type === 'prompt' && (
                <div className="flex flex-col gap-4">
                  <p className="font-body text-[14px] text-[#666666]">{editor.def.helper}</p>

                  {editor.def.kind === 'select-decade' ? (
                    <div className="grid grid-cols-3 gap-2.5">
                      {DECADE_OPTIONS.map((decade) => {
                        const selected = draftValue === decade;
                        return (
                          <button
                            key={decade}
                            type="button"
                            onClick={() => savePromptEditor(editor.def, decade)}
                            className={`min-h-[44px] rounded-xl border font-title text-[14px] cursor-pointer ${
                              selected
                                ? 'bg-[#222222] border-[#222222] text-white'
                                : 'bg-white border-[#D4D4D0] text-[#222222]'
                            }`}
                          >
                            {decade}
                          </button>
                        );
                      })}
                    </div>
                  ) : editor.def.kind === 'select-neighborhood' ? (
                    <select
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#C6C6C2] bg-white font-body text-[16px] text-[#222222] focus:border-[#222222] focus:outline-none"
                    >
                      <option value="">Choose your neighborhood</option>
                      {KENYA_NEIGHBORHOODS.map((hood) => (
                        <option key={hood} value={hood}>
                          {hood}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={draftValue}
                      maxLength={editor.def.maxLength}
                      onChange={(e) => setDraftValue(e.target.value)}
                      placeholder={editor.def.placeholder}
                      autoFocus
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#C6C6C2] bg-white font-body text-[16px] text-[#222222] focus:border-[#222222] focus:outline-none"
                    />
                  )}

                  {editor.def.kind !== 'select-decade' && (
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => savePromptEditor(editor.def, '')}
                        className="min-h-[44px] px-3 font-title text-[14px] font-semibold text-[#666666] underline underline-offset-2 cursor-pointer"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => savePromptEditor(editor.def)}
                        className="min-h-[44px] px-6 rounded-xl bg-[#222222] text-white font-title text-[15px] font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              )}

              {editor.type === 'intro' && (
                <div className="flex flex-col gap-3">
                  <p className="font-body text-[14px] text-[#666666]">
                    Write something fun and punchy (at least 20 characters for a public card).
                  </p>
                  <textarea
                    rows={4}
                    maxLength={280}
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    placeholder="Weekend coffee, Karura walks, or a quiet Bao game..."
                    autoFocus
                    className="w-full p-3.5 rounded-xl border border-[#C6C6C2] bg-white font-body text-[16px] leading-[22px] text-[#222222] focus:border-[#222222] focus:outline-none"
                  />
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] text-[#717171] tabular-nums">
                      {draftValue.trim().length} / 280
                    </span>
                    <button
                      type="button"
                      onClick={saveIntroEditor}
                      className="min-h-[44px] px-6 rounded-xl bg-[#222222] text-white font-title text-[15px] font-semibold cursor-pointer"
                    >
                      Save intro
                    </button>
                  </div>
                </div>
              )}

              {editor.type === 'stamp' && (
                <div className="flex flex-col gap-4">
                  <p className="font-body text-[14px] text-[#666666]">
                    Choose a favorite destination or neighborhood stamp to display on your profile.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {STAMP_DESTINATION_OPTIONS.map((place) => {
                      const active = displayStamps[editor.index] === place;
                      return (
                        <button
                          key={place}
                          type="button"
                          onClick={() => saveStamp(editor.index, place)}
                          className={`min-h-[40px] px-3.5 rounded-full border font-body text-[14px] cursor-pointer ${
                            active
                              ? 'bg-[#222222] border-[#222222] text-white'
                              : 'bg-white border-[#D4D4D0] text-[#222222]'
                          }`}
                        >
                          {place}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => saveStamp(editor.index, '')}
                      className="min-h-[44px] px-3 font-title text-[14px] font-semibold text-[#666666] underline underline-offset-2 cursor-pointer"
                    >
                      Remove stamp
                    </button>
                  </div>
                </div>
              )}

              {editor.type === 'interests' && (
                <div className="flex flex-col gap-4">
                  <p className="font-body text-[14px] text-[#666666]">
                    Pick the activities you enjoy so neighbors can find common ground.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {interestOptions.map((opt) => {
                      const active = selectedInterests.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onToggleInterest(opt.id)}
                          className={`min-h-[44px] px-4 rounded-full border font-body text-[14px] inline-flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[#222222] border-[#222222] text-white'
                              : 'bg-white border-[#D4D4D0] text-[#222222]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    className="w-full min-h-[48px] rounded-xl bg-[#222222] text-white font-title text-[15px] font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}

              {(editor.type === 'name' || editor.type === 'spot' || editor.type === 'contact') && (
                <div className="flex flex-col gap-4">
                  <input
                    type={editor.type === 'contact' ? 'text' : 'text'}
                    maxLength={editor.type === 'name' ? 80 : 120}
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    placeholder={
                      editor.type === 'name'
                        ? 'Your name or nickname'
                        : editor.type === 'spot'
                          ? 'e.g. Pallet Cafe, Karura Gate A'
                          : 'you@example.com or +254712345678'
                    }
                    autoFocus
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#C6C6C2] bg-white font-body text-[16px] text-[#222222] focus:border-[#222222] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={saveCardFieldEditor}
                    className="w-full min-h-[48px] rounded-xl bg-[#222222] text-white font-title text-[15px] font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}

              {editor.type === 'schedule' && cardDetails?.scheduleSlot && (
                <div className="flex flex-col gap-4">
                  {cardDetails.scheduleSlot}
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    className="w-full min-h-[48px] rounded-xl bg-[#222222] text-white font-title text-[15px] font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}

              {editor.type === 'learn-more' && (
                <div className="flex flex-col gap-4 font-body text-[15px] leading-[22px] text-[#4D4D4D]">
                  <p>
                    Only the profile prompts, intro, stamps, and interests you choose to fill in are shown to neighbors. Your private email or phone number is never public until you accept a meetup request.
                  </p>
                  <Link
                    to="/safety"
                    onClick={() => setEditor(null)}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#D4D4D0] font-title text-[14px] font-semibold text-[#222222]"
                  >
                    Read safety guidelines
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
