export interface PasswordBreachResult {
  status: 'breached' | 'safe' | 'unavailable';
  count?: number;
}

export const BREACH_RANGE_ENDPOINT = 'https://api.pwnedpasswords.com/range/';

async function sha1Hex(value: string): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Find the password's SHA-1 suffix in a Pwned Passwords k-anonymity range
 * response (lines are `SUFFIX:COUNT`). Exported for tests.
 */
export function findBreachCount(rangeBody: string, suffix: string): number {
  const target = suffix.toUpperCase();
  for (const line of rangeBody.split(/\r?\n/)) {
    const [hashSuffix, countText] = line.trim().split(':');
    if (hashSuffix && hashSuffix.toUpperCase() === target) {
      const count = Number.parseInt(countText ?? '', 10);
      return Number.isFinite(count) ? count : 0;
    }
  }
  return 0;
}

/**
 * Check a password against HaveIBeenPwned's Pwned Passwords range API using
 * k-anonymity: only the first 5 characters of the SHA-1 hash leave the browser.
 * Network/API failures return "unavailable" so sign-up/reset is not blocked.
 */
export async function checkPasswordBreached(
  password: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PasswordBreachResult> {
  if (!password) return { status: 'unavailable' };
  let hash: string | null;
  try {
    hash = await sha1Hex(password);
  } catch {
    return { status: 'unavailable' };
  }
  if (!hash) return { status: 'unavailable' };

  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetchImpl(`${BREACH_RANGE_ENDPOINT}${prefix}`, {
      signal: controller.signal,
      headers: { 'Add-Padding': 'true' },
    });
    if (!response.ok) return { status: 'unavailable' };
    const count = findBreachCount(await response.text(), suffix);
    return count > 0 ? { status: 'breached', count } : { status: 'safe', count: 0 };
  } catch {
    return { status: 'unavailable' };
  } finally {
    clearTimeout(timeout);
  }
}
