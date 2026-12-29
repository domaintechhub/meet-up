import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  Clock,
  Languages,
  LogIn,
  LogOut,
  Menu,
  PenLine,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { useOptionalAuth } from '../contexts/AuthContext';
import { useRetentionData } from '../hooks/useRetention';
import { MegaMenuPanel } from './header/MegaMenuPanel';
import { buildMenuConfig, DropdownKey, getPanelWidth } from './header/menuConfig';
import { PWAInstallButton } from './PWAInstallButton';

const FINE_HOVER_QUERY = '(hover: hover) and (pointer: fine)';

function getInitialCanHover(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(FINE_HOVER_QUERY).matches;
}

function useCanHover(): boolean {
  const [canHover, setCanHover] = useState<boolean>(getInitialCanHover);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(FINE_HOVER_QUERY);
    setCanHover(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setCanHover(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return canHover;
}

interface HeaderProps {
  hideOnMobile?: boolean;
  isAdmin?: boolean;
  cartCount?: number;
  incomingPendingCount?: number;
  unreadMessagesCount?: number;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onNavigateHome: () => void;
  onNavigateBrowse: (neighborhood?: string, topic?: string, freeToday?: boolean) => void;
  onNavigateActivityGuide: (slug: string) => void;
  onNavigateFreeToday: () => void;
  onNavigateOpenTables: () => void;
  onNavigateTableDetail: (tableId: string) => void;
  onNavigateCities: () => void;
  onNavigateCityDetail: (slug: string) => void;
  onNavigateMyDetails: () => void;
  onNavigateActivity: () => void;
  onClickPostYourDetails: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  hideOnMobile = false,
  isAdmin = false,
  cartCount = 0,
  incomingPendingCount = 0,
  unreadMessagesCount = 0,
  onOpenCart,
  onOpenSearch,
  onNavigateHome,
  onNavigateBrowse,
  onNavigateActivityGuide,
  onNavigateFreeToday,
  onNavigateOpenTables,
  onNavigateTableDetail,
  onNavigateCities,
  onNavigateCityDetail,
  onNavigateMyDetails,
  onNavigateActivity,
  onClickPostYourDetails,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;
  const prefersReducedMotion = useReducedMotion();
  const canHover = useCanHover();
  const { locale, toggleLocale, dataSaver } = usePreferences();
  const auth = useOptionalAuth();
  const {
    notifications,
    unreadCount: unreadNotificationsCount,
    markRead: markNotificationRead,
    markAllRead: markAllNotificationsRead,
  } = useRetentionData(auth?.user?.id);
  const t = useT();
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey | null>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [panelLeft, setPanelLeft] = useState<number>(0);
  const [panelWidth, setPanelWidth] = useState<number>(0);

  const headerContainerRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<DropdownKey, HTMLButtonElement | null>>({
    people: null,
    tables: null,
    cities: null,
  });
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const moreOpenedByHoverRef = useRef(false);
  const lastDropdownPointerTypeRef = useRef<string>('mouse');
  const activeDropdownRef = useRef<DropdownKey | null>(null);
  activeDropdownRef.current = activeDropdown;
  const isMoreOpenRef = useRef(false);
  isMoreOpenRef.current = isMoreOpen;
  const isNotifOpenRef = useRef(false);
  isNotifOpenRef.current = isNotifOpen;

  const isHomeActive = pathname === '/';
  const isBrowseActive =
    pathname.startsWith('/browse') ||
    pathname.startsWith('/people') ||
    pathname.startsWith('/activities');
  const isFreeTodayActive = pathname.startsWith('/free-today');
  const isOpenTablesActive = pathname.startsWith('/tables');
  const isCitiesActive = pathname.startsWith('/cities');
  const isPostActive = pathname.startsWith('/post');
  const isActivityActive = pathname.startsWith('/me');
  const isSettingsActive = pathname.startsWith('/settings');
  const isAdminActive = pathname.startsWith('/admin');
  const isMoreRouteActive =
    isPostActive || isActivityActive || isFreeTodayActive || isSettingsActive || isAdminActive;

  const computePanelBounds = (key: DropdownKey) => {
    const container = headerContainerRef.current;
    const trigger = triggerRefs.current[key];
    if (!container || !trigger) return;
    const containerRect = container.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const targetWidth = Math.min(getPanelWidth(key), containerRect.width - 32);
    const triggerCenter = triggerRect.left - containerRect.left + triggerRect.width / 2;
    const desiredLeft = triggerCenter - targetWidth / 2;
    const clampedLeft = Math.max(16, Math.min(desiredLeft, containerRect.width - targetWidth - 16));
    setPanelWidth(targetWidth);
    setPanelLeft(clampedLeft);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const prevDropdown = activeDropdownRef.current;
        const prevMore = isMoreOpenRef.current;
        const prevNotif = isNotifOpenRef.current;
        setActiveDropdown(null);
        setIsMoreOpen(false);
        setIsNotifOpen(false);
        setHoveredItemId(null);
        if (prevDropdown) {
          triggerRefs.current[prevDropdown]?.focus();
        } else if (prevMore) {
          moreBtnRef.current?.focus();
        } else if (prevNotif) {
          notifBtnRef.current?.focus();
        }
      }
    };
    const onResize = () => {
      if (window.innerWidth < 768) {
        setActiveDropdown(null);
        setIsMoreOpen(false);
        setIsNotifOpen(false);
        return;
      }
      if (activeDropdownRef.current) {
        computePanelBounds(activeDropdownRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveDropdown(null);
    setIsMoreOpen(false);
    setIsNotifOpen(false);
    setHoveredItemId(null);
    moreOpenedByHoverRef.current = false;
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const closeMenuImmediate = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveDropdown(null);
    setIsMoreOpen(false);
    setIsNotifOpen(false);
    setHoveredItemId(null);
    moreOpenedByHoverRef.current = false;
  };

  const scheduleClose = () => {
    if (!canHover) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setActiveDropdown(null);
      setIsMoreOpen(false);
      setIsNotifOpen(false);
      setHoveredItemId(null);
    }, 140);
  };

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openDropdownFor = (key: DropdownKey) => {
    cancelClose();
    setIsMoreOpen(false);
    setIsNotifOpen(false);
    moreOpenedByHoverRef.current = false;
    setActiveDropdown(key);
    setHoveredItemId(null);
    computePanelBounds(key);
  };

  const openMoreMenu = (byHover = false) => {
    cancelClose();
    setActiveDropdown(null);
    setIsNotifOpen(false);
    setHoveredItemId(null);
    moreOpenedByHoverRef.current = byHover;
    setIsMoreOpen(true);
  };

  const menuData = useMemo(
    () =>
      buildMenuConfig({
        onNavigateBrowse,
        onNavigateActivityGuide,
        onNavigateFreeToday,
        onNavigateOpenTables,
        onNavigateTableDetail,
        onNavigateCities,
        onNavigateCityDetail,
        onNavigateMyDetails,
      }),
    [
      onNavigateBrowse,
      onNavigateActivityGuide,
      onNavigateFreeToday,
      onNavigateOpenTables,
      onNavigateTableDetail,
      onNavigateCities,
      onNavigateCityDetail,
      onNavigateMyDetails,
    ],
  );

  const activeConfig = activeDropdown ? menuData[activeDropdown] : null;
  const allActiveItems = activeConfig ? activeConfig.columns.flatMap((c) => c.items) : [];
  const activePreviewItem =
    allActiveItems.find((item) => item.id === hoveredItemId) || allActiveItems[0] || null;

  const isOverlayOpen = Boolean(activeDropdown || isMoreOpen || isNotifOpen);

  useEffect(() => {
    if (!isOverlayOpen) return;
    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (backdropRef.current && (target === backdropRef.current || backdropRef.current.contains(target))) {
        return;
      }
      if (headerContainerRef.current && !headerContainerRef.current.contains(target)) {
        closeMenuImmediate();
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
    };
  }, [isOverlayOpen]);

  return (
    <>
      <AnimatePresence>
        {isOverlayOpen && (
          <motion.div
            ref={backdropRef}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeMenuImmediate}
            aria-hidden="true"
            className="hidden md:block fixed inset-0 z-20 backdrop-blur-md bg-black/35"
          />
        )}
      </AnimatePresence>

      <header
        onPointerLeave={(e) => {
          if (canHover && e.pointerType === 'mouse') {
            scheduleClose();
          }
        }}
        className={`sticky top-0 md:sticky md:top-0 z-30 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 md:py-0 bg-light-surface-container-lowest/95 backdrop-blur-md border-b border-light-outline-variant/60 text-light-on-surface transition-colors duration-200 ${
          hideOnMobile ? 'hidden md:block' : ''
        }`}
      >
        <div
          ref={headerContainerRef}
          className="relative max-w-[1280px] mx-auto px-4 md:px-4 lg:px-6 xl:px-page-margin h-13 md:h-16 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] xl:flex xl:justify-between gap-2 lg:gap-3 xl:gap-4"
        >
          <button
            type="button"
            data-no-glass="true"
            onPointerEnter={(e) => {
              if (canHover && e.pointerType === 'mouse') {
                closeMenuImmediate();
              }
            }}
            onClick={() => {
              closeMenuImmediate();
              onNavigateHome();
            }}
            className="md:justify-self-start inline-flex items-center gap-2 h-11 md:h-12 min-h-[44px] pl-1.5 pr-3.5 lg:pr-4 py-1 rounded-full border border-[#1B4D26]/20 bg-light-surface-container-low/95 backdrop-blur-md shadow-[0_4px_14px_rgba(23,33,25,0.12)] text-light-on-surface hover:bg-light-surface-container transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/icons/icon-192.png"
              alt=""
              width={28}
              height={28}
              aria-hidden="true"
              className="w-7 h-7 lg:w-8 lg:h-8 rounded-full object-cover ring-1 ring-[#1B4D26]/20 shrink-0"
            />
            <span
              className="font-headline font-semibold text-[17px] leading-none lg:text-[20px] lg:leading-[24px] xl:text-[23px] xl:leading-[28px] tracking-tight text-[#16361D] whitespace-nowrap"
              data-design-text-token="headline-md"
            >
              ThirdPlace
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden md:flex md:justify-self-center items-center justify-center shrink-0 h-12 p-[1px] rounded-full border border-light-outline-variant bg-light-surface-container-low/95 backdrop-blur-md shadow-xs gap-0 lg:gap-1"
          >
            <button
              type="button"
              data-no-glass="true"
              onPointerEnter={(e) => {
                if (canHover && e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onNavigateHome();
              }}
              className={`min-h-[44px] inline-flex items-center justify-center px-2.5 lg:px-2.5 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isHomeActive
                  ? 'text-light-primary bg-light-surface-container font-semibold'
                  : 'text-light-on-surface hover:text-light-primary hover:bg-light-surface-container/60'
              }`}
            >
              <span>{t('nav.home')}</span>
            </button>

            {(
              [
                {
                  key: 'people' as const,
                  label: t('nav.people'),
                  isRouteActive: isBrowseActive || isFreeTodayActive,
                  onHubNavigate: () => onNavigateBrowse('all'),
                },
                {
                  key: 'tables' as const,
                  label: t('nav.tables'),
                  isRouteActive: isOpenTablesActive,
                  onHubNavigate: onNavigateOpenTables,
                },
                {
                  key: 'cities' as const,
                  label: t('nav.cities'),
                  isRouteActive: isCitiesActive,
                  onHubNavigate: onNavigateCities,
                },
              ] as const
            ).map((item) => {
              const isOpen = activeDropdown === item.key;
              return (
                <button
                  key={item.key}
                  ref={(el) => {
                    triggerRefs.current[item.key] = el;
                  }}
                  type="button"
                  data-no-glass="true"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  aria-controls={isOpen ? 'header-mega-menu' : undefined}
                  onPointerDown={(e) => {
                    lastDropdownPointerTypeRef.current = e.pointerType || 'mouse';
                  }}
                  onPointerEnter={(e) => {
                    if (canHover && e.pointerType === 'mouse') {
                      openDropdownFor(item.key);
                    }
                  }}
                  onClick={() => {
                    if (isOpen) {
                      closeMenuImmediate();
                      if (canHover && lastDropdownPointerTypeRef.current === 'mouse') {
                        item.onHubNavigate();
                      }
                    } else {
                      openDropdownFor(item.key);
                    }
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-0.5 xl:gap-1 pl-2.5 pr-1.5 lg:pl-2.5 lg:pr-2 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isOpen || item.isRouteActive
                      ? 'text-light-primary bg-light-surface-container font-semibold'
                      : 'text-light-on-surface hover:text-light-primary hover:bg-light-surface-container/60'
                  }`}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 xl:w-4 xl:h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}

            <button
              type="button"
              data-no-glass="true"
              onPointerEnter={(e) => {
                if (canHover && e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onNavigateActivity();
              }}
              className={`hidden lg:inline-flex min-h-[44px] items-center justify-center gap-1.5 px-2 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActivityActive
                  ? 'text-light-primary bg-light-surface-container font-semibold'
                  : 'text-light-on-surface hover:text-light-primary hover:bg-light-surface-container/60'
              }`}
            >
              <span>{t('nav.myActivity')}</span>
              {(incomingPendingCount + unreadMessagesCount) > 0 && (
                <span
                  aria-label={`${incomingPendingCount} pending requests and ${unreadMessagesCount} unread messages`}
                  className="min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] leading-[18px] text-center tabular-nums"
                >
                  {incomingPendingCount + unreadMessagesCount}
                </span>
              )}
            </button>
          </nav>

          <div className="md:justify-self-end flex items-center gap-1 lg:gap-1.5 shrink-0">
            <div className="flex items-center h-11 md:h-12 px-0.5 md:p-[1px] rounded-full border border-[#1B4D26]/20 md:border-light-outline-variant bg-light-surface-container-low/95 backdrop-blur-md shadow-[0_4px_14px_rgba(23,33,25,0.12)] md:shadow-xs gap-0 shrink-0 xl:contents">
              <button
                type="button"
                data-no-glass="true"
                onPointerEnter={(e) => {
                  if (canHover && e.pointerType === 'mouse') {
                    closeMenuImmediate();
                  }
                }}
                onClick={() => {
                  closeMenuImmediate();
                  onOpenSearch();
                }}
                aria-label="Quick search"
                title="Quick search (⌘K)"
                className="xl:order-1 inline-flex min-h-[42px] min-w-[42px] md:min-h-[44px] md:min-w-[44px] items-center justify-center rounded-full border-0 xl:border xl:border-light-outline-variant bg-transparent xl:bg-light-surface-container-low/95 xl:backdrop-blur-md text-light-on-surface hover:bg-light-surface-container/70 xl:hover:bg-light-surface-container transition-colors cursor-pointer shrink-0 xl:shadow-xs"
              >
                <Search className="w-[18px] h-[18px] md:w-4 md:h-4 text-[#16361D] md:text-light-primary" aria-hidden="true" />
              </button>

              <span aria-hidden="true" className="md:hidden h-5 w-px bg-[#1B4D26]/15 shrink-0" />

              <button
                ref={notifBtnRef}
                type="button"
                data-no-glass="true"
                aria-expanded={isNotifOpen}
                aria-haspopup="true"
                aria-controls={isNotifOpen ? 'header-notifications-menu' : undefined}
                aria-label={
                  unreadNotificationsCount > 0
                    ? `${t('retention.notifications')} (${unreadNotificationsCount} unread)`
                    : t('retention.notifications')
                }
                title={t('retention.notifications')}
                onPointerEnter={(e) => {
                  if (canHover && e.pointerType === 'mouse') {
                    cancelClose();
                  }
                }}
                onClick={() => {
                  cancelClose();
                  setActiveDropdown(null);
                  setIsMoreOpen(false);
                  setIsNotifOpen((prev) => !prev);
                }}
                className={`xl:order-2 hidden lg:inline-flex relative min-h-[44px] min-w-[44px] items-center justify-center rounded-full border-0 xl:border transition-colors cursor-pointer shrink-0 xl:shadow-xs ${
                  isNotifOpen || unreadNotificationsCount > 0
                    ? 'xl:border-light-primary/40 bg-light-surface-container text-light-primary'
                    : 'xl:border-light-outline-variant bg-transparent xl:bg-light-surface-container-low/95 xl:backdrop-blur-md text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 xl:-top-1 xl:-right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] leading-[18px] text-center tabular-nums">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-no-glass="true"
                onPointerEnter={(e) => {
                  if (canHover && e.pointerType === 'mouse') {
                    closeMenuImmediate();
                  }
                }}
                onClick={() => {
                  closeMenuImmediate();
                  onOpenCart();
                }}
                aria-label={`Open meetup bag (${cartCount} ${cartCount === 1 ? 'item' : 'items'} selected)`}
                title="Your selected plans & likes"
                className={`xl:order-3 relative min-h-[42px] min-w-[42px] md:min-h-[44px] md:min-w-[44px] inline-flex items-center justify-center xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-full border-0 xl:border font-label text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer xl:shadow-xs ${
                  cartCount > 0
                    ? 'bg-[#FDF2F8] xl:border-[#EC4899]/40 text-[#BE185D] hover:bg-[#FCE7F3]'
                    : 'bg-transparent xl:bg-light-surface-container-low/95 xl:backdrop-blur-md xl:border-light-outline-variant text-[#16361D] md:text-light-on-surface hover:bg-light-surface-container/70 xl:hover:bg-light-surface-container'
                }`}
              >
                <ShoppingBag className="w-[18px] h-[18px] md:w-4 md:h-4 shrink-0" aria-hidden="true" />
                <span
                  className={`${
                    cartCount > 0
                      ? 'inline-flex items-center justify-center bg-[#EC4899] text-white ring-2 ring-light-surface-container-low xl:ring-0'
                      : 'hidden xl:inline-flex items-center justify-center bg-light-surface-container text-light-on-surface-variant'
                  } absolute -top-0.5 -right-0.5 xl:static min-w-[18px] h-[18px] px-1 rounded-full font-mono text-[11px] xl:text-[12px] leading-[18px] text-center tabular-nums`}
                >
                  {cartCount}
                </span>
              </button>

              <button
                ref={moreBtnRef}
                type="button"
                data-no-glass="true"
                aria-expanded={isMoreOpen}
                aria-haspopup="true"
                aria-controls={isMoreOpen ? 'header-more-menu' : undefined}
                aria-label="Open menu and preferences"
                onPointerEnter={(e) => {
                  if (canHover && e.pointerType === 'mouse') {
                    openMoreMenu(true);
                  }
                }}
                onClick={() => {
                  if (isMoreOpen && !moreOpenedByHoverRef.current) {
                    closeMenuImmediate();
                  } else {
                    openMoreMenu(false);
                  }
                }}
                className={`xl:order-5 hidden md:inline-flex relative min-h-[44px] min-w-[44px] items-center justify-center gap-1 xl:gap-1.5 xl:px-3 py-1.5 rounded-full border-0 xl:border font-label text-[13px] leading-[18px] transition-colors whitespace-nowrap shrink-0 cursor-pointer xl:shadow-xs ${
                  isMoreOpen || isMoreRouteActive
                    ? 'xl:border-light-primary bg-light-surface-container text-light-primary'
                    : 'xl:border-light-outline-variant bg-transparent xl:bg-light-surface-container-low/95 xl:backdrop-blur-md text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                {isMoreOpen ? (
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden xl:inline">{locale === 'sw' ? 'Menyu' : 'Menu'}</span>
                <ChevronDown
                  className={`hidden xl:block w-3.5 h-3.5 transition-transform duration-150 ${isMoreOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
                {unreadNotificationsCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="lg:hidden absolute top-2 right-2 w-2 h-2 rounded-full bg-light-primary ring-2 ring-light-surface-container-low"
                  />
                )}
              </button>
            </div>

            <button
              type="button"
              onPointerEnter={(e) => {
                if (canHover && e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onClickPostYourDetails();
              }}
              className="xl:order-4 hidden md:inline-flex items-center justify-center gap-1.5 min-h-[44px] md:h-12 px-3 lg:px-3.5 xl:px-4 py-1.5 rounded-full bg-[#16361D] text-white hover:bg-[#1E4727] transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <span className="font-label text-[13px] leading-[18px] xl:text-label-lg whitespace-nowrap">
                <span className="lg:hidden">Post</span>
                <span className="hidden lg:inline xl:hidden">{t('nav.postDetailsShort')}</span>
                <span className="hidden xl:inline">{t('nav.postDetails')}</span>
              </span>
              <ArrowRight className="hidden xl:block w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <MegaMenuPanel
            activeDropdown={activeDropdown}
            activeConfig={activeConfig}
            activePreviewItem={activePreviewItem}
            panelLeft={panelLeft}
            panelWidth={panelWidth}
            prefersReducedMotion={Boolean(prefersReducedMotion)}
            dataSaver={dataSaver}
            canHover={canHover}
            onCancelClose={cancelClose}
            onCloseImmediate={closeMenuImmediate}
            onHoverItem={setHoveredItemId}
          />

          <AnimatePresence>
            {isMoreOpen && (
              <motion.div
                id="header-more-menu"
                onMouseEnter={() => {
                  if (canHover) cancelClose();
                }}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: -6, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="hidden md:block absolute top-full right-4 lg:right-6 xl:right-page-margin pt-2.5 z-40 w-72"
              >
                <div className="bg-white text-[#172119] rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.3)] border border-black/10 p-2 flex flex-col gap-1">
                  <div className="px-3 py-1.5 font-mono text-[12px] leading-[16px] uppercase tracking-wider text-[#5A675D]">
                    {locale === 'sw' ? 'Njia za haraka & Mipangilio' : 'Shortcuts & Preferences'}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      closeMenuImmediate();
                      onNavigateMyDetails();
                    }}
                    className={`w-full min-h-[44px] flex items-start gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isPostActive
                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                        : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                    }`}
                  >
                    <PenLine className="w-4 h-4 mt-0.5 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                    <span className="min-w-0 flex flex-col">
                      <span className="font-title text-[14px] leading-[18px] font-semibold">
                        {t('nav.myDetails')}
                      </span>
                      <span className="font-body text-[12px] leading-[16px] text-[#4D594F]">
                        {t('nav.moreMyDetailsHint')}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeMenuImmediate();
                      onNavigateActivity();
                    }}
                    className={`w-full min-h-[44px] flex items-start justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isActivityActive
                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                        : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                    }`}
                  >
                    <span className="flex items-start gap-3 min-w-0">
                      <CalendarCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                      <span className="min-w-0 flex flex-col">
                        <span className="font-title text-[14px] leading-[18px] font-semibold">
                          {t('nav.myActivity')}
                        </span>
                        <span className="font-body text-[12px] leading-[16px] text-[#4D594F]">
                          {t('nav.moreMyActivityHint')}
                        </span>
                      </span>
                    </span>
                    {(incomingPendingCount + unreadMessagesCount) > 0 ? (
                      <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] leading-none tabular-nums shrink-0">
                        {incomingPendingCount + unreadMessagesCount} new
                      </span>
                    ) : cartCount > 0 ? (
                      <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-[#EC4899] text-white font-mono text-[12px] leading-none tabular-nums shrink-0">
                        {cartCount}
                      </span>
                    ) : null}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeMenuImmediate();
                      onNavigateFreeToday();
                    }}
                    className={`w-full min-h-[44px] flex items-start gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isFreeTodayActive
                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                        : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                    }`}
                  >
                    <Clock className="w-4 h-4 mt-0.5 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                    <span className="min-w-0 flex flex-col">
                      <span className="font-title text-[14px] leading-[18px] font-semibold">
                        {t('browse.freeToday')}
                      </span>
                      <span className="font-body text-[12px] leading-[16px] text-[#4D594F]">
                        {t('nav.moreFreeTodayHint')}
                      </span>
                    </span>
                  </button>

                  <div className="my-1 border-t border-black/10" />

                  <button
                    type="button"
                    onClick={() => {
                      cancelClose();
                      setActiveDropdown(null);
                      setIsMoreOpen(false);
                      setIsNotifOpen(true);
                    }}
                    className="lg:hidden w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Bell className="w-4 h-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                      <span className="font-title text-[13px] font-semibold">
                        {locale === 'sw' ? 'Arifa' : 'Inbox & alerts'}
                      </span>
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] leading-none tabular-nums shrink-0">
                        {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                      </span>
                    )}
                  </button>

                  <Link
                    to="/settings"
                    onClick={closeMenuImmediate}
                    className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                      isSettingsActive
                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                        : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Settings className="w-4 h-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                      <span className="font-title text-[13px] font-semibold">
                        {t('nav.settings')}
                      </span>
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[12px] leading-none tabular-nums shrink-0">
                        {unreadNotificationsCount}
                      </span>
                    )}
                  </Link>

                  <button
                    type="button"
                    onClick={() => toggleLocale()}
                    className="w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-[#172119] hover:bg-[#F7F6F2] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Languages className="w-4 h-4 shrink-0 text-[#9D3D26]" aria-hidden="true" />
                      <span className="font-title text-[13px] font-semibold">
                        {locale === 'en' ? 'Language' : 'Lugha'}
                      </span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F3EFEA] font-mono text-[12px] leading-[16px] font-semibold uppercase text-[#172119]">
                      {locale === 'en' ? 'EN → SW' : 'SW → EN'}
                    </span>
                  </button>

                  <PWAInstallButton variant="dropdown" onAfterAction={closeMenuImmediate} />

                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={closeMenuImmediate}
                      className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                        isAdminActive
                          ? 'bg-[#E4EFDC] text-[#1B4D26]'
                          : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-3 min-w-0">
                        <ShieldCheck className="w-4 h-4 shrink-0 text-[#9D3D26]" aria-hidden="true" />
                        <span className="font-title text-[13px] font-semibold">Admin</span>
                      </span>
                      <span className="font-mono text-[12px] leading-[16px] text-[#5A675D]">Active</span>
                    </Link>
                  )}

                  <div className="my-1 border-t border-black/10" />

                  {auth?.user ? (
                    <div className="flex flex-col gap-1">
                      <div className="px-3 py-1 flex flex-col min-w-0">
                        <span className="font-title text-[12px] font-semibold text-[#172119] truncate">
                          {(auth.user.user_metadata?.full_name as string | undefined) || 'Signed in'}
                        </span>
                        {auth.user.email && (
                          <span className="font-body text-[12px] text-[#5A675D] truncate">
                            {auth.user.email}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          closeMenuImmediate();
                          void auth.signOut().then(() => {
                            navigate('/');
                          });
                        }}
                        className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-left text-[#8C3B1A] hover:bg-[#FDF2EE] transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="font-title text-[13px] font-semibold">
                          {locale === 'sw' ? 'Toka' : 'Sign out'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <Link
                      to="/login"
                      onClick={closeMenuImmediate}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-left text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26] transition-colors"
                    >
                      <LogIn className="w-4 h-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                      <span className="font-title text-[13px] font-semibold">
                        {t('footer.signIn')}
                      </span>
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isNotifOpen && (
              <motion.div
                id="header-notifications-menu"
                role="dialog"
                aria-label={t('retention.notifications')}
                onMouseEnter={() => {
                  if (canHover) cancelClose();
                }}
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="hidden md:block absolute top-full right-4 lg:right-6 xl:right-page-margin pt-2.5 z-40 w-80 sm:w-96"
              >
                <div className="bg-white text-[#172119] rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.3)] border border-black/10 p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-black/10">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#2E7D32]" aria-hidden="true" />
                      <span className="font-title text-[14px] font-semibold">
                        {t('retention.notifications')}
                      </span>
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="inline-flex items-center gap-1 font-label text-[12px] text-[#1B4D26] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('retention.markAllRead')}</span>
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <p className="py-5 px-2 text-center font-body text-[13px] text-[#4D594F]">
                      {t('retention.noNotifications')}
                    </p>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-black/5">
                      {notifications.slice(0, 6).map((item) => {
                        const isUnread = !item.readAtIso;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                if (isUnread) void markNotificationRead(item.id);
                                setIsNotifOpen(false);
                                if (item.linkUrl) navigate(item.linkUrl);
                              }}
                              className={`w-full text-left px-2.5 py-2.5 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer ${
                                isUnread ? 'bg-[#F2F7EE]' : 'hover:bg-[#F7F6F2]'
                              }`}
                            >
                              <span
                                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                  isUnread ? 'bg-[#2E7D32]' : 'bg-transparent'
                                }`}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block font-title text-[13px] font-semibold text-[#172119]">
                                  {item.title}
                                </span>
                                <span className="block font-body text-[12px] text-[#4D594F] line-clamp-2">
                                  {item.body}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="pt-2 border-t border-black/10 flex items-center justify-between">
                    <Link
                      to="/settings"
                      onClick={() => setIsNotifOpen(false)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 font-label text-[12px] font-semibold text-[#1B4D26] hover:underline"
                    >
                      <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('retention.openSettings')}</span>
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
};
