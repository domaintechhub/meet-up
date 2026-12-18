import { describe, expect, it } from 'vitest';
import { validatePasswordPolicy } from './passwordPolicy';

describe('password policy', () => {
  it('requires at least 10 characters', () => {
    expect(validatePasswordPolicy('Short1A')).toBe('Password must be at least 10 characters.');
  });

  it('requires uppercase, lowercase and a number', () => {
    expect(validatePasswordPolicy('alllowercase123')).toBe(
      'Password must include at least one lowercase letter, one uppercase letter, and one number.',
    );
    expect(validatePasswordPolicy('ALLUPPERCASE123')).toBe(
      'Password must include at least one lowercase letter, one uppercase letter, and one number.',
    );
    expect(validatePasswordPolicy('NoNumbersHere')).toBe(
      'Password must include at least one lowercase letter, one uppercase letter, and one number.',
    );
    expect(validatePasswordPolicy('GoodPassword1')).toBeNull();
  });
});
