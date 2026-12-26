// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CaptureProtection, isCaptureProtectedRoute } from './CaptureProtection';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-capture-protected');
  document.documentElement.removeAttribute('data-capture-obscured');
});

describe('CaptureProtection', () => {
  it('leaves Home (/) and Tables (/tables, /tables/*) unprotected and protects all other routes', () => {
    expect(isCaptureProtectedRoute('/')).toBe(false);
    expect(isCaptureProtectedRoute('/tables')).toBe(false);
    expect(isCaptureProtectedRoute('/tables/')).toBe(false);
    expect(isCaptureProtectedRoute('/tables/arbor-kilimani')).toBe(false);

    expect(isCaptureProtectedRoute('/browse')).toBe(true);
    expect(isCaptureProtectedRoute('/people/123')).toBe(true);
    expect(isCaptureProtectedRoute('/neighbors/123')).toBe(true);
    expect(isCaptureProtectedRoute('/me')).toBe(true);
    expect(isCaptureProtectedRoute('/post')).toBe(true);
    expect(isCaptureProtectedRoute('/cities')).toBe(true);
    expect(isCaptureProtectedRoute('/settings')).toBe(true);
    expect(isCaptureProtectedRoute('/login')).toBe(true);
    expect(isCaptureProtectedRoute('/tables-info')).toBe(true);
  });

  it('does not activate protection or blank shield on Home or Tables pages', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/']}>
        <CaptureProtection />
      </MemoryRouter>,
    );
    expect(document.documentElement.getAttribute('data-capture-protected')).toBeNull();
    fireEvent.blur(window);
    expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();

    rerender(
      <MemoryRouter initialEntries={['/tables/arbor-kilimani']}>
        <CaptureProtection />
      </MemoryRouter>,
    );
    expect(document.documentElement.getAttribute('data-capture-protected')).toBeNull();
    fireEvent.keyDown(window, { key: 'PrintScreen' });
    expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();
  });

  it('does not blank on normal blur, obscures on beforeprint and screenshot shortcuts, and blocks context menu outside inputs', () => {
    vi.useFakeTimers();
    try {
      render(
        <MemoryRouter initialEntries={['/browse']}>
          <CaptureProtection />
          <div data-testid="page-text">Sensitive neighbor card</div>
          <input data-testid="editable-input" />
        </MemoryRouter>,
      );

      expect(document.documentElement.getAttribute('data-capture-protected')).toBe('true');

      // Normal window blur (e.g., iOS location prompt, picker, app switcher) must NOT black out the page
      fireEvent.blur(window);
      expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();
      expect(document.documentElement.getAttribute('data-capture-obscured')).toBeNull();

      // beforeprint activates blank shield, afterprint clears it
      fireEvent(window, new Event('beforeprint'));
      expect(screen.getByTestId('capture-protection-shield')).toBeInTheDocument();
      fireEvent(window, new Event('afterprint'));
      expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();

      // PrintScreen triggers temporary blank shield and auto-clears
      fireEvent.keyDown(window, { key: 'PrintScreen' });
      expect(screen.getByTestId('capture-protection-shield')).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(1700);
      });
      expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();

      // Context menu prevented on page content, allowed on editable input
      const textEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      screen.getByTestId('page-text').dispatchEvent(textEvent);
      expect(textEvent.defaultPrevented).toBe(true);

      const inputEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      screen.getByTestId('editable-input').dispatchEvent(inputEvent);
      expect(inputEvent.defaultPrevented).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
