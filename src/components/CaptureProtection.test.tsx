// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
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

  it('obscures protected routes on blur, beforeprint, and PrintScreen, and blocks context menu outside inputs', () => {
    render(
      <MemoryRouter initialEntries={['/browse']}>
        <CaptureProtection />
        <div data-testid="page-text">Sensitive neighbor card</div>
        <input data-testid="editable-input" />
      </MemoryRouter>,
    );

    expect(document.documentElement.getAttribute('data-capture-protected')).toBe('true');

    // Blur activates blank shield
    fireEvent.blur(window);
    expect(screen.getByTestId('capture-protection-shield')).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-capture-obscured')).toBe('true');

    // Focus clears blank shield
    fireEvent.focus(window);
    expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();

    // beforeprint activates blank shield, afterprint clears it
    fireEvent(window, new Event('beforeprint'));
    expect(screen.getByTestId('capture-protection-shield')).toBeInTheDocument();
    fireEvent(window, new Event('afterprint'));
    expect(screen.queryByTestId('capture-protection-shield')).not.toBeInTheDocument();

    // PrintScreen triggers blank shield
    fireEvent.keyDown(window, { key: 'PrintScreen' });
    expect(screen.getByTestId('capture-protection-shield')).toBeInTheDocument();

    // Context menu prevented on page content, allowed on editable input
    const textEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    screen.getByTestId('page-text').dispatchEvent(textEvent);
    expect(textEvent.defaultPrevented).toBe(true);

    const inputEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    screen.getByTestId('editable-input').dispatchEvent(inputEvent);
    expect(inputEvent.defaultPrevented).toBe(false);
  });
});
