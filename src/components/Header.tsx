import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CalendarCheck,
  ChevronDown,
  Clock,
  Coffee,
  Languages,
  Menu,
  PenLine,
  Search,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { MegaMenuPanel } from './header/MegaMenuPanel';
import { buildMenuConfig, DropdownKey, getPanelWidth } from './header/menuConfig';

interface HeaderProps {
  hideOnMobile?: boolean;
  isAdmin?: boolean;
  cartCount?: number;
  incomingPendingCount?: number;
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
  const pathname = location.pathname;
  const prefersReducedMotion = useReducedMotion();
  const { locale, toggleLocale, dataSaver } = usePreferences();
  const t = useT();
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey | null>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [panelLeft, setPanelLeft] = useState<number>(0);
  const [panelWidth, setPanelWidth] = useState<number>(0);

  const headerContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<DropdownKey, HTMLButtonElement | null>>({
    people: null,
    tables: null,
    cities: null,
  });
  const closeTimerRef = useRef<number | null>(null);
  const moreOpenedByHoverRef = useRef(false);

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
  const isAdminActive = pathname.startsWith('/admin');
  const isMoreRouteActive = isPostActive || isActivityActive || isFreeTodayActive || isAdminActive;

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
        setActiveDropdown(null);
        setIsMoreOpen(false);
        setHoveredItemId(null);
      }
    };
    const onResize = () => {
      if (window.innerWidth < 768) {
        setActiveDropdown(null);
        setIsMoreOpen(false);
        return;
      }
      if (activeDropdown) {
        computePanelBounds(activeDropdown);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [activeDropdown]);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveDropdown(null);
    setIsMoreOpen(false);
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
    setHoveredItemId(null);
    moreOpenedByHoverRef.current = false;
  };

  const scheduleClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setActiveDropdown(null);
      setIsMoreOpen(false);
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
    moreOpenedByHoverRef.current = false;
    setActiveDropdown(key);
    setHoveredItemId(null);
    computePanelBounds(key);
  };

  const openMoreMenu = (byHover = false) => {
    cancelClose();
    setActiveDropdown(null);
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

  const isOverlayOpen = Boolean(activeDropdown || isMoreOpen);

  return (
    <>
      <AnimatePresence>
        {isOverlayOpen && (
          <motion.div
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
          if (e.pointerType === 'mouse') {
            scheduleClose();
          }
        }}
        className={`relative md:sticky md:top-0 z-30 bg-light-surface-container-lowest/95 md:backdrop-blur-md border-b border-light-outline-variant text-light-on-surface transition-colors duration-200 ${
          hideOnMobile ? 'hidden md:block' : ''
        }`}
      >
        <div
          ref={headerContainerRef}
          className="relative max-w-[1280px] mx-auto px-4 md:px-4 lg:px-5 xl:px-page-margin h-14 md:h-16 flex items-center justify-center md:justify-between gap-2 md:gap-2.5 lg:gap-4 xl:gap-6"
        >
          <button
            type="button"
            data-no-glass="true"
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') {
                closeMenuImmediate();
              }
            }}
            onClick={() => {
              closeMenuImmediate();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-1.5 lg:gap-2 min-h-[44px] md:min-h-[40px] text-light-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Coffee className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] lg:w-6 lg:h-6 text-[#8C4A27] shrink-0" aria-hidden="true" />
            <span
              className="font-headline text-[18px] leading-[24px] sm:text-[21px] sm:leading-[26px] lg:text-[23px] lg:leading-[28px] xl:text-headline-md tracking-tight whitespace-nowrap"
              data-design-text-token="headline-md"
            >
              ThirdPlace
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden md:flex flex-1 items-center justify-center min-w-0 gap-0.5 lg:gap-1 xl:gap-1.5"
          >
            <button
              type="button"
              data-no-glass="true"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onNavigateHome();
              }}
              className={`min-h-[40px] inline-flex items-center justify-center px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isHomeActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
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
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') {
                      openDropdownFor(item.key);
                    }
                  }}
                  onClick={() => {
                    if (isOpen) {
                      closeMenuImmediate();
                      item.onHubNavigate();
                    } else {
                      openDropdownFor(item.key);
                    }
                  }}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1 px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isOpen || item.isRouteActive
                      ? 'text-light-primary bg-light-surface-container'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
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
                if (e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onNavigateActivity();
              }}
              className={`hidden lg:inline-flex min-h-[40px] items-center justify-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActivityActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t('nav.myActivity')}</span>
              {incomingPendingCount > 0 && (
                <span
                  aria-label={`${incomingPendingCount} pending incoming requests`}
                  className="min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary text-light-on-primary font-mono text-[11px] leading-[18px] text-center tabular-nums"
                >
                  {incomingPendingCount}
                </span>
              )}
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
            <button
              type="button"
              data-no-glass="true"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onOpenSearch();
              }}
              aria-label="Quick search"
              title="Quick search (⌘K)"
              className="min-h-[40px] w-10 inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 text-light-primary" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-no-glass="true"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onOpenCart();
              }}
              aria-label={`Open meetup bag (${cartCount} ${cartCount === 1 ? 'item' : 'items'} selected)`}
              title="Your selected plans & likes"
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border font-label text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cartCount > 0
                  ? 'border-[#EC4899]/40 bg-[#FDF2F8] text-[#BE185D] hover:bg-[#FCE7F3]'
                  : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span
                className={`min-w-[18px] h-[18px] px-1 rounded-full font-mono text-[11px] leading-[18px] text-center tabular-nums ${
                  cartCount > 0
                    ? 'bg-[#EC4899] text-white'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={() => {
                closeMenuImmediate();
                onClickPostYourDetails();
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 lg:px-3.5 xl:px-4 py-1.5 rounded-full bg-[#16361D] text-white hover:bg-[#1E4727] transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <span className="font-label text-[13px] leading-[18px] xl:text-label-lg whitespace-nowrap">
                <span className="lg:hidden">Post</span>
                <span className="hidden lg:inline xl:hidden">{t('nav.postDetailsShort')}</span>
                <span className="hidden xl:inline">{t('nav.postDetails')}</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-no-glass="true"
              aria-expanded={isMoreOpen}
              aria-haspopup="true"
              aria-label="Open menu and preferences"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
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
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-full border font-label text-[13px] leading-[18px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isMoreOpen || isMoreRouteActive
                  ? 'border-light-primary bg-light-surface-container text-light-primary'
                  : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {isMoreOpen ? (
                <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">{locale === 'sw' ? 'Menyu' : 'Menu'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${isMoreOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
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
            onCancelClose={cancelClose}
            onCloseImmediate={closeMenuImmediate}
            onHoverItem={setHoveredItemId}
          />

          <AnimatePresence>
            {isMoreOpen && (
              <motion.div
                onMouseEnter={cancelClose}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: -6, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="hidden md:block absolute top-full right-4 lg:right-5 xl:right-page-margin pt-2.5 z-40 w-72"
              >
                <div className="bg-white text-[#172119] rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.3)] border border-black/10 p-2 flex flex-col gap-1">
                  <div className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#5A675D]">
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
                    {incomingPendingCount > 0 ? (
                      <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-mono text-[10px] leading-none tabular-nums shrink-0">
                        {incomingPendingCount} new
                      </span>
                    ) : cartCount > 0 ? (
                      <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-[#EC4899] text-white font-mono text-[10px] leading-none tabular-nums shrink-0">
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
                    onClick={() => toggleLocale()}
                    className="w-full min-h-[42px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-[#172119] hover:bg-[#F7F6F2] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Languages className="w-4 h-4 shrink-0 text-[#9D3D26]" aria-hidden="true" />
                      <span className="font-title text-[13px] font-semibold">
                        {locale === 'en' ? 'Language' : 'Lugha'}
                      </span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F3EFEA] font-mono text-[11px] font-semibold uppercase text-[#172119]">
                      {locale === 'en' ? 'EN → SW' : 'SW → EN'}
                    </span>
                  </button>

                  <Link
                    to="/admin"
                    onClick={closeMenuImmediate}
                    className={`w-full min-h-[42px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                      isAdminActive
                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                        : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <ShieldCheck className="w-4 h-4 shrink-0 text-[#9D3D26]" aria-hidden="true" />
                      <span className="font-title text-[13px] font-semibold">
                        {isAdmin ? 'Admin Console' : 'Admin Sign In'}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#5A675D]">
                      {isAdmin ? 'Active' : '/admin'}
                    </span>
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
};
