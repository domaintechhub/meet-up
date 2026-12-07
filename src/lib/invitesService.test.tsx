// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InvitePage } from '../components/InvitePage';
import { SignUpPage } from '../components/SignUpPage';
import { OPEN_TABLES } from '../data/neighbors';
import {
  buildInviteUrl,
  CONNECTOR_THRESHOLD,
  createInvite,
  deleteInvite,
  getLocalConnectorUserIds,
  getLocalMyInvites,
  getPendingInviteCode,
  MAX_INVITES_PER_DAY,
  redeemInviteCode,
} from './invitesService';

describe('I11 invites, referrals & Connector badge', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('creates general and table invites, builds share URLs, and enforces daily limit', async () => {
    const sampleTable = OPEN_TABLES[0];
    const invite = await createInvite({
      creatorUserId: 'host-1',
      creatorName: 'Wanjiku',
      tableId: sampleTable.id,
      tableTitle: sampleTable.placeName,
    });

    expect(invite.code).toMatch(/^TP-[A-Z0-9]+$/);
    expect(buildInviteUrl(invite.code)).toContain(`/invite/${invite.code}`);

    for (let i = 1; i < MAX_INVITES_PER_DAY; i += 1) {
      await createInvite({ creatorUserId: 'host-1', creatorName: 'Wanjiku' });
    }

    await expect(
      createInvite({ creatorUserId: 'host-1', creatorName: 'Wanjiku' }),
    ).rejects.toThrow(/Maximum of 10/i);

    await deleteInvite(invite.id);
    expect(getLocalMyInvites('host-1').invites.some((i) => i.id === invite.id)).toBe(false);
  });

  it('prevents self-redemption, expired invites, duplicate redemptions, and unlocks Connector at 3 referrals', async () => {
    const inv = await createInvite({
      creatorUserId: 'host-2',
      creatorName: 'Otieno',
      maxUses: 5,
    });

    await expect(redeemInviteCode(inv.code, 'host-2')).rejects.toThrow(/own invite/i);

    const r1 = await redeemInviteCode(inv.code, 'friend-a');
    expect(r1.status).toBe('redeemed');
    const dup = await redeemInviteCode(inv.code, 'friend-a');
    expect(dup.status).toBe('already_redeemed');
    expect(getLocalMyInvites('host-2').totalRedemptions).toBe(1);
    expect(getLocalMyInvites('host-2').isConnector).toBe(false);

    await redeemInviteCode(inv.code, 'friend-b');
    expect(getLocalConnectorUserIds().has('host-2')).toBe(false);

    await redeemInviteCode(inv.code, 'friend-c');
    expect(CONNECTOR_THRESHOLD).toBe(3);
    expect(getLocalMyInvites('host-2').isConnector).toBe(true);
    expect(getLocalConnectorUserIds().has('host-2')).toBe(true);

    const expiringInv = await createInvite({
      creatorUserId: 'host-3',
      creatorName: 'Kamau',
      expiresInDays: 1,
      maxUses: 1,
    });
    expect(expiringInv.expiresAtIso).toBeTruthy();

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));
    await expect(redeemInviteCode(expiringInv.code, 'friend-d')).rejects.toThrow(/expired/i);
    vi.useRealTimers();

    const oneUseInv = await createInvite({
      creatorUserId: 'host-3',
      creatorName: 'Kamau',
      maxUses: 1,
    });
    await redeemInviteCode(oneUseInv.code, 'friend-e');
    await expect(redeemInviteCode(oneUseInv.code, 'friend-f')).rejects.toThrow(/maximum uses/i);
  });

  it('renders InvitePage for /invite/:code and shows referral attribution on SignUpPage', async () => {
    const table = OPEN_TABLES[0];
    const invite = await createInvite({
      creatorUserId: 'host-4',
      creatorName: 'Amina',
      tableId: table.id,
      tableTitle: table.placeName,
    });

    render(
      <MemoryRouter initialEntries={[`/invite/${invite.code}`]}>
        <Routes>
          <Route path="/invite/:code" element={<InvitePage tables={OPEN_TABLES} />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Amina invited you to ThirdPlace Kenya/i)).toBeInTheDocument();
    });
    expect(screen.getByText(table.placeName)).toBeInTheDocument();
    expect(getPendingInviteCode()).toBe(invite.code);

    cleanup();
    render(
      <MemoryRouter initialEntries={[`/signup?invite=${invite.code}`]}>
        <Routes>
          <Route path="/signup" element={<SignUpPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(new RegExp(`Invited by Amina \\(${invite.code}\\)`, 'i'))).toBeInTheDocument();
    });
  });
});
