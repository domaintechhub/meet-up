import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import {
  AnalyticsConsentChoice,
  getAnalyticsConsent,
  loadGtmIfConsented,
  OPEN_CONSENT_BANNER_EVENT,
  setAnalyticsConsent,
} from '../lib/analyticsConsent';

export const ConsentBanner: React.FC = () => {
  const [choice, setChoice] = useState<AnalyticsConsentChoice>(() => getAnalyticsConsent());
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    // Only inject GTM if the visitor explicitly opted in during a prior session.
    if (choice === 'accepted') {
      loadGtmIfConsented();
    }
  }, [choice]);

  useEffect(() => {
    const handleOpen = () => setForceOpen(true);
    window.addEventListener(OPEN_CONSENT_BANNER_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_CONSENT_BANNER_EVENT, handleOpen);
  }, []);

  if (choice !== null && !forceOpen) return null;

  const handleSelect = (next: 'accepted' | 'rejected') => {
    setAnalyticsConsent(next);
    setChoice(next);
    setForceOpen(false);
  };

  return (
    <div
      role="region"
      aria-label="Analytics and cookie preferences"
      className="fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.875rem)] md:bottom-4 left-4 right-4 z-[44] md:z-[90] mx-auto max-w-[780px] max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] overflow-y-auto rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest/98 backdrop-blur shadow-[0_14px_38px_rgba(20,26,21,0.18)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 min-w-0">
        <ShieldCheck className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-title text-title-sm text-light-on-surface">
            Optional analytics cookies
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            We use essential storage only by default. Accept optional Google Analytics (Google LLC) cookies to help us understand page visits, or reject to stay essential-only. You can change your choice anytime in the footer or{' '}
            <Link to="/privacy" className="text-light-primary underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 sm:justify-end">
        <button
          type="button"
          onClick={() => handleSelect('rejected')}
          className="min-h-[44px] px-4 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-md transition-colors cursor-pointer whitespace-nowrap"
        >
          Reject optional
        </button>
        <button
          type="button"
          onClick={() => handleSelect('accepted')}
          className="min-h-[44px] px-4 py-2 rounded-md border border-light-primary bg-light-primary hover:bg-light-primary-container text-light-on-primary font-label text-label-md transition-colors cursor-pointer whitespace-nowrap"
        >
          Accept analytics
        </button>
      </div>
    </div>
  );
};
