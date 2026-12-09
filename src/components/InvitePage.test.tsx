// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InvitePage } from './InvitePage';

const lookupInviteByCode = vi.hoisted(() => vi.fn());
const resetCircuitBreaker = vi.hoisted(() => vi.fn());

vi.mock('../lib/invitesService', () => ({
  isInviteCurrentlyValid: () => true,
  lookupInviteByCode,
  normalizeInviteCode: (c: string) => c.toUpperCase(),
  redeemInviteCode: vi.fn(),
  storePendingInviteCode: vi.fn(),
}));

vi.mock('../lib/supabaseResilient', () => ({ resetCircuitBreaker }));

function renderInvite() {
  return render(
    <MemoryRouter initialEntries={['/invite/TP-ABC123']}>
      <Routes>
        <Route path="/invite/:code" element={<InvitePage tables={[]} />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => { cleanup(); });

beforeEach(() => {
  lookupInviteByCode.mockReset();
  resetCircuitBreaker.mockReset();
});

describe('InvitePage error vs empty rendering', () => {
  it('shows honest empty "not found" when lookup returns null (no error)', async () => {
    lookupInviteByCode.mockResolvedValueOnce(null);
    renderInvite();
    expect(await screen.findByText(/Invite link not found/i)).toBeInTheDocument();
    expect(screen.queryByText(/Having trouble loading/i)).not.toBeInTheDocument();
  });

  it('shows error + retry on timeout; NOT "Invite link not found"', async () => {
    lookupInviteByCode.mockRejectedValueOnce(new Error('Supabase request timed out.'));
    renderInvite();
    expect(await screen.findByText(/Having trouble loading this invitation/i)).toBeInTheDocument();
    expect(screen.getByText(/Supabase request timed out/i)).toBeInTheDocument();
    expect(screen.queryByText(/Invite link not found/i)).not.toBeInTheDocument();
  });

  it('Retry resets breaker + re-fetches; can recover', async () => {
    lookupInviteByCode.mockRejectedValueOnce(new Error('backend unresponsive'));
    lookupInviteByCode.mockResolvedValueOnce(null);
    renderInvite();
    const retryBtn = await screen.findByRole('button', { name: /retry/i });
    fireEvent.click(retryBtn);
    expect(resetCircuitBreaker).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(/Invite link not found/i)).toBeInTheDocument());
    expect(lookupInviteByCode).toHaveBeenCalledTimes(2);
  });
});
