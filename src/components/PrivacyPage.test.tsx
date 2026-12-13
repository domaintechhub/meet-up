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

describe('PrivacyPage stacked editorial deck and interactions', () => {
  it('renders all 5 stacked policy chapters cleanly with zero em-dashes or template branding', () => {
    const { container } = renderPrivacy();
    const text = container.textContent ?? '';

    expect(text).not.toContain('—');
    expect(text).not.toContain('DETAILS.SO');
    expect(text).not.toContain('CHR Innovations');
    expect(text).not.toContain('SCHULZ');

    expect(screen.getByRole('heading', { name: /Data\s*We Collect/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Why We\s*Process It/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Third-Party\s*Sharing/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Retention &\s*Your Rights/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Cookies &\s*Storage/i })).toBeInTheDocument();
  });

  it('switches card sub-topics and toggles the quick-jump sections menu', () => {
    renderPrivacy();

    const contactTab = screen.getByRole('tab', { name: /Contact details/i });
    fireEvent.click(contactTab);
    expect(contactTab).toHaveAttribute('aria-selected', 'true');

    const sectionsBtn = screen.getByRole('button', { name: /^Sections$/i });
    fireEvent.click(sectionsBtn);
    const nav = screen.getByRole('navigation', { name: /Privacy policy sections/i });
    expect(nav).toBeInTheDocument();

    const jumpCookies = screen.getByRole('button', { name: /Cookies & Storage\s*05/i });
    fireEvent.click(jumpCookies);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('preserves all required disclosures, contact email, and request builder without draft legal notices', () => {
    const { container } = renderPrivacy();
    const text = container.textContent ?? '';

    expect(text).toContain('thirdplacecoffeeke@gmail.com');
    expect(text).toContain('No sale of personal data');
    expect(text).toContain('No advertising tracking is used');
    expect(text).not.toMatch(/Draft for legal review/i);
    expect(text).not.toMatch(/not legal advice/i);
    expect(text).not.toMatch(/qualified counsel/i);
    expect(text).not.toMatch(/final legal review/i);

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
