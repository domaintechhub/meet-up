// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { SafetyPage } from './SafetyPage';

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

function renderSafety() {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <SafetyPage />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('SafetyPage editorial layout and interactions', () => {
  it('cycles active safety bands with stepper arrows and expands protocol details on click', () => {
    const { container } = renderSafety();

    expect(container.textContent).not.toContain('—');
    expect(screen.getByRole('heading', { name: /PUBLIC PLACES ONLY/i })).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', { name: /Next safety rule/i });
    fireEvent.click(nextBtn);
    expect(screen.getByAltText(/AI-generated illustration: coffee and a bao board on a table/i)).toBeInTheDocument();

    const viewProtocolBtns = screen.getAllByRole('button', { name: /View protocol/i });
    fireEvent.click(viewProtocolBtns[0]);
    expect(
      screen.getByText(/Do not invite strangers to your home/i),
    ).toBeInTheDocument();
  });

  it('morphs bottom numbered titles into dark pill buttons on focus/hover and preserves legal disclosures', () => {
    renderSafety();

    const meetBtn = screen.getByRole('button', { name: /Meet 01: Public spots only/i });
    fireEvent.focus(meetBtn);
    expect(screen.getByText('Public spots only')).toBeInTheDocument();

    expect(
      screen.getByText(/cannot verify every person or guarantee safety/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Terms$/i })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: /^Privacy$/i })).toHaveAttribute('href', '/privacy');
  });
});
