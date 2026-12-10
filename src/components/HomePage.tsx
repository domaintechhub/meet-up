import React from 'react';
import { Neighbor, OpenTable } from '../data/neighbors';
import { HeroShowcaseCarousel } from './HeroShowcaseCarousel';
import { HomeShowcaseSections } from './HomeShowcaseSections';
import { MobileHomeView } from './MobileHomeView';
import { PersonalizedFeedSection } from './PersonalizedFeedSection';

interface HomePageProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  neighbors,
  openTables,
  syncIssue = false,
  syncLoading = false,
  onRetrySync,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
      {/* Full-Bleed Interactive Hero Showcase across all devices (matching reference video) */}
      <HeroShowcaseCarousel
        neighbors={neighbors}
        openTablesCount={openTables.length}
        onSelectNeighbor={onSelectNeighbor}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
      />

      <PersonalizedFeedSection
        neighbors={neighbors}
        openTables={openTables}
        onSelectNeighbor={onSelectNeighbor}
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
