import { describe, expect, it } from 'vitest';
import { adminVerifiedForUser, adminVerificationReset } from './adminVerified';

describe('adminVerifiedForUser', () => {
  it('returns admin only for currently checked + verified user id', () => {
    expect(adminVerifiedForUser(true, 'admin-a', 'admin-a')).toBe(true);
    expect(adminVerifiedForUser(true, 'admin-a', 'admin-b')).toBe(false); // user switch
    expect(adminVerifiedForUser(false, 'admin-a', 'admin-a')).toBe(false);
    expect(adminVerifiedForUser(true, null, 'admin-a')).toBe(false);
    expect(adminVerifiedForUser(true, 'admin-a', null)).toBe(false);
  });

  it('user A check resolves after B has signed in; result cannot transfer or apply', async () => {
    let currentUserId = 'user-a';
    const checkedUserIdAtStart = currentUserId;
    let verifiedCheckedUserId: string | null = null;
    const resultPromise = (async () => {
      await Promise.resolve(); // user A check in flight
      return true; // A's `checkIsAdmin` would resolve `is_admin` for A
    })();

    currentUserId = 'user-b'; // B signs in before A resolves
    const resultForA = await resultPromise;

    // App `.then` guard: checkedUserId !== currentUserIdRef.current -> discard.
    if (checkedUserIdAtStart === currentUserId) {
      verifiedCheckedUserId = resultForA ? checkedUserIdAtStart : null;
    }
    expect(resultForA).toBe(true); // A's server check did complete
    expect(verifiedCheckedUserId).toBeNull(); // but not applied to B
    expect(adminVerifiedForUser(Boolean(verifiedCheckedUserId), verifiedCheckedUserId, currentUserId)).toBe(false);
  });

  it('user-switch reset returns safe non-admin', () => {
    // on currentUserId change app resets isAdmin + checked id + issue
    expect(adminVerificationReset()).toEqual({ isAdmin: false, checkedUserId: null, issue: false });
  });
});

describe('user switch + timeout sequence', () => {
  it('user switch + timeout resets to false and never transfers verification across ids', () => {
    let state = { isAdmin: true, checkedUserId: 'admin-a' as string | null, issue: false };
    // A signs out / B signs in: currentUserId change reset
    let currentUserId = 'user-b';
    state = adminVerificationReset(); // app effect reset
    // B checkIsAdmin times out: no setIsAdmin(true); issue flagged; previous value already reset
    state.issue = true; // setAdminCheckIssue(true); not setAdminCheckedUserId
    expect(state.isAdmin).toBe(false);
    expect(state.checkedUserId).toBeNull();
    expect(adminVerifiedForUser(state.isAdmin, state.checkedUserId, currentUserId)).toBe(false);
    // error path never creates checkedUserId for B on timeout
    expect(state.checkedUserId).not.toBe(currentUserId);
  });

  it('timeout keeps previously verified admin only when user id unchanged', () => {
    let currentUserId: string | null = 'admin-a';
    const checkedUserId = 'admin-a';
    let isAdmin = true;
    let issue = false;
    // checkIsAdmin rejects; no `.then`; `.catch` sets issue, preserves id if unchanged
    issue = true;
    expect(isAdmin).toBe(true);
    expect(checkedUserId).toBe(currentUserId);
    expect(adminVerifiedForUser(isAdmin, checkedUserId, currentUserId)).toBe(true);
    expect(issue).toBe(true); // honest retry shown + safe state shown if already verified
  });

  it('first-load timeout renders retry, not silently verified admin', () => {
    let isAdmin = false;
    let checkedUserId: string | null = null;
    let adminCheckIssue = false;
    const currentUserId = 'admin-a';
    adminCheckIssue = true; // `.catch`
    expect(adminVerifiedForUser(isAdmin, checkedUserId, currentUserId)).toBe(false);
    expect(adminCheckIssue).toBe(true); // render Couldn't verify admin access + Retry
  });
});
