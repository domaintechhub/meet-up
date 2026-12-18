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
      ellipse: vi.fn(),
      fill: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
      fillStyle: '',
      globalAlpha: 1,
      font: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fakeCtx as unknown as CanvasRenderingContext2D,
    );

    render(<HomepagePixelParade />);

    const canvas = screen.getByTestId('homepage-pixel-parade');
    expect(canvas).toHaveClass('pointer-events-none', 'fixed', 'bottom-0', 'z-40', 'motion-reduce:hidden');
    expect(fakeCtx.imageSmoothingEnabled).toBe(false);

    const toggleBtn = screen.getByRole('button', { name: 'Hide animated characters' });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggleBtn);
    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();

    const showBtn = screen.getByRole('button', { name: 'Show animated characters' });
    fireEvent.click(showBtn);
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
    expect(screen.getByTestId('homepage-pixel-parade')).toBeInTheDocument();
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
    expect(screen.queryByTestId('homepage-pixel-parade')).not.toBeInTheDocument();
  });

  it('schedules seated tea at 30-45%, Santa at 45-60%, staggered animals at 60-86%, and ground sleep at 95-100%', () => {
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
    });

    expect(ANIMAL_CUES[0].enterStart).toBe(0.6);
    expect(ANIMAL_CUES.every((cue) => cue.enterStart >= 0.6 && cue.enterEnd <= 0.86)).toBe(true);
    expect(new Set(ANIMAL_CUES.map((cue) => cue.enterStart)).size).toBe(ANIMAL_CUES.length);
  });
});
