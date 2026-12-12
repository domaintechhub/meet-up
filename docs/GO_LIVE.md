# ThirdPlace production go-live runbook

## Go / No-Go (final)
- [ ] **Data clean:** `supabase/manual/001_remove_qa_data.sql` preview shows only intended QA rows; delete run in staging then production; verification counts are 0. No `qa-`/`seed-`/`test-` rows visible via public API.
- [ ] **Schema guard:** migration `021_block_test_data.sql` applied; production cannot insert `qa-`/`seed-`/`test-` ids (session flag not set).
- [ ] **Admin:** first admin granted via `supabase/manual/002_grant_first_admin.sql`; `/admin` redirects signed-out users, denies non-admins without loading admin data, works for admin; last-admin cannot be removed.
- [ ] **CSP:** `Content-Security-Policy` enforced (not Report-Only) on preview then production; no CSP violations on `/`, `/browse`, `/tables/*`, map, sign-in, admin; rollback = revert header name.
- [ ] **Auth/email:** Resend domain verified (SPF/DKIM/DMARC), Supabase custom SMTP configured, Site URL/redirects set, password min 10 + leaked-password protection, rate limits/CAPTCHA reviewed, recovery flow tested end-to-end.
- [ ] **Secrets/env:** no secrets in repo or `VITE_*`; `VITE_ALLOW_DEMO_IN_PROD` absent; Edge Function secrets set (`RESEND_API_KEY`, `NOTIFY_FROM_EMAIL`, `WEBHOOK_SECRET`/`DIGEST_CRON_SECRET` as needed).
- [ ] **Verification:** `bash scripts/verify-prod.sh https://thirdplacecoffee.online` passes (with SUPABASE_URL/SUPABASE_ANON_KEY set for API checks). Manual two-account QA on staging passes (see `docs/QA_TWO_ACCOUNTS.md`).

**Target:** `https://thirdplacecoffee.online`. **Never run migration or exploit tests against production.** Use a backup + disposable staging copy. **Production currently must not remain in `VITE_ALLOW_DEMO_IN_PROD` mode.** Current live details at checking time: only `VITE_ALLOW_DEMO_IN_PROD=true`, no `VITE_SUPABASE_*`; Supabase Free has no shown backups; migrations `001` + `002` only; `admins` absent. Re-check; do not rely on this stale snapshot.

## 1. Snapshot + backup + staging


- **Resend sender verified** — Add `RESEND_API_KEY` and `NOTIFY_FROM_EMAIL` to Vercel env; test `meetup-request-notify` and `weekly-digest` functions send mail to the verified address.
- **Supabase auth rate limits** — Review and adjust rate limits (signup, password reset, verification) to prevent abuse; ensure legitimate users are not blocked.
- **Password minimum of 10** — Enforce minimum password length of 10 in Supabase Auth settings.
- **Recovery email flow tested end to end** — Sign up a new user, trigger password recovery via `/login?mode=recovery`, reset password, and log in with the new password. Verify confirmation email flow too.
- **Optional CAPTCHA** — Add Turnstile or hCaptcha to signup and password reset pages if desired for spam prevention.
- **Edge-function secrets set** — Ensure `SITE_URL`, `ADMIN_ALLOWED_ORIGIN` (`https://thirdplacecoffee.online`), `WEBHOOK_SECRET` (if using webhook), and `DIGEST_CRON_SECRET` are set in Vercel production env (not `VITE_*`).
- **VITE_ALLOW_DEMO_IN_PROD removed** — Confirm `VITE_ALLOW_DEMO_IN_PROD` is absent or `false`; build fails if present.
- **Supabase project settings** — Leaked-password protection enabled; email confirmations required; minimum password length 10.

1. **Verify Supabase backup/PITR** on a paid plan. Free plan has no backups. If unavailable, create `pg_dump`, store encrypted off-site, test restore on scratch. Before migrations, snapshot/branch + backup. Check `LAST BACKUP`. Do not proceed without restore test + rollback.
   ```bash
   pg_dump "$PRODUCTION_DATABASE_URL" --no-owner --no-privileges --format=custom --file="pre-go-live.dump"
   pg_restore --list pre-go-live.dump
   ```
   Never paste credentials into repo/chat/logs.
2. Create disposable Supabase staging + Vercel preview. Apply + test full chain there. Keep production untouched.
3. Check repo clean, `main`, commit + CI. `npm run lint`, `npm test`, `npm run build`, `deno check supabase/functions/*/index.ts`, `bash scripts/check-migrations.sh both` on local scratch. **Do not re-run `schema.sql` on live.**

