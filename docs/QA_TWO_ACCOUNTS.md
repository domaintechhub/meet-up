# Manual QA — Two Accounts (STAGING ONLY)

Run this on **staging**, never production. Use two real email inboxes you control.

## Setup
- Staging app URL: `<STAGING_URL>`
- Account A: normal user
- Account B: normal user (and later confirm admin behavior with a non-admin)

## Checklist
1. **Sign up / verify**
   - Sign up A and B with valid emails.
   - Confirm verification emails arrive and links work.
   - Confirm unverified user cannot post/request.
2. **Profile/card**
   - A creates a neighbor card with photo/avatar.
   - B sees public card; private contact fields are not visible.
3. **Request / accept / contact**
   - B sends meetup request to A.
   - A accepts; only the intended contact details are shared.
   - Decline/cancel/revoke/block flows remove access as expected.
4. **Tables / capacity**
   - A creates an open table.
   - B joins; full table routes to waitlist; leave/promote/waitlist-hold behave correctly.
5. **Safety/report**
   - B submits a safety report; confirm report is stored and not publicly editable.
6. **Favorites/saved**
   - Favorite/save works and persists after refresh.
7. **Password recovery**
   - Use "Forgot password" for A; receive email; reset via `/login?mode=recovery`; sign in with new password.
8. **Admin denial**
   - Signed-in non-admin visiting `/admin` sees Not authorized (no admin data loaded).
   - Signed-out visiting `/admin` redirects to `/login`.
9. **Admin (after manual grant)**
   - Grant A as admin via manual SQL on staging.
   - A can open `/admin` and read admin sections; actions produce audit entries.
10. **Cleanup**
   - Remove test data from staging. Do not run destructive scripts on production without preview + backup.

## Pass criteria
- No console errors/401s on public pages when signed out.
- No private data exposed to anon/non-owner.
- Recovery and verification emails work end-to-end.