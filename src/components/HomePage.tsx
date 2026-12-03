import React from 'react';
import { Neighbor } from '../data/neighbors';
import { HeroShowcaseCarousel } from './HeroShowcaseCarousel';
import { HomeShowcaseSections } from './HomeShowcaseSections';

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
    <main className="flex-1 flex flex-col">
      {/* 1. Full-Bleed Interactive Hero Showcase (unchanged) */}
      <HeroShowcaseCarousel
        neighbors={neighbors}
        onSelectNeighbor={onSelectNeighbor}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
      />

      {/* 2. Interactive Scroll & Click Showcase Sections */}
      <HomeShowcaseSections
        neighbors={neighbors}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />
    </main>
  );
};
