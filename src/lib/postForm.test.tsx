// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { PostDetails } from '../components/PostDetails';
import { getUpcomingDayOptions } from './dates';
import { POST_DRAFT_PREFIX } from './postDraft';

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

function renderPostDetails(
  onPublish = vi.fn().mockResolvedValue(true),
  onUpdate = vi.fn().mockResolvedValue(true),
) {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <PostDetails
          onBack={vi.fn()}
          onPublishNeighbor={onPublish}
          onUpdateNeighbor={onUpdate}
        />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('I5 Posting form UX', () => {
  beforeEach(() => {
    window.localStorage.clear();
    if (!window.matchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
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
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows upfront rules, character counters, and What makes a good card example', () => {
    renderPostDetails();

    expect(screen.getByText('0 / 80')).toBeInTheDocument();
    expect(screen.getByText('0 / 280')).toBeInTheDocument();
    expect(screen.getByText(/7-day window:/i)).toBeInTheDocument();
    expect(screen.getByText(/What makes a good card/i)).toBeInTheDocument();
    expect(screen.getByText(/Good example:/i)).toBeInTheDocument();
  });

  it('validates on blur, sets aria-invalid/aria-describedby, and focuses first invalid field on submit', () => {
    renderPostDetails();

    const nameInput = screen.getByLabelText(/Your name/i);
    expect(nameInput).toHaveAttribute('aria-describedby', 'field-name-hint');
    expect(nameInput).toHaveAttribute('aria-invalid', 'false');

    fireEvent.blur(nameInput);
    expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAttribute('aria-describedby', 'field-name-error');

    // Fill valid name, leave neighborhood empty -> submit should focus #field-neighborhood
    fireEvent.change(nameInput, { target: { value: 'Amina K.' } });
    fireEvent.blur(nameInput);
    expect(nameInput).toHaveAttribute('aria-invalid', 'false');

    fireEvent.click(screen.getByRole('button', { name: /Publish my details/i }));

    const hoodSelect = screen.getByLabelText(/Neighborhood/i);
    expect(hoodSelect).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(hoodSelect);
  });

  it('auto-saves draft across remounts and clears draft after publishing', async () => {
    const firstRender = renderPostDetails();

    fireEvent.change(screen.getByLabelText(/Your name/i), { target: { value: 'Wanjiku M.' } });
    fireEvent.change(screen.getByLabelText(/What would you like to meet up for/i), {
      target: { value: 'Looking for a weekend morning walk around Karura followed by coffee.' },
    });

    const draftRaw = window.localStorage.getItem(`${POST_DRAFT_PREFIX}anon`);
    expect(draftRaw).toBeTruthy();
    expect(draftRaw).toContain('Wanjiku M.');

    firstRender.unmount();

    const onPublish = vi.fn().mockResolvedValue(true);
    renderPostDetails(onPublish);

    expect(screen.getByText(/Draft restored automatically/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Your name/i)).toHaveValue('Wanjiku M.');

    // Complete remaining required fields and publish
    fireEvent.change(screen.getByLabelText(/Neighborhood/i), { target: { value: 'Kilimani' } });
    fireEvent.click(screen.getByRole('button', { name: /Coffee & chai/i }));

    const upcoming = getUpcomingDayOptions(7);
    fireEvent.change(screen.getByLabelText(/^Day/i), { target: { value: upcoming[0].key } });
    fireEvent.change(screen.getByLabelText(/^Time slot/i), { target: { value: '10:30' } });
    fireEvent.change(screen.getByLabelText(/Email or Kenyan phone/i), {
      target: { value: '+254712345678' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Publish my details/i }));

    await waitFor(() => {
      expect(onPublish).toHaveBeenCalledTimes(1);
    });

    expect(window.localStorage.getItem(`${POST_DRAFT_PREFIX}anon`)).toBeNull();

    // Confirmation screen appears with Share my card (WhatsApp + copy), View my card, Edit, Free today
    expect(screen.getByRole('heading', { name: /Your neighbor card is live/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View my card/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Edit$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /See neighbors free today/i })).toBeInTheDocument();

    const shareBtn = screen.getByRole('button', { name: /Share my card/i });
    fireEvent.click(shareBtn);
    expect(screen.getByRole('link', { name: /WhatsApp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy link/i })).toBeInTheDocument();

    // Clicking "Post another time" preserves the user's name
    fireEvent.click(screen.getByRole('button', { name: /Post another time/i }));
    expect(screen.getByLabelText(/Your name/i)).toHaveValue('Wanjiku M.');
  });
});
