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
    <main className="flex-1 flex flex-col">
      {/* Dedicated Mobile Experience (not a copy-paste of desktop) */}
      <MobileHomeView
        neighbors={neighbors}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      {/* Desktop & Tablet Experience (header & showcase preserved) */}
      <div className="hidden md:flex md:flex-col">
        <HeroShowcaseCarousel
          neighbors={neighbors}
          onSelectNeighbor={onSelectNeighbor}
          onNavigateBrowse={onNavigateBrowse}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
        />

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
