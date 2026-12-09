#!/usr/bin/env bash
# Production smoke + header + bundle-secret + anonymous-RLS checks.
# NOTE: run once per deploy. Do NOT run in loops; keep request volume low.
set -euo pipefail

CURL_TIMEOUT="${VERIFY_CURL_TIMEOUT:-10}"      # per-request timeout (s)
REQUEST_DELAY="${VERIFY_REQUEST_DELAY:-0.2}"   # short delay between sequential requests
MAX_REQUESTS="${VERIFY_MAX_REQUESTS:-100}"     # hard cap on total requests
REQUEST_COUNT=0
BACKEND_UNRESPONSIVE=0
LIGHT_MODE=0

POSITIONAL=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --light) LIGHT_MODE=1 ;;
    *) POSITIONAL+=("$1") ;;
  esac
  shift
done

URL="${POSITIONAL[0]:-${PRODUCTION_URL:-}}"
[[ -n "$URL" ]] || { echo "Usage: $0 [--light] https://site.example" >&2; exit 1; }
BASE="${URL%/}"
require_cmd() { command -v "$1" >/dev/null 2>&1 || { echo "Missing required command: $1" >&2; exit 1; }; }
require_cmd curl

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# safe_curl: per-request timeout, sequential delay, hard cap; tracks backend-down.
safe_curl() {
  if (( REQUEST_COUNT >= MAX_REQUESTS )); then
    echo "Request cap reached ($MAX_REQUESTS); stopping." >&2
    BACKEND_UNRESPONSIVE=1
    return 99
  fi
  REQUEST_COUNT=$((REQUEST_COUNT + 1))
  if (( REQUEST_COUNT > 1 )); then sleep "$REQUEST_DELAY"; fi

  local rc=0
  curl -sS -m "$CURL_TIMEOUT" "$@" || rc=$?
  case "$rc" in
    28|7|52|56|6) BACKEND_UNRESPONSIVE=1 ;;  # timeout, conn refused, empty reply, reset, DNS
  esac
  return "$rc"
}

backend_unresponsive_check() {
  local ctx="${1:-}"
  if (( BACKEND_UNRESPONSIVE )); then
    echo "BACKEND_UNRESPONSIVE${ctx:+: $ctx}" >&2
    echo "This is a backend/connectivity problem, not an app failure. Check Supabase pool + project status." >&2
    exit 2   # distinct from real check failure (exit 1)
  fi
}

check_route() {
  local route="$1" output="$TMP/route.html" code
  code="$(safe_curl -L -o "$output" -w '%{http_code}' "$BASE$route" || echo 000)"
  backend_unresponsive_check "$route"
  [[ "$code" == "200" ]] || { echo "Route $route returned HTTP $code" >&2; return 1; }
  grep -qiE '<div id="root"|<div id=.root.' "$output" || { echo "Route $route did not return app shell" >&2; return 1; }
  echo "Route OK: $route"
}

# ---------- Light mode: static + header + at most one cheap Supabase call ----
if (( LIGHT_MODE )); then
  check_route /
  headers="$TMP/headers"
  safe_curl -D "$headers" -o /dev/null "$BASE/browse" || true
  backend_unresponsive_check "headers"
  check_header_light() { grep -qi "^$1:" "$headers" || { echo "Missing response header: $1" >&2; return 1; }; echo "Header OK: $1"; }
  check_header_light X-Content-Type-Options
  check_header_light X-Frame-Options
  check_header_light Referrer-Policy
  check_header_light Permissions-Policy
  check_header_light Strict-Transport-Security
  if grep -qi '^content-security-policy:' "$headers"; then echo "Header OK: Content-Security-Policy (enforced)";
  elif grep -qi '^content-security-policy-report-only:' "$headers"; then echo "WARN: CSP report-only only";
  else echo "Missing Content-Security-Policy" >&2; exit 1; fi

  if [[ -n "${SUPABASE_URL:-}" && -n "${SUPABASE_ANON_KEY:-}" ]]; then
    api="${SUPABASE_URL%/}"
    body="$TMP/light-supabase.json"
    safe_curl -o "$body" -w '%{http_code}' \
      -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
      "$api/rest/v1/neighbors?select=id&limit=1" >"$TMP/light.code" || true
    backend_unresponsive_check "supabase cheap check"
    echo "Supabase cheap check done (1 request)."
  fi
  echo "Production verification (light) passed for $BASE"
  exit 0
