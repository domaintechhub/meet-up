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
      className={`mt-auto w-full shrink-0 border-t border-[#222B23] bg-[#141A15] text-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0 ${
        hideOnMobile ? 'hidden md:block' : ''
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-4 md:px-page-margin py-7 flex flex-col gap-6">
        <div className="flex flex-col gap-5 border-b border-white/10 pb-5">
          <div className="flex items-center justify-between gap-4">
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
          </div>

          <nav
            aria-label="Footer navigation"
            className="w-full grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5"
          >
            <Link to="/browse" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('nav.browsePeople')}</span>
            </Link>
            <Link to="/free-today" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('nav.freeToday')}</span>
            </Link>
            <Link to="/tables" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('nav.openTables')}</span>
            </Link>
            <Link to="/cities" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('nav.cities')}</span>
            </Link>
            <Link to="/post" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('nav.postDetailsShort')}</span>
            </Link>
            <Link to="/me" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('nav.myActivity')}</span>
            </Link>
            <Link to="/login" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('footer.signIn')}</span>
            </Link>
            <Link to="/privacy" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">Privacy</span>
            </Link>
            <Link to="/terms" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">Terms</span>
            </Link>
            <Link to="/safety" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">Safety</span>
            </Link>
            <Link to="/about" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">About</span>
            </Link>
            <Link to="/contact" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">Contact</span>
            </Link>
            <Link to="/sitemap" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">Sitemap</span>
            </Link>
            <Link to="/signup" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
              <span className="truncate">{t('footer.signUp')}</span>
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
