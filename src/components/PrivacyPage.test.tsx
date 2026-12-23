// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { PrivacyPage } from './PrivacyPage';

beforeAll(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
});

function renderPrivacy() {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <PrivacyPage />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('PrivacyPage KDPA 2019 editorial deck and interactions', () => {
  it('renders all 5 stacked policy chapters and cookie inventory table cleanly', () => {
    const { container } = renderPrivacy();
    const text = container.textContent ?? '';

    expect(text).not.toContain('DETAILS.SO');
    expect(text).not.toContain('CHR Innovations');
    expect(text).not.toContain('SCHULZ');

    expect(screen.getByRole('heading', { name: /Who We Are\s*& Data Collected/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Lawful Bases\s*& Email Consent/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Processors &\s*Transfers Abroad/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Retention &\s*KDPA Rights/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Cookies &\s*Local Storage/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Cookies & browser storage inventory/i })).toBeInTheDocument();
  });

  it('switches card sub-topics and toggles the quick-jump sections menu', () => {
    renderPrivacy();

    const childrenTab = screen.getByRole('tab', { name: /Adults only \(18\+\)/i });
    fireEvent.click(childrenTab);
    expect(childrenTab).toHaveAttribute('aria-selected', 'true');

    const sectionsBtn = screen.getByRole('button', { name: /^Sections$/i });
    fireEvent.click(sectionsBtn);
    const nav = screen.getByRole('navigation', { name: /Privacy policy sections/i });
    expect(nav).toBeInTheDocument();

    const jumpCookies = screen.getByRole('button', { name: /Cookies & Local Storage\s*05/i });
    fireEvent.click(jumpCookies);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('discloses KDPA rights, ODPC, opt-in GA4 cookies, and removes hedging phrases', () => {
    const { container } = renderPrivacy();
    const text = container.textContent ?? '';

    expect(text).toContain('thirdplacecoffeeke@gmail.com');
    expect(text).toContain('Data Protection Act, 2019');
    expect(text).toContain('ODPC');
    expect(text).toContain('cie.odpc.go.ke');
    expect(text).toContain('_ga_MDJCEGSXER');
    expect(text).toContain('thirdplace_analytics_consent_v1');
    expect(text).toContain('22 December 2026');

    expect(text).not.toMatch(/where implemented/i);
    expect(text).not.toMatch(/if enabled/i);
    expect(text).not.toMatch(/if configured/i);
    expect(text).not.toMatch(/If KDPA applies to your information/i);
    expect(text).not.toMatch(/No specific statutory response period/i);
    expect(text).not.toMatch(/No secrets are intentionally collected/i);
    expect(text).not.toMatch(/Browser storage stays strictly functional/i);
    expect(text).not.toMatch(/No advertising tracking is used/i);
    expect(text).not.toMatch(/confirm before publish/i);
    expect(text).not.toMatch(/Legal Entity Name|Registration Number|Registered Physical Address/i);
    expect(text).not.toMatch(/advocate/i);
    expect(text).not.toMatch(/Bracketed items|Legal notice:/i);

    const deleteOption = screen.getByRole('button', { name: /Delete my account data/i });
    fireEvent.click(deleteOption);

    const emailAction = screen.getByRole('link', { name: /Email Delete my account data/i });
    expect(emailAction).toHaveAttribute(
      'href',
      expect.stringContaining('mailto:thirdplacecoffeeke@gmail.com?subject='),
    );

    expect(screen.getByRole('link', { name: /^Terms$/i })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: /^Safety$/i })).toHaveAttribute('href', '/safety');
    expect(screen.getByRole('link', { name: /^About$/i })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: /^Contact$/i })).toHaveAttribute('href', '/contact');
  });
});
