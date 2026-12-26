import React, { useEffect, useState } from 'react';
import { useT } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import type { GeolocationStatus } from '../hooks/useGeolocation';
import type { Coordinates } from '../types';
import { HomepagePixelParade } from './HomepagePixelParade';
import { HomeShowcaseSections } from './HomeShowcaseSections';
import { MobileHomeView } from './MobileHomeView';
import { PersonalizedFeedSection } from './PersonalizedFeedSection';

interface HomePageProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  userCoords?: Coordinates | null;
  geoStatus?: GeolocationStatus;
  joinedTableIds?: string[];
  waitlistTableIds?: string[];
  favoriteTableIds?: string[];
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
  onRequestLocation?: () => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
  onToggleJoinTable?: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleWaitlistTable?: (tableId: string) => Promise<boolean> | boolean | void;
  onToggleFavoriteTable?: (tableId: string) => Promise<boolean> | boolean | void;
  onRegisterRecreatedTables?: (tables: OpenTable[]) => void;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';

function getInitialIsDesktop(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

export function useIsDesktopViewport(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(getInitialIsDesktop);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    setIsDesktop(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export const HomePage: React.FC<HomePageProps> = ({
  openTables,
  userCoords = null,
  geoStatus = 'idle',
  joinedTableIds = [],
  waitlistTableIds = [],
  favoriteTableIds = [],
  syncIssue = false,
  syncLoading = false,
  onRetrySync,
  onRequestLocation,
  onNavigateOpenTables,
  onNavigatePost,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onRegisterRecreatedTables,
}) => {
  const isDesktop = useIsDesktopViewport();
  const t = useT();

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
      <section
        aria-label="Welcome to ThirdPlace Kenya"
        className="relative w-full bg-white border-b border-light-outline-variant overflow-hidden pt-5 sm:pt-8 md:pt-10 lg:pt-12"
      >
        <div className="relative z-0 w-full px-3 sm:px-6 text-center pointer-events-none select-none">
          <h1
            className="font-headline text-[clamp(2rem,6.6vw,7.4rem)] leading-[0.95] font-medium tracking-[-0.03em] text-light-on-surface text-balance sm:whitespace-nowrap"
            data-design-text-token="display-lg"
          >
            {t('hero.titleLine1')} {t('hero.titleLine2')}
          </h1>
        </div>

        <div className="relative z-10 w-full -mt-4 sm:-mt-[6.5%] md:-mt-[8.2%] lg:-mt-[8.8%] pointer-events-none select-none">
          <img
            src="/assets/aistudio/Joyful_Friends_Group_Selfie_cutout.png"
            alt="Illustrated group of joyful Kenyan friends taking a selfie together"
            width={1630}
            height={965}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="w-full h-auto block"
          />
        </div>
      </section>

      <PersonalizedFeedSection
        openTables={openTables}
        syncLoading={syncLoading}
        userCoords={userCoords}
        geoStatus={geoStatus}
        joinedTableIds={joinedTableIds}
        waitlistTableIds={waitlistTableIds}
        favoriteTableIds={favoriteTableIds}
        onRequestLocation={onRequestLocation}
        onToggleJoinTable={onToggleJoinTable}
        onToggleWaitlistTable={onToggleWaitlistTable}
        onToggleFavoriteTable={onToggleFavoriteTable}
        onRegisterRecreatedTables={onRegisterRecreatedTables}
      />

      {/* Mount only the active viewport tree to avoid duplicate sections & DOM bloat */}
      {isDesktop ? (
        <HomeShowcaseSections
          openTables={openTables}
          syncIssue={syncIssue}
          syncLoading={syncLoading}
          onRetrySync={onRetrySync}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
        />
      ) : (
        <MobileHomeView
          openTables={openTables}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
        />
      )}

      <HomepagePixelParade />
    </main>
  );
};
