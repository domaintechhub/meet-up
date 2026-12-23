import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  PencilLine,
  Send,
  X,
} from 'lucide-react';
import { IMAGES } from '../../assets/images';
import { generateStableId } from '../../lib/dataService';
import { isDisallowedPrivateVenue, validateMeetupRequestInput } from '../../lib/validation';
import { MeetupRequest, OpenTimeSlot } from '../../types';
import { Modal } from '../Modal';

export interface HelloTarget {
  id: string;
  name: string;
  avatarUrl?: string;
  neighborhood: string;
  spot: string;
  time: string;
  nextTimeIso: string;
  openTimes?: OpenTimeSlot[];
  isFlexible?: boolean;
  timezone?: string;
  userId?: string;
  isOwnPost?: boolean;
}

interface SayHelloModalProps {
  target: HelloTarget | null;
  onClose: () => void;
  onSendRequest: (request: MeetupRequest) => Promise<boolean> | boolean | void;
}

const MAX_NOTE_LENGTH = 500;

function resolveBackdropImage(neighborhood: string, spot: string): string {
  const hay = `${neighborhood} ${spot}`.toLowerCase();
  if (hay.includes('mombasa') || hay.includes('old town') || hay.includes('fort')) {
    return IMAGES.kenyaHeritageFort;
  }
  if (hay.includes('diani') || hay.includes('nyali') || hay.includes('watamu') || hay.includes('kilifi') || hay.includes('lamu')) {
    return IMAGES.kenyaCoastDiani;
  }
  if (hay.includes('kisumu') || hay.includes('dunga') || hay.includes('homa')) {
    return IMAGES.placeDungaKisumu;
  }
  if (hay.includes('karura') || hay.includes('lavington') || hay.includes('karen')) {
    return IMAGES.placeKaruraRiverCafe;
  }
  if (hay.includes('arboretum')) {
    return IMAGES.placeArboretumNairobi;
  }
  if (hay.includes('westlands') || hay.includes('k1') || hay.includes('parklands')) {
    return IMAGES.placeK1Courtyard;
  }
  if (hay.includes('kilimani') || hay.includes('arbor')) {
    return IMAGES.placeArborKilimani;
  }
  return IMAGES.heroNairobiThirdplace;
}

function splitSlotLabel(slot: string): { primary: string; secondary: string | null } {
  const parts = slot.split(/\s*[·•,]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { primary: parts[0], secondary: parts.slice(1).join(' · ') };
  }
  return { primary: slot.trim() || 'Flexible time', secondary: null };
}

