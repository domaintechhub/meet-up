import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { generateStableId } from '../../lib/dataService';
import { validateMeetupRequestInput } from '../../lib/validation';
import { MeetupRequest } from '../../types';
import { Modal } from '../Modal';

export interface HelloTarget {
  id: string;
  name: string;
  avatarUrl?: string;
  neighborhood: string;
  spot: string;
  time: string;
  nextTimeIso: string;
}

interface SayHelloModalProps {
  target: HelloTarget | null;
  onClose: () => void;
  onSendRequest: (request: MeetupRequest) => void;
}

export const SayHelloModal: React.FC<SayHelloModalProps> = ({
  target,
  onClose,
  onSendRequest,
}) => {
  const [helloMessage, setHelloMessage] = useState('');
  const [helloSent, setHelloSent] = useState(false);

  useEffect(() => {
    if (target) {
      setHelloMessage(
        `Jambo ${target.name.split(' ')[0]}, I'd love to meet up around ${target.time} if you're still free!`,
      );
      setHelloSent(false);
    }
  }, [target]);

  const handleHelloSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    const check = validateMeetupRequestInput({
      personId: target.id,
      spot: target.spot,
      slotLabel: target.time,
      note: helloMessage,
    });
    if (!check.valid) return;
    onSendRequest({
      id: generateStableId('req'),
      personId: target.id,
      personName: target.name,
      personAvatarUrl: target.avatarUrl,
      neighborhood: target.neighborhood,
      spot: target.spot,
      slotLabel: target.time,
      slotIso: target.nextTimeIso || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      note: helloMessage.trim(),
      createdAtIso: new Date().toISOString(),
      status: 'pending',
    });
    setHelloSent(true);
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
                {target.spot} · {target.time}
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

          <form id="hello-form" onSubmit={handleHelloSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface" data-design-text-token="label-md">
                Your intro note
              </span>
              <textarea
                id="hello-message"
                rows={3}
                required
                value={helloMessage}
                onChange={(e) => setHelloMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
              />
            </label>

            {helloSent && (
              <div
                id="hello-sent-banner"
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-3 text-light-tertiary font-body text-body-md"
                data-design-text-token="body-md"
              >
                Your note was sent. They will reply with their contact details if they are free.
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
                  data-component-id="button-primary"
                  data-component-type="button"
                  data-component-variant="primary"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
                >
                  <span className="font-label text-label-lg" data-design-text-token="label-lg">
                    Send meetup note
                  </span>
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </Modal>
  );
};
