// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpcMock = vi.hoisted(() => vi.fn());

vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getUser: async () => ({
        data: { user: { id: 'user-1', email_confirmed_at: '2026-01-01T00:00:00Z' } },
        error: null,
      }),
    },
    rpc: rpcMock,
  },
}));

import * as dataService from './dataService';

beforeEach(() => {
  window.localStorage.clear();
  rpcMock.mockReset();
  dataService.writeJoinedTableIds([]);
  dataService.writeWaitlistTableIds([]);
});

describe('toggleJoinTable waitlisted result', () => {
  it('surfaces waitlisted instead of joined/left and records local waitlist membership when a table is full', async () => {
    rpcMock.mockResolvedValueOnce({
      data: {
        is_joined: false,
        is_waitlisted: true,
        result: 'waitlisted',
        joined_count: 5,
        waitlist_count: 1,
        capacity: 5,
        spots_left: 0,
      },
      error: null,
    });

    const result = await dataService.toggleJoinTable('table-full');

    expect(rpcMock).toHaveBeenCalledWith('join_table', { table_id: 'table-full' });
    expect(result.joined).toBe(false);
    expect(result.waitlisted).toBe(true);
    expect(result.ids).not.toContain('table-full');
    expect(result.ids).toEqual([]);
  });
});

describe('RSVP local state', () => {
  it('adds a full-table join to local waitlist ids without adding it to joined ids', async () => {
    rpcMock.mockResolvedValueOnce({
      data: { is_joined: false, is_waitlisted: true, result: 'waitlisted' },
      error: null,
    });

    await dataService.toggleJoinTable('table-full');

    expect(dataService.getWaitlistTableIds()).toContain('table-full');
    expect(dataService.getJoinedTableIds()).not.toContain('table-full');
  });

  it('clears stale waitlist membership when a previously waitlisted user joins', async () => {
    dataService.writeWaitlistTableIds(['table-full']);
    rpcMock.mockResolvedValueOnce({
      data: { is_joined: true, is_waitlisted: false, result: 'joined' },
      error: null,
    });

    const result = await dataService.toggleJoinTable('table-full');

    expect(result.joined).toBe(true);
    expect(result.waitlisted).toBe(false);
    expect(dataService.getJoinedTableIds()).toContain('table-full');
    expect(dataService.getWaitlistTableIds()).not.toContain('table-full');
  });

  it('keeps an ordinary joined result joined and not waitlisted', async () => {
    rpcMock.mockResolvedValueOnce({
      data: { is_joined: true, is_waitlisted: false, result: 'joined' },
      error: null,
    });

    const result = await dataService.toggleJoinTable('table-with-space');

    expect(result.joined).toBe(true);
    expect(result.waitlisted).toBe(false);
    expect(result.ids).toContain('table-with-space');
    expect(dataService.getWaitlistTableIds()).not.toContain('table-with-space');
  });
});

describe('toggleWaitlistTable', () => {
  it('still reports waitlisted correctly for a full-table waitlist join', async () => {
    rpcMock.mockResolvedValueOnce({
      data: { is_joined: false, is_waitlisted: true, result: 'waitlisted' },
      error: null,
    });

    const result = await dataService.toggleWaitlistTable('table-full');

    expect(rpcMock).toHaveBeenCalledWith('join_waitlist', { table_id: 'table-full' });
    expect(result.waitlisted).toBe(true);
    expect(result.ids).toContain('table-full');
  });
});
