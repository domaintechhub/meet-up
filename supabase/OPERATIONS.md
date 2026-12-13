# Backend operations checklist

This file separates repository changes from Supabase dashboard settings. Do not
claim a dashboard item is done until it has been verified in the project.

## Rate limiting

- Existing database guards: `003_validation_and_ratelimits.sql` enforces daily
  limits for neighbour cards, open tables, meetup requests and safety reports,
  plus a verified-email gate.
- Invite previews and places search have their own database rate limits
  (`023`, `007`).
- Project-wide anonymous/authenticated request limits are **Dashboard → API
  Settings → Rate Limits**. They are not changed by this repo.
- A custom Edge gateway was not added; it would duplicate Vercel/Supabase
  limits and add a new failure point.

## Realtime

`029_realtime_public_tables.sql` adds only the tables the app subscribes to:
`neighbors`, `open_tables` and `table_rsvps`. RLS still filters rows.
`conversations`, `messages`, `meetup_requests`, `neighbor_contacts` and
`safety_reports` were already published.

Do not enable global broadcast for every table.

## Monitoring

`pg_stat_statements` is already installed. Use **Dashboard → Logs → Database**
and **Reports → Query Performance**. `ALTER SYSTEM SET
log_min_duration_statement` is a project-level setting and is not applied here.

Suggested alerts:

- error rate > 1%
- P95 query latency > 500 ms
- connection pool exhaustion
- Auth email failures

## MFA and sessions

These are **Dashboard → Authentication** settings:

- Enable TOTP.
- Consider requiring MFA for admin accounts only.
- Set access-token expiry (for example 1 hour).
- Set refresh-token lifetime and rotation (for example 30 days, rotate on use).
- Revoke sessions on password change.

No MFA factors exist yet (`auth.mfa_factors = 0` at the last check), so MFA is
not enforcing anything today.

## Backups

Enable and verify in **Dashboard → Database → Backups**:

- PITR
- daily full backups, 7-day retention
- weekly backups, 4-week retention
- monthly backups, 12-month retention

Run a restore test on a disposable project; never restore over production
without a written rollback plan.

## CSP

CSP and security headers are already enforced by `vercel.json` on the served
Vercel deployment. Do not add a Supabase Edge Function that re-fetches the
request URL; that would loop or strip Vercel's headers. The live CSP was
verified with GTM and JSON-LD and has no report-only duplicate.

## Legal pages and audit trail

- Legal pages remain static and marked “Draft for legal review”. This repo does
  not add a `legal_pages` table or self-certify KDPA compliance.
- Soft deletes and a generic `audit_log` were **not** added. Logging full
  `neighbors`/`open_tables` JSON would copy contact details into a second table
  and increase privacy risk. Add them only with a redaction design and counsel
  review.
