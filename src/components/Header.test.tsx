// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { Header } from './Header';

afterEach(() => {
  cleanup();
  Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
});

function renderHeader() {
  const noop = vi.fn();
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <Header
          onOpenCart={noop}
          onOpenSearch={noop}
          onNavigateHome={noop}
          onNavigateBrowse={noop}
          onNavigateActivityGuide={noop}
          onNavigateFreeToday={noop}
          onNavigateOpenTables={noop}
          onNavigateTableDetail={noop}
          onNavigateCities={noop}
          onNavigateCityDetail={noop}
          onNavigateMyDetails={noop}
          onNavigateActivity={noop}
          onClickPostYourDetails={noop}
        />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('Header', () => {
  it('renders with a colorless background, no white bottom line, and sticky desktop positioning', () => {
    renderHeader();
    const header = screen.getByRole('banner');
    expect(header.className).toContain('bg-transparent');
    expect(header.className).toContain('border-b-0');
    expect(header.className).toContain('md:sticky');
    expect(header.className).toContain('md:top-0');
    expect(header.className).not.toContain('bg-light-surface-container-lowest');
    expect(header.className).not.toContain('border-light-outline-variant');
  });

  it('keeps the menu words visible and sticky while scrolling with no white background', () => {
    renderHeader();
    const header = screen.getByRole('banner');

    Object.defineProperty(window, 'scrollY', { value: 240, writable: true, configurable: true });
    fireEvent.scroll(window);

    expect(header.className).toContain('bg-transparent');
    expect(header.className).toContain('md:sticky');
    expect(header.className).not.toContain('-translate-y-full');
    expect(header.className).not.toContain('opacity-0');
    expect(header.className).not.toContain('pointer-events-none');
    expect(screen.getByText('ThirdPlace')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Home' })).toBeVisible();
  });

  it('exposes a visible Data saver toggle button in the header', () => {
    renderHeader();
    const toggles = screen.getAllByRole('button', { name: /Data saver/i });
    expect(toggles.length).toBeGreaterThanOrEqual(1);
    expect(toggles[0]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggles[0]);
    expect(screen.getAllByRole('button', { name: /Data saver/i })[0]).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
