import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  errorMessage?: string | null;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  errorMessage = null,
}) => {
  const titleId = 'confirm-action-modal-title';

  return (
    <Modal
      isOpen={isOpen}
      onClose={busy ? () => {} : onClose}
      titleId={titleId}
      maxWidthClass="max-w-md"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center bg-light-error-container text-light-on-error-container">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="font-headline text-headline-sm text-light-on-surface">
            {title}
          </h2>
          <p className="mt-1.5 font-body text-body-md text-light-on-surface-variant text-pretty">
            {description}
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-md bg-light-error-container/50 border border-light-error/40 px-3 py-2.5 text-light-error font-body text-body-sm"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-lg cursor-pointer disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onConfirm()}
          className="min-h-[44px] px-4 py-2 rounded-md bg-light-error text-light-on-error hover:opacity-95 font-label text-label-lg cursor-pointer disabled:opacity-50"
        >
          {busy ? 'Removing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
};
