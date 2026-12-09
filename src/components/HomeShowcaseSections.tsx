import React from 'react';
import { useReducedMotion } from 'motion/react';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { Neighbor, OpenTable } from '../data/neighbors';
import { ExplodedAssemblySection, StaggeredParallaxGallery } from './home/ExplodedAssemblySection';
import { ExploreAndFormatsSection } from './home/ExploreAndFormatsSection';
import { GatewaySpotlightSection } from './home/GatewaySpotlightSection';
import { NeighborsMarqueeAndBento } from './home/NeighborsMarqueeAndBento';
import { RhythmFanSection } from './home/RhythmFanSection';
import { SplitDeckSection } from './home/SplitDeckSection';

interface HomeShowcaseSectionsProps {
  neighbors: Neighbor[];
  openTables: OpenTable[];
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

export const HomeShowcaseSections: React.FC<HomeShowcaseSectionsProps> = ({
  neighbors,
  openTables,
  onNavigateBrowse,
  onNavigateOpenTables,
  onNavigatePost,
  onSelectNeighbor,
}) => {
  const systemReducedMotion = useReducedMotion();
  const { dataSaver } = usePreferences();
  const prefersReducedMotion = Boolean(systemReducedMotion) || dataSaver;

  // No real content: hide illustrative personas + placeholders; render honest empty state.
  if (neighbors.length === 0 && openTables.length === 0) {
    return (
      <div className="w-full pb-12">
        <SplitDeckSection
          neighbors={neighbors}
          prefersReducedMotion={prefersReducedMotion}
          onNavigateBrowse={onNavigateBrowse}
          onNavigateOpenTables={onNavigateOpenTables}
          onNavigatePost={onNavigatePost}
          onSelectNeighbor={onSelectNeighbor}
        />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-16 md:gap-24 pb-12 overflow-x-clip">
      <SplitDeckSection
        neighbors={neighbors}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      <ExplodedAssemblySection
        onNavigatePost={onNavigatePost}
        onNavigateOpenTables={onNavigateOpenTables}
        prefersReducedMotion={prefersReducedMotion}
      />

      <StaggeredParallaxGallery
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        prefersReducedMotion={prefersReducedMotion}
      />

      <GatewaySpotlightSection
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
      />

      <RhythmFanSection
        neighbors={neighbors}
        openTables={openTables}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateOpenTables={onNavigateOpenTables}
        onNavigatePost={onNavigatePost}
        onSelectNeighbor={onSelectNeighbor}
      />

      <NeighborsMarqueeAndBento
        neighbors={neighbors}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onSelectNeighbor={onSelectNeighbor}
      />

      <ExploreAndFormatsSection
        neighbors={neighbors}
        prefersReducedMotion={prefersReducedMotion}
        onNavigateBrowse={onNavigateBrowse}
        onNavigateOpenTables={onNavigateOpenTables}
        onSelectNeighbor={onSelectNeighbor}
      />
    </div>
  );
};
