const KEY_PREFIX = 'thirdplace.authEmailCooldown.';

/** Supabase enforces a short per-address cooldown between auth emails. */
export const AUTH_EMAIL_COOLDOWN_MS = 60_000;

export type AuthEmailAction = 'recovery' | 'signup' | 'verification';

export interface CooldownStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): CooldownStore | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Supabase returns `email rate limit exceeded` / `over_email_send_rate_limit`
 * when either the project sender or the per-address sender is throttled. The
 * raw message is not actionable for a person, so callers show this instead.
 */
export function isEmailRateLimitError(message: string | null | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('email rate limit exceeded') ||
    lower.includes('over_email_send_rate_limit') ||
    (lower.includes('rate limit') && lower.includes('email'))
  );
}

export function formatAuthEmailError(message: string): string {
  if (!isEmailRateLimitError(message)) return message;
  return (
    'Email sending is temporarily rate-limited. Check your inbox and spam folder first — ' +
    'the message may already have arrived. Supabase only allows a few auth emails per hour; ' +
    'wait about an hour before requesting another, and avoid clicking resend repeatedly.'
  );
}

export function cooldownRemainingMs(
  action: AuthEmailAction,
  now: number = Date.now(),
  store: CooldownStore | null = defaultStore(),
): number {
  if (!store) return 0;
  try {
    const raw = store.getItem(KEY_PREFIX + action);
    const startedAt = raw ? Number(raw) : 0;
    if (!Number.isFinite(startedAt) || startedAt <= 0) return 0;
    return Math.max(0, startedAt + AUTH_EMAIL_COOLDOWN_MS - now);
  } catch {
    return 0;
  }
}

export function startAuthEmailCooldown(
  action: AuthEmailAction,
  now: number = Date.now(),
  store: CooldownStore | null = defaultStore(),
): void {
  if (!store) return;
  try {
    store.setItem(KEY_PREFIX + action, String(now));
  } catch {
    // Session storage can be unavailable in private modes; the server limit
    // still protects the account.
  }
}

export function cooldownSeconds(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

export function cooldownMessage(action: AuthEmailAction, remainingMs: number): string {
  const seconds = cooldownSeconds(remainingMs);
  if (action === 'recovery') {
    return `Please wait ${seconds}s before requesting another reset email.`;
  }
  if (action === 'signup') {
    return `Please wait ${seconds}s before trying to create the account again.`;
  }
  return `Please wait ${seconds}s before resending the confirmation email.`;
}
