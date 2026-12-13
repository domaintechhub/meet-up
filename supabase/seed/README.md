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

Create `supabase/seed/pilot-data.json` from `pilot-data.example.json`, then:

```bash
ALLOW_PILOT_SEED=1 \
SUPABASE_URL="https://<project>.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<server-side key>" \
npm run seed:pilot
```

The loader refuses to run without `ALLOW_PILOT_SEED=1`, rejects `seed-*`,
`test`, `demo`, `sample` and `fake` records, and upserts by `id`. It never
creates auth users, never changes `email_confirmed_at`, and never prints keys.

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
