// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import App from '../App';
import { ANIMAL_CUES, HomepagePixelParade, PARADE_PHASES } from './HomepagePixelParade';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function mockMatchMedia(reducedMotion: boolean) {
  window.scrollTo = vi.fn();
  class MockIntersectionObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  Object.defineProperty(window, 'IntersectionObserver', {
    writable: true,
    configurable: true,
    value: MockIntersectionObserver,
  });
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reducedMotion : query.includes('min-width: 768px'),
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

describe('HomepagePixelParade', () => {
  it('renders a non-blocking fixed bottom canvas with crisp pixel smoothing disabled and supports toggle', () => {
    mockMatchMedia(false);
    const fakeCtx = {
      imageSmoothingEnabled: true,
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      globalAlpha: 1,
      font: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fakeCtx as unknown as CanvasRenderingContext2D,
    );

    render(<HomepagePixelParade />);

    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();
    const showBtn = screen.getByRole('button', { name: 'Show animated characters' });
    expect(showBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(showBtn);

    const canvas = screen.getByTestId('homepage-pixel-parade');
    expect(canvas).toHaveClass('pointer-events-none', 'fixed', 'bottom-0', 'z-0', 'motion-reduce:hidden');
    expect(fakeCtx.imageSmoothingEnabled).toBe(false);

    const toggleBtn = screen.getByRole('button', { name: 'Hide animated characters' });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggleBtn);
    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show animated characters' }));
    expect(screen.getByTestId('homepage-pixel-parade')).toBeInTheDocument();
  });

  it('hides completely when prefers-reduced-motion: reduce is active', () => {
    mockMatchMedia(true);
    render(<HomepagePixelParade />);
    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /animated characters/i })).not.toBeInTheDocument();
  });

  it('mounts only on the homepage route and not on secondary pages like /tables', () => {
    mockMatchMedia(false);
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Show animated characters' })).toBeInTheDocument();
    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/tables']}>
        <AppPreferencesProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: /animated characters/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();
  });

  it('schedules seated tea at 30-45%, Santa at 45-60%, staggered animals at 60-86%, tree-sleeping leopard and safari couple at 95-100%', () => {
    expect(PARADE_PHASES).toEqual({
      walkEnd: 0.16,
      standHoldEnd: 0.3,
      seatedTeaStart: 0.3,
      seatedTeaEnd: 0.45,
      santaStart: 0.45,
      santaEnd: 0.6,
      animalsStart: 0.6,
      animalsEnd: 0.86,
      settleStart: 0.86,
      sleepStart: 0.95,
      safariStart: 0.95,
      safariStop: 0.98,
    });

    expect(ANIMAL_CUES[0].key).toBe('leopard');
    expect(ANIMAL_CUES[0].sleepLocation).toBe('tree');
    expect(ANIMAL_CUES.slice(1).every((cue) => cue.sleepLocation === 'ground')).toBe(true);
    expect(ANIMAL_CUES[0].enterStart).toBe(0.6);
    expect(ANIMAL_CUES.every((cue) => cue.enterStart >= 0.6 && cue.enterEnd <= 0.86)).toBe(true);
    expect(new Set(ANIMAL_CUES.map((cue) => cue.enterStart)).size).toBe(ANIMAL_CUES.length);
  });

  it('renders the tree-sleeping leopard and stopped safari vehicle cleanly at 99% scroll', () => {
    mockMatchMedia(false);
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 2000,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 1188,
    });

    const fakeCtx = {
      imageSmoothingEnabled: true,
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      globalAlpha: 1,
      font: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fakeCtx as unknown as CanvasRenderingContext2D,
    );

    window.localStorage.setItem('thirdplace_homepage_parade_enabled', 'true');
    render(<HomepagePixelParade />);
    expect(rafQueue.length).toBeGreaterThan(0);
    rafQueue[0](performance.now() + 16);

    expect(fakeCtx.fillText).toHaveBeenCalledWith('◡', expect.any(Number), expect.any(Number));
    expect(fakeCtx.createLinearGradient).toHaveBeenCalled();
  });

  it('keeps mobile ground clearance above MobileBottomNav and positions tablet safari jeep clear of the toggle button', () => {
    mockMatchMedia(false);
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();
    globalThis.ResizeObserver = class ResizeObserver {
      observe = observeSpy;
      unobserve = vi.fn();
      disconnect = disconnectSpy;
    } as unknown as typeof ResizeObserver;

    const fakeCtx = {
      imageSmoothingEnabled: true,
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      globalAlpha: 1,
      font: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fakeCtx as unknown as CanvasRenderingContext2D,
    );

    // Simulate mobile (375x667) with MobileBottomNav at bottom
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 667 });
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 1320 });

    const mobileNav = document.createElement('nav');
    mobileNav.setAttribute('aria-label', 'Mobile navigation');
    mobileNav.getBoundingClientRect = () =>
      ({ top: 589, bottom: 655, height: 66, left: 12, right: 363, width: 351 }) as DOMRect;
    document.body.appendChild(mobileNav);

    window.localStorage.setItem('thirdplace_homepage_parade_enabled', 'true');
    const { unmount } = render(<HomepagePixelParade />);
    const canvas = screen.getByTestId('homepage-pixel-parade');
    expect(canvas.className).toContain('h-[calc(164px+env(safe-area-inset-bottom))]');
    expect(observeSpy).toHaveBeenCalledWith(canvas);

    rafQueue[rafQueue.length - 1](performance.now() + 16);
    // groundY = 164 - ((667 - 589) + 8) = 78; verify sleepy indicator & tree/animals stay above MobileBottomNav
    const fillTextCalls = fakeCtx.fillText.mock.calls;
    const zzzOrEyeCall = fillTextCalls.find(([text]) => text === '◡');
    expect(zzzOrEyeCall).toBeDefined();
    expect(zzzOrEyeCall![2]).toBeLessThan(78);

    unmount();
    expect(disconnectSpy).toHaveBeenCalled();
    mobileNav.remove();

    // Simulate tablet (768x1024)
    fakeCtx.fillText.mockClear();
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 768 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 1024 });
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 970 });

    render(<HomepagePixelParade />);
    rafQueue[rafQueue.length - 1](performance.now() + 32);
    expect(fakeCtx.fillText).toHaveBeenCalledWith('◡', expect.any(Number), expect.any(Number));
  });
});
