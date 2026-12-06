import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildTimestampFromDayAndTime,
  computeStatusBadge,
  formatMemberSince,
  formatRelativeSlot,
  formatTimeOnly,
  getUpcomingDayOptions,
  isSameLocalDay,
  isThisWeekendLocalDay,
  isTomorrowLocalDay,
  isWithinNextDays,
  relativeOffsetIso,
  TIME_SLOT_OPTIONS,
  toLocalDateKey,
} from './dates';

describe('dates utilities', () => {
  // Wednesday, June 10, 2026 at 14:00:00 local time
  const FIXED_NOW = new Date(2026, 5, 10, 14, 0, 0, 0);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(FIXED_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('exposes well-formed TIME_SLOT_OPTIONS', () => {
    expect(TIME_SLOT_OPTIONS.length).toBeGreaterThan(0);
    for (const slot of TIME_SLOT_OPTIONS) {
      expect(slot.value).toMatch(/^\d{2}:\d{2}$/);
      expect(slot.label.length).toBeGreaterThan(0);
    }
  });

  it('formats local dates with zero-padded month and day keys', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 9, 15))).toBe('2026-01-05');
    expect(toLocalDateKey(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25');
  });

  it('builds upcoming day options starting with Today and Tomorrow', () => {
    const options = getUpcomingDayOptions(4);
    expect(options).toHaveLength(4);
    expect(options[0].key).toBe('2026-06-10');
    expect(options[0].shortLabel).toBe('Today');
    expect(options[0].label).toMatch(/^Today \(/);

    expect(options[1].key).toBe('2026-06-11');
    expect(options[1].shortLabel).toBe('Tomorrow');
    expect(options[1].label).toMatch(/^Tomorrow \(/);

    expect(options[2].key).toBe('2026-06-12');
    expect(options[3].key).toBe('2026-06-13');
  });

  it('builds a valid ISO timestamp from a local day key and 24h time', () => {
    const iso = buildTimestampFromDayAndTime('2026-06-12', '15:30');
    const parsed = new Date(iso);
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(5);
    expect(parsed.getDate()).toBe(12);
    expect(parsed.getHours()).toBe(15);
    expect(parsed.getMinutes()).toBe(30);

    // Invalid input falls back to current system time
    expect(buildTimestampFromDayAndTime('invalid', 'bad')).toBe(FIXED_NOW.toISOString());
  });

  it('checks same local day and tomorrow local day accurately', () => {
    const sameDayMorning = new Date(2026, 5, 10, 6, 0, 0).toISOString();
    const sameDayLate = new Date(2026, 5, 10, 23, 59, 0).toISOString();
    const tomorrowMorning = new Date(2026, 5, 11, 8, 30, 0).toISOString();

    expect(isSameLocalDay(sameDayMorning, FIXED_NOW)).toBe(true);
    expect(isSameLocalDay(sameDayLate, FIXED_NOW)).toBe(true);
    expect(isSameLocalDay(tomorrowMorning, FIXED_NOW)).toBe(false);
    expect(isSameLocalDay('not-a-date', FIXED_NOW)).toBe(false);

    expect(isTomorrowLocalDay(tomorrowMorning, FIXED_NOW)).toBe(true);
    expect(isTomorrowLocalDay(sameDayMorning, FIXED_NOW)).toBe(false);
    expect(isTomorrowLocalDay('not-a-date', FIXED_NOW)).toBe(false);
  });

  it('identifies dates within this upcoming weekend only', () => {
    // FIXED_NOW is Wednesday, June 10, 2026
    const friday = new Date(2026, 5, 12, 18, 0, 0).toISOString();
    const saturday = new Date(2026, 5, 13, 10, 0, 0).toISOString();
    const sunday = new Date(2026, 5, 14, 16, 0, 0).toISOString();
    const monday = new Date(2026, 5, 15, 9, 0, 0).toISOString();
    const nextSaturday = new Date(2026, 5, 20, 10, 0, 0).toISOString();
    const pastSunday = new Date(2026, 5, 7, 10, 0, 0).toISOString();

    expect(isThisWeekendLocalDay(friday, FIXED_NOW)).toBe(false);
    expect(isThisWeekendLocalDay(saturday, FIXED_NOW)).toBe(true);
    expect(isThisWeekendLocalDay(sunday, FIXED_NOW)).toBe(true);
    expect(isThisWeekendLocalDay(monday, FIXED_NOW)).toBe(false);
    expect(isThisWeekendLocalDay(nextSaturday, FIXED_NOW)).toBe(false);
    expect(isThisWeekendLocalDay(pastSunday, FIXED_NOW)).toBe(false);
    expect(isThisWeekendLocalDay('bad-iso', FIXED_NOW)).toBe(false);
  });

  it('checks whether an ISO date falls within the next N days', () => {
    const yesterday = new Date(2026, 5, 9, 23, 0, 0).toISOString();
    const inTwoDays = new Date(2026, 5, 12, 12, 0, 0).toISOString();
    const beyondEnd = new Date(2026, 5, 14, 0, 1, 0).toISOString();

    expect(isWithinNextDays(yesterday, 3, FIXED_NOW)).toBe(false);
    expect(isWithinNextDays(inTwoDays, 3, FIXED_NOW)).toBe(true);
    expect(isWithinNextDays(beyondEnd, 3, FIXED_NOW)).toBe(false);
    expect(isWithinNextDays('invalid', 3, FIXED_NOW)).toBe(false);
  });

  it('formats time and relative slots for today, tomorrow, future days, and invalid dates', () => {
    const todayEvening = new Date(2026, 5, 10, 17, 30, 0);
    const tomorrowMorning = new Date(2026, 5, 11, 9, 30, 0);
    const saturdayAfternoon = new Date(2026, 5, 13, 15, 0, 0);

    expect(formatTimeOnly(todayEvening)).toBe('5:30 PM');
    expect(formatRelativeSlot(todayEvening.toISOString())).toBe('Today, 5:30 PM');
    expect(formatRelativeSlot(tomorrowMorning.toISOString())).toBe('Tomorrow, 9:30 AM');
    expect(formatRelativeSlot(saturdayAfternoon.toISOString())).toBe('Sat, 3:00 PM');
    expect(formatRelativeSlot('invalid')).toBe('Flexible');
    expect(formatRelativeSlot('invalid', 'Anytime')).toBe('Anytime');
  });

  it('computes status badges for today, tomorrow, and future day periods', () => {
    expect(computeStatusBadge(new Date(2026, 5, 10, 16, 0, 0).toISOString())).toBe('Free today');
    expect(computeStatusBadge(new Date(2026, 5, 11, 10, 0, 0).toISOString())).toBe('Tomorrow');
    expect(computeStatusBadge(new Date(2026, 5, 13, 9, 0, 0).toISOString())).toBe('Sat morning');
    expect(computeStatusBadge(new Date(2026, 5, 13, 14, 0, 0).toISOString())).toBe(
      'Sat afternoon',
    );
    expect(computeStatusBadge(new Date(2026, 5, 13, 19, 0, 0).toISOString())).toBe('Sat evening');
    expect(computeStatusBadge('bad-date')).toBe('Available');
  });

  it('formats member since labels for today, earlier months, and invalid dates', () => {
    expect(formatMemberSince(new Date(2026, 5, 10, 8, 0, 0).toISOString())).toBe('Joined today');
    expect(formatMemberSince(new Date(2025, 2, 15, 12, 0, 0).toISOString())).toBe(
      'Member since Mar 2025',
    );
    expect(formatMemberSince('invalid')).toBe('Recent member');
  });

  it('computes relativeOffsetIso in local time', () => {
    const iso = relativeOffsetIso(2, 10, 45);
    const parsed = new Date(iso);
    expect(toLocalDateKey(parsed)).toBe('2026-06-12');
    expect(parsed.getHours()).toBe(10);
    expect(parsed.getMinutes()).toBe(45);
  });
});
