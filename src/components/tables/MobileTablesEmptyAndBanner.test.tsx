// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../../contexts/AppPreferencesContext';
import { ConsentBanner } from '../ConsentBanner';
import { MobileTablesExploreView } from './MobileTablesExploreView';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

function renderMobileTables(overrides: Partial<React.ComponentProps<typeof MobileTablesExploreView>> = {}) {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <MobileTablesExploreView
          tables={[]}
          allTables={[]}
          distanceByTableId={new Map()}
          searchQuery=""
          selectedCity="all"
          selectedCategory="all"
          selectedDate="all"
          joinedTableIds={[]}
          favoriteTableIds={[]}
          nearMeActive={false}
          onChangeSearchQuery={vi.fn()}
          onChangeCity={vi.fn()}
          onChangeCategory={vi.fn()}
          onChangeDate={vi.fn()}
          onResetFilters={vi.fn()}
          onOpenPlace={vi.fn()}
          onToggleFavoriteTable={vi.fn()}
          onOpenMap={vi.fn()}
          onOpenHostModal={vi.fn()}
          {...overrides}
        />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('mobile ConsentBanner positioning and MobileTablesExploreView empty states', () => {
  it('positions ConsentBanner above MobileBottomNav on mobile and keeps desktop bottom-4', () => {
    render(
      <MemoryRouter>
        <ConsentBanner />
      </MemoryRouter>,
    );

    const banner = screen.getByRole('region', { name: /Analytics and cookie preferences/i });
    expect(banner.className).toContain('bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.875rem)]');
    expect(banner.className).toContain('md:bottom-4');
    expect(banner.className).toContain('z-[44]');
    expect(banner.className).toContain('md:z-[90]');
  });

  it('shows backend error + Retry without Clear filters when sync fails and no filters are applied', () => {
    const onRetrySync = vi.fn();
    renderMobileTables({ syncIssue: true, onRetrySync });

    expect(screen.getByText(/Having trouble loading tables/i)).toBeInTheDocument();
    expect(screen.queryByText(/No matching tables found/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Clear filters/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));
    expect(onRetrySync).toHaveBeenCalledTimes(1);
  });

  it('shows empty directory + Host a table when no filters are active and backend returned 0 tables', () => {
    const onOpenHostModal = vi.fn();
    renderMobileTables({ onOpenHostModal });

    expect(screen.getByText(/No open tables yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/No matching tables found/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Clear filters/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Host a table/i })[0]);
    expect(onOpenHostModal).toHaveBeenCalledTimes(1);
  });

  it('shows filtered empty state + Clear filters when filters are applied and 0 tables match', () => {
    const onResetFilters = vi.fn();
    renderMobileTables({
      selectedCategory: 'Parks & Trails',
      hasActiveFilters: true,
      onResetFilters,
    });

    expect(screen.getByText(/No matching tables found/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(onResetFilters).toHaveBeenCalledTimes(1);
  });
});