## 2. Migration order + verify

Follow `supabase/APPLY_ORDER.md`. **Current live `001` + `002` applied; `003`,`004`,`007`–`018` pending.** In particular `004`, `003`, `007`, `008`, `009`, `admin.sql`, `010`, `011`, `012`, `013`, `014`, `015`, `016`, `017`, `018`, `admin.sql`. `004` runs before `003` when baseline `open_tables` columns are absent; it is safe/unnecessary when present. `014` requires `001`–`013`. `015` requires `014`. `016` requires `migration_issues` + `is_admin`. `017` requires `admins` + `admin_audit_log`. `018` stands alone after `017`. **Do not renumber or edit `001`/`002`. Do not re-run `schema.sql`.** Gaps `005`,`006` intentional. Apply only pending. Re-run `admin.sql` after `014`; run `admin.sql` before `010` only after prerequisites `001`–`009`. If `is_admin` bootstrap is needed earlier, insert trusted service/SQL `admins` + `is_admin`, not client grants.

Verify after each migration: migration version, tables, triggers, policies, RLS, required grants, `migration_issues`. `014` findings must be reviewed; `016` invalid schedules are logged not silently fixed. `017` append-only audit + rate-limit tables. `018` one event per `<request_id>:<event>`.

Run DB tests on staging:
```bash
SUPABASE_TEST_DISPOSABLE=1 \
SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... \
npm run test:db
```
Cover anonymous/private reads, accepted + revoked contact, self/other request restrictions, immutable fields, safety-report insert/status/edit/delete, server `created_at`, server request fields + slot label + slot checks, valid target + blocked + seed rejection, email-verified, favorites, admin denied, atomic admin + append-only audit, capacity-5 + 20-way race + waitlist, storage folder/MIME/size/listing, `seed-` rejection. Also test J6 Nairobi midnight + invalid schedule rows in `migration_issues`. **Scheduled expiry:** register `archive_expired_one_off_tables()` hourly via pg_cron migration did attempt if pg_cron exists; otherwise schedule Edge Function.

Run Supabase **Security Advisor + Health Advisor**. Target no errors; resolve/list all warnings. Confirm no `SECURITY DEFINER` anonymous calls, mutable search paths, or permissive extra policies. Specifically `safety_reports_own_all` must be absent; `safety_reports_own_select`, `safety_reports_own_insert`, `safety_reports_admin_all`, append-only `admin_audit_log`, restricted `admins`, no `avatars_public_read`. Public `avatars` can read known URLs without listing; object names are `<user_id>/<uuid>.<ext>`; verify app upload + render. App upload uses `generateStableId()` (UUID when available); extension is `jpg`, `png`, or `webp`.

## 3. Edge Functions + secrets + webhook

See `docs/EDGE_FUNCTIONS.md`. Deploy `admin-users`, `meetup-request-notify`, `places-search`, `weekly-digest` after migrations. **Server secrets never `VITE_*`.** Required per function table in `docs/EDGE_FUNCTIONS.md`. At minimum `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_URL`, `ADMIN_ALLOWED_ORIGIN`. `meetup-request-notify` requires `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL`, verified sender, and `WEBHOOK_SECRET` if Database Webhook. Admin reset uses `SITE_URL`; weekly digest uses `DIGEST_CRON_SECRET`, `x-cron-secret`. `places-search` provider keys only if `PLACES_PROVIDER=google|mapbox`. Redeploy after secrets.

Choose **client-only or Database Webhook**; migration `018` also safely deduplicates both. If webhook: `public.meetup_requests`, `INSERT`, `UPDATE`, `POST`, `${SUPABASE_URL}/functions/v1/meetup-request-notify`, `x-webhook-secret`. Secret `WEBHOOK_SECRET`. Required webhook secret. Event key `<request_id>:<event>`. No personal data in logs. Repeat `created`, `accepted`, `declined`, `card_removed` sends at most one email per event. Failed sends release claim; sent repeats skipped. **Atomic notification claims; Supabase Auth admin actions in `admin-users` are not transactional across Auth + Postgres; reconciliation needed for strict atomic auth-admin audit.**

Staging smoke `bash scripts/smoke-functions.sh`; disposable Resend test `SMOKE_RUN_RESEND_TEST=1`. Verify Resend provider inbox + no second message. `admin-users` test ban/unban/delete/reset only on test account; verify no last-admin removal, self ban/delete, rate limits, `SITE_URL`, `ADMIN_ALLOWED_ORIGIN`, append-only `admin_audit_log`. `places-search` test providers + rate limits. `weekly-digest` test one recipient.

