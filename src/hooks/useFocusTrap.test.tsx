// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppPreferencesProvider } from '../contexts/AppPreferencesContext';
import { AuthProvider } from '../contexts/AuthContext';
import { Modal } from '../components/Modal';
import { PersonDetail } from '../components/PersonDetail';
import { SafeImage } from '../components/SafeImage';
import { QuickPostModal } from '../components/browse/QuickPostModal';
import { QuickSearchModal } from '../components/header/QuickSearchModal';
import { HostTableModal } from '../components/tables/HostTableModal';
import type { Neighbor } from '../types';

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

const TEST_NEIGHBOR: Neighbor = {
  id: 'nbr-test-1',
  name: 'Amina Wanjiku',
  initials: 'AW',
  neighborhood: 'Kilimani',
  distanceLabel: '1.2 km',
  cardBio: 'Slow Saturday kahawa in Kilimani before a Karura walk.',
  fullBio: 'Slow Saturday kahawa in Kilimani before a Karura walk.',
  tags: ['Coffee', 'Walks'],
  detailInterests: ['Coffee', 'Walks'],
  topics: ['Coffee'],
  freeToday: true,
  nextTime: 'Today 4:00 PM',
  nextTimeIso: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
  defaultSpot: 'Arbor Place',
  status: 'active',
  statusLabel: 'Free today',
  memberSince: '2025',
  memberSinceIso: '2025-01-15T00:00:00.000Z',
  createdAtIso: '2025-01-15T00:00:00.000Z',
  isOwnPost: false,
  openTimes: [
    {
      slot: 'Today 4:00 PM',
      iso: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      duration: '1 hr',
    },
  ],
  favoriteSpots: [{ name: 'Arbor Place', address: '903 James Gichuru Rd, Kilimani' }],
};

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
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

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <AppPreferencesProvider>
        <AuthProvider>{ui}</AuthProvider>
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
}

