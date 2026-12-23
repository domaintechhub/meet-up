import React, { useRef } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  titleId: string;
  id?: string;
  maxWidthClass?: string;
  panelClassName?: string;
  backdropClassName?: string;
  rawPanel?: boolean;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  titleId,
  id,
  maxWidthClass = 'max-w-lg',
  panelClassName = '',
  backdropClassName = '',
  rawPanel = false,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(isOpen, panelRef, onClose);

  if (!isOpen) return null;

  return (
    <div
      id={id}
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-light-scrim/50 backdrop-blur-[2px] ${backdropClassName}`}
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
        ref={panelRef}
        tabIndex={-1}
        className={
          rawPanel
            ? `w-full ${maxWidthClass} max-h-[92dvh] overflow-y-auto flex flex-col focus:outline-none ${panelClassName}`
            : `bg-light-surface-container-lowest border border-light-outline-variant rounded-t-2xl sm:rounded-xl w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-xl flex flex-col focus:outline-none ${panelClassName}`
        }
      >
        {children}
      </div>
    </div>
  );
};
