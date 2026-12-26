// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AboutPage } from './AboutPage';
import { BrowseRibbonHero } from './BrowseRibbonHero';
import { ContactPage } from './ContactPage';
import { MobileHomeView } from './MobileHomeView';
import { PrivacyPage } from './PrivacyPage';
import { SafetyPage } from './SafetyPage';
import { TermsPage } from './TermsPage';

beforeAll(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

function renderWithRouter(node: React.ReactNode) {
  return render(<MemoryRouter><AppPreferencesProvider>{node}</AppPreferencesProvider></MemoryRouter>);
}

describe('launch content safety', () => {
  it('renders no invented mobile people, places, schedules, or claims', () => {
    const { container } = renderWithRouter(
      <MobileHomeView
        neighbors={[]}
        openTables={[]}
        onNavigateBrowse={vi.fn()}
        onNavigateOpenTables={vi.fn()}
        onNavigatePost={vi.fn()}
        onSelectNeighbor={vi.fn()}
      />,
    );
    const output = container.textContent ?? '';
    expect(output).toContain('Cities & neighborhoods');
    expect(output).not.toContain('No neighbors available yet');
    expect(output).toContain('No upcoming hosted open tables yet');
    for (const invented of [
      'Wanjiku Kamau',
      'The Arbor Courtyard',
      'Today · 3:30 PM',
      '3:30 PM pour-over',
      'Free today',
      'Karura Forest',
      'K1 Courtyard',
      'Dunga Hill',
      'Artcaffe',
    ]) {
      expect(output).not.toContain(invented);
    }
  });

  it('adds no invented spotlight tiles when Browse has no real members', () => {
    const { container } = renderWithRouter(
      <BrowseRibbonHero
        neighbors={[]}
        onSelectNeighbor={vi.fn()}
        onOpenPostModal={vi.fn()}
        onScrollToDirectory={vi.fn()}
        onQuickFilter={vi.fn()}
      />,
    );
    const output = container.textContent ?? '';
    for (const invented of ['Artcaffe', 'Dunga Sunset', 'The Arbor', 'Kahawa', 'K1 tables']) {
      expect(output).not.toContain(invented);
    }
  });

  it('removes unfinished legal placeholders and unsupported claims', () => {
    const { container } = renderWithRouter(
      <>
        <AboutPage />
        <ContactPage />
        <PrivacyPage />
        <TermsPage />
        <SafetyPage />
      </>,
    );
    const output = container.textContent ?? '';
    expect(output).not.toMatch(/\[Confirm/i);
    expect(output).not.toContain('[Confirm…]');
    expect(output).not.toContain('Continue in local demo mode');
    expect(output).not.toMatch(/Draft for legal review/i);
    expect(output).not.toMatch(/reviewed by qualified counsel/i);
    expect(output).not.toMatch(/not legal advice/i);
  });
});
