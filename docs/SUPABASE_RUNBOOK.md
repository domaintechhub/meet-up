# Supabase Go-Live Runbook

Manual steps only. **No migrations, data changes, deploys, or dashboard
settings are performed by this document.** Work on staging first. Backup first.
No secrets in repo or chat. Check env var NAMES only. 

Targets: production `https://meet-up-bice.vercel.app`. Branch
`supabase-go-live-runbook`. Migration order `supabase/APPLY_ORDER.md`. Current
highest repo migration `023`. Migration `023` **not applied**. Migration `020`
/`021`/`022` status **must reconcile**; don't assume applied (see
`docs/VERIFICATION_STATUS.md`; production reads can't be verified if Supabase
is stalled).

Final commands after all steps:
```bash
npm run lint && npm test && npm run build
bash scripts/verify-prod.sh https://meet-up-bice.vercel.app
```
Final DB verification SELECTs in `docs/VERIFICATION_STATUS.md`. **Don't run
verification in loops.**

---

## 1. Dashboard: paused or throttled? Diagnostics
- [ ] **Supabase Dashboard > Project > Status** — project active, not paused /
      restoring / upgrading / throttled. Hobby plan cannot verify PITR; backup
      strategy confirmed.
      *Verify:* project `lwvsfiwyhvoqhskjmwam` responds; `select 1` responds
      on pooler + direct (don't print connection URLs).
      *Rollback:* stop verification loops; wait/restart in maintenance window;
      don't reset project without checking data.
- [ ] **CPU / memory / connections graphs** Supabase Dashboard > Project >
      Observability / Reports / Database; check CPU, memory, disk, connection
      counts, query duration; recent spike from app + verification.
      *Verify:* connections below `max_connections`; CPU/memory not pegged;
      no long query backlog.
      *Rollback:* reduce app concurrency + retry bursts; breaker reset after
      recovery.
- [ ] **Diagnostic `003`.** Run `supabase/manual/003_diagnose_stall.sql`
      (read-only) in SQL editor or `psql "$SUPABASE_DB_URL" -f ...`. Capture
      sanitized output. Sections A connections + oldest query age; B idle in
      transaction + long active; C blocking/blocked `pg_locks`; D timeouts +
      capacity; E table sizes; F missing-index advisory; G RLS per-row.
      *Verify:* `A` counts + `oldest_query_age`, `D statement_timeout`,
      `idle_in_transaction_session_timeout`, `max_connections`, `C` blockers,
      `G` policies. `ACTIVE` + `IDLE` + `IDLE IN TRANSACTION` ~ max connections
      = pool saturation. `statement_timeout=0` + long query = nothing kills
      it. `idle in transaction` + `C` = lock holder.
      *Rollback:* no changes in `003`; nothing to roll back.
- [ ] **Pooler 6543 vs direct 5432 test** per `003`. `SUPABASE_DB_URL_POOLER`
      / `SUPABASE_DB_URL_DIRECT` env var NAMES only. `select 1`; app-shaped
      read on staging/cautious diagnosis. Determine pooler queue vs DB query
      vs DB server vs project stall. Check Supabase pooler logs.
      *Rollback:* revert any temporary app connection test; don't leave app
      pointed at direct without reviewing limits + prepared statements.
- [ ] **When to restart project** per `003`. Brief maintenance pause; breaker
      open/reset; nothing killable; `max_connections` saturated; app retry
      bursts reduced; recent migration not mid-flight. **Restarting drops
      connections**; safe during short pause. 
      *Verify:* `select 1` pooler + direct; app-shaped read; verify-prod
      `--light` once. 
      *Rollback:* if restart doesn't clear + no query locks, open Supabase
      support with sanitized `003` output + recent migration names + project
      id; no secrets.

---

## 2. Backup
- [ ] **Full backup.** Supabase Dashboard > Database > Backups; verify
      snapshot; or `pg_dump`. Store encrypted off-site. Replace `<BACKUP_DIR>`
      with your protected directory; env var names only; no printed secrets.
```bash
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges --file="<BACKUP_DIR>/pre-go-live-$(date +%Y%m%d_%H%M).dump"
pg_restore --list "<BACKUP_DIR>/pre-go-live-<TIMESTAMP>.dump" >/dev/null
```
      *Verify:* backup bytes > 0; `pg_restore --list` succeeds; backup is
      restore-tested on scratch before destructive cleanup. (Scratch restore
      test of my scratch test DB isn't production backup proof; verify your
      real backup restore.) 
      *Rollback:* restore from backup into scratch; restore production only
      with explicit data-loss acceptance; **applied migrations can't be
      blindly dropped**. 

---

## 3. Check applied migrations; apply missing in order; staging first
- [ ] **Read applied.**
```sql
SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;
```
      *Verify:* baseline `001`,`002`,`004`,`003`,`007`,... correct; `004`
      before `003` per `APPLY_ORDER`; don't renumber/re-edit `001`,`002`;
      don't re-run `schema.sql`. 
      *Rollback:* stop; restore backup; apply pending only after staging.
- [ ] **Apply on staging first** (`docs/STAGING.md`); apply same pending
      migrations in `supabase/APPLY_ORDER.md`. `admin.sql` re-apply points per
      `APPLY_ORDER`. 
      *Verify:* scratch + staging test `npm run test:db` disposable; RLS;
      `migration_issues`. 
      *Rollback:* drop only newly added objects with `pg_depend` checked;
      restore snapshot if data changed; don't drop applied shared objects.
- [ ] **Apply missing migrations to production in order.** Apply `020`, `021`,
      `022`, `023` only if not in ledger; `023` optional but recommended; 
      **023 not currently applied.** Each migration after backup + staging.
```bash
# Example per pending file, in APPLY_ORDER (replace <MIGRATION_FILE>):
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/<MIGRATION_FILE>
```
      **Do not** apply `023` blindly after `022` if `022` isn't applied; apply
      `022` first. **Do not** run `supabase/manual/*`. **Do not** use this
      example to apply `001`,`002`,`schema`. 
      *Verify:* `version` appears; `pg_proc`, policy, trigger, table checks;
      `023` scratch test passed; `022` sanitized output + `anon,authenticated`
      grants; `021` insert test in scratch only; `020` two policies. 
      *Rollback:* restore snapshot; `DROP` only after checking `pg_depend`;
      `023` rollback `DROP FUNCTION public.lookup_invite_preview(text);` then
      re-apply `022`, only after deciding to roll back; `023` attempts table
      contains hashes only; remove per separate retention decision.

---

## 4. QA cleanup (`qa-`, `seed-`, `test-`; preserve real data)
- [ ] **Backup confirmed.** 
- [ ] **Preview only.** Run read-only checks in
      `docs/VERIFICATION_STATUS.md` + `supabase/manual/001_remove_qa_data.sql`
      PREVIEW section **without** the transaction. Better: run `001` in
      interactive `psql` and inspect PREVIEW output before it reaches `BEGIN`;
      but `psql -f 001` runs all. Therefore run preview SELECTs first and
      review output; **only then** run full `001`. 
```bash
psql "$SUPABASE_DB_URL" -P pager=off -f supabase/manual/001_remove_qa_data.sql   # only after PREVIEW + confirmation
```
      *Verify PREVIEW:* every listed id starts with `qa-`, `seed-`, or `test-`
      (migration `021` also uses those); child rows reference matching parent
      ids; `auth.users` listed but not deleted; no real user data; no titles
      like `QA Coffee Table` unless id-prefix match permits + confirmed
      test-only. If anything looks real, **stop**; restore not needed if
      preview-only; don't run transaction. 
- [ ] **Commit only if no real data.** `001` uses `begin;...commit;`. If
      verification counts print wrong after deletion, `ROLLBACK;` if still in
      interactive transaction; but `psql -f` already `COMMIT`. For careful
      review, run transactional delete manually in `psql`, `ROLLBACK` if
      counts wrong. Never run `001` blindly. 
- [ ] **Verification counts all 0.**
```sql
-- run `supabase/manual/001_remove_qa_data.sql` POST-DELETE CHECK output
SELECT count(*) FROM public.neighbors    WHERE id ~ '^(qa-|seed-|test-)';
SELECT count(*) FROM public.open_tables  WHERE id ~ '^(qa-|seed-|test-)';
SELECT count(*) FROM public.meetup_requests WHERE id ~ '^(qa-|seed-|test-)' OR person_id ~ '^(qa-|seed-|test-)';
```
      *Full per-table verification* in `001`. 
      *Rollback:* `ROLLBACK` before `COMMIT`; after commit restore only
      confirmed test rows from backup or re-insert known test data on staging;
      never restore production real data over. 
- [ ] **Delete QA auth users manually.** Supabase Dashboard > Authentication >
      Users. Check emails: `qa-host@thirdplace.test`, `qa-launch@thirdplace.test`,
      `qa-neighbor...`, `qa...`, `@thirdplace.test`, `qa-`, `test-`, `seed-`;
      confirm test-only; confirm no real content; confirm `email` not
      `domaintechhub@gmail.com` admin; remove. **`001` never auto-deletes
      `auth.users`.** FK cascades from `public.admins` etc may cascade-delete
      child rows; confirm nothing real linked. 
      *Verify:* search list for QA emails; `public.admins` still contains real
      admin; verification counts remain 0. 
      *Rollback:* re-invite test-only user; can't undo dashboard deletion
      without backup; confirm first.

---

## 5. First admin
- [ ] **Admin signed up + confirmed email first.** Person opens
      `https://meet-up-bice.vercel.app/signup`, confirms verification email,
      `email_confirmed_at` not null. Replace `<ADMIN_EMAIL>`; **no real email
      is committed**. 
- [ ] **Provision.** `supabase/manual/002_grant_first_admin.sql` or
      `scripts/provision-admin.sql`. 
```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/manual/002_grant_first_admin.sql
# or: psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f scripts/provision-admin.sql
```
      Both insert `public.admins(user_id)`, `ON CONFLICT DO NOTHING`;
      `created_at` uses default `now()`; condition `email_confirmed_at IS NOT
      NULL`; replace `<ADMIN_EMAIL>`. **Idempotent re-runs safe.** 
- [ ] **Verification SELECT returns row.**
```sql
SELECT a.user_id, u.email, a.created_at
FROM public.admins a
JOIN auth.users u ON u.id = a.user_id
WHERE u.email = '<ADMIN_EMAIL>';

SELECT COUNT(*) FROM public.admins;   -- note existing admins; don't reset
```
      *Verify:* row returned; `user_id` matches confirmed `auth.users.id`;
      `/admin` signed-out redirects; non-admin denied no admin data; admin
      console + matching `admin_audit_log`; last-admin protection. 
      *Rollback:* to revoke emergency admin, use existing `admin_revoke_role`
      if another admin exists; otherwise **manual emergency** `DELETE FROM
      public.admins WHERE user_id = (SELECT id FROM auth.users WHERE email =
      '<ADMIN_EMAIL>');` only after confirming no lockout + last-admin
      protection; never remove the last admin blindly. 

---

## 6. Auth settings
- [ ] **Site URL** Supabase Dashboard > Authentication > URL Configuration:
      `https://meet-up-bice.vercel.app/`
      *Verify:* confirmation + recovery emails link to production origin. 
- [ ] **Additional Redirect URLs** include:
  - `https://meet-up-bice.vercel.app/**`
  - `https://meet-up-bice.vercel.app/login`
  - `https://meet-up-bice.vercel.app/login?mode=recovery`
  - `https://meet-up-bice.vercel.app/signup`
- [ ] **Remove old `meet-up-domaintech` URL** (replace meet-up-domaintech
      entry; check old domaintechhub URLs not needed); no `meet-up-domaintech`
      vercel alias unless intentionally used. 
      *Verify:* signup verification + recovery + reset `redirectTo` /
      `emailRedirectTo` use `VITE_SITE_URL=https://meet-up-bice.vercel.app`. 
- [ ] **Email confirmation on** Authentication > Signups / Email; require
      email confirmation. 
      *Verify:* unconfirmed can't post; confirmed can; verification email
      tested. 
- [ ] **Password minimum 10** Authentication > Passwords; min length `10`. 
      *Verify:* short passwords rejected on signup + reset; `10+` accepted. 
- [ ] **Leaked-password protection** ON (may require Pro; document unavailable
      on Free). 
      *Verify:* known test breached password rejected on test account; no
      real user password testing. 
- [ ] **Rate limits** Authentication > Rate Limits; conservative limits for
      email verification + password reset + signup + sign-in + OTP + token
      refresh + recovery. 
      *Verify:* repeated test inbox requests throttled; legitimate single
      requests work; no real users locked out. 
- [ ] **CAPTCHA secret (Supabase side)** optional; Authentication > Attack
      Protection; Turnstile or hCaptcha; secret key server-side in dashboard
      only; **no secret in repo**; matching `VITE_TURNSTILE_SITE_KEY` (or
      provider equivalent) for client when frontend implemented. 
      *Verify:* challenge on signup + reset; invalid/missing token rejected;
      valid token succeeds. (Frontend CAPTCHA code is separate; repo not
      implemented in this Supabase-only task.) 
- [ ] **Custom Resend SMTP** Supabase Dashboard > Authentication > SMTP
      Settings; host `smtp.resend.com`; port `465` or `587`; username/password
      per Resend SMTP; sender `<VERIFIED_SENDER_EMAIL>`; sender name
      `ThirdPlace`. Credentials dashboard only; no secrets in repo. 
      *Verify:* send test verification + recovery + confirmation; from
      verified domain; not sandbox-only; no raw key printed. 
- [ ] **Email templates** Confirmation, Recovery, Magic link, Email change,
      Invite; ThirdPlace Kenya; correct `{{ .ConfirmationURL }}`,
      `{{ .SiteURL }}`, `/login`, `/login?mode=recovery`, `/signup`; language;
      no secrets. 
      *Verify:* test inbox rendering + links + expired/reused link friendly
      handling. 
- [ ] **Rollback** restore prior URL list + SMTP + template + rate limits +
      CAPTCHA state; disable CAPTCHA if it blocks all users; revert password
      min only if locking out confirmed test users; **don't** weaken security
      casually. 

---

## 7. Edge Function secrets (Supabase Dashboard > Edge Functions > Secrets, or `supabase secrets set`; **names only**; never `VITE_*`; redeploy after changes)
- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_ANON_KEY` (public key; server-passed; not secret but don't print
      in logs unnecessarily)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` **secret server-only; never `VITE_*`; never
      print/commit**
- [ ] `RESEND_API_KEY` **secret; send-only; server-only; never `VITE_*`; never
      print/commit**
- [ ] `WEBHOOK_SECRET` **secret** for `meetup-request-notify` `x-webhook-secret`
- [ ] `DIGEST_CRON_SECRET` **secret** for `weekly-digest` `x-cron-secret`;
      matching cron header; `claim_notification_event` idempotence
- [ ] `SITE_URL` = `https://meet-up-bice.vercel.app`
- [ ] `ADMIN_ALLOWED_ORIGIN` = `https://meet-up-bice.vercel.app`
- [ ] `NOTIFY_FROM_EMAIL` verified sender
- [ ] `SUPPORT_EMAIL` support/reply-to (check actual function support)
      *(also include `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` etc only if used; no
      fabricated values; no secrets in repo.)*
- [ ] **Redeploy functions:** `admin-users`, `meetup-request-notify`,
      `places-search`, `weekly-digest`, `SITE_URL`, `ADMIN_ALLOWED_ORIGIN`;
      redeploy `meetup-request-notify` + `weekly-digest`; no-JWT functions
      remain `--no-verify-jwt` but self-authenticate via shared secret.
      *Verify names only;* send test; event `<request_id>:<event>` once;
      unset `RESEND_API_KEY` + `NOTIFY_FROM_EMAIL` fails clearly; no secrets
      in logs. 
      *Rollback:* disable webhook + function; inspect `notification_events`
      `claimed_at` + `sent_at`; reconcile `claimed_at` + `sent_at=NULL`;
      check provider logs before retry; don't duplicate sends. 

---

## 8. Resend
- [ ] **Verified domain.** Resend dashboard > Domains; add sending domain;
      verify **SPF**, **DKIM**, **DMARC** at DNS provider; use verified sender
      address; send-only API key `RESEND_API_KEY` server-side; not print. 
- [ ] **Verified sender** e.g. `ThirdPlace <noreply@your-domain>`; 
      `NOTIFY_FROM_EMAIL`; `SUPPORT_EMAIL`. 
- [ ] **SPF / DKIM / DMARC** records; don't paste actual DNS values into repo
      unless public + necessary; verify Resend status Verified. 
- [ ] **Send-only key** restricted; `RESEND_API_KEY` not `VITE_*`. 
- [ ] **Test inbox placement + spam score.** Gmail, Outlook, Kenyan provider
      address; mail-tester or similar; check inbox vs spam; plain-text part
      (application responsibility); unsubscribe/notification-settings link
      (application responsibility; check actual implementation); `Reply-To`
      `SUPPORT_EMAIL`. 
      *Rollback:* disable notifications; don't send test to real users; revert
      template + sender changes. 

---

## 9. MFA
- [ ] Supabase owner MFA; Resend owner MFA; (also Supabase + Resend requested;
      Vercel + GitHub recommended + included in launch checklist) Vercel +
      GitHub. Recovery codes stored securely; no MFA recovery secrets in
      repo. 
      *Verify:* second factor on login; recovery codes tested; no lockout. 

---

## Final
```bash
npm run lint && npm test && npm run build
bash scripts/verify-prod.sh https://meet-up-bice.vercel.app
# or: bash scripts/verify-prod.sh --light https://meet-up-bice.vercel.app
```
Supply `SUPABASE_URL` + `SUPABASE_ANON_KEY` env vars (public; don't print) to
run verify-prod DB checks. **Only verify currently deployed revision; merge +
redeploy + migrations + QA + admin first. No verification in loops.**
