import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export type PageView = 'home' | 'browse' | 'open-tables' | 'detail' | 'post';

interface HeaderProps {
  currentView: PageView;
  onNavigateHome: () => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigateMyDetails: () => void;
  onClickPostYourDetails: () => void;
}

type DropdownKey = 'people' | 'tables' | 'cities';

interface MenuItemLink {
  id: string;
  label: string;
  previewTitle: string;
  previewMeta: string;
  imageUrl: string;
  action: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onNavigateHome,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigateMyDetails,
  onClickPostYourDetails,
}) => {
  const prefersReducedMotion = useReducedMotion();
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

  const isHomeActive = currentView === 'home';
  const isBrowseActive = currentView === 'browse' || currentView === 'detail';
  const isOpenTablesActive = currentView === 'open-tables';
  const isPostActive = currentView === 'post';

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

  const getPanelWidth = (key: DropdownKey) => {
    if (key === 'people') return 560;
    if (key === 'tables') return 460;
    return 430;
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

  const menuData: Record<
    DropdownKey,
    {
      columns: Array<{ heading?: string; items: MenuItemLink[] }>;
      ctaLabel: string;
      onCta: () => void;
    }
  > = {
    people: {
      columns: [
        {
          heading: 'By activity',
          items: [
            {
              id: 'p-coffee',
              label: 'Coffee & chai',
              previewTitle: 'Nyeri AA & Sketching',
              previewMeta: 'The Arbor · Kilimani',
              imageUrl: '/src/assets/images/kenya_neighbor_wanjiku_1796143020971.jpg',
              action: () => onNavigateBrowse('all'),
            },
            {
              id: 'p-walks',
              label: 'Nature walks',
              previewTitle: 'Karura Waterfall Loop',
              previewMeta: 'Karura Gate A · Lavington',
              imageUrl: '/src/assets/images/kenya_karura_walk_1796143848321.jpg',
              action: () => onNavigateBrowse('Lavington'),
            },
            {
              id: 'p-games',
              label: 'Board games & Bao',
              previewTitle: 'Bao & Board Games',
              previewMeta: 'Artcaffe · Westlands',
              imageUrl: '/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg',
              action: () => onNavigateBrowse('Westlands'),
            },
            {
              id: 'p-cowork',
              label: 'Co-working',
              previewTitle: 'Kahawa & Co-working',
              previewMeta: 'Cafesserie · Nyali',
              imageUrl: '/src/assets/images/kenya_neighbor_amina_1796143021986.jpg',
              action: () => onNavigateBrowse('Nyali, Mombasa'),
            },
          ],
        },
        {
          heading: 'Directory',
          items: [
            {
              id: 'p-all',
              label: 'Browse all neighbors',
              previewTitle: 'Kenyan Neighbors Nearby',
              previewMeta: 'Nairobi, Mombasa & Kisumu',
              imageUrl: '/src/assets/images/kenya_neighbor_kamau_1796143022057.jpg',
              action: () => onNavigateBrowse('all'),
            },
            {
              id: 'p-today',
              label: 'Free today',
              previewTitle: 'Meet Today in Person',
              previewMeta: 'Open afternoon slots',
              imageUrl: '/src/assets/images/kenya_neighbor_zawadi_1796143023350.jpg',
              action: () => onNavigateBrowse('all'),
            },
            {
              id: 'p-post',
              label: 'Post your availability',
              previewTitle: 'Share Your Free Hours',
              previewMeta: 'Takes 60 seconds',
              imageUrl: '/src/assets/images/kenya_neighbor_otieno_1796143020967.jpg',
              action: onNavigateMyDetails,
            },
          ],
        },
      ],
      ctaLabel: 'Browse all people',
      onCta: () => onNavigateBrowse('all'),
    },
    tables: {
      columns: [
        {
          items: [
            {
              id: 't-arbor',
              label: 'The Arbor Courtyard',
              previewTitle: 'The Arbor Courtyard',
              previewMeta: 'Kilimani · Garden coffee',
              imageUrl: '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
              action: onNavigateOpenTables,
            },
            {
              id: 't-karura',
              label: 'Karura River Cafe',
              previewTitle: 'Karura River Cafe',
              previewMeta: 'Limuru Rd · Trail & mandazi',
              imageUrl: '/src/assets/images/place_karura_river_cafe_1796146368601.jpg',
              action: onNavigateOpenTables,
            },
            {
              id: 't-k1',
              label: 'K1 Klubhouse Courtyard',
              previewTitle: 'K1 Klubhouse Courtyard',
              previewMeta: 'Parklands · Sunday market',
              imageUrl: '/src/assets/images/place_k1_courtyard_1796146369470.jpg',
              action: onNavigateOpenTables,
            },
            {
              id: 't-dunga',
              label: 'Dunga Hill Camp',
              previewTitle: 'Dunga Hill Camp',
              previewMeta: 'Kisumu · Lake sunset',
              imageUrl: '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
              action: onNavigateOpenTables,
            },
            {
              id: 't-oldtown',
              label: 'Old Town Mombasa',
              previewTitle: 'Old Town & Jahazi House',
              previewMeta: 'Mombasa · Spiced kahawa',
              imageUrl: '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
              action: onNavigateOpenTables,
            },
          ],
        },
      ],
      ctaLabel: 'Explore open tables',
      onCta: onNavigateOpenTables,
    },
    cities: {
      columns: [
        {
          items: [
            {
              id: 'c-kilimani',
              label: 'Nairobi · Kilimani',
              previewTitle: 'Kilimani',
              previewMeta: 'Garden cafes & sketchbooks',
              imageUrl: '/src/assets/images/place_arbor_kilimani_1796146368388.jpg',
              action: () => onNavigateBrowse('Kilimani'),
            },
            {
              id: 'c-westlands',
              label: 'Nairobi · Westlands',
              previewTitle: 'Westlands',
              previewMeta: 'Bao nights & coffee tables',
              imageUrl: '/src/assets/images/kenya_bao_coffee_table_1796143847087.jpg',
              action: () => onNavigateBrowse('Westlands'),
            },
            {
              id: 'c-lavington',
              label: 'Nairobi · Lavington',
              previewTitle: 'Lavington & Karura',
              previewMeta: 'Shaded forest walks',
              imageUrl: '/src/assets/images/place_karura_river_cafe_1796146368601.jpg',
              action: () => onNavigateBrowse('Lavington'),
            },
            {
              id: 'c-karen',
              label: 'Nairobi · Karen',
              previewTitle: 'Karen',
              previewMeta: 'Bookshops & Arboretum',
              imageUrl: '/src/assets/images/place_arboretum_nairobi_1796146368022.jpg',
              action: () => onNavigateBrowse('Karen'),
            },
            {
              id: 'c-nyali',
              label: 'Mombasa · Nyali',
              previewTitle: 'Nyali & Old Town',
              previewMeta: 'Coastal kahawa & co-working',
              imageUrl: '/src/assets/images/place_oldtown_mombasa_1796146370686.jpg',
              action: () => onNavigateBrowse('Nyali, Mombasa'),
            },
            {
              id: 'c-kisumu',
              label: 'Kisumu · Milimani',
              previewTitle: 'Milimani & Dunga Hill',
              previewMeta: 'Lakeside walks & chess',
              imageUrl: '/src/assets/images/place_dunga_kisumu_1796146369962.jpg',
              action: () => onNavigateBrowse('Milimani, Kisumu'),
            },
          ],
        },
      ],
      ctaLabel: 'See all neighborhoods',
      onCta: () => onNavigateBrowse('all'),
    },
  };

  const activeConfig = activeDropdown ? menuData[activeDropdown] : null;
  const allActiveItems = activeConfig ? activeConfig.columns.flatMap((c) => c.items) : [];
  const activePreviewItem =
    allActiveItems.find((item) => item.id === hoveredItemId) || allActiveItems[0] || null;

  return (
    <>
      {/* Full-Page Blur Backdrop when Desktop/Tablet Mega-Menu is Open */}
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
        className="relative md:sticky md:top-0 z-30 bg-light-surface-container-lowest/95 md:backdrop-blur-md border-b border-light-outline-variant text-light-on-surface transition-colors duration-200"
      >
        <div
          ref={headerContainerRef}
          className="relative max-w-[1280px] mx-auto px-gutter-md md:px-page-margin h-14 md:h-16 flex items-center justify-between gap-4 md:gap-6"
        >
          {/* Left Zone: Brand Wordmark */}
          <button
            type="button"
            data-no-glass="true"
            onClick={() => {
              closeMenuImmediate();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] text-light-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-[22px] md:text-[24px] text-light-primary"
              aria-hidden="true"
            >
              local_cafe
            </span>
            <span
              className="font-headline text-[22px] leading-[28px] md:text-headline-md tracking-tight whitespace-nowrap"
              data-design-text-token="headline-md"
            >
              ThirdPlace
            </span>
          </button>

          {/* Center Zone: Desktop & Tablet Navigation with Morphing Mega-Menus */}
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
              <span>Home</span>
            </button>

            {(
              [
                { key: 'people' as const, label: 'People', isRouteActive: isBrowseActive },
                { key: 'tables' as const, label: 'Tables', isRouteActive: isOpenTablesActive },
                { key: 'cities' as const, label: 'Cities', isRouteActive: false },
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
                  <span
                    className={`material-symbols-outlined text-[16px] transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  >
                    keyboard_arrow_down
                  </span>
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
              <span>My details</span>
            </button>
          </nav>

          {/* Right Zone: Primary Action Button (Mobile stays unchanged, Desktop/Tablet matches video pill) */}
          <div className="flex items-center gap-gutter-sm shrink-0">
            {/* Mobile (< 768px) unchanged button */}
            <button
              type="button"
              onClick={onClickPostYourDetails}
              data-component-id="button-with-icon"
              data-component-type="button"
              data-component-variant="with-icon"
              className="md:hidden inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_circle
              </span>
              <span className="font-label text-label-md whitespace-nowrap" data-design-text-token="label-lg">
                Post card
              </span>
            </button>

            {/* Desktop & Tablet (>= 768px) pill CTA */}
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
                <span className="lg:hidden">Post details</span>
                <span className="hidden lg:inline">Post your details</span>
              </span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          {/* Morphing Mega-Menu Dropdown Panel (Desktop & Tablet only) */}
          <AnimatePresence>
            {activeDropdown && activeConfig && (
              <motion.div
                onMouseEnter={cancelClose}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: -6, scale: 0.98, x: panelLeft, width: getPanelWidth(activeDropdown) }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  x: panelLeft,
                  width: getPanelWidth(activeDropdown),
                }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{
                  x: { type: 'spring', stiffness: 420, damping: 34 },
                  width: { type: 'spring', stiffness: 420, damping: 34 },
                  opacity: { duration: 0.16 },
                  scale: { duration: 0.16 },
                }}
                style={{ left: 0 }}
                className="hidden md:block absolute top-full pt-2.5 z-40 max-w-[calc(100%-32px)]"
              >
                <div className="bg-white text-[#231917] rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.3)] border border-black/10 p-5 flex items-stretch justify-between gap-5 overflow-hidden">
                  {/* Left: Typographic Menu Columns */}
                  <div
                    className={`flex-1 min-w-0 grid gap-5 ${
                      activeConfig.columns.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {activeConfig.columns.map((col, colIdx) => (
                      <div key={colIdx} className="flex flex-col gap-1.5 min-w-0">
                        {col.heading && (
                          <span className="font-mono text-[11px] text-[#755F59] px-2 pb-1">
                            {col.heading}
                          </span>
                        )}
                        <div className="flex flex-col gap-0.5">
                          {col.items.map((item) => {
                            const isItemActive = activePreviewItem?.id === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onMouseEnter={() => setHoveredItemId(item.id)}
                                onFocus={() => setHoveredItemId(item.id)}
                                onClick={() => {
                                  closeMenuImmediate();
                                  item.action();
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg font-title text-[14px] leading-[20px] transition-colors cursor-pointer truncate ${
                                  isItemActive
                                    ? 'bg-[#FFF1ED] text-[#9D3D26]'
                                    : 'text-[#231917] hover:bg-[#FFF8F6] hover:text-[#9D3D26]'
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Right: Dynamic Visual Preview Card (matching 00:01 - 00:06) */}
                  {activePreviewItem && (
                    <button
                      type="button"
                      data-no-glass="true"
                      onClick={() => {
                        closeMenuImmediate();
                        activePreviewItem.action();
                      }}
                      className="group relative w-[205px] lg:w-[225px] aspect-[4/3.4] rounded-xl overflow-hidden bg-[#231917] shrink-0 text-left cursor-pointer border border-black/10"
                    >
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={activePreviewItem.imageUrl}
                          src={activePreviewItem.imageUrl}
                          alt={activePreviewItem.previewTitle}
                          referrerPolicy="no-referrer"
                          initial={prefersReducedMotion ? false : { opacity: 0.45, scale: 1.03 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0.45 }}
                          transition={{ duration: 0.22 }}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                      </AnimatePresence>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2 text-white">
                        <div className="min-w-0">
                          <p className="font-title text-[13px] leading-[17px] font-semibold truncate">
                            {activePreviewItem.previewTitle}
                          </p>
                          <p className="font-mono text-[10px] text-white/80 truncate">
                            {activePreviewItem.previewMeta}
                          </p>
                        </div>
                        <span
                          className="w-7 h-7 rounded-full bg-white text-[#231917] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform"
                          aria-hidden="true"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            arrow_forward
                          </span>
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
};
