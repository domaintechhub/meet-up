import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronDown, Coffee, Languages, PlusCircle } from 'lucide-react';
import { usePreferences, useT } from '../contexts/AppPreferencesContext';
import { MegaMenuPanel } from './header/MegaMenuPanel';
import { buildMenuConfig, DropdownKey, getPanelWidth } from './header/menuConfig';

interface HeaderProps {
  hideOnMobile?: boolean;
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
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [panelLeft, setPanelLeft] = useState<number>(0);

  const headerContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<DropdownKey, HTMLButtonElement | null>>({
    people: null,
    tables: null,
    cities: null,
  });
  const closeTimerRef = useRef<number | null>(null);

  const isHomeActive = pathname === '/';
  const isBrowseActive =
    pathname.startsWith('/browse') ||
    pathname.startsWith('/people') ||
    pathname.startsWith('/activities') ||
    pathname.startsWith('/free-today');
  const isOpenTablesActive = pathname.startsWith('/tables');
  const isCitiesActive = pathname.startsWith('/cities');
  const isPostActive = pathname.startsWith('/post');
  const isActivityActive = pathname.startsWith('/me');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDropdown(null);
      }
    };
    const onResize = () => {
      if (window.innerWidth < 768) {
        setActiveDropdown(null);
        return;
      }
      if (activeDropdown) {
        const container = headerContainerRef.current;
        const trigger = triggerRefs.current[activeDropdown];
        if (container && trigger) {
          const containerRect = container.getBoundingClientRect();
          const triggerRect = trigger.getBoundingClientRect();
          const targetWidth = Math.min(getPanelWidth(activeDropdown), containerRect.width - 32);
          const triggerCenter = triggerRect.left - containerRect.left + triggerRect.width / 2;
          const desiredLeft = triggerCenter - targetWidth / 2;
          setPanelLeft(Math.max(16, Math.min(desiredLeft, containerRect.width - targetWidth - 16)));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [activeDropdown]);

  const closeMenuImmediate = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveDropdown(null);
    setHoveredItemId(null);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setActiveDropdown(null);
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
    setActiveDropdown(key);
    setHoveredItemId(null);

    const container = headerContainerRef.current;
    const trigger = triggerRefs.current[key];
    if (container && trigger) {
      const containerRect = container.getBoundingClientRect();
      const triggerRect = trigger.getBoundingClientRect();
      const targetWidth = Math.min(getPanelWidth(key), containerRect.width - 32);
      const triggerCenter = triggerRect.left - containerRect.left + triggerRect.width / 2;
      const desiredLeft = triggerCenter - targetWidth / 2;
      const clampedLeft = Math.max(16, Math.min(desiredLeft, containerRect.width - targetWidth - 16));
      setPanelLeft(clampedLeft);
    }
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

  return (
    <>
      <AnimatePresence>
        {activeDropdown && (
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
        onMouseLeave={scheduleClose}
        className={`relative md:sticky md:top-0 z-30 bg-light-surface-container-lowest/95 md:backdrop-blur-md border-b border-light-outline-variant text-light-on-surface transition-colors duration-200 ${
          hideOnMobile ? 'hidden md:block' : ''
        }`}
      >
        <div
          ref={headerContainerRef}
          className="relative max-w-[1280px] mx-auto px-3 sm:px-gutter-md md:px-page-margin h-14 md:h-16 flex items-center justify-between gap-2 md:gap-6"
        >
          <button
            type="button"
            data-no-glass="true"
            onClick={() => {
              closeMenuImmediate();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] text-light-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Coffee className="w-[22px] h-[22px] md:w-6 md:h-6 text-light-primary" aria-hidden="true" />
            <span
              className="font-headline text-[22px] leading-[28px] md:text-headline-md tracking-tight whitespace-nowrap"
              data-design-text-token="headline-md"
            >
              ThirdPlace
            </span>
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-1 lg:gap-2">
            <button
              type="button"
              onMouseEnter={closeMenuImmediate}
              onClick={() => {
                closeMenuImmediate();
                onNavigateHome();
              }}
              className={`px-3 py-1.5 rounded-full font-label text-label-md lg:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                  isRouteActive: isBrowseActive,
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
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onMouseEnter={() => openDropdownFor(item.key)}
                  onClick={() => {
                    if (isOpen) {
                      closeMenuImmediate();
                      item.onHubNavigate();
                    } else {
                      openDropdownFor(item.key);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-label text-label-md lg:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isOpen || item.isRouteActive
                      ? 'text-light-primary bg-light-surface-container'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}

            <button
              type="button"
              onMouseEnter={closeMenuImmediate}
              onClick={() => {
                closeMenuImmediate();
                onNavigateMyDetails();
              }}
              className={`px-3 py-1.5 rounded-full font-label text-label-md lg:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPostActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t('nav.myDetails')}</span>
            </button>

            <button
              type="button"
              onMouseEnter={closeMenuImmediate}
              onClick={() => {
                closeMenuImmediate();
                onNavigateActivity();
              }}
              className={`px-3 py-1.5 rounded-full font-label text-label-md lg:text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActivityActive
                  ? 'text-light-primary bg-light-surface-container'
                  : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{t('nav.myActivity')}</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={locale === 'en' ? 'Switch language to Kiswahili' : 'Switch language to English'}
              className="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-mono text-mono-sm uppercase cursor-pointer transition-colors"
            >
              <Languages className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>{locale === 'en' ? 'SW' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={onClickPostYourDetails}
              data-component-id="button-with-icon"
              data-component-type="button"
              data-component-variant="with-icon"
              className="md:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="font-label text-label-md whitespace-nowrap" data-design-text-token="label-lg">
                {t('nav.postCard')}
              </span>
            </button>

            <button
              type="button"
              onMouseEnter={closeMenuImmediate}
              onClick={() => {
                closeMenuImmediate();
                onClickPostYourDetails();
              }}
              className="hidden md:inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 lg:px-5 py-2 rounded-full bg-light-on-surface text-light-surface-container-lowest hover:bg-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <span className="font-label text-label-md lg:text-label-lg whitespace-nowrap">
                <span className="lg:hidden">{t('nav.postDetailsShort')}</span>
                <span className="hidden lg:inline">{t('nav.postDetails')}</span>
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <MegaMenuPanel
            activeDropdown={activeDropdown}
            activeConfig={activeConfig}
            activePreviewItem={activePreviewItem}
            panelLeft={panelLeft}
            prefersReducedMotion={Boolean(prefersReducedMotion)}
            dataSaver={dataSaver}
            onCancelClose={cancelClose}
            onCloseImmediate={closeMenuImmediate}
            onHoverItem={setHoveredItemId}
          />
        </div>
      </header>
    </>
  );
};
