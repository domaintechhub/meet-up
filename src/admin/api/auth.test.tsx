import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseRequestMock = vi.hoisted(() => vi.fn());

vi.mock('../../supabaseClient', () => ({ supabase: { rpc: vi.fn(), auth: { getSession: vi.fn() } } }));
vi.mock('../../lib/supabaseResilient', () => ({ supabaseRequest: supabaseRequestMock }));
vi.mock('./client', () => ({ formatSupabaseError: (e: unknown, m: string) => m, requireSupabase: () => ({}) }));

import { checkIsAdmin } from './auth';

beforeEach(() => { supabaseRequestMock.mockReset(); });

describe('checkIsAdmin timeout semantics', () => {
  it('timeout rejects; it does NOT return proven-non-admin false', async () => {
    supabaseRequestMock.mockImplementation(async (key: string) => {
      if (key === 'checkIsAdmin:getSession') return { data: { session: { user: { id: 'u1' } } } };
      if (key === 'checkIsAdmin') throw new Error('Supabase request timed out.'); // can't verify
      throw new Error('unexpected');
    });

    // Caller pattern preserves previously known value on error instead of `setIsAdmin(false)`.
    let knownAdmin = true;
    await checkIsAdmin()
      .then((next) => { knownAdmin = next; })
      .catch(() => { /* preserve last known admin; honest retry */ });

    expect(knownAdmin).toBe(true); // timeout keeps existing session state
    await expect(checkIsAdmin()).rejects.toThrow(/timed out/i);
  });

  it('returns false only when check completes + user is not admin', async () => {
    supabaseRequestMock.mockImplementation(async (key: string) => {
      if (key === 'checkIsAdmin:getSession') return { data: { session: { user: { id: 'u1' } } } };
      if (key === 'checkIsAdmin') return { data: false, error: null };
      return {};
    });
    await expect(checkIsAdmin()).resolves.toBe(false);
  });

  it('returns false when signed out', async () => {
    supabaseRequestMock.mockImplementation(async () => ({ data: { session: null } }));
    await expect(checkIsAdmin()).resolves.toBe(false);
  });
});
