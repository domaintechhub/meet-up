import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Coffee } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { openConsentBanner } from '../lib/analyticsConsent';
import { isDemoMode } from '../lib/appMode';
import { AI_IMAGERY_DISCLOSURE } from '../lib/placeInfo';

interface FooterProps {
  hideOnMobile?: boolean;
  onResetDemoData?: () => void;
}

const CLICK_IDLE_MS = 3500;

export const Footer: React.FC<FooterProps> = ({ hideOnMobile = false, onResetDemoData }) => {
  const [confirming, setConfirming] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isClickActive, setIsClickActive] = useState(false);
  const [scrollShift, setScrollShift] = useState(0);
  const footerRef = useRef<HTMLElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const t = useT();
  const auth = useOptionalAuth();
  const navigate = useNavigate();
  const isSignedIn = Boolean(auth?.user);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const activateTemporaryReveal = useCallback(() => {
    setIsClickActive(true);
    clearIdleTimer();
    idleTimerRef.current = window.setTimeout(() => {
      setIsClickActive(false);
      idleTimerRef.current = null;
    }, CLICK_IDLE_MS);
  }, [clearIdleTimer]);

  useEffect(() => {
    return () => {
      clearIdleTimer();
    };
  }, [clearIdleTimer]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;
    const updateScrollParallax = () => {
      rafId = 0;
      const el = footerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rect.top < vh && rect.bottom > 0) {
        const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
        setScrollShift(Math.round((progress - 0.5) * 14 * 10) / 10);
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateScrollParallax);
    };

    updateScrollParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!isClickActive) return;
    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (footerRef.current && target && !footerRef.current.contains(target)) {
        clearIdleTimer();
        setIsClickActive(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
    };
  }, [isClickActive, clearIdleTimer]);

  const isJungleCleared = isHovered || isFocused || isClickActive;

  return (
    <footer
      ref={footerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') {
          setIsHovered(true);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') {
          setIsHovered(false);
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') {
          activateTemporaryReveal();
        }
      }}
      onTouchStart={() => activateTemporaryReveal()}
      onTouchMove={() => activateTemporaryReveal()}
      onPointerDown={() => activateTemporaryReveal()}
      onClick={() => activateTemporaryReveal()}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
      className={`relative z-10 overflow-hidden mt-auto w-full shrink-0 border-t border-[#222B23] bg-[#141A15] text-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0 ${
        hideOnMobile ? 'hidden md:block' : ''
      }`}
    >
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-page-margin py-7 flex flex-col gap-6">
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
                <span className="font-body text-[12px] leading-[16px] text-white/80">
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
            {isSignedIn ? (
              <Link to="/settings" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
                <span className="truncate">{t('nav.settings')}</span>
              </Link>
            ) : (
              <Link to="/login" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
                <span className="truncate">{t('footer.signIn')}</span>
              </Link>
            )}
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
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  void auth?.signOut().then(() => {
                    navigate('/');
                  });
                }}
                className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span className="truncate">Sign out</span>
              </button>
            ) : (
              <Link to="/signup" className="min-h-[44px] w-full px-2.5 py-2 rounded-lg inline-flex items-center justify-start sm:justify-center font-label text-label-md text-white/85 hover:text-[#A3CE91] hover:bg-white/5 transition-colors">
                <span className="truncate">{t('footer.signUp')}</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-gutter-md text-center sm:text-left">
          <div className="flex flex-col gap-1">
            <p className="font-body text-body-sm text-white/80" data-design-text-token="body-sm">
              {t('footer.tagline')}
            </p>
            <p
              data-testid="ai-imagery-disclosure"
              className="font-body text-[12px] leading-relaxed text-white/75 max-w-xl"
            >
              {AI_IMAGERY_DISCLOSURE}
            </p>
            <p className="font-body text-[12px] text-white/75 inline-flex flex-wrap items-center justify-center sm:justify-start gap-x-1">
              <span>Privacy Policy &amp; Terms updated 22 Dec 2026.</span>
              <button
                type="button"
                onClick={openConsentBanner}
                className="min-h-[44px] min-w-[44px] inline-flex items-center px-2 underline underline-offset-2 text-white/90 hover:text-[#A3CE91] cursor-pointer"
              >
                Cookie settings
              </button>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <p className="font-mono text-mono-sm text-white/80" data-design-text-token="mono-sm">
              {t('footer.cities')}
            </p>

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

      {/* Interactive Jungle Effect Overlay: clears on hover, click/tap, or focus and grows back when unused */}
      <div
        aria-hidden="true"
        data-testid="footer-jungle-overlay"
        data-jungle-active={isJungleCleared ? 'false' : 'true'}
        style={
          scrollShift !== 0 && !isJungleCleared
            ? { transform: `translate3d(0, ${scrollShift * 0.4}px, 0)` }
            : undefined
        }
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-opacity motion-reduce:duration-150 ${
          isJungleCleared
            ? 'opacity-0 scale-[1.03]'
            : 'opacity-100 scale-100'
        }`}
      >
        {/* Natural misty rainforest canopy backdrop */}
        <img
          src="/assets/aistudio/Misty_Jungle_Animal_Parade_6de817ac.png"
          alt=""
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className="animate-jungle-canopy absolute -top-[10%] -left-[2%] w-[104%] h-[132%] object-cover object-[center_45%] opacity-80 saturate-110 select-none"
        />

        {/* Deep rainforest shading & atmospheric mist blend */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1B0F]/88 via-[#112B19]/46 to-[#0D2113]/72" />
        <div className="animate-jungle-mist absolute inset-y-0 -inset-x-6 bg-[radial-gradient(ellipse_at_26%_35%,rgba(196,232,188,0.22),transparent_52%),radial-gradient(ellipse_at_72%_45%,rgba(222,244,195,0.18),transparent_48%)]" />

        {/* Diagonal golden-emerald sunbeams piercing the canopy */}
        <div
          className="animate-jungle-mist absolute -top-12 right-[6%] w-44 md:w-72 h-[155%] rotate-[26deg] bg-gradient-to-b from-[#E7F5B8]/25 via-[#CBE99A]/10 to-transparent blur-md"
          style={{ animationDelay: '-4.2s' }}
        />
        <div
          className="animate-jungle-mist absolute -top-14 right-[24%] w-28 md:w-44 h-[150%] rotate-[26deg] bg-gradient-to-b from-[#F4FBE0]/20 via-[#BCE38A]/8 to-transparent blur-md"
          style={{ animationDelay: '-7.5s' }}
        />

        {/* Wind-swaying hanging lianas & leafy vines along the top canopy */}
        <svg
          viewBox="0 0 1200 140"
          preserveAspectRatio="none"
          className="absolute top-0 left-0 w-full h-20 md:h-24 overflow-visible"
        >
          <g className="animate-jungle-vine" style={{ transformOrigin: '95px 0px' }}>
            <path d="M95,0 C98,34 86,62 94,96" stroke="#2D6A35" strokeWidth="2.5" fill="none" opacity="0.82" />
            <ellipse cx="86" cy="36" rx="5" ry="2.5" transform="rotate(-24 86 36)" fill="#4D9146" opacity="0.85" />
            <ellipse cx="101" cy="58" rx="5" ry="2.5" transform="rotate(20 101 58)" fill="#68AD54" opacity="0.8" />
            <ellipse cx="90" cy="82" rx="4.5" ry="2.2" transform="rotate(-18 90 82)" fill="#3B7A46" opacity="0.85" />
          </g>

          <g
            className="animate-jungle-vine"
            style={{ transformOrigin: '280px 0px', animationDelay: '-2.1s' }}
          >
            <path d="M280,0 C286,42 268,78 278,118" stroke="#23572B" strokeWidth="2.8" fill="none" opacity="0.78" />
            <ellipse cx="272" cy="40" rx="5.5" ry="2.6" transform="rotate(-28 272 40)" fill="#3D8242" opacity="0.82" />
            <ellipse cx="286" cy="68" rx="5" ry="2.4" transform="rotate(24 286 68)" fill="#5EA656" opacity="0.78" />
            <ellipse cx="271" cy="96" rx="5" ry="2.3" transform="rotate(-20 271 96)" fill="#7AC164" opacity="0.75" />
          </g>

          <g
            className="animate-jungle-vine"
            style={{ transformOrigin: '545px 0px', animationDelay: '-3.8s' }}
          >
            <path d="M545,0 C540,30 554,58 544,88" stroke="#36783C" strokeWidth="2.2" fill="none" opacity="0.74" />
            <ellipse cx="538" cy="34" rx="4.8" ry="2.2" transform="rotate(-24 538 34)" fill="#5E9E4C" opacity="0.8" />
            <ellipse cx="552" cy="62" rx="4.8" ry="2.2" transform="rotate(22 552 62)" fill="#80C464" opacity="0.74" />
          </g>

          <g
            className="animate-jungle-vine"
            style={{ transformOrigin: '870px 0px', animationDelay: '-1.3s' }}
          >
            <path d="M870,0 C876,38 860,72 872,110" stroke="#2A6331" strokeWidth="2.6" fill="none" opacity="0.8" />
            <ellipse cx="863" cy="38" rx="5.2" ry="2.5" transform="rotate(-26 863 38)" fill="#4B8E4A" opacity="0.82" />
            <ellipse cx="878" cy="66" rx="5" ry="2.4" transform="rotate(22 878 66)" fill="#6CB058" opacity="0.78" />
            <ellipse cx="866" cy="94" rx="4.5" ry="2.2" transform="rotate(-20 866 94)" fill="#428445" opacity="0.8" />
          </g>

          <g
            className="animate-jungle-vine"
            style={{ transformOrigin: '1085px 0px', animationDelay: '-4.7s' }}
          >
            <path d="M1085,0 C1078,44 1094,80 1082,124" stroke="#205228" strokeWidth="3" fill="none" opacity="0.82" />
            <ellipse cx="1076" cy="44" rx="5.5" ry="2.6" transform="rotate(-22 1076 44)" fill="#3F8245" opacity="0.84" />
            <ellipse cx="1092" cy="74" rx="5.5" ry="2.5" transform="rotate(26 1092 74)" fill="#69AD56" opacity="0.8" />
            <ellipse cx="1078" cy="104" rx="4.8" ry="2.3" transform="rotate(-18 1078 104)" fill="#88CC68" opacity="0.74" />
          </g>
        </svg>

        {/* Left wind-blown tropical banana & fern cluster */}
        <svg
          viewBox="0 0 260 220"
          className="absolute -left-8 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:-bottom-5 w-44 h-40 md:w-64 md:h-52 overflow-visible"
        >
          <g className="animate-jungle-leaf-alt" style={{ transformOrigin: '10px 215px', animationDelay: '-1.8s' }}>
            <path
              d="M8,220 C24,145 78,88 168,54 C132,102 96,154 62,220 Z"
              fill="#174420"
              opacity="0.9"
            />
            <path d="M26,205 C56,144 98,100 156,64" stroke="#3E8244" strokeWidth="2" fill="none" opacity="0.7" />
          </g>
          <g className="animate-jungle-leaf" style={{ transformOrigin: '16px 218px' }}>
            <path
              d="M12,218 C48,154 114,108 214,96 C158,128 106,166 54,220 Z"
              fill="#2B6D36"
              opacity="0.88"
            />
            <path d="M32,204 C76,154 134,118 202,101" stroke="#6BB054" strokeWidth="2" fill="none" opacity="0.75" />
          </g>
          <g className="animate-jungle-leaf" style={{ transformOrigin: '0px 185px', animationDelay: '-3.1s' }}>
            <path
              d="M-6,178 C38,118 96,86 164,82 C118,114 70,148 16,206 Z"
              fill="#468C45"
              opacity="0.82"
            />
            <path d="M8,172 C52,126 102,98 152,88" stroke="#85CA63" strokeWidth="1.6" fill="none" opacity="0.7" />
          </g>
        </svg>

        {/* Right wind-blown tropical fern & palm cluster */}
        <svg
          viewBox="0 0 260 220"
          className="absolute -right-8 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:-bottom-5 w-44 h-40 md:w-64 md:h-52 overflow-visible"
        >
          <g className="animate-jungle-leaf-alt" style={{ transformOrigin: '248px 215px', animationDelay: '-2.5s' }}>
            <path
              d="M252,220 C236,145 182,88 92,54 C128,102 164,154 198,220 Z"
              fill="#174420"
              opacity="0.9"
            />
            <path d="M234,205 C204,144 162,100 104,64" stroke="#3E8244" strokeWidth="2" fill="none" opacity="0.7" />
          </g>
          <g className="animate-jungle-leaf" style={{ transformOrigin: '244px 218px', animationDelay: '-0.9s' }}>
            <path
              d="M248,218 C212,154 146,108 46,96 C102,128 154,166 206,220 Z"
              fill="#2B6D36"
              opacity="0.88"
            />
            <path d="M228,204 C184,154 126,118 58,101" stroke="#6BB054" strokeWidth="2" fill="none" opacity="0.75" />
          </g>
          <g className="animate-jungle-leaf" style={{ transformOrigin: '260px 185px', animationDelay: '-4.0s' }}>
            <path
              d="M266,178 C222,118 164,86 96,82 C142,114 190,148 244,206 Z"
              fill="#468C45"
              opacity="0.82"
            />
            <path d="M252,172 C208,126 158,98 108,88" stroke="#85CA63" strokeWidth="1.6" fill="none" opacity="0.7" />
          </g>
        </svg>

        {/* Gentle drifting breeze leaves moving left-to-right */}
        <svg
          viewBox="0 0 18 10"
          className="animate-jungle-breeze-leaf absolute top-[26%] left-0 w-4 h-2.5 text-[#88CC68]"
          style={{ animationDelay: '-1.5s' }}
        >
          <path d="M1,6 Q9,0 17,4 Q9,10 1,6 Z" fill="currentColor" opacity="0.72" />
        </svg>
        <svg
          viewBox="0 0 18 10"
          className="animate-jungle-breeze-leaf absolute top-[54%] left-0 w-3.5 h-2 text-[#69AD56]"
          style={{ animationDelay: '-6.8s', animationDuration: '13.5s' }}
        >
          <path d="M1,6 Q9,0 17,4 Q9,10 1,6 Z" fill="currentColor" opacity="0.65" />
        </svg>

        {/* Bottom curved wind-swept rainforest grass & reed border */}
        <svg
          viewBox="0 0 1200 68"
          preserveAspectRatio="none"
          className="absolute bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 w-full h-11 md:h-14 overflow-visible"
        >
          <g className="animate-jungle-grass">
            <path
              d="M-20,68 L-20,44 Q12,18 32,46 Q58,14 78,48 Q104,16 126,46 Q154,14 176,48 Q208,16 232,46 Q266,14 292,48 Q326,18 352,46 Q384,14 410,48 Q444,16 470,46 Q504,14 532,48 Q566,16 592,46 Q628,14 654,48 Q690,16 716,46 Q752,14 780,48 Q814,18 842,46 Q876,14 904,48 Q938,16 966,46 Q1002,14 1030,48 Q1066,16 1094,46 Q1130,14 1158,48 Q1190,18 1220,44 L1220,68 Z"
              fill="#153E1D"
              opacity="0.92"
            />
          </g>
          <g className="animate-jungle-grass" style={{ animationDelay: '-2.2s', animationDuration: '5.4s' }}>
            <path
              d="M-20,68 L-20,52 Q18,26 42,54 Q76,22 104,54 Q140,26 168,54 Q206,24 234,54 Q272,26 300,54 Q338,22 368,54 Q404,26 434,54 Q472,24 502,54 Q540,26 570,54 Q608,22 638,54 Q676,26 706,54 Q744,24 774,54 Q812,26 842,54 Q880,22 910,54 Q948,26 978,54 Q1016,24 1046,54 Q1084,26 1114,54 Q1152,24 1184,54 Q1206,30 1220,48 L1220,68 Z"
              fill="#3A833F"
              opacity="0.68"
            />
          </g>
        </svg>
      </div>
    </footer>
  );
};