## 4. Auth + Vercel

**Supabase Auth:** Site URL `https://thirdplacecoffee.online/`. Redirect URLs `https://thirdplacecoffee.online/**`, `/login`, `/login?mode=recovery`, `/signup`; remove old `meet-up-domaintech` unless still used. Require email confirmation. Verified sender + Resend domain. Enable leaked-password protection. Minimum password length **10** in Supabase + sign-up. Sensible auth rate limits; optional CAPTCHA Turnstile/hCaptcha for signup + reset. Check recovery `/login?mode=recovery`, verification `/login`, PKCE `type=recovery` vs `code`, `PASSWORD_RECOVERY`. Password reset uses `VITE_SITE_URL`. `emailRedirectTo`, reset `redirectTo`, OAuth (if added), verification all use `VITE_SITE_URL`; production `getRequiredSiteUrl` rejects missing `VITE_SITE_URL`. `SITE_URL` separately for Supabase Edge + Vercel share origin.

**Vercel Production env:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (anonymous/public only), `VITE_SITE_URL=https://thirdplacecoffee.online`. **Delete `VITE_ALLOW_DEMO_IN_PROD` or set `false`.** Build **fails** if Supabase + demo conflict. **Fails** if any `VITE_*` value appears to contain service-role/secret (including JWT `role=service_role`, `sb_secret_`, matching `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`). Keep `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `WEBHOOK_SECRET`, `DIGEST_CRON_SECRET`, provider keys out of `VITE_*`. Redeploy; Vite `VITE_*` baked at build.

## First admin

The `public.admins` table is empty until the first admin is inserted. After signing up and confirming their email, run the manual script:

```sql
INSERT INTO public.admins(user_id)
SELECT id FROM auth.users WHERE email = '<ADMIN_EMAIL>'
ON CONFLICT DO NOTHING;
```

Replace `<ADMIN_EMAIL>` with the confirmed email of the account that should have full admin access. This must be done once; subsequent admins can be added by an existing admin using the `admin-grant-role` function.

Once the first admin is inserted, the `admin-users` Edge Function and `/admin` routes become active. Do not remove the admin row once created; it is append-only.

Script reference: `scripts/provision-admin.sql` and `supabase/manual/002_grant_first_admin.sql`.

Manual scripts:
- `scripts/provision-admin.sql`
- `supabase/manual/002_grant_first_admin.sql`

## Launch checklist (manual, non-code items)

- **Resend sender verified** — Add `RESEND_API_KEY` and `NOTIFY_FROM_EMAIL` to Vercel env; test `meetup-request-notify` and `weekly-digest` functions send mail to the verified address.
- **Supabase auth rate limits** — Review and adjust rate limits (signup, password reset, verification) to prevent abuse; ensure legitimate users are not blocked.
- **Password minimum of 10** — Enforce minimum password length of 10 in Supabase Auth settings.
- **Recovery email flow tested end to end** — Sign up a new user, trigger password recovery via `/login?mode=recovery`, reset password, and log in with the new password. Verify confirmation email flow too.
- **Optional CAPTCHA** — Add Turnstile or hCaptcha to signup and password reset pages if desired for spam prevention.
- **Edge-function secrets set** — Ensure `SITE_URL`, `ADMIN_ALLOWED_ORIGIN` (`https://thirdplacecoffee.online`), `WEBHOOK_SECRET` (if using webhook), and `DIGEST_CRON_SECRET` are set in Vercel production env (not `VITE_*`).
- **VITE_ALLOW_DEMO_IN_PROD removed** — Confirm `VITE_ALLOW_DEMO_IN_PROD` is absent or `false`; build fails if present.
- **Supabase project settings** — Leaked-password protection enabled; email confirmations required; minimum password length 10.

## CSP section

CSP uses wildcard Supabase + actual `VITE_SUPABASE_URL` only when `vercel.ts`; current `vercel.json` uses `https://*.supabase.co`, which may need exact project host. `VITE_SHOW_SAMPLE_DATA` absent/false. `VITE_ALLOW_DEMO_IN_PROD` absent + Supabase sets `isDemoMode=false`. No seeded content; seeds require demo or explicitly labeled sample. **No `Reset demo data`, `Demo mode`, `Sample`, maintenance screen in real production.** Admin production warning must be gone.

