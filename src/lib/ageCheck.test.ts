import { describe, expect, it } from 'vitest';
import {
  isAtLeastAdultAge,
  maxAdultBirthDate,
  normalizeBirthDate,
  validateAdultBirthDate,
} from './ageCheck';

const NOW = new Date(Date.UTC(2026, 11, 19, 12, 0, 0));

describe('adult age check', () => {
  it('accepts exactly 18 years old on their birthday and rejects the day before', () => {
    expect(isAtLeastAdultAge('2008-12-19', NOW)).toBe(true);
    expect(isAtLeastAdultAge('2008-12-20', NOW)).toBe(false);
    expect(validateAdultBirthDate('2008-12-19', NOW)).toEqual({
      ok: true,
      birthDate: '2008-12-19',
    });
    expect(validateAdultBirthDate('2008-12-20', NOW)).toMatchObject({
      ok: false,
      error: 'You must be 18 or older to create a ThirdPlace account.',
    });
  });

  it('requires a real calendar date and rejects future or missing dates', () => {
    expect(validateAdultBirthDate('', NOW)).toMatchObject({ ok: false, error: 'Please enter your date of birth.' });
    expect(validateAdultBirthDate('1990-02-30', NOW)).toMatchObject({ ok: false, error: 'Please enter a valid date of birth.' });
    expect(validateAdultBirthDate('not-a-date', NOW)).toMatchObject({ ok: false, error: 'Please enter a valid date of birth.' });
    expect(validateAdultBirthDate('2030-01-01', NOW)).toMatchObject({ ok: false });
    expect(normalizeBirthDate('2000-02-29')).toBe('2000-02-29');
    expect(normalizeBirthDate('2001-02-29')).toBeNull();
  });

  it('computes the date-input max as the latest 18+ birth date', () => {
    expect(maxAdultBirthDate(NOW)).toBe('2008-12-19');
  });
});
