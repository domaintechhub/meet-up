// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import type { OpenTable } from '../data/neighbors';
import { ANALYTICS_CONSENT_KEY, GTM_CONTAINER_ID } from '../lib/analyticsConsent';
import { recreateOpenPlaceFromPlaceResult } from '../lib/nearbyOpenPlaces';
import { BrowseFilterBar } from './browse/BrowseFilterBar';
import { ConsentBanner } from './ConsentBanner';
import { Footer } from './Footer';
import { OpenTablesJournalHero } from './OpenTablesJournalHero';
import { SettingsPage } from './SettingsPage';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

vi.mock('../supabaseClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../supabaseClient')>();
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        resetPasswordForEmail: vi.fn(),
        updateUser: vi.fn(),
        resend: vi.fn(),
        signOut: vi.fn(),
      },
    },
  };
});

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
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.querySelectorAll(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`).forEach((el) => el.remove());
});

const OSM_HERO_SPOT: OpenTable = {
  id: 'nearby-osm-java-kilimani',
  title: 'Suggested public place',
  placeName: 'Java House Kilimani',
  city: 'Nairobi',
  area: 'Kilimani',
  address: 'Argwings Kodhek Rd, Kilimani',
  coords: { lat: -1.2896, lng: 36.7831 },
  category: 'Cafes & Chai',
  locationAndTime: 'Kilimani, Nairobi · Suggested public place',
  schedule: 'Suggested public place · not a hosted event',
  goingCount: 'Not a hosted event',
  goingNum: 0,
  capacity: 0,
  entryFeeKes: 0,
  imageUrl: '',
  description: 'Suggested public place at Java House Kilimani. Not a hosted event.',
  whyVisit: 'Suggested public café spot at Java House Kilimani. Not a hosted event.',
  highlights: ['Suggested public place', 'Tea, coffee & light bites', 'Confirm hours'],
  bestTime: 'Daily 7am – 10pm',
  entryInfo: 'Free entry · order your own cup at the counter',
  hostName: 'Suggested public place',
  createdAtIso: '2026-12-20T09:00:00.000Z',
  status: 'open',
  isOwnTable: false,
  placeSource: 'osm',
};

describe('Phase 3 tablet & accessibility polish', () => {
  it('stacks /browse search above a 3-column select row at tablet width with 44px controls', () => {
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <BrowseFilterBar
            searchQuery=""
            selectedNeighborhood="all"
            selectedTopics={[]}
            freeTodayOnly={false}
            sortBy="soonest"
            radiusKm={null}
            preferredArea={null}
            geoStatus="idle"
            geoError={null}
            onChangeSearch={vi.fn()}
            onChangeNeighborhood={vi.fn()}
            onChangeSort={vi.fn()}
            onChangeRadius={vi.fn()}
            onChangePreferredArea={vi.fn()}
            onToggleFreeToday={vi.fn()}
            onToggleTopic={vi.fn()}
            onRequestLocation={vi.fn()}
            onClearLocation={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const searchInput = document.getElementById('search-input')!;
    const neighborhoodSelect = document.getElementById('neighborhood-select')!;
    const radiusSelect = document.getElementById('radius-select')!;
    const sortSelect = document.getElementById('sort-select')!;

    expect(searchInput.className).toContain('min-h-[44px]');
    expect(neighborhoodSelect.className).toContain('min-h-[44px]');
    expect(radiusSelect.className).toContain('min-h-[44px]');
    expect(sortSelect.className).toContain('min-h-[44px]');

    const searchCol = searchInput.closest('.lg\\:col-span-4');
    expect(searchCol).not.toBeNull();
    const selectsRow = neighborhoodSelect.closest('.sm\\:grid-cols-3');
    expect(selectsRow).not.toBeNull();
    expect(selectsRow!.contains(radiusSelect)).toBe(true);
    expect(selectsRow!.contains(sortSelect)).toBe(true);
  });

  it('prevents hero-card truncation and removes misleading Free entry cafe copy', () => {
    const recreated = recreateOpenPlaceFromPlaceResult({
      id: 'node-123',
      source: 'osm',
      name: 'Java House',
      city: 'Nairobi',
      area: 'Kilimani',
      address: 'Argwings Kodhek Rd, Nairobi',
      coords: { lat: -1.2896, lng: 36.7831 },
      category: 'Cafes & Chai',
      attribution: '© OpenStreetMap contributors',
    });
    expect(recreated.entryInfo).not.toMatch(/Free entry/i);

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <OpenTablesJournalHero
            tables={[OSM_HERO_SPOT]}
            joinedTableIds={[]}
            onSelectPlace={vi.fn()}
            onToggleJoinTable={vi.fn()}
            onOpenHostModal={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText(/order your own cup/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Free entry/i)).not.toBeInTheDocument();
    expect(screen.getAllByText('Open public venue').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Confirm pricing onsite').length).toBeGreaterThanOrEqual(1);

    const disclaimers = screen.getAllByText('Suggested public place · not a hosted event');
    expect(disclaimers.length).toBeGreaterThanOrEqual(1);
    for (const node of disclaimers) {
      expect(node.className).toContain('text-pretty');
      expect(node.className).not.toContain('truncate');
      expect(node.className).not.toContain('line-clamp-1');
    }
  });

  it('enlarges checkboxes and inline auth/footer tap targets to 44x44px', () => {
    const { unmount: unmountSignUp } = render(
      <MemoryRouter initialEntries={['/signup']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <SignUpPage />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const ageCheckbox = document.getElementById('signup-age-18')!;
    const termsCheckbox = document.getElementById('signup-terms')!;
    expect(ageCheckbox.className).toContain('w-11');
    expect(ageCheckbox.className).toContain('h-11');
    expect(termsCheckbox.className).toContain('w-11');
    expect(termsCheckbox.className).toContain('h-11');

    const signInLink = screen.getByRole('link', { name: /^Sign in$/i });
    expect(signInLink.className).toContain('min-h-[44px]');
    expect(signInLink.className).toContain('min-w-[44px]');
    unmountSignUp();

    const { unmount: unmountSignIn } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <SignInPage />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const forgotBtn = screen.getByRole('button', { name: /Forgot password\?/i });
    expect(forgotBtn.className).toContain('min-h-[44px]');
    expect(forgotBtn.className).toContain('min-w-[44px]');

    const signUpLink = screen.getByRole('link', { name: /^Sign up$/i });
    expect(signUpLink.className).toContain('min-h-[44px]');
    expect(signUpLink.className).toContain('min-w-[44px]');
    unmountSignIn();

    const { unmount: unmountSettings } = render(
      <MemoryRouter initialEntries={['/settings']}>
        <AuthProvider>
          <AppPreferencesProvider>
            <SettingsPage />
          </AppPreferencesProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const settingsCheckboxes = screen.getAllByRole('checkbox');
    expect(settingsCheckboxes.length).toBeGreaterThanOrEqual(2);
    for (const cb of settingsCheckboxes) {
      expect(cb.className).toContain('w-11');
      expect(cb.className).toContain('h-11');
    }
    unmountSettings();

    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <Footer />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const cookieBtn = screen.getByRole('button', { name: /Cookie settings/i });
    expect(cookieBtn.className).toContain('min-h-[44px]');
    expect(cookieBtn.className).toContain('min-w-[44px]');
  });

  it('persists cookie reject, reopens from footer Cookie settings, and loads GTM only on accept', () => {
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <Footer />
          <ConsentBanner />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('region', { name: /Analytics and cookie preferences/i })).toBeInTheDocument();
    expect(document.querySelector(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Reject optional/i }));
    expect(window.localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBe('rejected');
    expect(screen.queryByRole('region', { name: /Analytics and cookie preferences/i })).not.toBeInTheDocument();
    expect(document.querySelector(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Cookie settings/i }));
    expect(screen.getByRole('region', { name: /Analytics and cookie preferences/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Accept analytics/i }));
    expect(window.localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBe('accepted');
    expect(document.querySelector(`script[data-tp-gtm="${GTM_CONTAINER_ID}"]`)).not.toBeNull();
  });
});
