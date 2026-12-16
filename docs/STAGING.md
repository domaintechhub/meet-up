# Staging Environment (ThirdPlace Kenya)

Purpose: keep QA/test data out of production by using a separate Supabase project for staging.

## 1. Create a staging Supabase project
- In Supabase dashboard, create a new project (e.g. `thirdplace-staging`).
- Do **not** reuse the production project ref/keys.
- Enable Email auth. Set Site URL to the Vercel preview URL you will use (or `http://localhost:5173` for local).
- Do not copy production service-role keys into the repo.

## 2. Apply migrations
- Apply migrations in the same order as production (`supabase/APPLY_ORDER.md`).
- Use a fresh DB. Do not run `schema.sql` on an already-migrated DB.
- After migrations, run `supabase/admin.sql` as documented.
- For QA/test data that needs `qa-`/`seed-`/`test-` ids, run in a session that sets:
  ```sql
  SET LOCAL app.allow_test_data = 'true';
  ```
  (Migration `021_block_test_data.sql` blocks these prefixes unless this flag is set.)

## 3. Point Vercel Preview deployments at staging
- In Vercel Project Settings > Environment Variables, set **Preview** (not Production) values:
  - `VITE_SUPABASE_URL` = staging project URL
  - `VITE_SUPABASE_ANON_KEY` = staging anon/publishable key
  - `VITE_SITE_URL` = preview URL (or leave unset for preview)
  - `VITE_SHOW_SAMPLE_DATA` = `false` (keep off unless explicitly testing samples)
- Keep Production env vars pointing to the production Supabase project.
- Never set `VITE_ALLOW_DEMO_IN_PROD` in Preview or Production. The guarded demo
  seed below does not need any demo-mode flag.

## 4. Local development
- Use `.env.local` with staging (or local Supabase) keys. Never commit it.
- `npm run dev` uses local env; it must not point at production.

## 5. Staging auth: relaxed confirmation + higher limits (staging only)
Staging needs quick QA signups without email delivery. After applying migrations,
set the staging project's Auth config with the Management API script:

```bash
# 1. Review the exact patch (no token or network)
ALLOW_STAGING_AUTH_CONFIG=1 STAGING_SUPABASE_PROJECT_REF=<staging-ref> DRY_RUN=1 \
  npm run staging:auth

# 2. Apply with a Supabase personal access token that can manage the staging project
ALLOW_STAGING_AUTH_CONFIG=1 STAGING_SUPABASE_PROJECT_REF=<staging-ref> \
  SUPABASE_ACCESS_TOKEN=<token> npm run staging:auth
```

The script refuses the production project ref. It sets, for staging only:

- `mailer_autoconfirm: true` (skip confirmation emails)
- `external_email_enabled: true` and `disable_signup: false`
- `rate_limit_email_sent: 100` and `rate_limit_verify: 100`

If the staging dashboard exposes extended/disposable-email validation (not in
the Management API auth schema), turn it off for staging only. Never apply these
settings to production: production keeps confirmation required and stricter
rate limits.

## 6. Demo data for local, CI and staging
`scripts/seed-demo.mjs` seeds 8 confirmed demo auth users, 8 neighbour cards and
8 open tables (two per activity guide: coffee, walks, board-games, co-working).
All records are synthetic (`demo-neighbor-*@example.com`, ids
`demo-neighbor-01..08` and `demo-table-01..08`) and are upserted idempotently.

```bash
# Dry-run: validate shape, constraints and activity coverage (no credentials)
ALLOW_DEMO_SEED=1 DEMO_ENV=local DRY_RUN=1 npm run seed:demo

# Local or CI disposable Supabase
ALLOW_DEMO_SEED=1 DEMO_ENV=local \
  SUPABASE_URL=http://127.0.0.1:54321 \
  SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key> \
  npm run seed:demo

# Hosted staging only (explicit staging ref; production is always refused)
ALLOW_DEMO_SEED=1 DEMO_ENV=staging \
  STAGING_SUPABASE_PROJECT_REF=<staging-ref> \
  SUPABASE_URL=https://<staging-ref>.supabase.co \
  SUPABASE_SERVICE_ROLE_KEY=<staging-service-role-key> \
  npm run seed:demo
```

Guardrails:

- Requires `ALLOW_DEMO_SEED=1` and `DEMO_ENV` of `local`, `ci` or `staging`.
- Always refuses the production project ref and production hostnames.
- `local`/`ci` only allow loopback/local Supabase URLs; `staging` requires
  `https://<staging-ref>.supabase.co` matching `STAGING_SUPABASE_PROJECT_REF`.
- Demo ids (`demo-*`) are not blocked by migration `021` (only `qa-`/`seed-`/
  `test-` are blocked); the target guard is what keeps production clean.
- It never deletes auth users and never prints keys or passwords.
- The generated demo passwords are random and not surfaced; use separate QA
  accounts to test sign-in flows.

CI runs the seed twice against the disposable Supabase database and checks
counts stay at 8 neighbours, 8 tables and 8 confirmed demo auth users.

### Cleanup (local/CI/staging only)
Cleanup is manual and must never target production. In the disposable/local or
staging project, delete the seeded rows and then the 8 demo auth users:

```sql
DELETE FROM public.open_tables WHERE id LIKE 'demo-table-%';
DELETE FROM public.neighbors WHERE id LIKE 'demo-neighbor-%';
-- Then remove demo-neighbor-01..08@example.com auth users in the dashboard
-- (or with the Admin API). Do not auto-delete auth.users from a script.
```

## 7. QA rules
- No manual QA against production.
- Use staging for sign-up, posting, requests, admin actions, and destructive tests.
- Before running any cleanup SQL, run the PREVIEW section and confirm only intended rows.
- Production cleanup scripts live in `supabase/manual/` and must be reviewed before running.
