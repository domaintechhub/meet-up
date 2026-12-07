// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { PostDetails } from '../components/PostDetails';
import {
  buildTimestampFromDayAndTime,
  getAvailabilityExpiryState,
  getUpcomingDayOptions,
  isNeighborFreeToday,
  relativeOffsetIso,
  toLocalDateKey,
} from './dates';
import type { Neighbor } from '../types';

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

describe('I6 Flexible & recurring availability', () => {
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

  it('supports multi-slot builder up to 7 slots, day-parts, duration, recurrence, and timezone', async () => {
    const onPublish = vi.fn().mockResolvedValue(true);

    render(
      <MemoryRouter>
        <AuthProvider>
          <PostDetails onBack={vi.fn()} onPublishNeighbor={onPublish} />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Your name/i), { target: { value: 'Kiprop T.' } });
    fireEvent.change(screen.getByLabelText(/Neighborhood/i), { target: { value: 'Westlands' } });
    fireEvent.change(screen.getByLabelText(/What would you like to meet up for/i), {
      target: { value: 'Open for morning co-working or board games twice a week in Westlands.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Co-working/i }));
    fireEvent.change(screen.getByLabelText(/Email or Kenyan phone/i), {
      target: { value: 'kiprop@example.com' },
    });

    // Set recurrence to Every week and timezone to Africa/Nairobi
    fireEvent.change(screen.getByLabelText(/Repeats/i), { target: { value: 'weekly' } });
    fireEvent.change(screen.getByLabelText(/Timezone/i), { target: { value: 'Africa/Nairobi' } });

    const upcoming = getUpcomingDayOptions(7);
    // Slot 1: Today Morning, 2 hr
    fireEvent.change(document.getElementById('field-day')!, { target: { value: upcoming[0].key } });
    fireEvent.change(document.getElementById('field-day-part')!, { target: { value: 'morning' } });
    fireEvent.change(document.getElementById('field-duration')!, { target: { value: '2 hr' } });

    // Add 6 more slots to reach 7 max
    for (let i = 1; i < 7; i++) {
      fireEvent.click(screen.getByRole('button', { name: /Add another time slot/i }));
      fireEvent.change(document.getElementById(`field-day-${i}`)!, {
        target: { value: upcoming[i].key },
      });
      fireEvent.change(document.getElementById(`field-day-part-${i}`)!, {
        target: { value: 'afternoon' },
      });
    }

    expect(screen.getByText('7 / 7 slots')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add another time slot/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Publish my details/i }));

    await waitFor(() => {
      expect(onPublish).toHaveBeenCalledTimes(1);
    });

    const published = onPublish.mock.calls[0][0] as Neighbor;
    expect(published.availability?.mode).toBe('slots');
    expect(published.availability?.recurrence).toBe('weekly');
    expect(published.availability?.timezone).toBe('Africa/Nairobi');
    expect(published.availability?.slots).toHaveLength(7);
    expect(published.availability?.slots[0].dayPart).toBe('morning');
    expect(published.availability?.slots[0].duration).toBe('2 hr');
    expect(published.freeToday).toBe(true);
  });

  it('publishes "Flexible, ask me" cards without requiring fixed slots', async () => {
    const onPublish = vi.fn().mockResolvedValue(true);

    render(
      <MemoryRouter>
        <AuthProvider>
          <PostDetails onBack={vi.fn()} onPublishNeighbor={onPublish} />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Your name/i), { target: { value: 'Zawadi O.' } });
    fireEvent.change(screen.getByLabelText(/Neighborhood/i), { target: { value: 'Kilimani' } });
    fireEvent.change(screen.getByLabelText(/What would you like to meet up for/i), {
      target: { value: 'Always happy to grab spontaneous chai or browse a bookshop nearby.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Coffee & chai/i }));
    fireEvent.click(screen.getByRole('button', { name: /Flexible, ask me/i }));
    fireEvent.change(screen.getByLabelText(/Email or Kenyan phone/i), {
      target: { value: '0712345678' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Publish my details/i }));

    await waitFor(() => {
      expect(onPublish).toHaveBeenCalledTimes(1);
    });

    const published = onPublish.mock.calls[0][0] as Neighbor;
    expect(published.availability?.mode).toBe('flexible');
    expect(published.statusLabel).toBe('Flexible');
    expect(published.nextTime).toBe('Flexible, ask me');
    expect(published.freeToday).toBe(false);
  });

  it('detects recurring weekly slots in isNeighborFreeToday and reports expiry nudges', () => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const dayKey = toLocalDateKey(sevenDaysAgo);
    const weeklyIso = buildTimestampFromDayAndTime(dayKey, '10:30');

    expect(
      isNeighborFreeToday({
        availability: {
          mode: 'slots',
          recurrence: 'weekly',
          timezone: 'Africa/Nairobi',
          slots: [
            {
              dayKey,
              dayPart: 'exact',
              timeSlot: '10:30',
              duration: '1 hr',
              iso: weeklyIso,
            },
          ],
        },
      }),
    ).toBe(true);

    const expired = getAvailabilityExpiryState({
      nextTimeIso: relativeOffsetIso(-1, 10, 0),
    });
    expect(expired.status).toBe('expired');

    const expiringSoon = getAvailabilityExpiryState({
      nextTimeIso: relativeOffsetIso(2, 10, 0),
    });
    expect(expiringSoon.status).toBe('expiring_soon');
    expect(expiringSoon.daysLeft).toBeLessThanOrEqual(3);

    const weeklyActive = getAvailabilityExpiryState({
      nextTimeIso: relativeOffsetIso(-1, 10, 0),
      availability: {
        mode: 'slots',
        recurrence: 'weekly',
        timezone: 'Africa/Nairobi',
        slots: [],
      },
    });
    expect(weeklyActive.status).toBe('active');
  });
});
