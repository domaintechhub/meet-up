#!/usr/bin/env bash
# Production smoke + header + bundle-secret + anonymous-RLS checks.
set -euo pipefail

URL="${1:-${PRODUCTION_URL:-}}"
[[ -n "$URL" ]] || { echo "Usage: $0 https://site.example" >&2; exit 1; }
BASE="${URL%/}"
require_cmd() { command -v "$1" >/dev/null 2>&1 || { echo "Missing required command: $1" >&2; exit 1; }; }
require_cmd curl

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

check_route() {
  local route="$1" output="$TMP/route.html" code
  code="$(curl -sS -L -o "$output" -w '%{http_code}' "$BASE$route")"
  [[ "$code" == "200" ]] || { echo "Route $route returned HTTP $code" >&2; return 1; }
  grep -qiE '<div id="root"|<div id=.root.' "$output" || { echo "Route $route did not return app shell" >&2; return 1; }
  echo "Route OK: $route"
}

check_route /
check_route /browse
check_route "/tables/${DEEP_LINK_TABLE_ID:-karura-waterfall-walk}"
check_route "/people/${DEEP_LINK_PERSON_ID:-wanjiku-kamau}"
check_route /admin

# Query strings + trailing slashes + unknown-route handling.
check_route "/browse?q=test&neighborhood=Kilimani"
check_route "/login?mode=recovery"
# Unknown top-level routes must return a real 404 (not an SPA 200).
unknown_code="$(curl -sS -o "$TMP/unknown.html" -w '%{http_code}' "$BASE/this-route-does-not-exist")"
[[ "$unknown_code" == "404" ]] || { echo "Unknown route returned $unknown_code, expected 404" >&2; exit 1; }
echo "Unknown route returns 404"

headers="$TMP/headers"
curl -sS -D "$headers" -o /dev/null "$BASE/browse"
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

# Download JS assets referenced by app shell + check known shipped prefixes.
curl -sS -L "$BASE/" -o "$TMP/index.html"
grep -oE '(src|href)="[^"]+\.js[^"]*"' "$TMP/index.html" | cut -d'"' -f2 | head -50 >"$TMP/assets.txt" || true
mkdir -p "$TMP/js"
i=0
while IFS= read -r asset; do
  [[ -n "$asset" ]] || continue
  if [[ "$asset" == http* ]]; then asset_url="$asset";
  elif [[ "$asset" == /* ]]; then asset_url="$BASE$asset";
  else asset_url="$BASE/$asset"; fi
  i=$((i+1))
  curl -sS -L "$asset_url" -o "$TMP/js/asset-$i.js" || true
done <"$TMP/assets.txt"

# Scan actual secret values from the environment if any are present. Values are
# never printed. Also reject obvious secret key prefixes accidentally shipped.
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

# Check emitted appMode module if discoverable. Full rendered demo/seed checks
# require a real browser; see docs/GO_LIVE.md. Search Vite output for an actual
# injected build-time `VITE_ALLOW_DEMO_IN_PROD` value, not documentation/log
# strings that mention the flag. This is supplemental, not proof.
if grep -R -n -F 'VITE_ALLOW_DEMO_IN_PROD:`true`' "$TMP/js" "$TMP/index.html" >/dev/null || \
   grep -R -n -F 'VITE_ALLOW_DEMO_IN_PROD:"true"' "$TMP/js" "$TMP/index.html" >/dev/null || \
   grep -R -n -F "VITE_ALLOW_DEMO_IN_PROD:'true'" "$TMP/js" "$TMP/index.html" >/dev/null; then
  echo "VITE_ALLOW_DEMO_IN_PROD=true appears in shipped output" >&2
  exit 1
fi

# Anonymous Supabase reads of private tables. Both `[]` and permission error are
# acceptable; any returned row is not. Schema/table absence is checked separately
# by migration tests, not hidden here.
if [[ -n "${SUPABASE_URL:-}" && -n "${SUPABASE_ANON_KEY:-}" ]]; then
  require_cmd psql || true # psql is not required for REST checks.
  api="${SUPABASE_URL%/}"
  for table in neighbor_contacts meetup_requests safety_reports admins admin_audit_log; do
    body="$TMP/supabase-$table.json"
    curl -sS -o "$body" -w '%{http_code}' \
      -H "apikey: $SUPABASE_ANON_KEY" \
      -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
      "$api/rest/v1/$table?select=*&limit=1" >"$TMP/supabase-$table.code" || true
    code="$(cat "$TMP/supabase-$table.code" 2>/dev/null || echo 000)"
    if [[ "$code" == "200" ]]; then
      if grep -qE '^\s*\[\s*\{' "$body"; then
        echo "Anonymous returned a row from private table: $table" >&2
        exit 1
      fi
      compact_body="$(tr -d '[:space:]' <"$body")"
      if [[ "$compact_body" != "[]" ]]; then
        echo "Unexpected anonymous response from $table (HTTP 200); inspect without printing private data." >&2
        exit 1
      fi
    elif [[ "$code" == "401" || "$code" == "403" || "$code" == "404" || "$code" == "400" ]]; then
      echo "Anonymous read denied/failed safe for $table (HTTP $code)."
    else
      echo "Could not verify anonymous read for $table (HTTP $code)." >&2
      exit 1
    fi
  done

  # QA/seed/test data must not be visible in production.
  for table in neighbors open_tables; do
    for prefix in qa- seed- test-; do
      body="$TMP/qa-$table-$prefix.json"
      curl -sS -o "$body" -w '%{http_code}' \
        -H "apikey: $SUPABASE_ANON_KEY" \
        -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
        "$api/rest/v1/$table?select=id&id=like.${prefix}%&limit=1" >"$TMP/qa-$table-$prefix.code" || true
      code="$(cat "$TMP/qa-$table-$prefix.code" 2>/dev/null || echo 000)"
      if [[ "$code" == "200" ]]; then
        if grep -qE '^\s*\[\s*\{' "$body"; then
          echo "Test/QA row found in public table $table (prefix $prefix)" >&2
          exit 1
        fi
      else
        echo "Could not verify $table for prefix $prefix (HTTP $code)." >&2
        exit 1
      fi
    done
  done
  echo "No qa-/seed-/test- rows visible in neighbors/open_tables."
fi

echo "Production verification passed for $BASE"
