import React from 'react';
import { Neighbor, OpenTable } from '../data/neighbors';
import type { GeolocationStatus } from '../hooks/useGeolocation';
import type { Coordinates } from '../types';
import { HeroShowcaseCarousel } from './HeroShowcaseCarousel';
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
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
      {/* Full-Bleed Interactive Hero Showcase across all devices (matching reference video) */}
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

      {/* Tailored Mobile Experience (< 768px) */}
      <MobileHomeView
        neighbors={neighbors}
        openTables={openTables}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      {/* Desktop & Tablet Scroll Showcase Sections (>= 768px) */}
      <div className="hidden md:flex md:flex-col">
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
      </div>
    </main>
  );
};
