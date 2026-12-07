// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { AppPreferencesProvider } from './contexts/AppPreferencesContext';
import { AuthProvider } from './contexts/AuthContext';
import { resolveSiteOrigin } from '../vite.config';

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
    expect(resolveSiteOrigin({ VITE_SITE_URL: 'https://meet-up-bice.vercel.app/' })).toBe(
      'https://meet-up-bice.vercel.app',
    );
  });

  it('renders /browse directly while signed out', async () => {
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

  it('renders /people/<id> directly while signed out and opens shared WhatsApp link target', async () => {
    renderAppAt('/people/wanjiku-kamau');
    expect((await screen.findAllByText(/Wanjiku Kamau/i)).length).toBeGreaterThan(0);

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
