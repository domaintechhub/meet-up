export const MIN_ACCOUNT_AGE = 18;

export interface AdultBirthDateResult {
  ok: boolean;
  error?: string;
  birthDate?: string;
}

function utcDate(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}

/**
 * Validate a YYYY-MM-DD date-of-birth string without timezone drift.
 */
export function normalizeBirthDate(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const parsed = utcDate(year, month - 1, day);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

export function isAtLeastAdultAge(birthDate: string, now = new Date()): boolean {
  const normalized = normalizeBirthDate(birthDate);
  if (!normalized) return false;
  const [year, month, day] = normalized.split('-').map(Number);
  const cutoff = utcDate(
    now.getUTCFullYear() - MIN_ACCOUNT_AGE,
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return utcDate(year, month - 1, day).getTime() <= cutoff.getTime();
}

export function validateAdultBirthDate(
  value: string,
  now = new Date(),
): AdultBirthDateResult {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter your date of birth.' };
  }
  const normalized = normalizeBirthDate(trimmed);
  if (!normalized) {
    return { ok: false, error: 'Please enter a valid date of birth.' };
  }
  const [year, month, day] = normalized.split('-').map(Number);
  const birth = utcDate(year, month - 1, day);
  const today = utcDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (birth.getTime() > today.getTime()) {
    return { ok: false, error: 'Date of birth cannot be in the future.' };
  }
  if (!isAtLeastAdultAge(normalized, now)) {
    return {
      ok: false,
      error: `You must be ${MIN_ACCOUNT_AGE} or older to create a ThirdPlace account.`,
    };
  }
  return { ok: true, birthDate: normalized };
}

/**
 * Latest date of birth that satisfies the minimum age requirement (for a date input max).
 */
export function maxAdultBirthDate(now = new Date()): string {
  const cutoff = utcDate(
    now.getUTCFullYear() - MIN_ACCOUNT_AGE,
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return cutoff.toISOString().slice(0, 10);
}
