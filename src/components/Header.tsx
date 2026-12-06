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
  PenLine,
  PlusCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { MegaMenuPanel } from './header/MegaMenuPanel';
import { buildMenuConfig, DropdownKey, getPanelWidth } from './header/menuConfig';

interface HeaderProps {
  hideOnMobile?: boolean;
  isAdmin?: boolean;
  cartCount?: number;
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

const TABLET_MORE_PANEL_WIDTH = 264;

export const Header: React.FC<HeaderProps> = ({
  hideOnMobile = false,
  isAdmin = false,
  cartCount = 0,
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
  const [moreLeft, setMoreLeft] = useState<number>(0);

  const headerContainerRef = useRef<HTMLDivElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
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
  const isMoreRouteActive = isPostActive || isActivityActive || isFreeTodayActive;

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

  const computeMoreBounds = () => {
    const container = headerContainerRef.current;
    const trigger = moreTriggerRef.current;
    if (!container || !trigger) return;
    const containerRect = container.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const triggerCenter = triggerRect.left - containerRect.left + triggerRect.width / 2;
    const desiredLeft = triggerCenter - TABLET_MORE_PANEL_WIDTH / 2;
    const clampedLeft = Math.max(
      16,
      Math.min(desiredLeft, containerRect.width - TABLET_MORE_PANEL_WIDTH - 16),
    );
    setMoreLeft(clampedLeft);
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
      if (window.innerWidth >= 1024 && isMoreOpen) {
        setIsMoreOpen(false);
      }
      if (activeDropdown) {
        computePanelBounds(activeDropdown);
      }
      if (isMoreOpen && window.innerWidth < 1024) {
        computeMoreBounds();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [activeDropdown, isMoreOpen]);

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
    computeMoreBounds();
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
          className="relative max-w-[1280px] mx-auto px-3 sm:px-gutter-md md:px-4 lg:px-5 xl:px-page-margin h-14 md:h-16 flex items-center justify-between gap-2 md:gap-2.5 lg:gap-4 xl:gap-6"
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
              ref={moreTriggerRef}
              type="button"
              data-no-glass="true"
              aria-expanded={isMoreOpen}
              aria-haspopup="true"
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
              className={`md:inline-flex lg:hidden min-h-[40px] items-center justify-center gap-1 px-2 py-1.5 rounded-full font-label text-[13px] leading-[18px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isMoreOpen || isMoreRouteActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t('nav.more')}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${isMoreOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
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
                onNavigateMyDetails();
              }}
              className={`hidden lg:inline-flex min-h-[40px] items-center justify-center px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPostActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t('nav.myDetails')}</span>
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
                onNavigateActivity();
              }}
              className={`hidden lg:inline-flex min-h-[40px] items-center justify-center gap-1.5 px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-full font-label text-[13px] leading-[18px] xl:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActivityActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t('nav.myActivity')}</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-light-primary text-white font-mono text-[10px] leading-none tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </nav>

          <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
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
              className="min-h-[44px] md:min-h-[40px] w-10 md:w-9 lg:w-10 inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer shrink-0"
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
              className={`min-h-[44px] md:min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border font-label text-[12px] sm:text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <Link
              to="/admin"
              aria-label={isAdmin ? 'Open Admin Dashboard' : 'Admin sign in'}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  closeMenuImmediate();
                }
              }}
              onClick={closeMenuImmediate}
              className={`hidden sm:inline-flex min-h-[44px] md:min-h-[40px] items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full border font-label text-[12px] sm:text-[13px] leading-[18px] transition-colors whitespace-nowrap shrink-0 ${
                isAdminActive
                  ? 'border-light-primary bg-light-primary text-light-on-primary'
                  : isAdmin
                    ? 'border-light-primary/40 bg-light-surface-container text-light-primary hover:bg-light-surface-container-high'
                    : 'border-light-primary/35 bg-light-surface-container-low text-light-primary hover:bg-light-surface-container'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Admin</span>
            </Link>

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
                toggleLocale();
              }}
              aria-label={locale === 'en' ? 'Switch language to Kiswahili' : 'Switch language to English'}
              className="min-h-[44px] md:min-h-[40px] inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-mono text-[11px] sm:text-mono-sm uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-light-primary shrink-0" aria-hidden="true" />
              <span>{locale === 'en' ? 'SW' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={onClickPostYourDetails}
              data-component-id="button-with-icon"
              data-component-type="button"
              data-component-variant="with-icon"
              className="md:hidden inline-flex items-center justify-center gap-1 min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-[12px] leading-[16px] whitespace-nowrap" data-design-text-token="label-lg">
                <span className="sm:hidden">Post</span>
                <span className="hidden sm:inline">{t('nav.postCard')}</span>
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
              className="hidden md:inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 lg:px-3.5 xl:px-5 py-1.5 rounded-full bg-[#16361D] text-white hover:bg-[#1E4727] transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <span className="font-label text-[13px] leading-[18px] xl:text-label-lg whitespace-nowrap">
                <span className="lg:hidden">Post</span>
                <span className="hidden lg:inline xl:hidden">{t('nav.postDetailsShort')}</span>
                <span className="hidden xl:inline">{t('nav.postDetails')}</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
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
                    : { opacity: 0, y: -6, scale: 0.98, x: moreLeft }
                }
                animate={{ opacity: 1, y: 0, scale: 1, x: moreLeft }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{
                  x: { type: 'spring', stiffness: 420, damping: 34 },
                  opacity: { duration: 0.16 },
                  scale: { duration: 0.16 },
                }}
                style={{ left: 0, width: TABLET_MORE_PANEL_WIDTH }}
                className="hidden md:block lg:hidden absolute top-full pt-2.5 z-40"
              >
                <div className="bg-white text-[#172119] rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.3)] border border-black/10 p-2 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      closeMenuImmediate();
                      onNavigateMyDetails();
                    }}
                    className={`w-full min-h-[44px] flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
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
                    className={`w-full min-h-[44px] flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isActivityActive
                        ? 'bg-[#E4EFDC] text-[#1B4D26]'
                        : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                    }`}
                  >
                    <CalendarCheck className="w-4 h-4 mt-0.5 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                    <span className="min-w-0 flex flex-col">
                      <span className="font-title text-[14px] leading-[18px] font-semibold">
                        {t('nav.myActivity')}
                      </span>
                      <span className="font-body text-[12px] leading-[16px] text-[#4D594F]">
                        {t('nav.moreMyActivityHint')}
                      </span>
                    </span>
                  </button>

                  <div className="my-0.5 border-t border-black/10" />

                  <button
                    type="button"
                    onClick={() => {
                      closeMenuImmediate();
                      onNavigateFreeToday();
                    }}
                    className={`w-full min-h-[44px] flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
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
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
};
