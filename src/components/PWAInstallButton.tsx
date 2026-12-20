import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'dropdown' | 'mobile-tile';
  onAfterAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'dropdown',
  onAfterAction,
}) => {
  const { locale } = usePreferences();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const label =
    locale === 'sw'
      ? isInstallable
        ? 'Sakinisha App'
        : 'Ongeza kwenye Skrini'
      : isInstallable
        ? 'Install App'
        : 'Add to Home Screen';

  const hint =
    locale === 'sw'
      ? 'Fungua haraka kama app'
      : 'Open straight from your home screen';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAfterAction?.();
      return;
    }
    setShowIOSGuide(true);
  };

  return (
    <>
      {variant === 'mobile-tile' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-light-primary/25 bg-light-surface-container text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-light-surface-container-high transition-colors"
        >
          <span className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
              {isInstallable ? (
                <Download className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block font-title text-label-lg text-light-on-surface truncate">
                {label}
              </span>
              <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                {hint}
              </span>
            </span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider text-light-primary shrink-0">
            App
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-3 min-w-0">
            {isInstallable ? (
              <Download className="w-4 h-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
            ) : (
              <Smartphone className="w-4 h-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
            )}
            <span className="font-title text-[13px] font-semibold truncate">{label}</span>
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#E4EFDC] font-mono text-[11px] font-semibold uppercase text-[#1B4D26] shrink-0">
            PWA
          </span>
        </button>
      )}

      {showIOSGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Third Place Coffee on iPhone or iPad"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <div className="w-full max-w-sm rounded-3xl bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-2xl flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/icons/icon-192.png"
                    alt="Third Place Coffee icon"
                    width={44}
                    height={44}
                    className="w-11 h-11 rounded-xl shrink-0"
                  />
                  <div>
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      Install Third Place Coffee
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Add to your iPhone or iPad home screen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="space-y-2.5 font-body text-body-md text-light-on-surface">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-mono-sm text-light-primary pt-0.5">01.</span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline" aria-hidden="true" /></strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-mono-sm text-light-primary pt-0.5">02.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then confirm <strong>Add</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  onAfterAction?.();
                }}
                className="min-h-[44px] w-full rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
