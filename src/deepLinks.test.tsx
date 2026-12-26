// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { grantPreviewAuthSession } from './components/ProtectedRoute';
import { AppPreferencesProvider } from './contexts/AppPreferencesContext';
import { AuthProvider } from './contexts/AuthContext';
import { resolveSiteOrigin } from '../vite.config';
import { STORAGE_KEYS } from './lib/storageKeys';

vi.mock('./components/OpenTablesMap', () => ({
  OpenTablesMap: () => <div data-testid="mock-open-tables-map" />,
}));

function renderAppAt(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AppPreferencesProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo = vi.fn();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  cleanup();
});

describe('I2 deep links, vercel.json, and share URLs', () => {
  it('configures vercel.json with SPA rewrite and cache/security headers', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    const cfg = JSON.parse(raw) as {
      rewrites: Array<{ source: string; destination: string }>;
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    expect(cfg.rewrites.some((r) => r.destination === '/index.html')).toBe(true);
    expect(cfg.headers.some((h) => h.source.includes('/assets/'))).toBe(true);
    const allHeaderKeys = cfg.headers.flatMap((h) => h.headers.map((x) => x.key));
    expect(allHeaderKeys).toContain('X-Content-Type-Options');
    expect(allHeaderKeys).toContain('X-Frame-Options');
  });

  it('resolves absolute site origin from VITE_SITE_URL for OG/Twitter images', () => {
    expect(resolveSiteOrigin({ VITE_SITE_URL: 'https://thirdplacecoffee.online/' })).toBe(
      'https://thirdplacecoffee.online',
    );
  });

  it('redirects signed-out /browse visitors to sign in and renders /browse when signed in', async () => {
    renderAppAt('/browse');
    expect(
      await screen.findByText(/Sign in to view the People page and neighbor profiles/i),
    ).toBeInTheDocument();
    cleanup();

    grantPreviewAuthSession();
    renderAppAt('/browse');
    expect((await screen.findAllByText(/Browse people|Neighbors|Wanjiku/i)).length).toBeGreaterThan(0);
  });

  it('renders /tables and /tables/<id> directly while signed out', async () => {
    renderAppAt('/tables');
    expect(
      (await screen.findAllByText(/Karura Forest & The River Cafe/i)).length,
    ).toBeGreaterThan(0);
    cleanup();

    renderAppAt('/tables/karura-waterfall-walk');
    expect((await screen.findAllByText(/Karura Forest/i)).length).toBeGreaterThan(0);
  });

  it('redirects signed-out /people/<id> visitors to sign in and opens WhatsApp share target when signed in', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.neighbors,
      JSON.stringify([
        {
          id: 'member-kilimani-1',
          name: 'Kilimani Host',
          avatarUrl: '',
          neighborhood: 'Kilimani',
          coords: { lat: -1.2896, lng: 36.7831 },
          distanceLabel: 'Kilimani · 0.5 km',
          memberSinceIso: '2026-01-01T09:00:00.000Z',
          memberSince: 'Kilimani · Jan 2026',
          statusLabel: 'Free today',
          freeToday: true,
          cardBio: 'Morning pour-over and quiet reading in Kilimani.',
          fullBio: 'Morning pour-over and quiet reading in Kilimani.',
          tags: ['Kenyan coffee'],
          detailInterests: ['Kenyan coffee'],
          topics: ['Coffee'],
          nextTimeIso: '2026-12-13T10:00:00.000Z',
          nextTime: 'Today · 10:00 AM',
          defaultSpot: 'The Arbor Courtyard, Kilimani',
          openTimes: [{ iso: '2026-12-13T10:00:00.000Z', slot: 'Today · 10:00 AM', duration: '1 hr' }],
          favoriteSpots: [{ name: 'The Arbor Courtyard', address: '904 James Gichuru Rd' }],
          createdAtIso: '2026-01-01T09:00:00.000Z',
          status: 'active',
          isOwnPost: false,
        },
      ]),
    );
    renderAppAt('/people/member-kilimani-1');
    expect(
      await screen.findByText(/Sign in to view the People page and neighbor profiles/i),
    ).toBeInTheDocument();
    cleanup();

    grantPreviewAuthSession();
    renderAppAt('/people/member-kilimani-1');
    expect((await screen.findAllByText(/Kilimani Host/i)).length).toBeGreaterThan(0);

    const shareButton = screen.getByRole('button', { name: /^Share$/i });
    fireEvent.click(shareButton);
    const waLink = screen.getByRole('link', { name: /WhatsApp/i });
    const href = waLink.getAttribute('href') ?? '';
    expect(href).toContain('https://wa.me/?text=');
    const decoded = decodeURIComponent(href.split('text=')[1] ?? '');
    expect(decoded).toMatch(/https?:\/\//);
  });

  it('renders /cities and /login directly', async () => {
    renderAppAt('/cities');
    expect((await screen.findAllByText(/Nairobi|Kilimani|Mombasa/i)).length).toBeGreaterThan(0);
    cleanup();

    renderAppAt('/login');
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('renders NotFoundPage for unknown routes instead of failing', async () => {
    renderAppAt('/this-route-does-not-exist-404');
    expect(await screen.findByText(/404 · Page not found/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back home/i })).toBeInTheDocument();
  });
});
