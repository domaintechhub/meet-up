import { describe, expect, it } from 'vitest';
import { shouldRehydrateOnAuthChange } from './supabaseResilient';

describe('shouldRehydrateOnAuthChange', () => {
  it('skips page-load + token refresh events; does not re-hydrate', () => {
    expect(shouldRehydrateOnAuthChange('INITIAL_SESSION')).toBe(false); // page load initial session
    expect(shouldRehydrateOnAuthChange('TOKEN_REFRESHED')).toBe(false); // background + scheduled token refresh
  });

  it('re-hydrates only sign-in / sign-out', () => {
    expect(shouldRehydrateOnAuthChange('SIGNED_IN')).toBe(true);
    expect(shouldRehydrateOnAuthChange('SIGNED_OUT')).toBe(true);
  });

  it('does not full re-sync on other Supabase auth events', () => {
    expect(shouldRehydrateOnAuthChange('PASSWORD_RECOVERY')).toBe(false);
    expect(shouldRehydrateOnAuthChange('USER_UPDATED')).toBe(false);
    expect(shouldRehydrateOnAuthChange('MFA_CHALLENGE_VERIFIED')).toBe(false);
    expect(shouldRehydrateOnAuthChange('EMAIL_CHANGED')).toBe(false);
    expect(shouldRehydrateOnAuthChange('USER_DELETED')).toBe(false);
  });
});
