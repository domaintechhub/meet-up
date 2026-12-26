import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CalendarCheck,
  ChevronRight,
  Clock,
  Coffee,
  FileText,
  Home,
  Info,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Map,
  MapPin,
  Menu,
  MessageCircle,
  PenLine,
  Search,
  Settings,
  ShieldCheck,
  UserCircle,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileBottomNavProps {
  cartCount?: number;
  incomingPendingCount?: number;
  unreadMessagesCount?: number;
  isAdmin?: boolean;
  profilePath?: string;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onPostDetails: () => void;
}

interface AccountRowItem {
  id: string;
  label: string;
  subtitle?: string;
  subtitleTone?: 'green' | 'muted';
  badge?: number;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  active?: boolean;
  onClick: () => void;
}

const AccountRow: React.FC<AccountRowItem> = ({
  label,
  subtitle,
  subtitleTone = 'muted',
  badge = 0,
  Icon,
  active = false,
  onClick,
}) => (
  <button
    type="button"
    data-no-glass="true"
    onClick={onClick}
    className={`w-full min-h-[60px] py-3 flex items-center gap-3.5 text-left transition-colors active:bg-[#F5F6F8] cursor-pointer ${
      active ? 'text-[#15803D]' : 'text-[#111827]'
    }`}
  >
    <span className="w-7 h-7 inline-flex items-center justify-center shrink-0">
      <Icon
        className={`w-[21px] h-[21px] ${active ? 'text-[#16A34A]' : 'text-[#374151]'}`}
        strokeWidth={1.75}
        aria-hidden={true}
      />
    </span>

    <span className="min-w-0 flex-1">
      <span className="block font-sans text-[16px] leading-[22px] font-medium truncate">
        {label}
      </span>
      {subtitle && (
        <span
          className={`block font-sans text-[13px] leading-[18px] truncate ${
            subtitleTone === 'green' ? 'text-[#168A45] font-medium' : 'text-[#6B7280]'
          }`}
        >
          {subtitle}
        </span>
      )}
    </span>

    {badge > 0 && (
      <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#16A34A] text-white text-[11px] font-semibold leading-[20px] text-center tabular-nums shrink-0">
        {badge > 99 ? '99+' : badge}
      </span>
    )}

    <ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF] shrink-0" aria-hidden="true" />
  </button>
);

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  incomingPendingCount = 0,
  unreadMessagesCount = 0,
  isAdmin = false,
  profilePath = '/post',
  onOpenSearch,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { locale } = usePreferences();
  const t = useT();
  const auth = useOptionalAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  const pathname = location.pathname;
  const isDarkSurface = pathname === '/browse' && !menuOpen;

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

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
  const isMessagesActive =
    (pathname.startsWith('/me') || pathname.startsWith('/messages')) && !menuOpen;
  const isSecondaryRoute =
    pathname.startsWith('/post') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/free-today') ||
    pathname.startsWith('/cities') ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/safety') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/contact') ||
    pathname.startsWith('/sitemap');
  const isMenuActive = menuOpen || isSecondaryRoute;

  const navigateFromMenu = (path: string) => {
    setMenuOpen(false);
    if (path === '/browse' && !pathname.startsWith('/browse')) {
      navigate(path, { state: { from: `${pathname}${location.search}` } });
      return;
    }
    navigate(path);
  };

  const user = auth?.user ?? null;
  const displayName =
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    user?.email?.split('@')[0] ||
    (locale === 'sw' ? 'Mgeni wa ThirdPlace' : 'ThirdPlace Guest');
  const identitySubtitle = user?.email
    ? user.email
    : locale === 'sw'
      ? 'Ingia kuunganisha na majirani'
      : 'Sign in to connect with neighbors';

  const hasOwnCard = profilePath.startsWith('/people/');

  const primaryAccountRows: AccountRowItem[] = [
    {
      id: 'profile',
      label: locale === 'sw' ? 'Wasifu' : 'Profile',
      subtitle: !user
        ? locale === 'sw'
          ? 'Ingia kwenye akaunti yako'
          : 'Sign in to save your card'
        : hasOwnCard
          ? locale === 'sw'
            ? 'Tazama kadi yako'
            : 'View your neighbor card'
          : locale === 'sw'
            ? 'Chapisha kadi yako'
            : 'Finish setting up your card',
      subtitleTone: !user || !hasOwnCard ? 'green' : 'muted',
      Icon: UserCircle,
      active: pathname === profilePath,
      onClick: () => navigateFromMenu(user ? profilePath : '/login'),
    },
    {
      id: 'search',
      label: locale === 'sw' ? 'Tafuta' : 'Quick Search',
      subtitle: locale === 'sw' ? 'Watu, mitaa na meza' : 'People, areas & spots',
      Icon: Search,
      onClick: () => {
        setMenuOpen(false);
        onOpenSearch();
      },
    },
    {
      id: 'activity',
      label: t('nav.myActivity'),
      badge: incomingPendingCount + unreadMessagesCount,
      Icon: CalendarCheck,
      active: pathname.startsWith('/me'),
      onClick: () => navigateFromMenu('/me'),
    },
    {
      id: 'safety',
      label: 'Safety',
      Icon: ShieldCheck,
      active: pathname.startsWith('/safety'),
      onClick: () => navigateFromMenu('/safety'),
    },
    {
      id: 'settings',
      label: t('nav.settings'),
      Icon: Settings,
      active: pathname.startsWith('/settings'),
      onClick: () => navigateFromMenu('/settings'),
    },
  ];

  if (isAdmin) {
    primaryAccountRows.push({
      id: 'admin',
      label: 'Admin',
      subtitle: 'Active',
      subtitleTone: 'green',
      Icon: ShieldCheck,
      active: pathname.startsWith('/admin'),
      onClick: () => navigateFromMenu('/admin'),
    });
  }

  const exploreRows: AccountRowItem[] = [
    {
      id: 'browse',
      label: t('nav.browsePeople'),
      subtitle: 'Neighbors free for coffee, chai & walks',
      Icon: Users,
      active: pathname.startsWith('/browse'),
      onClick: () => navigateFromMenu('/browse'),
    },
    {
      id: 'free-today',
      label: t('nav.freeToday'),
      subtitle: 'See who is available right now',
      Icon: Clock,
      active: pathname.startsWith('/free-today'),
      onClick: () => navigateFromMenu('/free-today'),
    },
    {
      id: 'tables',
      label: t('nav.openTables'),
      subtitle: 'Hosted public cafe & park meetups',
      Icon: Coffee,
      active: pathname.startsWith('/tables'),
      onClick: () => navigateFromMenu('/tables'),
    },
    {
      id: 'cities',
      label: t('nav.cities'),
      subtitle: 'Nairobi · Mombasa · Kisumu & 30 chapters',
      Icon: MapPin,
      active: pathname.startsWith('/cities'),
      onClick: () => navigateFromMenu('/cities'),
    },
    {
      id: 'post',
      label: t('nav.postDetailsShort'),
      subtitle: 'Share when you are free to meet',
      Icon: PenLine,
      active: pathname.startsWith('/post'),
      onClick: () => navigateFromMenu('/post'),
    },
  ];

  const morePagesRows: AccountRowItem[] = [
    {
      id: 'about',
      label: 'About',
      subtitle: 'Our mission & how ThirdPlace works',
      Icon: Info,
      active: pathname.startsWith('/about'),
      onClick: () => navigateFromMenu('/about'),
    },
    {
      id: 'contact',
      label: 'Contact',
      subtitle: 'Reach the ThirdPlace Kenya team',
      Icon: Mail,
      active: pathname.startsWith('/contact'),
      onClick: () => navigateFromMenu('/contact'),
    },
    {
      id: 'sitemap',
      label: 'Sitemap',
      subtitle: 'Every public page & chapter directory',
      Icon: Map,
      active: pathname.startsWith('/sitemap'),
      onClick: () => navigateFromMenu('/sitemap'),
    },
    {
      id: 'privacy',
      label: 'Privacy',
      subtitle: 'How your data is handled & protected',
      Icon: Lock,
      active: pathname.startsWith('/privacy'),
      onClick: () => navigateFromMenu('/privacy'),
    },
    {
      id: 'terms',
      label: 'Terms',
      subtitle: 'Community terms of service',
      Icon: FileText,
      active: pathname.startsWith('/terms'),
      onClick: () => navigateFromMenu('/terms'),
    },
    ...(user
      ? [
          {
            id: 'signout',
            label: locale === 'sw' ? 'Toka' : 'Sign out',
            subtitle: user.email || 'Sign out of this device',
            Icon: LogOut,
            onClick: () => {
              setMenuOpen(false);
              void auth?.signOut().then(() => {
                navigate('/');
              });
            },
          },
        ]
      : [
          {
            id: 'signin',
            label: t('footer.signIn'),
            subtitle: 'Access your account & saved chats',
            Icon: LogIn,
            active: pathname.startsWith('/login') || pathname.startsWith('/signin'),
            onClick: () => navigateFromMenu('/login'),
          },
          {
            id: 'signup',
            label: t('footer.signUp'),
            subtitle: 'Create a free ThirdPlace account',
            Icon: UserPlus,
            active: pathname.startsWith('/signup'),
            onClick: () => navigateFromMenu('/signup'),
          },
        ]),
  ];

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
        if (!pathname.startsWith('/browse')) {
          navigate('/browse', { state: { from: `${pathname}${location.search}` } });
        } else {
          navigate('/browse');
        }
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
      id: 'messages',
      label: locale === 'sw' ? 'Ujumbe' : 'Messages',
      Icon: MessageCircle,
      active: isMessagesActive,
      badge: unreadMessagesCount,
      onClick: () => {
        setMenuOpen(false);
        navigate('/me');
      },
    },
    {
      id: 'menu',
      label: locale === 'sw' ? 'Menyu' : 'Menu',
      Icon: menuOpen ? X : Menu,
      active: isMenuActive,
      badge: incomingPendingCount,
      hasDot: isSecondaryRoute && !menuOpen && incomingPendingCount === 0,
      onClick: () => setMenuOpen((prev) => !prev),
    },
  ];

  return (
    <>
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Account and menu"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden fixed inset-0 z-40 bg-[#F2F4F6] overflow-y-auto overscroll-contain pb-[calc(6.25rem+env(safe-area-inset-bottom))]"
          >
            {/* Top White Account Card */}
            <div className="bg-white rounded-b-[28px] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
              <div className="flex items-center justify-between gap-3 pt-2">
                <h2 className="font-sans text-[32px] leading-[38px] font-bold tracking-[-0.03em] text-[#111827]">
                  {locale === 'sw' ? 'Akaunti' : 'Account'}
                </h2>
                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close mobile menu"
                  className="w-10 h-10 rounded-full bg-[#F2F3F5] text-[#111827] inline-flex items-center justify-center active:bg-[#E5E7EB] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Profile Identity Row */}
              <div className="mt-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-sans text-[22px] leading-[28px] font-bold tracking-[-0.02em] text-[#111827] truncate">
                    {displayName}
                  </p>
                  <p className="font-sans text-[14px] leading-[20px] text-[#6B7280] truncate mt-0.5">
                    {identitySubtitle}
                  </p>
                </div>

                <button
                  type="button"
                  data-no-glass="true"
                  onClick={() => navigateFromMenu(user ? profilePath : '/login')}
                  aria-label={user ? 'Open profile' : 'Sign in'}
                  className="w-[54px] h-[54px] rounded-full bg-[#F2F3F5] text-[#111827] inline-flex items-center justify-center shrink-0 active:bg-[#E5E7EB] cursor-pointer"
                >
                  <UserCircle className="w-7 h-7 text-[#1F2937]" strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>

              {/* Highlighted Action Callout */}
              <button
                type="button"
                data-no-glass="true"
                onClick={() =>
                  navigateFromMenu(!user ? '/login' : !hasOwnCard ? '/post' : '/safety')
                }
                className="mt-5 w-full rounded-2xl bg-[#E8F5EC] active:bg-[#DCFCE7] px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <span className="w-11 h-11 rounded-full bg-[#168A45] text-white inline-flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-sans text-[16px] leading-[21px] font-semibold text-[#111827] truncate">
                    {!user
                      ? 'Welcome to ThirdPlace Kenya'
                      : !hasOwnCard
                        ? 'Finish setting up your profile'
                        : 'Meet safely at public spots'}
                  </span>
                  <span className="block font-sans text-[14px] leading-[19px] font-medium text-[#168A45] truncate">
                    {!user
                      ? 'Sign in to message neighbors'
                      : !hasOwnCard
                        ? 'Share your coffee & walk hours'
                        : 'Read community safety guidelines'}
                  </span>
                </span>
                <ChevronRight className="w-5 h-5 text-[#168A45]/70 shrink-0" aria-hidden="true" />
              </button>

              {/* Primary Account Rows */}
              <div className="mt-2 divide-y divide-[#F0F2F4]">
                {primaryAccountRows.map((row) => (
                  <AccountRow key={row.id} {...row} />
                ))}
              </div>

              <div className="pt-2 pb-2">
                <PWAInstallButton variant="mobile-tile" onAfterAction={() => setMenuOpen(false)} />
              </div>
            </div>

            {/* Explore Section Card */}
            <section
              aria-label="Explore ThirdPlace"
              className="mt-3 bg-white rounded-[28px] px-5 py-2 shadow-[0_1px_2px_rgba(17,24,39,0.04)]"
            >
              <div className="divide-y divide-[#F0F2F4]">
                {exploreRows.map((row) => (
                  <AccountRow key={row.id} {...row} />
                ))}
              </div>
            </section>

            {/* Footer / Info / Auth Pages Card */}
            <section
              aria-label="About and policies"
              className="mt-3 bg-white rounded-[28px] px-5 py-2 shadow-[0_1px_2px_rgba(17,24,39,0.04)]"
            >
              <div className="divide-y divide-[#F0F2F4]">
                {morePagesRows.map((row) => (
                  <AccountRow key={row.id} {...row} />
                ))}
              </div>
            </section>

            {/* Subtle Footer Tagline */}
            <div className="px-6 pt-5 pb-2 text-center flex flex-col gap-1">
              <p className="font-sans text-[13px] font-semibold text-[#374151]">
                ThirdPlace Kenya
              </p>
              <p className="font-sans text-[12px] text-[#6B7280]">{t('footer.cities')}</p>
            </div>
          </motion.div>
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
