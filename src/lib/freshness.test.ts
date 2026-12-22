import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isSameNairobiDay,
  isTableEnded,
  isTableFreeTodayUpcoming,
  isTableUpcoming,
  toNairobiDateKey,
  withFreshTableStatus,
} from './dates';
import {
  formatOpeningHoursHuman,
  isOsmSuggestedPlace,
  stripNominatimDisplayName,
} from './placeInfo';
import {
  isDisallowedPrivateVenue,
  isNonVenuePlaceholder,
  isPrivateHomeNeighbor,
  validateMeetupRequestInput,
  validateOpenTableInput,
} from './validation';

describe('Freshness helpers with frozen clock (Africa/Nairobi UTC+3)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2026-12-22 14:00:00 EAT (11:00:00 UTC)
    vi.setSystemTime(new Date('2026-12-22T11:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes Nairobi date keys across UTC midnight boundary', () => {
    // 2026-12-22 22:30 UTC == 2026-12-23 01:30 EAT
    expect(toNairobiDateKey(new Date('2026-12-22T22:30:00.000Z'))).toBe('2026-12-23');
    expect(isSameNairobiDay('2026-12-22T22:30:00.000Z', new Date('2026-12-22T11:00:00.000Z'))).toBe(false);
    expect(isSameNairobiDay('2026-12-22T15:00:00.000Z', new Date('2026-12-22T11:00:00.000Z'))).toBe(true);
  });

  it('treats past events as ended and hides them from upcoming and free-today lists', () => {
    const pastDec18 = {
      status: 'open',
      scheduleIso: '2026-12-18T10:00:00+03:00',
    };
    const earlierToday = {
      status: 'open',
      scheduleIso: '2026-12-22T12:00:00+03:00',
    };
    const laterToday = {
      status: 'open',
      scheduleIso: '2026-12-22T17:00:00+03:00',
      endsAtIso: '2026-12-22T19:00:00+03:00',
    };
    const tomorrow = {
      status: 'open',
      scheduleIso: '2026-12-23T10:00:00+03:00',
    };

    expect(isTableEnded(pastDec18)).toBe(true);
    expect(isTableUpcoming(pastDec18)).toBe(false);
    expect(isTableFreeTodayUpcoming(pastDec18)).toBe(false);
    expect(withFreshTableStatus(pastDec18).status).toBe('ended');

    expect(isTableEnded(earlierToday)).toBe(true);
    expect(isTableFreeTodayUpcoming(earlierToday)).toBe(false);

    expect(isTableEnded(laterToday)).toBe(false);
    expect(isTableUpcoming(laterToday)).toBe(true);
    expect(isTableFreeTodayUpcoming(laterToday)).toBe(true);

    expect(isTableEnded(tomorrow)).toBe(false);
    expect(isTableUpcoming(tomorrow)).toBe(true);
    expect(isTableFreeTodayUpcoming(tomorrow)).toBe(false);
  });
});

describe('Safety and honesty validation helpers', () => {
  it('blocks private homes and residential invitations', () => {
    expect(isDisallowedPrivateVenue('Home')).toBe(true);
    expect(isDisallowedPrivateVenue('my house')).toBe(true);
    expect(isDisallowedPrivateVenue('Apartment 4B')).toBe(true);
    expect(isDisallowedPrivateVenue('Java House Westlands')).toBe(false);
    expect(isDisallowedPrivateVenue('Karura Forest Gate A')).toBe(false);

    expect(
      isPrivateHomeNeighbor({
        defaultSpot: 'Home',
        cardBio: 'Hey am at home come over',
      }),
    ).toBe(true);
    expect(
      isPrivateHomeNeighbor({
        defaultSpot: 'Arbor Kilimani',
        cardBio: 'Keen for Saturday morning coffee in Kilimani.',
      }),
    ).toBe(false);

    expect(
      validateOpenTableInput({
        placeName: 'My house',
        title: 'Coffee hangout',
        schedule: 'Sat, 10:00 AM',
        description: 'Meeting up for a friendly chat.',
      }).valid,
    ).toBe(false);

    expect(
      validateMeetupRequestInput({
        personId: 'abc',
        spot: 'Home',
        slotLabel: 'Sat 10 AM',
        note: 'Hi would love to meet up!',
      }).valid,
    ).toBe(false);
  });

  it('flags non-venue placeholders and OSM suggested rows honestly', () => {
    expect(isNonVenuePlaceholder('Roysambu location')).toBe(true);
    expect(isNonVenuePlaceholder('South B')).toBe(true);
    expect(isNonVenuePlaceholder('Embakasi village')).toBe(true);
    expect(isNonVenuePlaceholder('Shamba Cafe & Shop')).toBe(false);

    expect(isOsmSuggestedPlace({ id: 'nearby-osm-osm_way_123', placeSource: 'osm' })).toBe(true);
    expect(isOsmSuggestedPlace({ id: 'table-1', hostName: 'Local Open Table' })).toBe(true);
    expect(isOsmSuggestedPlace({ id: 'table-1', hostName: 'Wanjiku', placeSource: 'manual' })).toBe(false);
  });

  it('humanises opening hours and strips verbose Nominatim addresses', () => {
    expect(formatOpeningHoursHuman('Mo-Fr 07:00-19:00; Sa-Su 08:00-18:00')).not.toMatch(/Mo-Fr/);
    expect(
      stripNominatimDisplayName('Java House, Woodvale Grove, Westlands, Nairobi County, 00100, Kenya'),
    ).not.toContain('00100');
  });
});
