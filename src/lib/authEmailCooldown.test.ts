import { describe, expect, it } from 'vitest';
import {
  AUTH_EMAIL_COOLDOWN_MS,
  cooldownMessage,
  cooldownRemainingMs,
  cooldownSeconds,
  formatAuthEmailError,
  isEmailRateLimitError,
  startAuthEmailCooldown,
  type CooldownStore,
} from './authEmailCooldown';

function memoryStore(): CooldownStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('auth email rate-limit handling', () => {
  it('detects the Supabase rate-limit messages', () => {
    expect(isEmailRateLimitError('email rate limit exceeded')).toBe(true);
    expect(isEmailRateLimitError('Email rate limit exceeded')).toBe(true);
    expect(isEmailRateLimitError('over_email_send_rate_limit')).toBe(true);
    expect(isEmailRateLimitError('429: email rate limit exceeded')).toBe(true);
  });

  it('does not misclassify unrelated auth errors', () => {
    expect(isEmailRateLimitError('Invalid login credentials')).toBe(false);
    expect(isEmailRateLimitError('Email not confirmed')).toBe(false);
    expect(isEmailRateLimitError(null)).toBe(false);
    expect(isEmailRateLimitError('')).toBe(false);
  });

  it('replaces the raw rate-limit text with actionable guidance', () => {
    const formatted = formatAuthEmailError('email rate limit exceeded');
    expect(formatted).toMatch(/temporarily rate-limited/i);
    expect(formatted).toMatch(/check your inbox and spam folder/i);
    expect(formatted).toMatch(/wait about an hour/i);
    expect(formatted).not.toMatch(/^email rate limit exceeded$/i);
  });

  it('passes other errors through unchanged', () => {
    expect(formatAuthEmailError('Email not confirmed')).toBe('Email not confirmed');
  });

  it('starts and expires a per-action cooldown', () => {
    const store = memoryStore();
    expect(cooldownRemainingMs('recovery', 1_000, store)).toBe(0);

    startAuthEmailCooldown('recovery', 1_000, store);
    expect(cooldownRemainingMs('recovery', 1_000, store)).toBe(AUTH_EMAIL_COOLDOWN_MS);
    expect(cooldownRemainingMs('recovery', 31_000, store)).toBe(30_000);
    expect(cooldownRemainingMs('recovery', 61_000, store)).toBe(0);

    // Actions do not share a cooldown.
    expect(cooldownRemainingMs('signup', 1_000, store)).toBe(0);
  });

  it('ignores corrupt stored values', () => {
    const store = memoryStore();
    store.setItem('thirdplace.authEmailCooldown.recovery', 'not-a-number');
    expect(cooldownRemainingMs('recovery', 1_000, store)).toBe(0);
  });

  it('rounds seconds up and explains the wait', () => {
    expect(cooldownSeconds(0)).toBe(0);
    expect(cooldownSeconds(1)).toBe(1);
    expect(cooldownSeconds(1_001)).toBe(2);
    expect(cooldownMessage('recovery', 45_000)).toMatch(/wait 45s/i);
    expect(cooldownMessage('signup', 45_000)).toMatch(/wait 45s/i);
    expect(cooldownMessage('verification', 45_000)).toMatch(/wait 45s/i);
  });
});
