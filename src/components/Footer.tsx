import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';

interface FooterProps {
  hideOnMobile?: boolean;
  onResetDemoData?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ hideOnMobile = false, onResetDemoData }) => {
  const [confirming, setConfirming] = useState(false);
  const { dataSaver, toggleDataSaver } = usePreferences();
  const t = useT();

  return (
    <footer
      className={`border-t border-light-outline-variant bg-light-surface-container-low mt-8 pb-20 md:pb-0 ${
        hideOnMobile ? 'hidden md:block' : ''
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin py-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 border-b border-light-outline-variant/60 pb-4">
          <Link to="/browse" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Browse people
          </Link>
          <Link to="/free-today" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Free today
          </Link>
          <Link to="/tables" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Open tables
          </Link>
          <Link to="/cities" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Cities
          </Link>
          <Link to="/post" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Post details
          </Link>
          <Link to="/me" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            My activity
          </Link>
          <Link to="/login" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Sign in
          </Link>
          <Link to="/signup" className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors">
            Sign up
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-gutter-md text-center sm:text-left">
          <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
            {t('footer.tagline')}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <p className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
              {t('footer.cities')}
            </p>

          <button
            type="button"
            aria-pressed={dataSaver}
            onClick={toggleDataSaver}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-label text-label-sm transition-colors cursor-pointer ${
              dataSaver
                ? 'bg-light-tertiary text-light-on-tertiary border-light-tertiary'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{dataSaver ? t('footer.dataSaverOn') : t('footer.dataSaver')}</span>
          </button>

          {onResetDemoData && (
            <div className="flex items-center gap-2">
              {confirming ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      setConfirming(false);
                    }}
                    className="font-label text-label-sm text-light-primary underline underline-offset-4 cursor-pointer min-h-[36px] px-2"
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="font-label text-label-sm text-light-on-surface-variant cursor-pointer min-h-[36px] px-2"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline underline-offset-4 cursor-pointer min-h-[36px] px-1"
                >
                  {t('footer.resetDemo')}
                </button>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </footer>
  );
};
