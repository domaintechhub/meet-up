// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { OpenTablesPage } from './components/OpenTablesPage';
import { grantPreviewAuthSession } from './components/ProtectedRoute';
import { AppPreferencesProvider } from './contexts/AppPreferencesContext';
import { AuthProvider } from './contexts/AuthContext';
import { SEED_NEIGHBORS, SEED_OPEN_TABLES } from './data/neighbors';

function setupMatchMedia(desktop: boolean, reducedMotion = false, canHover = desktop) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 768px')
        ? desktop
        : query.includes('prefers-reduced-motion')
          ? reducedMotion
          : query.includes('hover: hover')
            ? canHover
            : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function renderFullApp(route: string, desktop: boolean, reducedMotion = false) {
  setupMatchMedia(desktop, reducedMotion, desktop);
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: desktop ? 1280 : 390,
  });
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ErrorBoundary name="app">
        <AppPreferencesProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </AppPreferencesProvider>
      </ErrorBoundary>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ROUTES = [
  '/',
  '/browse',
  '/tables',
  '/tables/arbor-kilimani',
  '/tables/nonexistent',
  '/people/nonexistent',
  '/free-today',
  '/cities',
  '/cities/kilimani',
  '/activities/coffee',
  '/post',
  '/me',
  '/settings',
  '/privacy',
  '/terms',
  '/safety',
  '/about',
  '/contact',
  '/sitemap',
  '/login',
  '/signup',
  '/forgot-password',
  '/invite/WELCOME254',
  '/setup',
  '/admin',
  '/admin/neighbors',
  '/admin/tables',
  '/admin/rsvps',
  '/admin/requests',
  '/admin/reports',
  '/admin/users',
  '/admin/media',
  '/admin/audit',
  '/nonexistent-page',
];

describe('Exhaustive runtime check across viewports, motion modes, and interactions', () => {
  it.each(ROUTES)('renders %s cleanly on desktop (motion ON)', async (route) => {
    grantPreviewAuthSession();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onWindowError = vi.fn();
    const onRejection = vi.fn();
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onRejection);
    renderFullApp(route, true, false);
    await new Promise((r) => setTimeout(r, 80));
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onRejection);
    expect(screen.queryByText(/Something went wrong/i)).not.toBeInTheDocument();
    expect(onWindowError).not.toHaveBeenCalled();
    expect(onRejection).not.toHaveBeenCalled();
    expect(errSpy).not.toHaveBeenCalled();
    expect(warnSpy.mock.calls.filter((c) => !String(c[0]).includes('ThirdPlace'))).toEqual([]);
  });

  it.each(ROUTES)('renders %s cleanly on mobile (reducedMotion ON)', async (route) => {
    grantPreviewAuthSession();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onWindowError = vi.fn();
    const onRejection = vi.fn();
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onRejection);
    renderFullApp(route, false, true);
    await new Promise((r) => setTimeout(r, 80));
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onRejection);
    expect(screen.queryByText(/Something went wrong/i)).not.toBeInTheDocument();
    expect(onWindowError).not.toHaveBeenCalled();
    expect(onRejection).not.toHaveBeenCalled();
    expect(errSpy).not.toHaveBeenCalled();
    expect(warnSpy.mock.calls.filter((c) => !String(c[0]).includes('ThirdPlace'))).toEqual([]);
  });

  it('exercises Header mega menus, Menu dropdown, Notifications, Bag drawer, and Quick Search', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderFullApp('/', true, false);
    await new Promise((r) => setTimeout(r, 80));

    const header = screen.getByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /^People$/i }));
    fireEvent.click(within(header).getByRole('button', { name: /^Tables$/i }));
    fireEvent.click(within(header).getByRole('button', { name: /^Cities$/i }));
    fireEvent.click(within(header).getByRole('button', { name: /Open menu and preferences/i }));
    fireEvent.click(within(header).getByRole('button', { name: /Notifications/i }));
    fireEvent.click(within(header).getByRole('button', { name: /Open meetup bag/i }));
    await waitFor(() => expect(screen.getByText(/Your meetup bag/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Close meetup bag/i }));

    fireEvent.click(within(header).getByRole('button', { name: /Quick search/i }));
    await waitFor(() => expect(screen.getByRole('dialog', { name: /Quick directory search/i })).toBeInTheDocument());
    const input = screen.getByPlaceholderText(/Search neighbors/i);
    fireEvent.change(input, { target: { value: 'kilimani' } });
    fireEvent.click(screen.getByRole('button', { name: /Close quick search/i }));

    expect(errSpy).not.toHaveBeenCalled();
  });

  it('exercises HomePage with SEED_NEIGHBORS and SEED_OPEN_TABLES on desktop & mobile', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    setupMatchMedia(true, false);
    const { container: desktopContainer } = render(
      <MemoryRouter initialEntries={['/']}>
        <ErrorBoundary name="app">
          <AppPreferencesProvider>
            <AuthProvider>
              <HomePage
                neighbors={SEED_NEIGHBORS}
                openTables={SEED_OPEN_TABLES}
                onNavigateBrowse={vi.fn()}
                onNavigateOpenTables={vi.fn()}
                onNavigatePost={vi.fn()}
                onSelectNeighbor={vi.fn()}
              />
            </AuthProvider>
          </AppPreferencesProvider>
        </ErrorBoundary>
      </MemoryRouter>,
    );
    for (const neighbor of SEED_NEIGHBORS) {
      expect(desktopContainer.textContent).not.toContain(neighbor.name);
    }
    fireEvent.click(screen.getByRole('button', { name: /Spread out/i }));
    fireEvent.click(screen.getByRole('button', { name: /Stack/i }));
    const navButtons = screen.getAllByRole('button', { name: /^Open tables$/i });
    fireEvent.click(navButtons[0]);
    cleanup();

    setupMatchMedia(false, false);
    const { container: mobileContainer } = render(
      <MemoryRouter initialEntries={['/']}>
        <ErrorBoundary name="app">
          <AppPreferencesProvider>
            <AuthProvider>
              <HomePage
                neighbors={SEED_NEIGHBORS}
                openTables={SEED_OPEN_TABLES}
                onNavigateBrowse={vi.fn()}
                onNavigateOpenTables={vi.fn()}
                onNavigatePost={vi.fn()}
                onSelectNeighbor={vi.fn()}
              />
            </AuthProvider>
          </AppPreferencesProvider>
        </ErrorBoundary>
      </MemoryRouter>,
    );
    for (const neighbor of SEED_NEIGHBORS) {
      expect(mobileContainer.textContent).not.toContain(neighbor.name);
    }
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('renders OpenTablesPage map mode with Leaflet without errors', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    setupMatchMedia(true, false);
    render(
      <MemoryRouter initialEntries={['/tables']}>
        <ErrorBoundary name="app">
          <AppPreferencesProvider>
            <AuthProvider>
              <OpenTablesPage
                tables={SEED_OPEN_TABLES}
                joinedTableIds={[]}
                waitlistTableIds={[]}
                favoriteTableIds={[]}
                onToggleJoinTable={vi.fn()}
                onToggleWaitlistTable={vi.fn()}
                onToggleFavoriteTable={vi.fn()}
                onAddTable={vi.fn()}
              />
            </AuthProvider>
          </AppPreferencesProvider>
        </ErrorBoundary>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Map$/i }));
    await new Promise((r) => setTimeout(r, 150));
    expect(errSpy).not.toHaveBeenCalled();
  });
});
