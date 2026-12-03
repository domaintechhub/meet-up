import React from 'react';
import { PageView } from './Header';

interface MobileBottomNavProps {
  currentView: PageView;
  onNavigateHome: () => void;
  onNavigateBrowse: () => void;
  onNavigateOpenTables: () => void;
  onNavigateMyDetails: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onNavigateHome,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigateMyDetails,
}) => {
  const isHomeActive = currentView === 'home';
  const isBrowseActive = currentView === 'browse' || currentView === 'detail';
  const isOpenTablesActive = currentView === 'open-tables';
  const isPostActive = currentView === 'post';

  const items = [
    {
      id: 'home',
      label: 'Home',
      icon: 'home',
      active: isHomeActive,
      onClick: onNavigateHome,
    },
    {
      id: 'browse',
      label: 'People',
      icon: 'group',
      active: isBrowseActive,
      onClick: onNavigateBrowse,
    },
    {
      id: 'tables',
      label: 'Tables',
      icon: 'local_cafe',
      active: isOpenTablesActive,
      onClick: onNavigateOpenTables,
    },
    {
      id: 'post',
      label: 'My card',
      icon: 'edit_note',
      active: isPostActive,
      onClick: onNavigateMyDetails,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-14 max-w-lg mx-auto">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            aria-current={item.active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl mx-0.5 my-0.5 transition-colors duration-state-change cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-light-primary ${
              item.active
                ? 'text-light-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            {item.active && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-light-primary"
              />
            )}
            <span className="material-symbols-outlined text-[21px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="font-label text-[11px] leading-[14px] tracking-tight whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};