fi

# ---------- Full mode ---------------------------------------------------------
check_route /
check_route /browse
check_route "/tables/${DEEP_LINK_TABLE_ID:-karura-waterfall-walk}"
check_route "/people/${DEEP_LINK_PERSON_ID:-wanjiku-kamau}"
check_route /admin

check_route "/browse?q=test&neighborhood=Kilimani"
check_route "/login?mode=recovery"

unknown_code="$(safe_curl -o "$TMP/unknown.html" -w '%{http_code}' "$BASE/this-route-does-not-exist" || echo 000)"
backend_unresponsive_check "unknown route"
[[ "$unknown_code" == "404" ]] || { echo "Unknown route returned $unknown_code, expected 404" >&2; exit 1; }
echo "Unknown route returns 404"

headers="$TMP/headers"
safe_curl -D "$headers" -o /dev/null "$BASE/browse" || true
backend_unresponsive_check "headers"
normalized="$TMP/headers.normalized"
tr '[:upper:]' '[:lower:]' <"$headers" >"$normalized"

check_header() {
  local key="$1"
  grep -qi "^$key:" "$headers" || { echo "Missing response header: $key" >&2; return 1; }
  echo "Header OK: $key"
}

check_header X-Content-Type-Options
check_header X-Frame-Options
check_header Referrer-Policy
check_header Permissions-Policy
check_header Strict-Transport-Security
if grep -qi '^content-security-policy:' "$headers"; then
  echo "Header OK: Content-Security-Policy (enforced)"
elif grep -qi '^content-security-policy-report-only:' "$headers"; then
  echo "WARN: Content-Security-Policy-Report-Only only (not enforced)" >&2
else
  echo "Missing Content-Security-Policy header" >&2
  exit 1
fi

nosniff="$(grep -i '^x-content-type-options:' "$headers" | head -1 || true)"
[[ "${nosniff,,}" == *nosniff* ]] || { echo "X-Content-Type-Options is not nosniff" >&2; exit 1; }
frame="$(grep -i '^x-frame-options:' "$headers" | head -1 || true)"
[[ "${frame,,}" == *deny* || "${frame,,}" == *sameorigin* ]] || { echo "X-Frame-Options is not DENY/SAMEORIGIN" >&2; exit 1; }

