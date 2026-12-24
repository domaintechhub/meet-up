// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Footer } from '../components/Footer';
import { PersonDetail } from '../components/PersonDetail';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import type { Neighbor } from '../data/neighbors';
import { STORAGE_KEYS } from './storageKeys';
import { TRANSLATIONS, translate } from './i18n';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('I13 Copy & i18n parity', () => {
  it('maintains >=95% Swahili key parity and matching interpolation variables', () => {
    const enDict = TRANSLATIONS.en as Record<string, string>;
    const swDict = TRANSLATIONS.sw as Record<string, string>;
    const enKeys = Object.keys(enDict);
    const missing = enKeys.filter((k) => !swDict[k] || !String(swDict[k]).trim());
    const coverage = ((enKeys.length - missing.length) / enKeys.length) * 100;

    expect(missing).toEqual([]);
    expect(coverage).toBeGreaterThanOrEqual(95);

    const varsOf = (s: string) => (s.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(',');
    for (const key of enKeys) {
      expect(varsOf(swDict[key])).toBe(varsOf(enDict[key]));
    }
  });

  it('fixes the PersonDetail grammar typo and localizes the prompt', () => {
    const person: Neighbor = {
      id: 'test-member-1',
      name: 'Kilimani Neighbor',
      avatarUrl: '',
      neighborhood: 'Kilimani',
      coords: { lat: -1.2896, lng: 36.7831 },
      distanceLabel: 'Kilimani · 0.5 km',
      memberSinceIso: '2026-01-01T09:00:00.000Z',
      memberSince: 'Kilimani · Jan 2026',
      statusLabel: 'Free today',
      freeToday: true,
      cardBio: 'Coffee and reading.',
      fullBio: 'Coffee and reading.',
      tags: ['Kenyan coffee'],
      detailInterests: ['Kenyan coffee'],
      topics: ['Coffee'],
      nextTimeIso: '2026-12-13T10:00:00.000Z',
      nextTime: 'Today · 10:00 AM',
      defaultSpot: 'The Arbor Courtyard, Kilimani',
      openTimes: [{ iso: '2026-12-13T10:00:00.000Z', slot: 'Today · 10:00 AM', duration: '45 min' }],
      favoriteSpots: [{ name: 'The Arbor Courtyard', address: '904 James Gichuru Rd' }],
      createdAtIso: '2026-01-01T09:00:00.000Z',
      status: 'active',
      isOwnPost: false,
    };
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <PersonDetail
            person={{ ...person, isOwnPost: false }}
            isFavorite={false}
            isBlocked={false}
            onToggleFavorite={vi.fn()}
            onBlockPerson={vi.fn()}
            onUnblockPerson={vi.fn()}
            onReportPerson={vi.fn()}
            onBack={vi.fn()}
            onSendRequest={vi.fn()}
            onNotify={vi.fn()}
          />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Something feels off with this profile?')).toBeInTheDocument();
    expect(screen.queryByText(/Something feel off/i)).not.toBeInTheDocument();
  });

  it('renders Swahili Footer labels and updates html lang when Kiswahili is selected', () => {
    window.localStorage.setItem(STORAGE_KEYS.locale, JSON.stringify('sw'));
    render(
      <MemoryRouter>
        <AppPreferencesProvider>
          <Footer />
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(translate('sw', 'nav.browsePeople'))).toBeInTheDocument();
    expect(screen.getByText(translate('sw', 'nav.openTables'))).toBeInTheDocument();
    expect(screen.getByText(translate('sw', 'footer.signIn'))).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('sw');
  });
});
