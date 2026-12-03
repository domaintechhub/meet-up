import React from 'react';

export type PageView = 'home' | 'browse' | 'open-tables' | 'detail' | 'post';

interface HeaderProps {
  currentView: PageView;
  onNavigateHome: () => void;
  onNavigateBrowse: () => void;
  onNavigateOpenTables: () => void;
  onNavigateMyDetails: () => void;
  onClickPostYourDetails: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onNavigateHome,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigateMyDetails,
  onClickPostYourDetails,
}) => {
  const isHomeActive = currentView === 'home';
  const isBrowseActive = currentView === 'browse' || currentView === 'detail';
  const isOpenTablesActive = currentView === 'open-tables';
  const isPostActive = currentView === 'post';

  return (
    <header className="relative md:sticky md:top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin h-14 md:h-16 flex items-center justify-between gap-4 md:gap-gutter-xl">
        <div className="flex items-center gap-gutter-xl">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 min-h-[44px] text-light-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px] md:text-[24px] text-light-primary" aria-hidden="true">
              local_cafe
            </span>
            <span className="font-headline text-[22px] leading-[28px] md:text-headline-md tracking-tight whitespace-nowrap" data-design-text-token="headline-md">
              ThirdPlace
            </span>
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-lg">
            <button
              type="button"
              onClick={onNavigateHome}
              className={`font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                isHomeActive
                  ? 'text-light-primary border-b-2 border-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
              data-design-text-token="label-lg"
            >
              Home
            </button>
            <button
              type="button"
              onClick={onNavigateBrowse}
              className={`font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                isBrowseActive
                  ? 'text-light-primary border-b-2 border-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
              data-design-text-token="label-lg"
            >
              Browse people
            </button>
            <button
              type="button"
              onClick={onNavigateOpenTables}
              className={`font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                isOpenTablesActive
                  ? 'text-light-primary border-b-2 border-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
              data-design-text-token="label-lg"
            >
              Open tables
            </button>
            <button
              type="button"
              onClick={onNavigateMyDetails}
              className={`font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                isPostActive
                  ? 'text-light-primary border-b-2 border-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
              data-design-text-token="label-lg"
            >
              My details
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={onClickPostYourDetails}
            data-component-id="button-with-icon"
            data-component-type="button"
            data-component-variant="with-icon"
            className="inline-flex items-center justify-center gap-1.5 md:gap-2 min-h-[40px] md:min-h-[42px] px-3.5 md:px-5 py-2 md:py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add_circle
            </span>
            <span className="font-label text-label-md md:text-label-lg whitespace-nowrap sm:hidden" data-design-text-token="label-lg">
              Post card
            </span>
            <span className="hidden sm:inline font-label text-label-lg whitespace-nowrap" data-design-text-token="label-lg">
              Post your details
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
