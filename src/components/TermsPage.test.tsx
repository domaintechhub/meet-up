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

describe('TermsPage Kenyan governing law showcase and interactions', () => {
  it('renders all 5 fanned terms cards cleanly with zero template copy', () => {
    const { container } = renderTerms();
    const text = container.textContent ?? '';

    expect(text).not.toContain('DETAILS.SO');
    expect(text).not.toContain('Why climate leaders trust us');
    expect(text).not.toContain('Jurisdiction intended');
    expect(text).not.toContain('qa-, seed-, test-');

    expect(
      screen.getByRole('heading', { name: /Terms & Conditions for ThirdPlace Kenya/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /18\+ directory for public meetups/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Honest profiles, consent, and safety/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /You own your posts; we host them/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Clear limits and fair appeals/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Governed by the laws of Kenya/i }),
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
      name: /You own your posts; we host them/i,
    });
    fireEvent.click(contentCardBtn);
    expect(screen.getByText(/Chapter 03 of 05/i)).toBeInTheDocument();
    expect(contentCardBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('preserves required Kenyan law clauses, 18+ eligibility, appeals, and related links', () => {
    const { container } = renderTerms();
    const text = container.textContent ?? '';

    expect(text).toContain('thirdplacecoffeeke@gmail.com');
    expect(text).toContain('laws of the Republic of Kenya');
    expect(text).toContain('exclusive jurisdiction');
    expect(text).toContain('at least 18 years old');
    expect(text).toContain('22 December 2026');
    expect(text).not.toMatch(/Draft for legal review/i);
    expect(text).not.toMatch(/not legal advice/i);
    expect(text).not.toMatch(/confirm before publish/i);
    expect(text).not.toMatch(/Legal Entity Name|Registration Number|Registered Physical Address/i);
    expect(text).not.toMatch(/advocate/i);
    expect(text).not.toMatch(/Bracketed entity|require owner confirmation/i);

    expect(screen.getByRole('link', { name: /^Privacy$/i })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: /^About$/i })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: /^Contact$/i })).toHaveAttribute('href', '/contact');
  });
});
