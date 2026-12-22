import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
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

export const SayHelloModal: React.FC<SayHelloModalProps> = ({
  target,
  onClose,
  onSendRequest,
}) => {
  const [helloMessage, setHelloMessage] = useState('');
  const [selectedSlotLabel, setSelectedSlotLabel] = useState('');
  const [selectedSlotIso, setSelectedSlotIso] = useState('');
  const [proposedTime, setProposedTime] = useState('');
  const [helloSent, setHelloSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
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
        : `Jambo ${target.name.split(' ')[0]}, I'd love to meet up around ${defaultSlot} if you're still free!`,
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

  const handleHelloSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || isSending || target.isOwnPost) return;
    if (hasPrivateVenue) {
      setErrorMessage('For safety, meetups must take place at a public venue such as a café, park, or library — never a home address.');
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
      maxWidthClass="max-w-md"
      panelClassName="gap-gutter-md"
    >
      {target && (
        <>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="hello-modal-title" className="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">
                Say hello to <span id="hello-target-name">{target.name}</span>
              </h2>
              <p id="hello-target-meta" className="font-mono text-mono-sm text-light-tertiary mt-1" data-design-text-token="mono-sm">
                {safeSpotDisplay} · {effectiveSlotLabel}
                {target.timezone ? ` (${target.timezone})` : ''}
              </p>
            </div>
            <button
              id="close-hello-modal"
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

          {target.isOwnPost ? (
            <div className="flex flex-col gap-4">
              <p className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3.5 font-body text-body-md text-light-on-surface-variant">
                This is your own neighbor card. Manage incoming meetup requests in My activity.
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form id="hello-form" onSubmit={handleHelloSubmit} className="flex flex-col gap-gutter-md">
              {target.isFlexible ? (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Suggest a day or time (optional)
                  </span>
                  <input
                    id="hello-proposed-time"
                    type="text"
                    disabled={helloSent}
                    value={proposedTime}
                    onChange={(e) => setProposedTime(e.target.value)}
                    placeholder="e.g. Sat morning around 10:30 AM"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md disabled:opacity-70"
                  />
                </label>
              ) : target.openTimes && target.openTimes.length > 1 ? (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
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
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md disabled:opacity-70"
                  >
                    {target.openTimes.map((item) => (
                      <option key={item.iso || item.slot} value={item.slot}>
                        {item.slot} ({item.duration})
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                  Your intro note
                </span>
                <textarea
                  id="hello-message"
                  rows={3}
                  required
                  disabled={helloSent}
                  value={helloMessage}
                  onChange={(e) => setHelloMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md disabled:opacity-70"
                />
              </label>

              {errorMessage && (
                <p role="alert" className="rounded-md bg-light-error-container/40 border border-light-error/30 p-3 font-body text-body-sm text-light-error">
                  {errorMessage}
                </p>
              )}

              {helloSent && (
                <div
                  id="hello-sent-banner"
                  className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3 text-light-tertiary font-body text-body-md"
                  data-design-text-token="body-md"
                >
                  Your note was sent. You will see their contact details once they accept.
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-gutter-sm">
                <button
                  id="cancel-hello-modal"
                  type="button"
                  onClick={onClose}
                  data-component-id="button-secondary"
                  data-component-type="button"
                  data-component-variant="secondary"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Close
                  </span>
                </button>
                {!helloSent && (
                  <button
                    id="send-hello-btn"
                    type="submit"
                    disabled={isSending}
                    data-component-id="button-primary"
                    data-component-type="button"
                    data-component-variant="primary"
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
                  >
                    <span className="font-label text-label-lg" data-design-text-token="label-lg">
                      {isSending ? 'Sending...' : 'Send meetup note'}
                    </span>
                  </button>
                )}
              </div>
            </form>
          )}
        </>
      )}
    </Modal>
  );
};
