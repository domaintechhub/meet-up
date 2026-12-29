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

function renderHeader(overrides: Partial<React.ComponentProps<typeof Header>> = {}) {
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
          {...overrides}
        />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

function mockFineHover(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('hover: hover') ? matches : false,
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

describe('Header', () => {
  it('renders with a solid blurred background, bottom border, and sticky desktop positioning', () => {
    renderHeader();
    const header = screen.getByRole('banner');
    expect(header.className).toContain('bg-light-surface-container-lowest/95');
    expect(header.className).toContain('backdrop-blur-md');
    expect(header.className).toContain('border-b');
    expect(header.className).toContain('sticky');
    expect(header.className).toContain('top-0');
    expect(header.className).toContain('md:sticky');
    expect(header.className).toContain('md:top-0');
    expect(header.className).not.toContain('bg-transparent');
  });

  it('keeps the menu words visible and sticky with a readable surface while scrolling', () => {
    renderHeader();
    const header = screen.getByRole('banner');

    Object.defineProperty(window, 'scrollY', { value: 240, writable: true, configurable: true });
    fireEvent.scroll(window);

    expect(header.className).toContain('bg-light-surface-container-lowest/95');
    expect(header.className).toContain('backdrop-blur-md');
    expect(header.className).toContain('md:sticky');
    expect(header.className).not.toContain('-translate-y-full');
    expect(header.className).not.toContain('opacity-0');
    expect(header.className).not.toContain('pointer-events-none');
    expect(screen.getByText('ThirdPlace')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Home' })).toBeVisible();
  });

  it('does not render Data saver toggle buttons in the header or menu', () => {
    renderHeader();
    expect(screen.queryByRole('button', { name: /Data saver/i })).not.toBeInTheDocument();

    const moreBtn = screen.getByRole('button', { name: /Open menu and preferences/i });
    fireEvent.click(moreBtn);
    expect(screen.queryByRole('button', { name: /Data saver/i })).not.toBeInTheDocument();
  });

  it('wires aria-controls, Escape focus restoration, outside pointerdown dismiss, and touch toggle behavior', () => {
    mockFineHover(true);
    const onNavigateBrowse = vi.fn();
    renderHeader({ onNavigateBrowse });

    const peopleBtn = screen.getByRole('button', { name: /^People$/i });
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(peopleBtn).not.toHaveAttribute('aria-controls');

    // Touch tap opens menu cleanly
    fireEvent.pointerDown(peopleBtn, { pointerType: 'touch' });
    fireEvent.click(peopleBtn);
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(peopleBtn).toHaveAttribute('aria-controls', 'header-mega-menu');
    expect(document.getElementById('header-mega-menu')).toBeInTheDocument();

    // Second touch tap toggles closed instead of navigating on hybrid devices
    fireEvent.pointerDown(peopleBtn, { pointerType: 'touch' });
    fireEvent.click(peopleBtn);
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(onNavigateBrowse).not.toHaveBeenCalled();

    // Open with mouse and dismiss with Escape -> restores focus
    fireEvent.pointerDown(peopleBtn, { pointerType: 'mouse' });
    fireEvent.click(peopleBtn);
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(peopleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(peopleBtn);

    // Open Menu dropdown & Notifications dropdown and dismiss via outside pointerdown
    const moreBtn = screen.getByRole('button', { name: /Open menu and preferences/i });
    fireEvent.click(moreBtn);
    expect(moreBtn).toHaveAttribute('aria-expanded', 'true');
    expect(moreBtn).toHaveAttribute('aria-controls', 'header-more-menu');
    expect(document.getElementById('header-more-menu')).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false');

    const notifBtn = screen.getByRole('button', { name: /Notifications/i });
    fireEvent.click(notifBtn);
    expect(notifBtn).toHaveAttribute('aria-expanded', 'true');
    expect(notifBtn).toHaveAttribute('aria-controls', 'header-notifications-menu');
    expect(document.getElementById('header-notifications-menu')).toBeInTheDocument();
  });

  it('gives the brand button and primary nav capsule opaque light surfaces so words stay legible on dark backgrounds', () => {
    renderHeader();
    const brandBtn = screen.getByRole('button', { name: /ThirdPlace/i });
    const nav = screen.getByRole('navigation', { name: 'Primary' });

    expect(brandBtn.className).toContain('bg-light-surface-container-low/95');
    expect(brandBtn.className).toContain('text-light-on-surface');
    expect(brandBtn.querySelector('img')).toHaveAttribute('src', '/icons/icon-192.png');
    expect(nav.className).toContain('bg-light-surface-container-low/95');
    expect(nav.className).toContain('rounded-full');

    const homeBtn = screen.getByRole('button', { name: 'Home' });
    const peopleBtn = screen.getByRole('button', { name: /^People$/i });
    expect(peopleBtn.className).toContain('text-light-on-surface');
    expect(homeBtn).toBeVisible();
  });
});
