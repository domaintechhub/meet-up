// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { ContactPage } from './ContactPage';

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

function renderContact() {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <ContactPage />
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('ContactPage editorial flow and interactions', () => {
  it('toggles numbered accordion rows and steps through the progress walkthrough', () => {
    const { container } = renderContact();

    expect(container.textContent).not.toContain('—');
    expect(container.textContent).not.toMatch(/Kristina Holysheva|Borys Baklanov|uwwa/i);

    const row02Btn = screen.getByRole('button', { name: /SAFETY & HARASSMENT REPORTS/i });
    fireEvent.click(row02Btn);
    expect(row02Btn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/contact harvesting, or privacy concerns/i)).toBeInTheDocument();

    expect(screen.getByTestId('contact-step-progress')).toHaveTextContent('PROGRESS 33%');
    fireEvent.click(screen.getByRole('button', { name: /Next support step/i }));
    expect(screen.getByTestId('contact-step-progress')).toHaveTextContent('PROGRESS 66%');
    expect(screen.getByText(/Use in-app controls or email directly/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /STEP 03/i }));
    expect(screen.getByTestId('contact-step-progress')).toHaveTextContent('PROGRESS 100%');
  });

  it('validates support inquiry fields and prepares an honest email draft when direct delivery is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({
          error: 'Direct form delivery is not configured yet. Email thirdplacecoffeeke@gmail.com directly.',
          configured: false,
        }),
      }),
    );
    renderContact();

    fireEvent.click(screen.getByRole('button', { name: /Send message/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/at least 2 characters/i);
    expect(alert).toHaveTextContent(/valid account email/i);
    expect(alert).toHaveTextContent(/at least 10 characters/i);
    expect(screen.getByLabelText(/First & Last Name/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Account Email/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Relevant page & what happened/i)).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(screen.getByLabelText(/First & Last Name/i), {
      target: { value: 'Nairobi Member' },
    });
    fireEvent.change(screen.getByLabelText(/Account Email/i), {
      target: { value: 'member@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Relevant page & what happened/i), {
      target: { value: 'Please update the neighborhood listed on my profile card.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Send message/i }));
    expect(await screen.findByText(/Your support email is ready/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open email app/i })).toHaveAttribute(
      'href',
      expect.stringContaining('mailto:thirdplacecoffeeke@gmail.com'),
    );
    expect(screen.getByRole('link', { name: /Open in Gmail/i })).toHaveAttribute(
      'href',
      expect.stringContaining('https://mail.google.com/mail/?view=cm'),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/not configured yet/i);
    vi.unstubAllGlobals();
  });
});
