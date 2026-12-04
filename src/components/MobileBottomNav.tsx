import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, Coffee, Home, PenLine, Users } from 'lucide-react';
import { useT } from '../contexts/AppPreferencesContext';

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const t = useT();
  const pathname = location.pathname;

  const isHomeActive = pathname === '/';
  const isBrowseActive = pathname.startsWith('/browse') || pathname.startsWith('/people');
  const isOpenTablesActive = pathname.startsWith('/tables');
  const isPostActive = pathname.startsWith('/post');
  const isActivityActive = pathname.startsWith('/me');

  if (pathname === '/browse') {
    return null;
  }

  const items = [
    {
      id: 'home',
      label: t('nav.home'),
      Icon: Home,
      active: isHomeActive,
      onClick: () => navigate('/'),
    },
    {
      id: 'browse',
      label: t('nav.mobilePeople'),
      Icon: Users,
      active: isBrowseActive,
      onClick: () => navigate('/browse'),
    },
    {
      id: 'tables',
      label: t('nav.mobileTables'),
      Icon: Coffee,
      active: isOpenTablesActive,
      onClick: () => navigate('/tables'),
    },
    {
      id: 'post',
      label: t('nav.mobilePost'),
      Icon: PenLine,
      active: isPostActive,
      onClick: () => navigate('/post'),
    },
    {
      id: 'me',
      label: t('nav.mobileActivity'),
      Icon: CalendarCheck,
      active: isActivityActive,
      onClick: () => navigate('/me'),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.Icon;
          return (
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
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-full bg-light-primary"
                />
              )}
              <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
              <span className="font-label text-[11px] leading-[14px] tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
