import React from 'react';
import { Neighbor } from '../data/neighbors';
import { HeroShowcaseCarousel } from './HeroShowcaseCarousel';
import { HomeShowcaseSections } from './HomeShowcaseSections';
import { MobileHomeView } from './MobileHomeView';

interface HomePageProps {
  neighbors: Neighbor[];
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  neighbors,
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
        onSelectNeighbor={onSelectNeighbor}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
      />

      {/* Tailored Mobile Experience (< 768px) */}
      <MobileHomeView
        neighbors={neighbors}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      {/* Desktop & Tablet Scroll Showcase Sections (>= 768px) */}
      <div className="hidden md:flex md:flex-col">
        <HomeShowcaseSections
          neighbors={neighbors}
          onNavigateBrowse={onNavigateBrowse}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
          onSelectNeighbor={onSelectNeighbor}
        />
      </div>
    </main>
  );
};
