// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpcMock = vi.hoisted(() => vi.fn());
const getSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: getSessionMock,
    },
    rpc: rpcMock,
  },
}));

import { lookupInviteByCode } from './invitesService';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  rpcMock.mockReset();
  getSessionMock.mockReset();
});

describe('lookupInviteByCode auth-gated RPC', () => {
  it('signed-out: uses anon-safe lookup_invite_preview, no 401, no creator_user_id', async () => {
    getSessionMock.mockResolvedValueOnce({ data: { session: null } });
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          code: 'TP-ABC123',
          creator_name: 'A ThirdPlace neighbor',
          table_id: null,
          table_title: 'Coffee at Kilimani',
          max_uses: 10,
          uses_count: 1,
          expires_at: null,
          is_valid: true,
        },
      ],
      error: null,
    });

    const result = await lookupInviteByCode('tp-abc123');

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith('lookup_invite_preview', { p_code: 'TP-ABC123' });
    expect(result).not.toBeNull();
    expect(result?.creatorName).toBe('A ThirdPlace neighbor');
    expect(result?.tableTitle).toBe('Coffee at Kilimani');
    expect(result?.isValid).toBe(true);
    expect(result?.creatorUserId).toBe(''); // not revealed to anonymous viewers
  });

  it('returns null when invite truly not found (no error)', async () => {
    getSessionMock.mockResolvedValueOnce({ data: { session: null } });
    rpcMock.mockResolvedValueOnce({ data: [], error: null });

    await expect(lookupInviteByCode('TP-ABC123')).resolves.toBeNull();
  });

  it('signed-out with error rejects (error != not found)', async () => {
    getSessionMock.mockResolvedValueOnce({ data: { session: null } });
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } });

    await expect(lookupInviteByCode('TP-ABC123')).rejects.toThrow('permission denied');
  });

  it('signed-in: uses authenticated lookup_invite', async () => {
    getSessionMock.mockResolvedValueOnce({
      data: { session: { user: { id: 'user-1' } } },
    });
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          id: 'inv-1',
          code: 'TP-ABC123',
          creator_user_id: 'creator-1',
          creator_name: 'Wanjiku',
          table_id: null,
          table_title: null,
          max_uses: 5,
          uses_count: 2,
          expires_at: null,
          created_at: new Date().toISOString(),
          is_valid: true,
        },
      ],
      error: null,
    });

    const result = await lookupInviteByCode('TP-ABC123');

    expect(rpcMock).toHaveBeenCalledWith('lookup_invite', { p_code: 'TP-ABC123' });
    expect(result?.creatorUserId).toBe('creator-1');
    expect(result?.id).toBe('inv-1');
  });
});
