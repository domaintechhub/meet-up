// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExploreAndFormatsSection } from './ExploreAndFormatsSection';
import { AppPreferencesProvider } from '../../contexts/AppPreferencesContext';

vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
})));
globalThis.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver;
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const baseProps = {
  prefersReducedMotion: true,
  onNavigateBrowse: vi.fn(),
  onNavigateOpenTables: vi.fn(),
  onSelectNeighbor: vi.fn(),
};

describe('ExploreAndFormatsSection empty state', () => {
  it('renders without crashing when there are no neighbors yet', () => {
    expect(() =>
      render(
        <MemoryRouter>
          <AppPreferencesProvider>
            <ExploreAndFormatsSection {...baseProps} neighbors={[]} />
          </AppPreferencesProvider>
        </MemoryRouter>,
      ),
    ).not.toThrow();
  });
});
