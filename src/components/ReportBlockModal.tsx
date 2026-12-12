import React, { useState } from 'react';
import { Flag, ShieldBan, X } from 'lucide-react';
import { validateSafetyReportInput } from '../lib/validation';
import { Modal } from './Modal';

interface ReportBlockModalProps {
  mode: 'report' | 'block';
  personName: string;
  onClose: () => void;
  onSubmitReport: (reason: string, note: string, alsoBlock: boolean) => void;
  onConfirmBlock: (reason: string) => void;
}

const REPORT_REASONS = [
  'Fake or spam profile',
  'Inappropriate or disrespectful message',
  'Safety concern at a meetup',
  'Misleading availability or location',
  'Other concern',
];

export const ReportBlockModal: React.FC<ReportBlockModalProps> = ({
  mode,
  personName,
  onClose,
  onSubmitReport,
  onConfirmBlock,
}) => {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [note, setNote] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(mode === 'block');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSafetyReportInput({ reason, note });
    if (!check.valid) return;
    if (mode === 'block') {
      onConfirmBlock(reason);
    } else {
      onSubmitReport(reason, note.trim(), alsoBlock);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      titleId="safety-modal-title"
      maxWidthClass="max-w-md"
      panelClassName="gap-4"
    >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {mode === 'block' ? (
              <ShieldBan className="w-5 h-5 text-light-error shrink-0" aria-hidden="true" />
            ) : (
              <Flag className="w-5 h-5 text-light-error shrink-0" aria-hidden="true" />
            )}
            <h2 id="safety-modal-title" className="font-headline text-headline-md text-light-on-surface">
              {mode === 'block' ? `Block ${personName}?` : `Report ${personName}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close safety dialog"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-body-md text-light-on-surface-variant">
          {mode === 'block'
            ? `Blocking hides ${personName} and restricts contact + access in implemented flows. You can unblock them anytime.`
            : 'Tell us why this profile feels unsafe or misleading. Reports are sent for admin review.'}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="font-label text-label-md text-light-on-surface mb-1">
              Select a reason
            </legend>
            {REPORT_REASONS.map((option) => (
              <label
                key={option}
                className={`flex items-center gap-2.5 p-2.5 rounded-md border cursor-pointer transition-colors ${
                  reason === option
                    ? 'bg-light-surface-container-low border-light-primary text-light-on-surface'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
                }`}
              >
                <input
                  type="radio"
                  name="safety-reason"
                  value={option}
                  checked={reason === option}
                  onChange={() => setReason(option)}
                  className="accent-light-primary"
                />
                <span className="font-body text-body-md">{option}</span>
              </label>
            ))}
          </fieldset>

          {mode === 'report' && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Optional details
                </span>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Share any context that would help..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-outline border border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none font-body text-body-md"
                />
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="w-4 h-4 accent-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface">
                  Also hide {personName} from my directory
                </span>
              </label>
            </>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2 rounded-md bg-light-error text-light-on-error hover:opacity-90 font-label text-label-lg cursor-pointer"
            >
              {mode === 'block' ? 'Block profile' : 'Submit report'}
            </button>
          </div>
        </form>
    </Modal>
  );
};