export const SayHelloModal: React.FC<SayHelloModalProps> = ({
  target,
  onClose,
  onSendRequest,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [helloMessage, setHelloMessage] = useState('');
  const [selectedSlotLabel, setSelectedSlotLabel] = useState('');
  const [selectedSlotIso, setSelectedSlotIso] = useState('');
  const [proposedTime, setProposedTime] = useState('');
  const [helloSent, setHelloSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const lastTargetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!target) {
      lastTargetIdRef.current = null;
      return;
    }
    if (lastTargetIdRef.current === target.id) return;
    lastTargetIdRef.current = target.id;
    const firstOpenSlot = target.openTimes?.[0];
    const defaultSlot = firstOpenSlot?.slot || target.time;
    const defaultIso = firstOpenSlot?.iso || target.nextTimeIso;
    setSelectedSlotLabel(defaultSlot);
    setSelectedSlotIso(defaultIso);
    setProposedTime('');
    setHelloMessage(
      target.isFlexible
        ? `Jambo ${target.name.split(' ')[0]}, I'd love to meet up in ${target.neighborhood} this week if you're free!`
        : `Jambo ${target.name.split(' ')[0]}, I'd love to meet up around ${defaultSlot.charAt(0).toLowerCase()}${defaultSlot.slice(1)} if you're still free!`,
    );
    setHelloSent(false);
    setErrorMessage(null);
    setIsSending(false);
  }, [target]);

  const hasPrivateVenue = target ? isDisallowedPrivateVenue(target.spot) : false;
  const safeSpotDisplay = hasPrivateVenue
    ? 'Choose a public café, park, or library'
    : target?.spot || '';
  const effectiveSlotLabel = target?.isFlexible
    ? proposedTime.trim() || 'Flexible time'
    : selectedSlotLabel || target?.time || 'Flexible time';

  const slotParts = useMemo(() => splitSlotLabel(effectiveSlotLabel), [effectiveSlotLabel]);
  const backdropUrl = useMemo(
    () => (target ? resolveBackdropImage(target.neighborhood, target.spot) : IMAGES.heroNairobiThirdplace),
    [target],
  );

  const noteLength = helloMessage.length;
  const isNearLimit = noteLength >= 440 && noteLength <= MAX_NOTE_LENGTH;
  const isOverLimit = noteLength > MAX_NOTE_LENGTH;

  const handleHelloSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || isSending || target.isOwnPost) return;
    if (hasPrivateVenue) {
      setErrorMessage(
        'For safety, meetups must take place at a public venue such as a café, park, or library — never a home address.',
      );
      return;
    }
    const check = validateMeetupRequestInput({
      personId: target.id,
      spot: target.spot,
      slotLabel: effectiveSlotLabel,
      note: helloMessage,
    });
    if (!check.valid) {
      setErrorMessage(check.error || 'Please write a short intro note.');
      return;
    }
    setErrorMessage(null);
    setIsSending(true);
    try {
      const ok = await onSendRequest({
        id: generateStableId('req'),
        personId: target.id,
        personName: target.name,
        personAvatarUrl: target.avatarUrl,
        neighborhood: target.neighborhood,
        spot: target.spot,
        slotLabel: effectiveSlotLabel,
        slotIso:
          selectedSlotIso ||
          target.nextTimeIso ||
          new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        note: helloMessage.trim(),
        createdAtIso: new Date().toISOString(),
        status: 'pending',
        recipientUserId: target.userId,
        direction: 'sent',
      });
      if (ok !== false) {
        setHelloSent(true);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not send your meetup request right now.',
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      titleId="hello-modal-title"
      id="hello-modal"
      maxWidthClass="max-w-[660px]"
      rawPanel
      backdropClassName="bg-[#162118]/38 backdrop-blur-[4px]"
    >
      {target && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-[#FCFBF7] border border-[#E5E2D7] shadow-[0_32px_70px_-24px_rgba(16,38,20,0.42)] flex flex-col"
        >
          {/* Header Banner with Kenyan Landmark Backdrop */}
          <div className="relative overflow-hidden border-b border-[#E7E3D8] px-5 pt-6 pb-5 sm:px-8 sm:pt-7 sm:pb-6">
            {/* Scenic Kenyan Landmark Photo on Right */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-[52%] overflow-hidden"
            >
              <img
                src={backdropUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center opacity-95 animate-photo-breathe"
              />
              {/* Soft fade from cream card into scenic sky */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#FCFBF7] via-[#FCFBF7]/72 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#FCFBF7]/65 via-transparent to-transparent" />
              {/* Organic sweeping sage ribbon along bottom edge of photo */}
              <svg
                viewBox="0 0 320 90"
                preserveAspectRatio="none"
                className="absolute bottom-0 left-0 w-full h-[54px]"
              >
                <path
                  d="M0 90 C65 86 112 24 192 8 L220 90 Z"
                  fill="#DDEBD2"
                  fillOpacity="0.88"
                />
              </svg>
            </div>

            {/* Close Button */}
            <button
              id="close-hello-modal"
              type="button"
              onClick={onClose}
              data-component-id="button-icon"
              data-component-type="button"
              data-component-variant="icon"
              aria-label="Close dialog"
              className="group absolute top-4 right-4 sm:top-5 sm:right-5 z-20 inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/95 border border-[#DFDDD4] text-[#223225] hover:bg-white shadow-[0_6px_16px_-6px_rgba(16,38,20,0.3)] transition-all duration-200 cursor-pointer"
            >
              <X
                className="w-4.5 h-4.5 transition-transform duration-200 group-hover:rotate-90"
                strokeWidth={2.3}
                aria-hidden="true"
              />
            </button>

            {/* Header Content */}
            <div className="relative z-10 flex items-start gap-4 sm:gap-5 pr-12">
              {/* Animated Speech Bubble Badge */}
              <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-full bg-[#D1E5C2] border border-[#BED7AC] inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85)]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 36 32"
                  className="w-7 h-7 sm:w-8 sm:h-8 text-[#10421D]"
                  fill="currentColor"
                >
                  <path d="M5 4 h26 a4 4 0 0 1 4 4 v13 a4 4 0 0 1 -4 4 H16 l-8 5.5 V25 H5 a4 4 0 0 1 -4 -4 V8 a4 4 0 0 1 4 -4 Z" />
                  <circle
                    cx="11.5"
                    cy="14.5"
                    r="1.9"
                    fill="#D1E5C2"
                    className="animate-dot-wave"
                    style={{ animationDelay: '0s' }}
                  />
                  <circle
                    cx="18"
                    cy="14.5"
                    r="1.9"
                    fill="#D1E5C2"
                    className="animate-dot-wave"
                    style={{ animationDelay: '0.2s' }}
                  />
                  <circle
                    cx="24.5"
                    cy="14.5"
                    r="1.9"
                    fill="#D1E5C2"
                    className="animate-dot-wave"
                    style={{ animationDelay: '0.4s' }}
                  />
                </svg>
              </div>

              <div className="min-w-0 flex flex-col gap-1">
                <h2
                  id="hello-modal-title"
                  className="font-headline text-[26px] sm:text-[32px] leading-[1.12] font-semibold tracking-[-0.02em] text-[#092E14] text-balance"
                  data-design-text-token="headline-md"
                >
                  Say hello to <span id="hello-target-name">{target.name}</span>
                </h2>
                <p className="font-body text-[15px] sm:text-[16px] text-[#28352B] leading-snug">
                  {safeSpotDisplay}
                </p>
                <p
                  id="hello-target-meta"
                  className="mt-1 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 font-body text-[14px] text-[#2B372E]"
                  data-design-text-token="mono-sm"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#236B2F] shrink-0" strokeWidth={2.2} aria-hidden="true" />
                    <span>{slotParts.primary}</span>
                  </span>
                  {slotParts.secondary && (
                    <>
                      <span aria-hidden="true" className="text-[#7E8C80]">•</span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#236B2F] shrink-0" strokeWidth={2.1} aria-hidden="true" />
                        <span className="tabular-nums">{slotParts.secondary}</span>
                      </span>
                    </>
                  )}
                  {target.timezone && (
                    <span className="text-[#59685C] text-[13px]">({target.timezone})</span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Composer Body */}
          <div className="relative px-5 pt-5 pb-6 sm:px-8 sm:pt-6 sm:pb-7">
            {/* Soft Sage Wave & Botanical Leaves in Bottom-Left Corner */}
            <svg
              aria-hidden="true"
              viewBox="0 0 360 110"
              className="pointer-events-none absolute left-0 bottom-0 w-[260px] sm:w-[320px] h-[96px] z-0"
              preserveAspectRatio="xMinYMax slice"
            >
              <path
                d="M0 10 C86 22 142 74 340 110 L0 110 Z"
                fill="#E3F0D8"
                fillOpacity="0.88"
              />
              <path
                d="M0 44 C72 56 128 84 218 110 L0 110 Z"
                fill="#CBE3B8"
                fillOpacity="0.72"
              />
              {/* Botanical Leaves */}
              <g className="animate-leaf-sway-gentle" style={{ transformOrigin: '24px 104px' }}>
                <path
                  d="M28 108 C22 72 42 44 74 34 C68 68 54 94 28 108 Z"
                  fill="#4B8534"
                />
                <path
                  d="M30 106 C46 78 60 56 72 38"
                  stroke="#74AF55"
                  strokeWidth="1.6"
                  fill="none"
                  opacity="0.75"
                />
                <path
                  d="M16 108 C-2 82 2 52 16 32 C28 56 30 84 16 108 Z"
                  fill="#66A149"
                />
                <path
                  d="M42 108 C54 84 82 68 112 64 C94 88 70 104 42 108 Z"
                  fill="#3A6E28"
                />
                <path
                  d="M52 108 C72 94 98 86 124 88 C102 102 78 109 52 108 Z"
                  fill="#78AF58"
                  opacity="0.9"
                />
              </g>
            </svg>

            {target.isOwnPost ? (
              <div className="relative z-10 flex flex-col gap-5">
                <p className="rounded-2xl bg-[#F4F1E8] border border-[#E2DCCB] p-4 font-body text-[15px] text-[#354437]">
                  This is your own neighbor card. Manage incoming meetup requests in My activity.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[46px] px-7 py-2.5 rounded-full bg-[#FBF1E3] text-[#113119] border border-[#E2D2BC] font-label text-[15px] font-semibold hover:bg-[#F5E6D1] transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form
                id="hello-form"
                onSubmit={handleHelloSubmit}
                className="relative z-10 flex flex-col gap-4"
              >
                {target.isFlexible ? (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[14px] font-semibold text-[#11361A]">
                      Suggest a day or time (optional)
                    </span>
                    <input
                      id="hello-proposed-time"
                      type="text"
                      disabled={helloSent}
                      value={proposedTime}
                      onChange={(e) => setProposedTime(e.target.value)}
                      placeholder="e.g. Sat morning around 10:30 AM"
                      className="w-full px-4 py-2.5 rounded-2xl bg-white text-[#17281B] border border-[#C6D5BF] focus:border-[#1B4D26] focus:ring-2 focus:ring-[#1B4D26]/15 focus:outline-none font-body text-[15px] disabled:opacity-70 transition-all"
                    />
                  </label>
                ) : target.openTimes && target.openTimes.length > 1 ? (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[14px] font-semibold text-[#11361A]">
                      Pick an open window
                    </span>
                    <select
                      id="hello-slot-select"
                      disabled={helloSent}
                      value={selectedSlotLabel}
                      onChange={(e) => {
                        const nextLabel = e.target.value;
                        setSelectedSlotLabel(nextLabel);
                        const matched = target.openTimes?.find((s) => s.slot === nextLabel);
                        if (matched?.iso) setSelectedSlotIso(matched.iso);
                      }}
                      className="w-full px-4 py-2.5 rounded-2xl bg-white text-[#17281B] border border-[#C6D5BF] focus:border-[#1B4D26] focus:ring-2 focus:ring-[#1B4D26]/15 focus:outline-none font-body text-[15px] disabled:opacity-70 transition-all"
                    >
                      {target.openTimes.map((item) => (
                        <option key={item.iso || item.slot} value={item.slot}>
                          {item.slot} ({item.duration})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="hello-message"
                    className="inline-flex items-center gap-2 font-label text-[16px] font-bold text-[#0F3118]"
                    data-design-text-token="label-md"
                  >
                    <PencilLine className="w-4.5 h-4.5 text-[#1B4D26]" strokeWidth={2.2} aria-hidden="true" />
                    <span>Your intro note</span>
                  </label>

                  {/* Textarea with playful animated green sparks on upper-left */}
                  <div className="relative">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 32"
                      className={`pointer-events-none hidden sm:block absolute -left-5 top-1.5 w-5 h-7 text-[#256D2F] transition-opacity duration-200 ${
                        isFocused || helloSent ? 'opacity-100 animate-spark-pop' : 'opacity-80 animate-spark-pop'
                      }`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    >
                      <path d="M16 4 L22 10" />
                      <path d="M8 15 L19 17" />
                      <path d="M12 27 L20 23" />
                    </svg>

                    <div
                      className={`rounded-[18px] bg-white border transition-all duration-200 overflow-hidden ${
                        isFocused
                          ? 'border-[#1E5C2C] ring-3 ring-[#DDEBD4]'
                          : 'border-[#C6D5BF] hover:border-[#9DBB93]'
                      }`}
                    >
                      <textarea
                        id="hello-message"
                        rows={3}
                        required
                        maxLength={MAX_NOTE_LENGTH}
                        disabled={helloSent}
                        value={helloMessage}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                        onChange={(e) => setHelloMessage(e.target.value)}
                        className="w-full px-4 pt-3.5 pb-1 sm:px-5 sm:pt-4 bg-transparent text-[#18271B] font-body text-[15.5px] sm:text-[16px] leading-[1.5] resize-none focus:outline-none disabled:opacity-75"
                      />
                      <div className="flex items-center justify-end px-4 pb-2.5">
                        <span
                          className={`font-mono text-[12px] tabular-nums transition-colors ${
                            isOverLimit
                              ? 'text-[#BA1A1A] font-semibold'
                              : isNearLimit
                                ? 'text-[#9A630E] font-semibold'
                                : 'text-[#5A675B]'
                          }`}
                        >
                          {noteLength}/{MAX_NOTE_LENGTH}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl bg-light-error-container/50 border border-light-error/30 px-3.5 py-2.5 font-body text-body-sm text-light-error"
                  >
                    {errorMessage}
                  </p>
                )}

                <AnimatePresence>
                  {helloSent && (
                    <motion.div
                      id="hello-sent-banner"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="rounded-2xl bg-[#E8F4E1] border border-[#BBD7AE] px-4 py-3 text-[#14431F] font-body text-[14.5px] flex items-start gap-2.5 shadow-xs"
                      data-design-text-token="body-md"
                    >
                      <CheckCircle2 className="w-5 h-5 text-[#1F6A2E] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Your note was sent. You will see their contact details once they accept.
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Action Row */}
                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
                  <button
                    id="cancel-hello-modal"
                    type="button"
                    onClick={onClose}
                    data-component-id="button-secondary"
                    data-component-type="button"
                    data-component-variant="secondary"
                    className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center px-8 py-2.5 rounded-full bg-[#FCF3E7] text-[#113119] border border-[#E5D4BF] hover:bg-[#F5E6D1] transition-all duration-200 cursor-pointer shadow-xs"
                  >
                    <span
                      className="font-label text-[15px] font-semibold"
                      data-design-text-token="label-lg"
                    >
                      Close
                    </span>
                  </button>

                  {!helloSent && (
                    <div className="relative w-full sm:w-auto">
                      <button
                        id="send-hello-btn"
                        type="submit"
                        disabled={isSending || isOverLimit}
                        data-component-id="button-primary"
                        data-component-type="button"
                        data-component-variant="primary"
                        className="group w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 px-7 py-2.5 rounded-full bg-gradient-to-b from-[#1A5226] to-[#0D3416] text-white ring-4 ring-[#DCEBD2] shadow-[0_12px_26px_-10px_rgba(13,52,22,0.58)] hover:-translate-y-0.5 hover:from-[#20622E] hover:to-[#11421C] disabled:opacity-60 disabled:hover:translate-y-0 transition-all duration-200 cursor-pointer whitespace-nowrap"
                      >
                        {isSending ? (
                          <Loader2 className="w-4.5 h-4.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send
                            className="w-4.5 h-4.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            strokeWidth={2.1}
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className="font-label text-[15px] font-semibold"
                          data-design-text-token="label-lg"
                        >
                          {isSending ? 'Sending...' : 'Send meetup note'}
                        </span>
                      </button>

                      {/* Playful spark burst at top-right of Send button */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 28 32"
                        className="pointer-events-none hidden sm:block absolute -right-6 -top-2 w-5 h-7 text-[#1B5827] animate-spark-pop"
                        style={{ animationDelay: '0.6s' }}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      >
                        <path d="M8 10 L13 3" />
                        <path d="M12 18 L22 13" />
                        <path d="M14 26 L22 25" />
                      </svg>
                    </div>
                  )}
                </div>
              </form>
            )}
          </div>
        </motion.div>
      )}
    </Modal>
  );
};
