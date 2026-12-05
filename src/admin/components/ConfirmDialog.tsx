import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../../components/Modal';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
}) => {
  const titleId = 'admin-confirm-dialog-title';

  return (
    <Modal isOpen={isOpen} onClose={busy ? () => {} : onClose} titleId={titleId} maxWidthClass="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-lg shrink-0 flex items-center justify-center ${
            tone === 'danger'
              ? 'bg-light-error-container text-light-on-error-container'
              : 'bg-light-surface-container text-light-primary'
          }`}
        >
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
          onClick={onConfirm}
          className={`min-h-[44px] px-4 py-2 rounded-md font-label text-label-lg cursor-pointer disabled:opacity-50 ${
            tone === 'danger'
              ? 'bg-light-error text-light-on-error hover:opacity-95'
              : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
          }`}
        >
          {busy ? 'Working...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
};