safe_curl -L "$BASE/" -o "$TMP/index.html" || true
backend_unresponsive_check "index"
grep -oE '(src|href)="[^"]+\.js[^"]*"' "$TMP/index.html" | cut -d'"' -f2 | head -50 >"$TMP/assets.txt" || true
mkdir -p "$TMP/js"
i=0
while IFS= read -r asset; do
  [[ -n "$asset" ]] || continue
  if [[ "$asset" == http* ]]; then asset_url="$asset";
  elif [[ "$asset" == /* ]]; then asset_url="$BASE$asset";
  else asset_url="$BASE/$asset"; fi
  i=$((i+1))
  safe_curl -L "$asset_url" -o "$TMP/js/asset-$i.js" || true
done <"$TMP/assets.txt"
backend_unresponsive_check "asset scan"

for secret_var in \
  SUPABASE_SERVICE_ROLE_KEY SUPABASE_SECRET_KEY SUPABASE_JWT_SECRET \
  RESEND_API_KEY WEBHOOK_SECRET DIGEST_CRON_SECRET GOOGLE_PLACES_API_KEY \
  MAPBOX_ACCESS_TOKEN VITE_SUPABASE_SERVICE_ROLE_KEY VITE_SERVICE_ROLE_KEY; do
  secret_value="${!secret_var:-}"
  [[ -n "$secret_value" ]] || continue
  if grep -R -F -n -- "$secret_value" "$TMP/js" "$TMP/index.html" >/dev/null; then
    echo "Secret from $secret_var found in shipped frontend output" >&2
    exit 1
  fi
done
if grep -R -n -E 'sb_secret_[A-Za-z0-9_-]+|sb_service_role_[A-Za-z0-9_-]+' "$TMP/js" "$TMP/index.html" >/dev/null; then
  echo "Obvious server secret key prefix found in shipped frontend output" >&2
  exit 1
fi
if grep -R -n -F 'service_role' "$TMP/js" "$TMP/index.html" >/dev/null; then
  echo "service_role string found in shipped frontend output" >&2
  exit 1
fi
echo "No known secrets found in shipped frontend output."

if grep -R -n -F 'VITE_ALLOW_DEMO_IN_PROD:`true`' "$TMP/js" "$TMP/index.html" >/dev/null || \
   grep -R -n -F 'VITE_ALLOW_DEMO_IN_PROD:"true"' "$TMP/js" "$TMP/index.html" >/dev/null || \
   grep -R -n -F "VITE_ALLOW_DEMO_IN_PROD:'true'" "$TMP/js" "$TMP/index.html" >/dev/null; then
  echo "VITE_ALLOW_DEMO_IN_PROD=true appears in shipped output" >&2
  exit 1
fi

if [[ -n "${SUPABASE_URL:-}" && -n "${SUPABASE_ANON_KEY:-}" ]]; then
  api="${SUPABASE_URL%/}"
  for table in neighbor_contacts meetup_requests safety_reports admins admin_audit_log; do
    body="$TMP/supabase-$table.json"
    safe_curl -o "$body" -w '%{http_code}' \
      -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
      "$api/rest/v1/$table?select=*&limit=1" >"$TMP/supabase-$table.code" || true
    backend_unresponsive_check "$table"
    code="$(cat "$TMP/supabase-$table.code" 2>/dev/null || echo 000)"
    if [[ "$code" == "200" ]]; then
      if grep -qE '^\s*\[\s*\{' "$body"; then
        echo "Anonymous returned a row from private table: $table" >&2; exit 1
      fi
      compact_body="$(tr -d '[:space:]' <"$body")"
      if [[ "$compact_body" != "[]" ]]; then
        echo "Unexpected anonymous response from $table (HTTP 200); inspect without printing private data." >&2; exit 1
      fi
    elif [[ "$code" == "401" || "$code" == "403" || "$code" == "404" || "$code" == "400" ]]; then
      echo "Anonymous read denied/failed safe for $table (HTTP $code)."
    else
      echo "Could not verify anonymous read for $table (HTTP $code)." >&2; exit 1
    fi
  done

  for table in neighbors open_tables; do
    for prefix in qa- seed- test-; do
      body="$TMP/qa-$table-$prefix.json"
      safe_curl -o "$body" -w '%{http_code}' \
        -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
        "$api/rest/v1/$table?select=id&id=like.${prefix}%&limit=1" >"$TMP/qa-$table-$prefix.code" || true
      backend_unresponsive_check "$table $prefix"
      code="$(cat "$TMP/qa-$table-$prefix.code" 2>/dev/null || echo 000)"
      if [[ "$code" == "200" ]]; then
        if grep -qE '^\s*\[\s*\{' "$body"; then
          echo "Test/QA row found in public table $table (prefix $prefix)" >&2; exit 1
        fi
      else
        echo "Could not verify $table for prefix $prefix (HTTP $code)." >&2; exit 1
      fi
    done
  done
  echo "No qa-/seed-/test- rows visible in neighbors/open_tables."
fi

echo "Production verification passed for $BASE"
