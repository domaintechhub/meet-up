import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CalendarCheck,
  Clock,
  Coffee,
  Home,
  MapPin,
  Menu,
  PenLine,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileBottomNavProps {
  cartCount?: number;
  incomingPendingCount?: number;
  unreadMessagesCount?: number;
  isAdmin?: boolean;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onPostDetails: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  cartCount = 0,
  incomingPendingCount = 0,
  unreadMessagesCount = 0,
  isAdmin = false,
  onOpenCart,
  onOpenSearch,
  onPostDetails,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { locale } = usePreferences();
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  const pathname = location.pathname;
  const isDarkSurface = pathname === '/browse';

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateScroll = () => {
      setHasScrolled(window.scrollY > 12);
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const isHomeActive = pathname === '/' && !menuOpen;
  const isBrowseActive =
    (pathname.startsWith('/browse') ||
      pathname.startsWith('/people') ||
      pathname.startsWith('/activities')) &&
    !menuOpen;
  const isOpenTablesActive = pathname.startsWith('/tables') && !menuOpen;
  const isSecondaryRoute =
    pathname.startsWith('/post') ||
    pathname.startsWith('/me') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/free-today') ||
    pathname.startsWith('/cities');
  const isMenuActive = menuOpen || isSecondaryRoute;

  const navigateFromMenu = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  const bottomTabs = [
    {
      id: 'home',
      label: t('nav.home'),
      Icon: Home,
      active: isHomeActive,
      badge: 0,
      onClick: () => {
        setMenuOpen(false);
        navigate('/');
      },
    },
    {
      id: 'browse',
      label: t('nav.mobilePeople'),
      Icon: Users,
      active: isBrowseActive,
      badge: 0,
      onClick: () => {
        setMenuOpen(false);
        navigate('/browse');
      },
    },
    {
      id: 'tables',
      label: t('nav.mobileTables'),
      Icon: Coffee,
      active: isOpenTablesActive,
      badge: 0,
      onClick: () => {
        setMenuOpen(false);
        navigate('/tables');
      },
    },
    {
      id: 'bag',
      label: locale === 'sw' ? 'Mkoba' : 'Bag',
      Icon: ShoppingBag,
      active: false,
      badge: cartCount,
      onClick: () => {
        setMenuOpen(false);
        onOpenCart();
      },
    },
    {
      id: 'menu',
      label: locale === 'sw' ? 'Menyu' : 'Menu',
      Icon: menuOpen ? X : Menu,
      active: isMenuActive,
      badge: incomingPendingCount + unreadMessagesCount,
      hasDot: isSecondaryRoute && !menuOpen && incomingPendingCount + unreadMessagesCount === 0,
      onClick: () => setMenuOpen((prev) => !prev),
    },
  ];

  return (
    <>
      <AnimatePresence>
        {menuOpen && (
          <div className="md:hidden fixed inset-0 pb-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 flex flex-col justify-end">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Mobile menu"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 mx-auto w-[calc(100%-1.5rem)] max-w-[440px] rounded-3xl bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_18px_48px_rgba(0,0,0,0.28)] p-4 flex flex-col gap-3.5 max-h-[72dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    {locale === 'sw' ? 'Menyu ya ThirdPlace' : 'Explore & Actions'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {locale === 'sw'
                      ? 'Tafuta, chapisha kadi, au angalia shughuli zako'
                      : 'Search, post your card, or jump anywhere'}
                  </p>
                </div>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close mobile menu"
                  className="w-11 h-11 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSearch();
                  }}
                  className="min-h-[56px] p-3 rounded-2xl border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-left flex items-center gap-3 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-xl bg-light-primary/12 text-light-primary inline-flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg text-light-on-surface truncate">
                      {locale === 'sw' ? 'Tafuta' : 'Quick Search'}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      {locale === 'sw' ? 'Watu na meza' : 'People & places'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onPostDetails();
                  }}
                  className="min-h-[56px] p-3 rounded-2xl border border-[#16361D]/20 bg-[#16361D] text-white hover:bg-[#1E4727] text-left flex items-center gap-3 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-xl bg-white/15 text-white inline-flex items-center justify-center shrink-0">
                    <PenLine className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg truncate">
                      {t('nav.postCard')}
                    </span>
                    <span className="block font-body text-[12px] text-white/80 truncate">
                      {locale === 'sw' ? 'Shiriki muda wako' : 'Share free hours'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateFromMenu('/profile')}
                  className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                    pathname.startsWith('/profile')
                      ? 'border-light-primary bg-light-primary/10'
                      : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-light-surface-container text-light-primary inline-flex items-center justify-center shrink-0">
                    <UserRound className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg text-light-on-surface truncate">
                      {locale === 'sw' ? 'Wasifu wangu' : 'My profile'}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      {locale === 'sw' ? 'Hariri au futa wasifu' : 'Edit or delete profile'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateFromMenu('/me')}
                  className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                    pathname.startsWith('/me')
                      ? 'border-light-primary bg-light-primary/10'
                      : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-light-surface-container text-light-primary inline-flex items-center justify-center shrink-0">
                    <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-title text-label-lg text-light-on-surface truncate">
                        {t('nav.myActivity')}
                      </span>
                      {(incomingPendingCount + unreadMessagesCount) > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] leading-none tabular-nums shrink-0">
                          {incomingPendingCount + unreadMessagesCount}
                        </span>
                      )}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      {locale === 'sw' ? 'Maombi & zilizohifadhiwa' : 'Requests & saved'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateFromMenu('/free-today')}
                  className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                    pathname.startsWith('/free-today')
                      ? 'border-light-primary bg-light-primary/10'
                      : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-light-tertiary/12 text-light-tertiary inline-flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg text-light-on-surface truncate">
                      {t('browse.freeToday')}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      {locale === 'sw' ? 'Wanaopatikana leo' : 'Available right now'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateFromMenu('/cities')}
                  className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                    pathname.startsWith('/cities')
                      ? 'border-light-primary bg-light-primary/10'
                      : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-light-surface-container text-light-tertiary inline-flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg text-light-on-surface truncate">
                      {t('nav.cities')}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      Nairobi · Mombasa · Kisumu
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateFromMenu('/settings')}
                  className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                    pathname.startsWith('/settings')
                      ? 'border-light-primary bg-light-primary/10'
                      : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                  }`}
                >
                  <span className="w-9 h-9 rounded-xl bg-light-surface-container text-light-primary inline-flex items-center justify-center shrink-0">
                    <Settings className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg text-light-on-surface truncate">
                      {t('nav.settings')}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      {locale === 'sw' ? 'Muda wa utulivu & mitaa unayofuata' : 'Digest cadence, quiet hours & follows'}
                    </span>
                  </span>
                </button>
              </div>

              <PWAInstallButton variant="mobile-tile" onAfterAction={() => setMenuOpen(false)} />

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/admin')}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 font-label text-label-md text-light-primary">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Admin</span>
                  </span>
                  <span className="font-mono text-[12px] text-light-on-surface-variant">
                    Active
                  </span>
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <nav
        aria-label="Mobile navigation"
        data-scrolled={hasScrolled ? 'true' : 'false'}
        className={`md:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] mx-auto max-w-[440px] z-[45] rounded-full border p-1 [transform:translate3d(0,0,0)] transition-[background-color,backdrop-filter,border-color,box-shadow] duration-200 ${
          isDarkSurface
            ? hasScrolled
              ? 'bg-[#161817]/36 backdrop-blur-[4px] backdrop-saturate-150 border-white/22 shadow-[0_12px_32px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.24),inset_0_-1px_0_rgba(255,255,255,0.08)]'
              : 'bg-[#161817]/58 backdrop-blur-[10px] backdrop-saturate-150 border-white/22 shadow-[0_14px_38px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.24),inset_0_-1px_0_rgba(255,255,255,0.08)]'
            : hasScrolled
              ? 'bg-white/46 backdrop-blur-[3px] backdrop-saturate-150 border-white/75 shadow-[0_10px_28px_rgba(20,26,21,0.12),inset_0_1px_0_rgba(255,255,255,0.88),inset_0_-1px_0_rgba(20,26,21,0.08)]'
              : 'bg-white/68 backdrop-blur-[10px] backdrop-saturate-150 border-white/80 shadow-[0_12px_32px_rgba(20,26,21,0.14),inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1px_0_rgba(20,26,21,0.08)]'
        }`}
      >
        <div className="grid grid-cols-5 items-center h-[56px] w-full max-w-[1280px] mx-auto gap-0.5">
          {bottomTabs.map((item) => {
            const Icon = item.Icon;
            const isMenuItem = item.id === 'menu';
            return (
              <button
                key={item.id}
                type="button"
                data-no-glass="true"
                onClick={item.onClick}
                aria-current={item.active && !isMenuItem ? 'page' : undefined}
                aria-expanded={isMenuItem ? menuOpen : undefined}
                className={`relative min-w-0 w-full h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-full px-1 transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] active:opacity-80 ${
                  isDarkSurface
                    ? `focus-visible:outline-[#25D366] ${
                        item.active ? 'text-white' : 'text-white/90 hover:text-white'
                      }`
                    : `focus-visible:outline-light-primary ${
                        item.active
                          ? 'text-[#1B4D26]'
                          : 'text-[#172119]/85 hover:text-[#172119]'
                      }`
                }`}
              >
                {item.active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'mobile-nav-active-pill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className={`absolute inset-0 rounded-full ${
                      isDarkSurface
                        ? 'bg-black/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                        : 'bg-[#1B4D26]/12 border border-[#1B4D26]/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
                    }`}
                  />
                )}
                <span className="relative z-10 inline-flex items-center justify-center shrink-0">
                  {isMenuItem ? (
                    <span
                      className={`w-[22px] h-[22px] rounded-full inline-flex items-center justify-center border transition-colors ${
                        isDarkSurface
                          ? item.active
                            ? 'bg-[#256433] border-white/30 text-white'
                            : 'bg-[#1D3526]/90 border-white/25 text-white'
                          : item.active
                            ? 'bg-[#1B4D26] border-[#1B4D26] text-white'
                            : 'bg-[#172119]/10 border-[#172119]/20 text-[#172119]'
                      }`}
                    >
                      <Icon className="w-[13px] h-[13px]" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                  ) : (
                    <Icon
                      className={`w-[21px] h-[21px] transition-all ${
                        isDarkSurface
                          ? item.active
                            ? 'fill-white/25 text-white'
                            : 'text-white/90'
                          : item.active
                            ? 'fill-[#1B4D26]/18 text-[#1B4D26]'
                            : 'text-[#172119]/85'
                      }`}
                      strokeWidth={item.active ? 2.25 : 1.9}
                      aria-hidden="true"
                    />
                  )}
                  {item.badge > 0 && (
                    <span className="pointer-events-none absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#25D366] text-[#052E16] font-sans font-bold text-[11px] leading-[17px] text-center tabular-nums shadow-xs">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                  {'hasDot' in item && item.hasDot && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#25D366] ring-2 ${
                        isDarkSurface ? 'ring-[#161817]' : 'ring-white/85'
                      }`}
                    />
                  )}
                </span>
                <span
                  className={`relative z-10 font-label text-[11px] leading-[14px] tracking-tight whitespace-nowrap truncate max-w-full ${
                    isDarkSurface
                      ? item.active
                        ? 'font-semibold text-white'
                        : 'font-medium text-white/90'
                      : item.active
                        ? 'font-semibold text-[#1B4D26]'
                        : 'font-medium text-[#172119]/90'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
