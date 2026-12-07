# Supabase migration order

**Do not re-run `supabase/schema.sql` on current live.** On current live, apply only pending numbered migrations. `schema.sql` is canonical fresh setup, not an incremental migration. Never edit or renumber migrations `001` or `002`, which are already applied live; no numbered migration in repo may reuse an applied number. Highest numbered migration in repo: **`018`**. Numbering gaps `004`, `005`, `006` are intentional, not missing files.

## Inventory

| Number | File | What it does |
|---|---|---|
| 001 | `001_private_contacts.sql` | Private contacts separated + backfilled; public contact columns removed; owner/admin RLS. |
| 002 | `002_real_requests.sql` | Recipient, valid/backfilled + orphan/self requests, pending uniqueness, strict transitions/policies, accepted contact sharing, realtime. |
| 003 | `003_validation_and_ratelimits.sql` | `is_email_verified`; `NOT VALID` checks; verified-email + daily limits; avatar restrictions. |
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

External **`supabase/admin.sql`** creates admin tables + `is_admin`; admin RLS; `admin_list_users`, `admin_dashboard_stats`, `admin_signups_last_30_days`; append-only audit + admin storage + seeds first admin instructions. Re-run **idempotent** `admin.sql` after `014`. Re-running after `017` would re-apply restrictive policies, not permissive ones; it does not re-create dropped `safety_reports_own_all`. **Migration `014` depends on pending `001`–`013`; `015` on `014`; `016` on `014`.**

## Fresh database

### Canonical `schema.sql`, which already includes through `013`

1. Apply `supabase/schema.sql`. It includes `admins` + `is_admin` bootstrap. Requires Supabase `auth`, `storage`, extensions. Create `avatars` bucket if needed.
2. Apply `supabase/admin.sql` if admin.
3. Apply `014`, `015`, `016`, `017`, `018` in numeric order.
4. Re-apply `supabase/admin.sql` if admin.
5. Create first admin only in trusted SQL, not client:
   `INSERT INTO public.admins(user_id) SELECT id FROM auth.users WHERE email='<admin email>' ON CONFLICT DO NOTHING;`

### Original base schema + incremental chain

1. `001`
2. `002`
3. `003`
4. `007`
5. `008`
6. `009`
7. **`supabase/admin.sql`** after `001`–`009`; **must provide `is_admin` + `admins` before `010`.** Full `admin.sql` may instead run after `013`, but `is_admin` must exist before `010`. Simplest safe fresh order: run `admin.sql` early; it requires base tables, not `010`–`013`; re-run after `014`. Since `admin.sql` inserts `admin_audit_log`, it creates it.
8. `010`
9. `011`
10. `012`
11. `013`
12. `014`
13. `015`
14. `016`
15. `017`
16. `018`
17. Re-apply `supabase/admin.sql`.

If `admin.sql` cannot run early, insert trusted `public.admins` + minimal `public.is_admin() RETURNS BOOLEAN ...` bootstrap before `010`, then full `admin.sql` after `018`. **No client grants.**

Reliable order shorthand:

```text
001,002,003,007,008,009,
admin.sql,
010,011,012,013,014,015,016,017,018,
admin.sql
```

## Current live: `001` + `002` applied

On backup + disposable staging copy first. **Do not re-run `schema.sql`.** Apply pending in numeric order, satisfying `is_admin` before `010`. Currently `003`, `007`–`018` pending; `admins` absent; permissive `safety_reports_own_all` active.

```text
003,
007,008,009,
admin.sql [or trusted `admins` + minimal `is_admin`],
010,011,012,013,014,015,016,017,018,
admin.sql
```

1. `003`
2. `007`
3. `008`
4. `009`
5. `admin.sql` early **or** trusted bootstrap `admins` + `is_admin`.
6. `010`, `011`, `012`, `013`, `014`, `015`, `016`, `017`, `018`
7. `admin.sql` full re-apply
8. Re-run Security + Health Advisors. Review `public.migration_issues`. `014` drops all policies on `safety_reports`, then creates strict ones incl. `safety_reports_own_all`? No: creates `safety_reports_own_select`, `safety_reports_own_insert`, `safety_reports_admin_all`; **`safety_reports_own_all` is dropped.**

## Checks

```bash
bash scripts/check-migrations.sh both
```

Requirements: disposable local Supabase/Postgres, `supabase`, `psql`, `pg_dump`, `createdb`, `dropdb`, Docker; `CHECK_MIGRATIONS_ALLOW_RESET=1` required before any reset-style test inside local tooling. **Never production.** Script `check-migrations.sh` checks numbering, fresh canonical `014`–`018`, optional original-base incremental chain `CHECK_MIGRATIONS_BASE_SQL`, and current-live clone `CHECK_MIGRATIONS_CURRENT_DB_URL`. It applies `admin.sql` before `010`. **No Supabase CLI/Docker + SQL run in environment that added this; not executed here.** `npm run test:db` + CI `database-security` run full chain on disposable Supabase + RLS + concurrency tests.
