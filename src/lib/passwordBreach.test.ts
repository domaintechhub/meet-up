import { describe, expect, it } from 'vitest';
import { checkPasswordBreached, findBreachCount } from './passwordBreach';

describe('password breach check', () => {
  it('matches the SHA-1 suffix in a padded range response', () => {
    const body = '0000000000000000000000000000000000A:3\r\n0018A45C4D1DEF81644B54AB7F969B88D65:42\r\n';
    expect(findBreachCount(body, '0018a45c4d1def81644b54ab7f969b88d65')).toBe(42);
    expect(findBreachCount(body, 'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF')).toBe(0);
  });

  it('reports unavailable (fails open) when the range API is unreachable', async () => {
    const failingFetch = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const result = await checkPasswordBreached('SomePassword1', failingFetch);
    expect(result).toEqual({ status: 'unavailable' });
  });
});
