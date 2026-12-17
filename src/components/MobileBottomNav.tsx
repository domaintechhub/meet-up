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
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';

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
  const { locale, dataSaver, toggleDataSaver } = usePreferences();
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);

  const pathname = location.pathname;

  useEffect(() => {
    setMenuOpen(false);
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
          <div className="md:hidden fixed inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 flex flex-col justify-end">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
              className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Mobile menu"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 24 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 mx-4 mb-2 rounded-3xl bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_-12px_40px_rgba(0,0,0,0.18)] p-4 flex flex-col gap-3.5 max-h-[75dvh] overflow-y-auto"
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
                  aria-pressed={dataSaver}
                  onClick={() => toggleDataSaver()}
                  className={`min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
                    dataSaver
                      ? 'border-light-primary bg-[#E4EFDC]'
                      : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      dataSaver
                        ? 'bg-[#16361D] text-white'
                        : 'bg-light-surface-container text-light-primary'
                    }`}
                  >
                    <WifiOff className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-title text-label-lg text-light-on-surface truncate">
                      {dataSaver ? t('footer.dataSaverOn') : t('footer.dataSaver')}
                    </span>
                    <span className="block font-body text-[12px] text-light-on-surface-variant truncate">
                      {dataSaver
                        ? locale === 'sw'
                          ? 'Imewashwa · bando chache'
                          : 'On · lighter pages'
                        : locale === 'sw'
                          ? 'Gusa kuokoa bando'
                          : 'Tap to save mobile data'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateFromMenu('/settings')}
                  className={`col-span-2 min-h-[56px] p-3 rounded-2xl border text-left flex items-center gap-3 cursor-pointer ${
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
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14 w-full max-w-[1280px] mx-auto px-2">
          {bottomTabs.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={item.active && item.id !== 'menu' ? 'page' : undefined}
                aria-expanded={item.id === 'menu' ? menuOpen : undefined}
                className={`relative min-w-0 w-full flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl px-1 my-0.5 transition-colors duration-state-change cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-light-primary ${
                  item.active
                    ? 'text-light-primary'
                    : item.id === 'bag' && item.badge > 0
                      ? 'text-[#BE185D]'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-light-primary"
                  />
                )}
                <span className="relative inline-flex shrink-0">
                  <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
                  {item.badge > 0 && (
                    <span className="pointer-events-none absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EC4899] text-white font-mono text-[12px] leading-[18px] text-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  {'hasDot' in item && item.hasDot && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-light-primary"
                    />
                  )}
                </span>
                <span className="font-label text-[12px] leading-[16px] tracking-tight whitespace-nowrap truncate max-w-full">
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
