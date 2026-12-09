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
- Never set `VITE_ALLOW_DEMO_IN_PROD` in Preview unless you are intentionally testing demo mode.

## 4. Local development
- Use `.env.local` with staging (or local Supabase) keys. Never commit it.
- `npm run dev` uses local env; it must not point at production.

## 5. QA rules
- No manual QA against production.
- Use staging for sign-up, posting, requests, admin actions, and destructive tests.
- Before running any cleanup SQL, run the PREVIEW section and confirm only intended rows.
- Production cleanup scripts live in `supabase/manual/` and must be reviewed before running.
