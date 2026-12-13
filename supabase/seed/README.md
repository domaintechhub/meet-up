# Pilot seed data

The database currently has **0 neighbours and 0 open tables**. That is why the
production home page is empty.

This repo does **not** contain a fake “verified neighbours” list. Inserting
invented people, phone numbers or “going” counts as verified production data
would misrepresent real membership and cannot be undone by a UI flag. The
existing frontend `seed-*` fixtures are development samples and are hidden in
production.

## What is safe to seed

1. **Reference geography** already lives in the frontend
   (`src/data/menuPages.ts`, `src/lib/geo.ts`). The app does not read a
   `cities`/`neighborhoods` table, so adding duplicate DB tables would not
   change any filter.
2. **Real pilot members** who have agreed to appear. Each needs a real
   `auth.users.id`, a real neighbourhood, and a profile they own.
3. **Real venues** can be stored as `open_tables` only when a real host has
   created the table. A venue listing alone is not an open table.

## Load real pilot data

`pilot-data.sample.json` documents the exact shape with fully synthetic values.
Its ids use a `sample-` prefix and its `user_id` is a placeholder UUID, so the
loader rejects it *even if you rename it* to `pilot-data.json`. Fill a new
`pilot-data.json` with real values, then:

```bash
# 1. Validate shape and guardrails only (no credentials, no write)
ALLOW_PILOT_SEED=1 DRY_RUN=1 npm run seed:pilot -- supabase/seed/pilot-data.json

# 2. Validate, check auth users, then upsert
ALLOW_PILOT_SEED=1 \
SUPABASE_URL="https://<project>.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<server-side key>" \
npm run seed:pilot -- supabase/seed/pilot-data.json
```

The loader refuses to run without `ALLOW_PILOT_SEED=1` and enforces four
independent guards, so the filename is never the protection:

1. Record ids starting with `seed-`, `test-`, `demo-`, `sample-`, `fake-`,
   `placeholder-`, `synthetic-` or `pilot-sample` are rejected.
2. Text fields beginning with test/demo/sample/fake/synthetic/placeholder/
   example/lorem ipsum are rejected.
3. `user_id` must be a real v4-style UUID and must not be a repeated-digit
   placeholder (`11111111-1111-4111-8111-…`, all-zero, etc.).
4. Before any write, every distinct `user_id` is looked up with the Admin API;
   a missing or unconfirmed account aborts the whole run.

It never creates auth users, never changes `email_confirmed_at`, and never
prints keys or email addresses.

Real pilot records must stay out of git: keep `supabase/seed/pilot-data.json`
untracked (the repo already ignores it) and delete it after loading.

## Required neighbour fields

`id`, `user_id`, `name`, `neighborhood`, `coords` (`{lat,lng}`), `status`,
`status_label`, `free_today`, `card_bio` (20–300 chars), `full_bio` (20–1200
chars), `next_time`, `next_time_iso`, `default_spot`, `tags`,
`detail_interests`, `topics`, `open_times`, `favorite_spots`, `availability`.

## Required open-table fields

`id`, `user_id`, `title`, `place_name`, `city`, `area`, `address`, `category`,
`schedule`, `description`, `host_name`, `coords`, `status`.

## Why I did not use the old fixtures

`src/data/neighbors.ts` contains `seed-*` people with sample phone numbers and
invented availability. Re-inserting them would make the site look active while
showing people who never consented. That is a privacy and trust risk, not a
launch fix.
