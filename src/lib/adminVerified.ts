// Admin rendering is keyed to the verified user id.
export function adminVerifiedForUser(
  isAdmin: boolean,
  checkedUserId: string | null,
  currentUserId: string | null,
): boolean {
  return Boolean(isAdmin && currentUserId && checkedUserId === currentUserId);
}

export function adminVerificationReset(): { isAdmin: boolean; checkedUserId: string | null; issue: boolean } {
  return { isAdmin: false, checkedUserId: null, issue: false };
}
