#!/usr/bin/env bash
# Smoke test against disposable local/staging Supabase. NEVER production.
set -euo pipefail

require_cmd() { command -v "$1" >/dev/null 2>&1 || { echo "Missing: $1" >&2; exit 1; }; }
require_cmd curl
require_cmd psql

SUPABASE_URL="${SUPABASE_URL:?Set SUPABASE_URL}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:?Set SUPABASE_ANON_KEY}"
FUNCTIONS_URL="${SUPABASE_URL%/}/functions/v1"
DATABASE_URL="${DATABASE_URL:-${SUPABASE_DB_URL:-}}"
SMOKE_USER_JWT="${SMOKE_USER_JWT:-}"
SMOKE_REQUEST_ID="${SMOKE_REQUEST_ID:-}"
SMOKE_EVENT="${SMOKE_EVENT:-created}"
SMOKE_RUN_RESEND_TEST="${SMOKE_RUN_RESEND_TEST:-0}"
WEBHOOK_SECRET="${WEBHOOK_SECRET:-}"

http_code() {
  local output="$1"; shift
  curl -sS -o /tmp/thirdplace-smoke-body.$$ -w '%{http_code}' "$@" || true
  # Body is intentionally not printed; it may contain personal data.
  rm -f /tmp/thirdplace-smoke-body.$$
}

# 1. Unauthenticated calls return 401.
code="$(http_code /dev/null -X POST "$FUNCTIONS_URL/meetup-request-notify" \
  -H "apikey: $SUPABASE_ANON_KEY" -H 'Content-Type: application/json' \
  -d '{"requestId":"00000000-0000-0000-0000-000000000000","event":"created"}')"
[[ "$code" == "401" ]] || { echo "Unauthenticated meetup-request-notify returned $code, expected 401" >&2; exit 1; }

code="$(http_code /dev/null -X POST "$FUNCTIONS_URL/admin-users" \
  -H "apikey: $SUPABASE_ANON_KEY" -H 'Content-Type: application/json' \
  -d '{"action":"unban","targetUserId":"00000000-0000-0000-0000-000000000000"}')"
[[ "$code" == "401" ]] || { echo "Unauthenticated admin-users returned $code, expected 401" >&2; exit 1; }

# 2. A forged Database Webhook returns 401. Secret itself is never printed.
code="$(http_code /dev/null -X POST "$FUNCTIONS_URL/meetup-request-notify" \
  -H "apikey: $SUPABASE_ANON_KEY" -H 'Content-Type: application/json' \
  -H 'x-webhook-secret: forged-secret' \
  -d '{"table":"meetup_requests","type":"INSERT","record":{"id":"forged"}}')"
[[ "$code" == "401" ]] || { echo "Forged webhook returned $code, expected 401" >&2; exit 1; }

# 3 + 4. Valid call + repeat call sends at most one email per event.
if [[ "$SMOKE_RUN_RESEND_TEST" == "1" ]]; then
  [[ -n "$SMOKE_USER_JWT" ]] || { echo "SMOKE_USER_JWT required" >&2; exit 1; }
  [[ -n "$SMOKE_REQUEST_ID" ]] || { echo "SMOKE_REQUEST_ID required" >&2; exit 1; }
  [[ -n "$DATABASE_URL" ]] || { echo "DATABASE_URL or SUPABASE_DB_URL required" >&2; exit 1; }
  [[ -n "${RESEND_API_KEY:-}" ]] || { echo "RESEND_API_KEY required" >&2; exit 1; }

  event_key="${SMOKE_REQUEST_ID}:${SMOKE_EVENT}"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c \
    "DELETE FROM public.notification_events WHERE event_key = '${event_key//\'/\'\'}';" >/dev/null

  payload="$(printf '{"requestId":"%s","event":"%s"}' "$SMOKE_REQUEST_ID" "$SMOKE_EVENT")"
  auth=(-H "Authorization: Bearer $SMOKE_USER_JWT" -H "apikey: $SUPABASE_ANON_KEY" -H 'Content-Type: application/json')

  code="$(http_code /dev/null -X POST "$FUNCTIONS_URL/meetup-request-notify" "${auth[@]}" -d "$payload")"
  [[ "$code" == "200" ]] || { echo "Valid call returned $code, expected 200" >&2; exit 1; }

  repeat_code="$(http_code /dev/null -X POST "$FUNCTIONS_URL/meetup-request-notify" "${auth[@]}" -d "$payload")"
  [[ "$repeat_code" == "200" ]] || { echo "Repeat call returned $repeat_code, expected 200" >&2; exit 1; }

  escaped_key="${event_key//\'/\'\'}"
  sent_count="$(psql "$DATABASE_URL" -Atqc \
    "SELECT count(*) FROM public.notification_events WHERE event_key = '$escaped_key' AND sent_at IS NOT NULL;")"
  [[ "$sent_count" == "1" ]] || { echo "Expected one sent event, found $sent_count" >&2; exit 1; }

  total_count="$(psql "$DATABASE_URL" -Atqc \
    "SELECT count(*) FROM public.notification_events WHERE event_key = '$escaped_key';")"
  [[ "$total_count" == "1" ]] || { echo "Expected one event row, found $total_count" >&2; exit 1; }

  echo "Valid + repeat call produced exactly one claimed/sent event."
else
  echo "Skipping live email + repeat test; set SMOKE_RUN_RESEND_TEST=1 on disposable staging."
fi

echo "Function smoke checks passed."