describe('Modal focus trap and typing stability', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockMatchMedia();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps focus on an input inside Modal when inline onClose changes identity on every keystroke', async () => {
    const blurSpy = vi.fn();

    const InlineOnCloseHarness: React.FC = () => {
      const [open, setOpen] = useState(true);
      const [value, setValue] = useState('');
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <Modal
            isOpen={open}
            onClose={() => setOpen(false)}
            titleId="harness-title"
          >
            <h2 id="harness-title">Harness modal</h2>
            <button type="button">Close</button>
            <textarea
              aria-label="Notes"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onBlur={blurSpy}
            />
          </Modal>
        </div>
      );
    };

    render(<InlineOnCloseHarness />);
    const textarea = screen.getByLabelText('Notes') as HTMLTextAreaElement;
    textarea.focus();
    expect(document.activeElement).toBe(textarea);

    for (const next of ['h', 'he', 'hel', 'hell', 'hello']) {
      fireEvent.change(textarea, { target: { value: next } });
      await Promise.resolve();
      expect(document.activeElement).toBe(textarea);
    }

    expect(textarea.value).toBe('hello');
    expect(blurSpy).not.toHaveBeenCalled();
  });

  it('allows continuous typing in QuickPostModal without losing focus or triggering premature blur validation', async () => {
    renderWithProviders(
      <QuickPostModal
        isOpen={true}
        userCoords={null}
        onClose={vi.fn()}
        onAddNeighbor={vi.fn().mockResolvedValue(true)}
      />,
    );

    const bioField = screen.getByLabelText(/What would you like to meet up for/i) as HTMLTextAreaElement;
    bioField.focus();
    expect(document.activeElement).toBe(bioField);

    for (const next of ['n', 'no', 'non', 'nonf', 'nonfd', 'nonfdS']) {
      fireEvent.change(bioField, { target: { value: next } });
      await new Promise((r) => setTimeout(r, 0));
      expect(document.activeElement).toBe(bioField);
      expect(screen.queryByText(/Write at least 20 characters/i)).not.toBeInTheDocument();
    }

    expect(bioField.value).toBe('nonfdS');
    expect(screen.getByText('6 / 280')).toBeInTheDocument();
  });

  it('keeps focus in QuickSearchModal search input across keystrokes with inline onClose', async () => {
    const SearchHarness: React.FC = () => {
      const [open, setOpen] = useState(true);
      return (
        <QuickSearchModal
          isOpen={open}
          onClose={() => setOpen(false)}
          neighbors={[TEST_NEIGHBOR]}
          openTables={[]}
          onSelectNeighbor={vi.fn()}
          onSelectTable={vi.fn()}
          onSelectCity={vi.fn()}
          onBrowseTopic={vi.fn()}
        />
      );
    };

    renderWithProviders(<SearchHarness />);
    const input = screen.getByPlaceholderText(/Search neighbors/i) as HTMLInputElement;
    input.focus();

    for (const next of ['K', 'Ka', 'Kar', 'Karu', 'Karur', 'Karura']) {
      fireEvent.change(input, { target: { value: next } });
      await new Promise((r) => setTimeout(r, 0));
      expect(document.activeElement).toBe(input);
    }
    expect(input.value).toBe('Karura');
  });

  it('keeps HostTableModal form edits intact if parent re-renders with a cloned initialPlace for the same ID', () => {
    const place = {
      id: 'osm:123',
      source: 'osm' as const,
      name: 'K1 Klubhouse',
      area: 'Westlands',
      city: 'Nairobi',
      address: 'Ojijo Road, Westlands',
      category: 'Cafes & Chai' as const,
      coords: { lat: -1.264, lng: 36.809 },
      attribution: 'OpenStreetMap',
    };

    const { rerender } = renderWithProviders(
      <HostTableModal
        isOpen={true}
        onClose={vi.fn()}
        onAddTable={vi.fn().mockResolvedValue(true)}
        initialPlace={place}
      />,
    );

    const placeInput = screen.getByLabelText(/Place name/i) as HTMLInputElement;
    placeInput.focus();
    fireEvent.change(placeInput, { target: { value: 'K1 Courtyard Tea' } });

    rerender(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <HostTableModal
              isOpen={true}
              onClose={vi.fn()}
              onAddTable={vi.fn().mockResolvedValue(true)}
              initialPlace={{ ...place }}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect(placeInput.value).toBe('K1 Courtyard Tea');
    expect(document.activeElement).toBe(placeInput);
  });

  it('preserves PersonDetail introNote if the same person object refreshes by reference', () => {
    const { rerender } = renderWithProviders(
      <PersonDetail
        person={TEST_NEIGHBOR}
        isFavorite={false}
        isBlocked={false}
        onToggleFavorite={vi.fn()}
        onBlockPerson={vi.fn()}
        onUnblockPerson={vi.fn()}
        onReportPerson={vi.fn()}
        onBack={vi.fn()}
        onSendRequest={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    const noteInput = screen.getByLabelText(/Intro note/i) as HTMLTextAreaElement;
    fireEvent.change(noteInput, { target: { value: 'Custom note I am typing right now' } });

    rerender(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <PersonDetail
              person={{ ...TEST_NEIGHBOR, openTimes: [...TEST_NEIGHBOR.openTimes] }}
              isFavorite={false}
              isBlocked={false}
              onToggleFavorite={vi.fn()}
              onBlockPerson={vi.fn()}
              onUnblockPerson={vi.fn()}
              onReportPerson={vi.fn()}
              onBack={vi.fn()}
              onSendRequest={vi.fn()}
              onNotify={vi.fn()}
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    expect((screen.getByLabelText(/Intro note/i) as HTMLTextAreaElement).value).toBe(
      'Custom note I am typing right now',
    );
  });

  it('resets SafeImage error fallback state when src updates to a new URL', () => {
    const { rerender } = renderWithProviders(
      <SafeImage
        src="/assets/broken.webp"
        alt="Spot preview"
        width={120}
        height={120}
        fallbackLabel="Fallback"
      />,
    );

    const initialImg = screen.getByRole('img', { name: 'Spot preview' });
    fireEvent.error(initialImg);
    expect(screen.getByText('Fallback')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <AppPreferencesProvider>
          <AuthProvider>
            <SafeImage
              src="/assets/recovered.webp"
              alt="Spot preview"
              width={120}
              height={120}
              fallbackLabel="Fallback"
            />
          </AuthProvider>
        </AppPreferencesProvider>
      </MemoryRouter>,
    );

    const updatedImg = screen.getByRole('img', { name: 'Spot preview' });
    expect(updatedImg).toHaveAttribute('src', '/assets/recovered.webp');
  });
});
