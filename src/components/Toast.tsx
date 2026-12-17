import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  variant?: 'success' | 'info' | 'error';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 right-4 left-4 sm:left-auto sm:w-full sm:max-w-sm z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.variant === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto rounded-lg text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3 border ${
            toast.variant === 'error'
              ? 'bg-[#3B1714] border-[#F49B92]/40'
              : 'bg-[#141A15] border-white/15'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#FFB4AB] shrink-0" aria-hidden="true" />
            ) : toast.variant === 'info' ? (
              <Info className="w-4 h-4 text-[#A3CE91] shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#A3CE91] shrink-0" aria-hidden="true" />
            )}
            <p className="font-body text-body-sm text-white text-pretty">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};