**CSP:** `Content-Security-Policy` is now enforced in `vercel.json` (with `Content-Security-Policy-Report-Only` kept alongside for observation). Test main routes, `/browse`, `/tables`, map + Leaflet, OpenStreetMap, fonts, avatar upload + public reads, Supabase + Realtime + `wss`, `wa.me`, `mailto`, `tel`, share links, `og` image, OAuth if any. Review console + browser reports. Fix code/policy; narrow hosts; no `unsafe-inline` scripts / `unsafe-eval`; inline styles only if unavoidable. Then rename key to `Content-Security-Policy`. Re-test. Keep `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS, `COOP`. `form-action 'self'`, `base-uri`, `object-src`, `frame-ancestors`. Security header check + secret scan. **HSTS** already Vercel.

## 5. Production verification

```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... \
DEEP_LINK_TABLE_ID=<real-table-id> DEEP_LINK_PERSON_ID=<real-person-id> \
bash scripts/verify-prod.sh https://thirdplacecoffee.online
```

Checks app shell on `/`, `/browse`, `/tables/<id>`, `/people/<id>`, `/admin`, query/trailing/unknown, recovery, headers + CSP, shipped JS known secret scan, anonymous private reads. **Rendered checks (real browser, two accounts):** deep links refresh; shared `/people`, `/tables`, share image; no console errors. Confirm **no seed**, no demo; `/admin` signed-out redirects, non-admin denied, admin verified; insert `public.admins` only trusted:
```sql
INSERT INTO public.admins(user_id)
SELECT id FROM auth.users WHERE email='<admin email>'
ON CONFLICT DO NOTHING;
```
Admin sections `/admin`, `neighbors`, `tables`, `requests`, `rsvps`, `reports`, `users`, `media`, `audit-log`. Admin actions + matching append-only `admin_audit_log`; last-admin protection; role grant/revoke atomic. `admins` no client insert/update/delete. `admin-users` `ADMIN_ALLOWED_ORIGIN`.

### Real two-account test

1. User A + User B verified signup. Unverified cannot post/request.
2. A posts real neighbor + private contact + avatar + table. B sees public directory; private contact hidden.
3. B sends request; server-derived name/neighborhood/avatar + slot label; invalid `slot_iso`, past, >90d, self, inactive, blocked, `seed-`, changed created_at rejected.
4. A accepts; relevant contact only; cancel/decline/revoke/block/card removal removes access; immutable fields.
5. Capacity-5 test with 20 verified accounts; exactly 5 joined + 15 waitlisted; `going_num`, `going_count`, `status`, spots match. `leave_table`, `join_waitlist`, `accept_waitlist_hold`, 12h `promote_waitlist_candidate`, `expire_waitlist_holds`. Waitlist promoted hold path test.
6. Open table schedule `starts_at`, `ends_at`, `timezone`, derived `schedule`, `schedule_iso`, `location_and_time`, `best_time`, calendar `.ics`; invalid + Nairobi midnight; expired one-offs; recurring explicitly modeled/unparsed not silently lost; `migration_issues`.
7. Safety report submitted only, no self-edit/delete/status; admin review/resolve atomic audit.
8. Avatar cannot write other folder; no `.exe`; no 5 MB; no listing; object removal + orphan cleanup; upload still works.
9. Safety + realtime + messages + invites + followup + admin + notifications smoke if used.

## Rollback

- **Code:** `git revert <release commit>`, redeploy previous Vercel deployment or `vercel rollback`; remove added CSP; restore env previous values. Previous production was `VITE_ALLOW_DEMO_IN_PROD=true`, not a safe rollback for a data-modified incident.
- **Database:** stop writers, restore pre-migration snapshot into scratch, verify, restore production from backup only with explicit data-loss acceptance; **cannot safely drop applied migrations blindly.** `DROP POLICY` / `DROP TRIGGER` / `DROP FUNCTION` only after checking `pg_depend`; append-only logs + created data survive code rollback. `admin-users` auth actions cannot be atomically rolled back. Revert Vercel + Supabase config; re-run Advisors + smoke.
- **Notifications:** disable webhook + function, inspect `notification_events`, reconcile any `claimed_at` + `sent_at=NULL`, check Resend provider logs before retry. `sent_at` does not prove inbox delivery.
- **Incident:** revoke exposed keys in Supabase/Vercel/Resend/provider + GitHub; rotate; review `admin_audit_log`. Keep last-admin access. Do not delete audit rows.
