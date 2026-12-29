// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AboutPage } from './AboutPage';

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
});

afterEach(() => {
  cleanup();
});

function renderAbout() {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <AboutPage />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('AboutPage editorial showcase', () => {
  it('cycles highlights carousel, steps timeline, expands pillars, and switches mission tabs', () => {
    renderAbout();

    expect(screen.getByTestId('about-carousel-index')).toHaveTextContent('01');
    fireEvent.click(screen.getByRole('button', { name: /Next highlight/i }));
    expect(screen.getByTestId('about-carousel-index')).toHaveTextContent('02');

    fireEvent.click(screen.getByRole('button', { name: /Previous highlight/i }));
    expect(screen.getByTestId('about-carousel-index')).toHaveTextContent('01');

    fireEvent.click(screen.getByRole('tab', { name: /Open Tables/i }));
    expect(
      screen.getByText(/Join small host-led coffee, chai, and walking meetups/i),
    ).toBeInTheDocument();

    const learnMoreButtons = screen.getAllByRole('button', { name: /Learn more/i });
    fireEvent.click(learnMoreButtons[0]);
    expect(
      screen.getByText(/Every neighbor card displays only a first name/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next step/i }));
    expect(screen.getByText('Send or review a hello')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Spotlight: Illustration: Unhurried morning walks/i }),
    );
    expect(
      screen.getByText(/Unhurried morning walks and outdoor conversations/i),
    ).toBeInTheDocument();
  });

  it('validates and prepares inquiry draft without em-dashes or fake names', () => {
    const { container } = renderAbout();

    expect(container.textContent).not.toContain('—');
    expect(container.textContent).not.toMatch(/Sam Garvin|Garvin Promotion|Ryan Mitchell/i);

    fireEvent.click(screen.getByRole('button', { name: /Send inquiry/i }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/at least 2 characters/i);
    expect(alert).toHaveTextContent(/valid email/i);
    expect(alert).toHaveTextContent(/at least 10 characters/i);
    expect(screen.getByLabelText(/Name \*/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Email \*/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Message \*/i)).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(screen.getByLabelText(/Name \*/i), { target: { value: 'Nairobi Neighbor' } });
    fireEvent.change(screen.getByLabelText(/Email \*/i), { target: { value: 'neighbor@example.com' } });
    fireEvent.change(screen.getByLabelText(/Message \*/i), {
      target: { value: 'Asking about hosting a weekend coffee table in Kilimani.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Send inquiry/i }));
    expect(screen.getByText(/Inquiry ready for your email app/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open email app/i })).toHaveAttribute(
      'href',
      expect.stringContaining('mailto:thirdplacecoffeeke@gmail.com'),
    );
  });
});
