// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  installGlobalTactileFeedback,
  resetTactileFeedbackForTests,
} from './tactileFeedback';

describe('global cross-device tactile feedback', () => {
  let cleanup: () => void;
  let vibrateMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    resetTactileFeedbackForTests();
    vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: vibrateMock,
    });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
    cleanup = installGlobalTactileFeedback();
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('triggers tactile press and haptic pulse on both glass and data-no-glass buttons', () => {
    const glassBtn = document.createElement('button');
    glassBtn.textContent = 'Join table';
    glassBtn.getBoundingClientRect = () =>
      ({ left: 10, top: 20, width: 100, height: 40, right: 110, bottom: 60, x: 10, y: 20, toJSON: () => {} }) as DOMRect;

    const noGlassBtn = document.createElement('button');
    noGlassBtn.textContent = 'Explore';
    noGlassBtn.setAttribute('data-no-glass', 'true');
    noGlassBtn.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 80, height: 40, right: 80, bottom: 40, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

    document.body.append(glassBtn, noGlassBtn);

    glassBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 60, clientY: 40 }));
    expect(glassBtn).toHaveAttribute('data-tactile-press', 'true');
    expect(glassBtn).toHaveAttribute('data-glass-active', 'true');
    expect(glassBtn.style.getPropertyValue('--press-x')).toBe('50.0%');
    expect(glassBtn.style.getPropertyValue('--press-y')).toBe('50.0%');
    expect(vibrateMock).toHaveBeenCalledWith(10);

    vi.advanceTimersByTime(160);
    expect(glassBtn).not.toHaveAttribute('data-tactile-press');

    noGlassBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20, clientY: 10 }));
    expect(noGlassBtn).toHaveAttribute('data-tactile-press', 'true');
    expect(noGlassBtn).not.toHaveAttribute('data-glass-active');
    expect(noGlassBtn.style.getPropertyValue('--press-x')).toBe('25.0%');
    expect(noGlassBtn.style.getPropertyValue('--press-y')).toBe('25.0%');
    expect(vibrateMock).toHaveBeenCalledTimes(2);
  });

  it('activates via keyboard Enter/Space and applies subtle tap feedback to links and rounded CTAs', () => {
    const btn = document.createElement('button');
    btn.textContent = 'Save';
    const ctaLink = document.createElement('a');
    ctaLink.href = '/tables';
    ctaLink.className = 'rounded-full px-4 py-2';
    ctaLink.textContent = 'Open tables';

    document.body.append(btn, ctaLink);

    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(btn).toHaveAttribute('data-tactile-press', 'true');
    expect(btn.style.getPropertyValue('--press-x')).toBe('50%');

    vi.advanceTimersByTime(150);
    expect(btn).not.toHaveAttribute('data-tactile-press');

    ctaLink.click();
    expect(ctaLink).toHaveAttribute('data-tactile-press', 'true');
    expect(vibrateMock).toHaveBeenLastCalledWith(10);
  });

  it('ignores disabled controls and works safely without navigator.vibrate (iOS/desktop)', () => {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const disabledBtn = document.createElement('button');
    disabledBtn.disabled = true;
    const enabledBtn = document.createElement('button');
    enabledBtn.textContent = 'Tap me';

    document.body.append(disabledBtn, enabledBtn);

    disabledBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(disabledBtn).not.toHaveAttribute('data-tactile-press');

    expect(() => enabledBtn.click()).not.toThrow();
    expect(enabledBtn).toHaveAttribute('data-tactile-press', 'true');
  });
});
