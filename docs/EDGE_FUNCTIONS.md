# Supabase Edge Functions

All functions in `supabase/functions/`. Deploy only to a verified staging/production project after applying migrations. Secrets are server-side; never put them in `VITE_*`, repo files, client logs, or browser code.

```bash
supabase functions deploy admin-users meetup-request-notify places-search weekly-digest
```

```bash
# Usually auto-injected by Supabase; set explicitly only when required.
supabase secrets set SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
supabase secrets set SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY

supabase secrets set SITE_URL=https://meet-up-bice.vercel.app
supabase secrets set NOTIFY_FROM_EMAIL='ThirdPlace Kenya <no-reply@YOUR_VERIFIED_DOMAIN>'
supabase secrets set ADMIN_ALLOWED_ORIGIN=https://meet-up-bice.vercel.app
```

Rotate any key ever pasted into chat, logs, terminal history, repo, or screenshots.

## `admin-users`

**Purpose:** admin-only account actions: `ban`, `unban`, `delete`, `reset_password`. Caller JWT + database `public.is_admin()` + `public.admins`; no client claims. Rate-limit `ban` + `reset_password`; block self ban/delete; block removing/disabling last remaining admin; `reset_password` uses `SITE_URL`; generic errors; restricted CORS; size/shape checks; audit insertion check. Service role never leaves this server-side function.

**Required secrets:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
**Optional/recommended:** `SITE_URL`, `ADMIN_ALLOWED_ORIGIN`, plus `RESEND_API_KEY`/`NOTIFY_FROM_EMAIL` if password reset email must send.
**Caller:** verified admin session; `Content-Type: application/json`; `Authorization: Bearer <user JWT>`; `apikey`.
**Payload:** `{ "action": "ban"|"unban"|"delete"|"reset_password", "targetUserId": "<uuid>", "banDuration": "24h"|"168h"|"720h"|"876000h" }` (`banDuration` only for `ban`; allowlist enforced).

```bash
supabase functions deploy admin-users
```

```json
{ "action": "reset_password", "targetUserId": "00000000-0000-0000-0000-000000000000" }
```

**Audit limitation:** Postgres table mutations use migration-017 atomic triggers. `admin-users` operates on Supabase `auth.users`, which cannot join Postgres transactions; it checks `admin_audit_log` insertion but cannot make auth mutation + audit insertion atomic. Retrying can repeat an auth action. Choose a reconciliation job if strict atomicity across Supabase Auth + Postgres is required.

## `meetup-request-notify`

**Purpose:** emails `created`, `accepted`, `declined`, `card_removed`. Re-loads `public.meetup_requests`; verifies caller + actual status; HTML-escapes content; emits `created`, `accepted`, `declined`, `card_removed`. Event key `<request_id>:<event>` + `public.notification_events` uniqueness; atomic `claim_notification_event`; failed sends release claims; sent repeats skipped. One email per event across client invocation + Database Webhook. `SITE_URL` + verified `NOTIFY_FROM_EMAIL`. Restricted CORS. Input size/shape; generic errors; no personal data in logs. Email itself is necessarily delivered to a recipient.

**Required for sending:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL`, `SITE_URL`. **Required for Database Webhook mode:** `WEBHOOK_SECRET`. `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_URL` are Supabase-provided/server-side.
**Optional:** `ADMIN_ALLOWED_ORIGIN`.
**Client event payload:** `{ "requestId": "<id>", "event": "created"|"accepted"|"declined"|"card_removed" }`.
**Database Webhook:** `public.meetup_requests`, `INSERT`, `UPDATE`, `POST`, URL `${SUPABASE_URL}/functions/v1/meetup-request-notify`, header `x-webhook-secret: <WEBHOOK_SECRET>`. Required secret `WEBHOOK_SECRET`. **Choose client-only OR Database Webhook; migration 018 deduplicates both.**
**Auth:** authenticated caller; `created` requires requester; `accepted`, `declined`, `card_removed` require recipient; webhook uses secret.

```bash
supabase functions deploy meetup-request-notify
supabase secrets set WEBHOOK_SECRET="$(openssl rand -hex 32)"
```

## `places-search`

**Purpose:** Kenya-scoped map search; provider OSM (default) / Google / Mapbox; cache; rate limits; provider throttling; CORS. Input size/shape; generic errors; no personal data in logs.
**Required:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
**Provider secrets:** `PLACES_PROVIDER=osm|google|mapbox`; `GOOGLE_PLACES_API_KEY`; `MAPBOX_ACCESS_TOKEN`.
**Optional:** `PLACES_USER_AGENT`, `PLACES_REFERER`, `ADMIN_ALLOWED_ORIGIN`.
**Rate limits:** migration `007_places.sql`. **Payload:** `query`, `lat`, `lng`, `radiusKm`, `categories`, `limit`.

```bash
supabase functions deploy places-search
supabase secrets set PLACES_PROVIDER=osm PLACES_USER_AGENT='ThirdPlaceKenya/1.0 contact@YOUR_DOMAIN'
```

## `weekly-digest`

**Purpose:** scheduled weekly digest; in-app notifications; optional Resend email; per-user preferences.
**Required:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DIGEST_CRON_SECRET`.
**Optional email:** `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL`, `SITE_URL`.
**Scheduling:** call `POST ${SUPABASE_URL}/functions/v1/weekly-digest` with `x-cron-secret: <DIGEST_CRON_SECRET>`, `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`, or trusted admin JWT from pg_cron / scheduler. `DIGEST_CRON_SECRET` is checked against `x-cron-secret`; batch mode runs all users; `selfOnly` applies to admin-JWT mode.

```bash
supabase functions deploy weekly-digest
supabase secrets set DIGEST_CRON_SECRET="$(openssl rand -hex 32)"
```

## Smoke tests (disposable staging only)

```bash
bash scripts/smoke-functions.sh
```

Checks unauthenticated `meetup-request-notify` + `admin-users` 401, forged webhook 401. To test valid + repeat + one event on staging with Resend test recipient:

```bash
SMOKE_RUN_RESEND_TEST=1 \
SUPABASE_URL=... SUPABASE_ANON_KEY=... DATABASE_URL=... \
SMOKE_USER_JWT=... SMOKE_REQUEST_ID=... SMOKE_EVENT=created \
RESEND_API_KEY=... bash scripts/smoke-functions.sh
```

Do not run valid/repeat tests against production recipients. Test `places-search` separately with test queries and provider test credentials. Test `weekly-digest` only on staging test recipients. Check Resend provider logs/inbox for **one** message per event; `sent_at` + one database row alone does not prove provider inbox delivery if Resend accepted but delivery later failed.
