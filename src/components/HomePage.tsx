import React, { useEffect, useState } from 'react';
import { Neighbor, OpenTable } from '../data/neighbors';
import type { GeolocationStatus } from '../hooks/useGeolocation';
import type { Coordinates } from '../types';
import { HeroShowcaseCarousel } from './HeroShowcaseCarousel';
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
  neighbors,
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
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
  onToggleJoinTable,
  onToggleWaitlistTable,
  onToggleFavoriteTable,
  onRegisterRecreatedTables,
}) => {
  const isDesktop = useIsDesktopViewport();

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
      {/* Full-Bleed Interactive Hero Showcase across all devices */}
      <HeroShowcaseCarousel
        neighbors={neighbors}
        openTables={openTables}
        onSelectNeighbor={onSelectNeighbor}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
      />

      <PersonalizedFeedSection
        neighbors={neighbors}
        openTables={openTables}
        syncLoading={syncLoading}
        userCoords={userCoords}
        geoStatus={geoStatus}
        joinedTableIds={joinedTableIds}
        waitlistTableIds={waitlistTableIds}
        favoriteTableIds={favoriteTableIds}
        onRequestLocation={onRequestLocation}
        onSelectNeighbor={onSelectNeighbor}
        onToggleJoinTable={onToggleJoinTable}
        onToggleWaitlistTable={onToggleWaitlistTable}
        onToggleFavoriteTable={onToggleFavoriteTable}
        onRegisterRecreatedTables={onRegisterRecreatedTables}
      />

      {/* Mount only the active viewport tree to avoid duplicate sections & DOM bloat */}
      {isDesktop ? (
        <HomeShowcaseSections
          neighbors={neighbors}
          openTables={openTables}
          syncIssue={syncIssue}
          syncLoading={syncLoading}
          onRetrySync={onRetrySync}
          onNavigateBrowse={onNavigateBrowse}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
          onSelectNeighbor={onSelectNeighbor}
        />
      ) : (
        <MobileHomeView
          neighbors={neighbors}
          openTables={openTables}
          onNavigateBrowse={onNavigateBrowse}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
          onSelectNeighbor={onSelectNeighbor}
        />
      )}

      <HomepagePixelParade />
    </main>
  );
};
