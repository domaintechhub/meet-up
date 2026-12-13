# Supabase migration order

**Do not re-run `supabase/schema.sql` on current live.** On current live, apply only pending numbered migrations. `schema.sql` is canonical fresh setup, not an incremental migration. Never edit or renumber migrations `001` or `002`, which are already applied live; no numbered migration in repo may reuse an applied number. Highest numbered migration in repo: **`031`**. Numbering gaps `005`, `006` are intentional, not missing files.

## Inventory

| Number | File | What it does |
|---|---|---|
| 001 | `001_private_contacts.sql` | Private contacts separated + backfilled; public contact columns removed; owner/admin RLS. |
| 002 | `002_real_requests.sql` | Recipient, valid/backfilled + orphan/self requests, pending uniqueness, strict transitions/policies, accepted contact sharing, realtime. |
| 003 | `003_validation_and_ratelimits.sql` | `is_email_verified`; `NOT VALID` checks; verified-email + daily limits; avatar restrictions. Requires `004` on baselines lacking its `open_tables` columns; canonical `schema.sql` already has them. |
| 004 | `004_open_tables_missing_columns.sql` | Backfill `price_tier`, `contact_method`, `contact_detail`, `contact_verify_note`, `kids_allowed`, `family_friendly`, `safe_environment`, `kids_verify_note`, `place_source`, `place_source_id`; `place_source` check. **File number `004` is run before `003` on original `001`+`002` baselines; it is unnecessary for canonical `schema.sql`.** |
| 007 | `007_places.sql` | Place cache, rate limits, provider throttle, saved places, place reports, attribution; admin policies if `is_admin`. |
| 008 | `008_card_lifecycle.sql` | Accepted contact scope, contact revocation, request cancellation, `delete_own_neighbor_card`. |
| 009 | `009_availability.sql` | Availability JSON + checks + backfill. |
| 010 | `010_meetup_followup.sql` | Followups, time-gated reviews, admin, `flag_review`. **Requires `is_admin`.** |
| 011 | `011_messages.sql` | Conversations/messages, request-gated access, read/flag RPCs, realtime. **Requires `is_admin`.** |
| 012 | `012_invites.sql` | Invites, redemptions, connector badges. **Requires `is_admin`.** |
| 013 | `013_retention.sql` | Notifications, preferences, follows, 12-hour waitlist holds/promotion, retention. **Requires `is_admin`.** |
| 014 | `014_security_hardening.sql` | Strict safety reports, immutable reporters; server insert timestamps; meetup + reference + seed integrity; validation; Security Advisor grants/search paths; avatar listing removal; minimal admin. |
| 015 | `015_atomic_rsvp.sql` | Unique user/table; derived `going_num`, `going_count`, `status`; `join_table`, `join_waitlist`, `leave_table`, `table_rsvp_state`; atomic capacity + full checks; waitlist trigger retained. |
| 016 | `016_schedule_consistency.sql` | `starts_at`, `ends_at`, `timezone` + checks + safe backfill + `migration_issues`; derived legacy/display schedule fields; expiry. `neighbors` + `open_tables`. |
| 017 | `017_admin_atomic_audit.sql` | `admins_select_own`; no client admin writes; atomic `admin_grant_role`, `admin_revoke_role`; append-only `admin_audit_log`; admin triggers; `claim_admin_action`. |
| 018 | `018_notification_events.sql` | Unique per-event `notification_events`; atomic `claim_notification_event`; `claimed_at`, `sent_at`. |
| 019 | `019_public_api_grants.sql` | Restores PostgREST privileges: `anon` SELECT, `authenticated` CRUD, sequence and future-table defaults. RLS stays the access boundary. |
| 020 | `020_reviews_public_access.sql` | Split reviews SELECT policies so anon can read non-hidden reviews without calling authenticated-only `is_admin()`. |
| 021 | `021_block_test_data.sql` | Rejects `qa-`/`seed-`/`test-` ids unless session sets `app.allow_test_data=true`. |
| 022 | `022_lookup_invite_anon_preview.sql` | Anon-safe read-only `lookup_invite_preview(text)` for signed-out /invite/:code; keeps `lookup_invite` authenticated-only. |
| 023 | `023_lookup_invite_preview_rate_limit.sql` | Per-code + per-IP throttling for `lookup_invite_preview`; returns no-row not-found on throttle; hashed attempts table. |
| 024 | `024_conversations_perf.sql` | FK indexes + conversation RLS InitPlan; preserves policy checks. |
| 025 | `025_join_table_unambiguous.sql` | `join_table` qualify target `table_id` + `user_id` in DELETE to avoid PostgreSQL ambiguity; no semantic change; preserves grants. |
| 026 | `026_backend_launch_hardening.sql` | Canonical RLS policy names, authenticated-only writes, least-privilege grants, and real-schema partial indexes for neighbours/open tables. |
| 027 | `027_postgis_nearby.sql` | PostGIS `location` columns, sync triggers, GIST indexes, `nearby_neighbors` + `nearby_open_tables` RPCs. |
| 028 | `028_storage_buckets.sql` | `venue-images` + `public-assets` buckets and owner/admin storage policies. |
| 029 | `029_realtime_public_tables.sql` | Adds `neighbors`, `open_tables` and `table_rsvps` to the Realtime publication the app already subscribes to. |
| 030 | `030_retention_jobs.sql` | Enables `pg_cron` and schedules safe notification/cache/rate-limit cleanup jobs. |
| 031 | `031_admin_query_indexes.sql` | Indexes for admin report/request/blocked lists (`status`, `created_at`, `person_id`). |

