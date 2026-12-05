import React, { useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface SlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const SlideOver: React.FC<SlideOverProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  widthClass = 'max-w-2xl',
  footer,
  children,
}) => {
  const titleId = useId();
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useFocusTrap(isOpen, drawerRef, onClose);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-light-scrim/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className={`w-full ${widthClass} h-full bg-light-surface-container-lowest border-l border-light-outline-variant shadow-2xl flex flex-col focus:outline-none ${
          prefersReducedMotion ? '' : 'transition-transform duration-surface-enter ease-surface-enter'
        }`}
      >
        <div className="px-5 py-4 border-b border-light-outline-variant bg-light-surface-container-low flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="font-headline text-headline-sm text-light-on-surface truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 font-mono text-mono-sm text-light-on-surface-variant truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="min-h-[44px] min-w-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
