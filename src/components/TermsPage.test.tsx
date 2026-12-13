// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { TermsPage } from './TermsPage';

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

function renderTerms() {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <TermsPage />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('TermsPage fanned cards showcase and interactions', () => {
  it('renders all 5 fanned terms cards cleanly with zero em-dashes or template copy', () => {
    const { container } = renderTerms();
    const text = container.textContent ?? '';

    expect(text).not.toContain('—');
    expect(text).not.toContain('DETAILS.SO');
    expect(text).not.toContain('Why climate leaders trust us');

    expect(
      screen.getByRole('heading', { name: /Terms & Conditions built on clear neighbor trust/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /One directory, built for public meetups/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Real details, consent, and public venues/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Share what you have rights to post/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Evolving features without uptime promises/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Questions, notices, and direct contact/i }),
    ).toBeInTheDocument();
  });

  it('cycles clauses with stepper buttons and switches active card on click', () => {
    renderTerms();

    expect(screen.getByText(/Chapter 01 of 05/i)).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', { name: /Next terms clause/i });
    fireEvent.click(nextBtn);
    expect(screen.getByText(/Chapter 02 of 05/i)).toBeInTheDocument();
    const safetyLinks = screen.getAllByRole('link', { name: /^Safety$/i });
    expect(safetyLinks.length).toBeGreaterThanOrEqual(1);
    expect(safetyLinks[0]).toHaveAttribute('href', '/safety');

    const contentCardBtn = screen.getByRole('button', {
      name: /Share what you have rights to post/i,
    });
    fireEvent.click(contentCardBtn);
    expect(screen.getByText(/Chapter 03 of 05/i)).toBeInTheDocument();
    expect(contentCardBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('preserves required terms, contact email, and related links without draft legal disclaimers', () => {
    const { container } = renderTerms();
    const text = container.textContent ?? '';

    expect(text).toContain('thirdplacecoffeeke@gmail.com');
    expect(text).toContain('no uptime guarantee');
    expect(text).not.toMatch(/Draft for legal review/i);
    expect(text).not.toMatch(/not legal advice/i);
    expect(text).not.toMatch(/qualified counsel/i);
    expect(text).not.toMatch(/final legal review/i);

    expect(screen.getByRole('link', { name: /^Privacy$/i })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: /^About$/i })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: /^Contact$/i })).toHaveAttribute('href', '/contact');
  });
});
