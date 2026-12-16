import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Coffee, WifiOff } from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { isDemoMode } from '../lib/appMode';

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
      className={`border-t border-[#222B23] bg-[#141A15] text-white mt-10 pb-20 md:pb-0 ${
        hideOnMobile ? 'hidden md:block' : ''
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin py-7 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-5 border-b border-white/10 pb-5">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity shrink-0"
          >
            <Coffee className="w-6 h-6 text-[#D9824C] shrink-0" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-headline text-[21px] leading-[24px] tracking-tight text-white">
                ThirdPlace
              </span>
              <span className="font-body text-[12px] leading-[16px] text-white/65">
                {t('footer.motto')}
              </span>
            </div>
          </Link>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-1.5 sm:gap-x-2 gap-y-1.5"
          >
            <Link to="/browse" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('nav.browsePeople')}
            </Link>
            <Link to="/free-today" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('nav.freeToday')}
            </Link>
            <Link to="/tables" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('nav.openTables')}
            </Link>
            <Link to="/cities" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('nav.cities')}
            </Link>
            <Link to="/post" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('nav.postDetailsShort')}
            </Link>
            <Link to="/me" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('nav.myActivity')}
            </Link>
            <Link to="/login" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('footer.signIn')}
            </Link>
            <Link to="/privacy" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">Privacy</Link>
            <Link to="/terms" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">Terms</Link>
            <Link to="/safety" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">Safety</Link>
            <Link to="/about" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">About</Link>
            <Link to="/contact" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">Contact</Link>
            <Link to="/sitemap" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">Sitemap</Link>
            <Link to="/signup" className="min-h-[44px] px-3 py-2.5 inline-flex items-center font-label text-label-md text-white/85 hover:text-[#A3CE91] transition-colors whitespace-nowrap">
              {t('footer.signUp')}
            </Link>
          </nav>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-gutter-md text-center sm:text-left">
          <p className="font-body text-body-sm text-white/65" data-design-text-token="body-sm">
            {t('footer.tagline')}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <p className="font-mono text-mono-sm text-white/65" data-design-text-token="mono-sm">
              {t('footer.cities')}
            </p>

            <button
              type="button"
              aria-pressed={dataSaver}
              onClick={toggleDataSaver}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-label text-label-sm transition-colors cursor-pointer ${
                dataSaver
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white/10 text-white/90 border-white/20 hover:bg-white/15'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{dataSaver ? t('footer.dataSaverOn') : t('footer.dataSaver')}</span>
            </button>

            {isDemoMode && onResetDemoData && (
              <div className="flex items-center gap-2">
                {confirming ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onResetDemoData();
                        setConfirming(false);
                      }}
                      className="font-label text-label-sm text-[#A3CE91] underline underline-offset-4 cursor-pointer min-h-[44px] inline-flex items-center px-3"
                    >
                      {t('footer.confirmReset')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      className="font-label text-label-sm text-white/70 cursor-pointer min-h-[44px] inline-flex items-center px-3"
                    >
                      {t('footer.cancel')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    className="font-label text-label-sm text-white/70 hover:text-[#A3CE91] underline underline-offset-4 cursor-pointer min-h-[44px] inline-flex items-center px-2"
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
