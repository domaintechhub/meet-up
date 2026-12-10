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
  syncIssue?: boolean;
  syncLoading?: boolean;
  onRetrySync?: () => void;
  onNavigateBrowse: (neighborhood?: string) => void;
  onNavigateOpenTables: () => void;
  onNavigatePost: () => void;
  onSelectNeighbor: (person: Neighbor) => void;
}

export const HomeShowcaseSections: React.FC<HomeShowcaseSectionsProps> = ({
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
  const systemReducedMotion = useReducedMotion();
  const { dataSaver } = usePreferences();
  const prefersReducedMotion = Boolean(systemReducedMotion) || dataSaver;

  // No real content: hide illustrative personas + placeholders; render honest empty state.
  if (neighbors.length === 0 && openTables.length === 0) {
    if (syncIssue) {
      return (
        <div className="w-full pb-12">
          <div className="mx-auto max-w-md rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center">
            <p className="font-title text-title-lg text-light-on-surface">Having trouble loading data</p>
            <p className="mt-2 font-body text-body-md text-light-on-surface-variant">
              We couldn&apos;t reach ThirdPlace right now. Please retry.
            </p>
            {onRetrySync ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="mt-4 min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
              >
                Retry
              </button>
            ) : null}
          </div>
        </div>
      );
    }
    if (syncLoading) {
      return (
        <div className="w-full pb-12">
          <p className="mx-auto max-w-md py-10 text-center font-body text-body-md text-light-on-surface-variant">
            Loading ThirdPlace…
          </p>
        </div>
      );
    }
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
