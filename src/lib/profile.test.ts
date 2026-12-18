import { describe, expect, it } from 'vitest';
import { getProfileInitials } from './profile';

describe('getProfileInitials', () => {
  it('uses the first letters of the first two name parts', () => {
    expect(getProfileInitials('Mary Ann Wanjiku')).toBe('MA');
    expect(getProfileInitials('  mary   ann  ')).toBe('MA');
  });

  it('falls back to TP for an empty name', () => {
    expect(getProfileInitials('')).toBe('TP');
    expect(getProfileInitials('   ')).toBe('TP');
  });
});