External **`supabase/admin.sql`** creates admin tables + `is_admin`; admin RLS; `admin_list_users`, `admin_dashboard_stats`, `admin_signups_last_30_days`; append-only audit + admin storage + seeds first admin instructions. Re-run **idempotent** `admin.sql` after `014`. Re-running after `017` would re-apply restrictive policies, not permissive ones; it does not re-create dropped `safety_reports_own_all`. **Migration `014` depends on pending `001`–`013`; `015` on `014`; `016` on `014`.**

## Fresh database

### Canonical `schema.sql`, which already includes through `013`

1. Apply `supabase/schema.sql`. It includes `admins` + `is_admin` bootstrap. Requires Supabase `auth`, `storage`, extensions. Create `avatars` bucket if needed.
2. Apply `supabase/admin.sql` if admin.
3. Apply `014`, `015`, `016`, `017`, `018`, `019` in numeric order.
4. Apply `026`–`031` in numeric order (PostGIS, storage, Realtime, cron, admin indexes).
5. Re-apply `supabase/admin.sql` if admin.
6. Create first admin only in trusted SQL, not client:
   `INSERT INTO public.admins(user_id) SELECT id FROM auth.users WHERE email='<admin email>' ON CONFLICT DO NOTHING;`

### Original base schema + incremental chain

1. `001`
2. `002`
3. `004` **before `003`** when starting from a baseline missing `open_tables` columns; safe/unnecessary if already present
4. `003`
5. `007`
6. `008`
7. `009`
8. **`supabase/admin.sql`** after `001`–`009`; **must provide `is_admin` + `admins` before `010`.** Full `admin.sql` may instead run after `013`, but `is_admin` must exist before `010`. Simplest safe fresh order: run `admin.sql` early; it requires base tables, not `010`–`013`; re-run after `014`. Since `admin.sql` inserts `admin_audit_log`, it creates it.
9. `010`
10. `011`
11. `012`
12. `013`
13. `014`
14. `015`
15. `016`
16. `017`
17. `018`
18. `019`
19. `020`–`031` in numeric order.
20. Re-apply `supabase/admin.sql`.

If `admin.sql` cannot run early, insert trusted `public.admins` + minimal `public.is_admin() RETURNS BOOLEAN ...` bootstrap before `010`, then full `admin.sql` after `018`. **No ad-hoc client grants outside `019`; RLS remains the access boundary.**

Reliable order shorthand:

```text
001,002,004,003,007,008,009,
admin.sql,
010,011,012,013,014,015,016,017,018,019,
026,027,028,029,030,031,
admin.sql
```

On a baseline where `004`’s columns are already present, omit `004`. Fresh canonical `schema.sql` does not need `003`,`004`,`007`–`013`, or `admin.sql` until its documented `014` sequence. **This operational order is not filename sort order:** `004` must run before `003`; this document, not numeric filename order, governs.

## Current live: `001` + `002` applied

On backup + disposable staging copy first. **Do not re-run `schema.sql`.** Apply pending in this documented order, satisfying `is_admin` before `010`. Currently `003`,`004`,`007`–`019` pending; `admins` absent; permissive `safety_reports_own_all` active. **Run `004` before `003` if `open_tables` lacks any `004` column; on production baselines check first.** `004` only adds missing columns and is safe/idempotent.

```text
004,003,
007,008,009,
admin.sql [or trusted `admins` + minimal `is_admin`],
010,011,012,013,014,015,016,017,018,019,
admin.sql
```

1. `004` when `price_tier`, `contact_detail`, or any other `004` column is absent; otherwise skip because `003` can proceed
2. `003`
3. `007`
4. `008`
5. `009`
6. `admin.sql` early **or** trusted bootstrap `admins` + `is_admin`.
7. `010`, `011`, `012`, `013`, `014`, `015`, `016`, `017`, `018`
8. `admin.sql` full re-apply
9. Re-run Security + Health Advisors. Review `public.migration_issues`. `014` drops all policies on `safety_reports`, then creates strict ones incl. `safety_reports_own_all`? No: creates `safety_reports_own_select`, `safety_reports_own_insert`, `safety_reports_admin_all`; **`safety_reports_own_all` is dropped.**

## Checks

```bash
bash scripts/check-migrations.sh both
```

Requirements: disposable local Supabase/Postgres, `supabase`, `psql`, `pg_dump`, `createdb`, `dropdb`, Docker; `CHECK_MIGRATIONS_ALLOW_RESET=1` required before any reset-style test inside local tooling. **Never production.** Script `check-migrations.sh` checks numbering, fresh canonical `014`–`018`, optional original-base incremental chain `CHECK_MIGRATIONS_BASE_SQL`, and current-live clone `CHECK_MIGRATIONS_CURRENT_DB_URL`. It applies `admin.sql` before `010`. **No Supabase CLI/Docker + SQL run in environment that added this; not executed here.** `npm run test:db` + CI `database-security` run full chain on disposable Supabase + RLS + concurrency tests.
