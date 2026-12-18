import { describe, expect, it } from 'vitest';
import {
  isRecoveryCallbackHref,
  resolveRecoveryRedirectPath,
} from './authRecoveryRedirect';

const RECOVERY_HASH =
  '#access_token=abc&refresh_token=def&expires_in=3600&token_type=bearer&type=recovery';

describe('password recovery redirect', () => {
  it('detects Supabase recovery hashes and mode=recovery links', () => {
    expect(isRecoveryCallbackHref(`https://www.thirdplacecoffee.online/${RECOVERY_HASH}`)).toBe(
      true,
    );
    expect(
      isRecoveryCallbackHref('https://www.thirdplacecoffee.online/login?mode=recovery'),
    ).toBe(true);
    expect(
      isRecoveryCallbackHref('https://www.thirdplacecoffee.online/login?mode=recovery#access_token=x'),
    ).toBe(true);
    expect(isRecoveryCallbackHref('https://www.thirdplacecoffee.online/#type=signup')).toBe(false);
  });

  it('rewrites a recovery fallback on the home page to /reset-password with tokens intact', () => {
    const target = resolveRecoveryRedirectPath(
      `https://www.thirdplacecoffee.online/${RECOVERY_HASH}`,
    );
    expect(target).toBe(`/reset-password${RECOVERY_HASH}`);
  });

  it('rewrites /login?mode=recovery to the dedicated reset route and preserves query/hash', () => {
    expect(
      resolveRecoveryRedirectPath(
        'https://www.thirdplacecoffee.online/login?mode=recovery&next=%2Fme',
      ),
    ).toBe('/reset-password?mode=recovery&next=%2Fme');
    expect(
      resolveRecoveryRedirectPath(
        `https://www.thirdplacecoffee.online/auth/callback${RECOVERY_HASH}`,
      ),
    ).toBe(`/reset-password${RECOVERY_HASH}`);
  });

  it('leaves non-recovery URLs and already-correct reset URLs untouched', () => {
    expect(resolveRecoveryRedirectPath('https://www.thirdplacecoffee.online/')).toBeNull();
    expect(
      resolveRecoveryRedirectPath('https://www.thirdplacecoffee.online/#access_token=x&type=signup'),
    ).toBeNull();
    expect(
      resolveRecoveryRedirectPath(
        `https://www.thirdplacecoffee.online/reset-password${RECOVERY_HASH}`,
      ),
    ).toBeNull();
    expect(
      resolveRecoveryRedirectPath('https://www.thirdplacecoffee.online/login?mode=signin'),
    ).toBeNull();
  });
});
