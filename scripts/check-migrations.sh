#!/usr/bin/env bash
# Disposable migration-chain checks. NEVER run against production.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIGRATIONS="$ROOT/supabase/migrations"
MODE="${1:-both}"

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || { echo "Missing required command: $1" >&2; exit 1; }
}

require_cmd psql
require_cmd pg_dump
require_cmd createdb
require_cmd dropdb

# Maintenance database used only to CREATE/DROP scratch databases.
ADMIN_DB_URL="${ADMIN_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
SCRATCH_PREFIX="thirdplace_migration_check_$$"

check_numbering() {
  local files numbers duplicates
  mapfile -t files < <(find "$MIGRATIONS" -maxdepth 1 -type f -name '*.sql' -printf '%f\n' | sort)
  numbers="$(printf '%s\n' "${files[@]}" | sed -n 's/^\([0-9][0-9][0-9]\)_.*/\1/p')"
  duplicates="$(printf '%s\n' "$numbers" | sort | uniq -d)"
  if [[ -n "$duplicates" ]]; then
    echo "Duplicate migration numbers:" >&2
    printf '%s\n' "$duplicates" >&2
    return 1
  fi
  if ! printf '%s\n' "$numbers" | grep -qx '001'; then echo 'Missing 001' >&2; return 1; fi
  if ! printf '%s\n' "$numbers" | grep -qx '002'; then echo 'Missing 002' >&2; return 1; fi
  if ! printf '%s\n' "$numbers" | grep -qx '014'; then echo 'Missing 014' >&2; return 1; fi
  if ! printf '%s\n' "$numbers" | grep -qx '015'; then echo 'Missing 015' >&2; return 1; fi
  if ! printf '%s\n' "$numbers" | grep -qx '016'; then echo 'Missing 016' >&2; return 1; fi
  if ! printf '%s\n' "$numbers" | grep -qx '017'; then echo 'Missing 017' >&2; return 1; fi
  if ! printf '%s\n' "$numbers" | grep -qx '018'; then echo 'Missing 018' >&2; return 1; fi
  # Numbering gaps (currently 005,006) are intentional; contiguous numbers
  # are not required. `find | sort` verifies lexicographic ordering.
}

scratch_db_name="${SCRATCH_PREFIX}_main"
scratch_db_url=""

scratch_url_for() {
  local db_name="$1" base query=""
  # Strip query string from the maintenance URL before replacing database name.
  if [[ "$ADMIN_DB_URL" == *\?* ]]; then query="?${ADMIN_DB_URL#*\?}"; fi
  base="${ADMIN_DB_URL%%\?*}"
  base="${base%/*}"
  printf '%s/%s%s' "$base" "$db_name" "$query"
}

create_scratch() {
  local name="$1"
  createdb --maintenance-db="$ADMIN_DB_URL" "$name"
}

drop_scratch() {
  local name="$1"
  dropdb --maintenance-db="$ADMIN_DB_URL" --if-exists --force "$name" >/dev/null 2>&1 || true
}

apply_sql() {
  local db_url="$1" file="$2"
  echo "Applying ${file#$ROOT/}"
  psql "$db_url" -v ON_ERROR_STOP=1 -f "$file"
}

apply_sql_text() {
  local db_url="$1" sql="$2"
  psql "$db_url" -v ON_ERROR_STOP=1 -c "$sql"
}

fresh_canonical() {
  local name="${SCRATCH_PREFIX}_fresh" url
  url="$(scratch_url_for "$name")"
  drop_scratch "$name"
  create_scratch "$name"
  trap 'drop_scratch "$name"' RETURN

  apply_sql "$url" "$ROOT/supabase/schema.sql"
  apply_sql "$url" "$ROOT/supabase/admin.sql"
  apply_sql "$url" "$MIGRATIONS/014_security_hardening.sql"
  apply_sql "$url" "$MIGRATIONS/015_atomic_rsvp.sql"
  apply_sql "$url" "$MIGRATIONS/016_schedule_consistency.sql"
  apply_sql "$url" "$MIGRATIONS/017_admin_atomic_audit.sql"
  apply_sql "$url" "$MIGRATIONS/018_notification_events.sql"
  apply_sql "$url" "$ROOT/supabase/admin.sql"
}

fresh_incremental() {
  local name="${SCRATCH_PREFIX}_incremental" url base_sql
  if [[ -z "${CHECK_MIGRATIONS_BASE_SQL:-}" ]]; then
    echo "Skipping fresh incremental test; set CHECK_MIGRATIONS_BASE_SQL to original base schema.sql."
    return 0
  fi
  base_sql="$CHECK_MIGRATIONS_BASE_SQL"
  [[ -f "$base_sql" ]] || { echo "CHECK_MIGRATIONS_BASE_SQL not found: $base_sql" >&2; return 1; }
  url="$(scratch_url_for "$name")"
  drop_scratch "$name"
  create_scratch "$name"
  trap 'drop_scratch "$name"' RETURN

  apply_sql "$url" "$base_sql"
  apply_sql "$url" "$MIGRATIONS/001_private_contacts.sql"
  apply_sql "$url" "$MIGRATIONS/002_real_requests.sql"
  apply_sql "$url" "$MIGRATIONS/004_open_tables_missing_columns.sql"
  apply_sql "$url" "$MIGRATIONS/003_validation_and_ratelimits.sql"
  apply_sql "$url" "$MIGRATIONS/007_places.sql"
  apply_sql "$url" "$MIGRATIONS/008_card_lifecycle.sql"
  apply_sql "$url" "$MIGRATIONS/009_availability.sql"
  apply_sql "$url" "$ROOT/supabase/admin.sql"
  apply_sql "$url" "$MIGRATIONS/010_meetup_followup.sql"
  apply_sql "$url" "$MIGRATIONS/011_messages.sql"
  apply_sql "$url" "$MIGRATIONS/012_invites.sql"
  apply_sql "$url" "$MIGRATIONS/013_retention.sql"
  apply_sql "$url" "$MIGRATIONS/014_security_hardening.sql"
  apply_sql "$url" "$MIGRATIONS/015_atomic_rsvp.sql"
  apply_sql "$url" "$MIGRATIONS/016_schedule_consistency.sql"
  apply_sql "$url" "$MIGRATIONS/017_admin_atomic_audit.sql"
  apply_sql "$url" "$MIGRATIONS/018_notification_events.sql"
  apply_sql "$url" "$ROOT/supabase/admin.sql"
}

current_live_001_002() {
  local source_url="${CHECK_MIGRATIONS_CURRENT_DB_URL:-}"
  local name="${SCRATCH_PREFIX}_current" url
  if [[ -z "$source_url" ]]; then
    echo "Skipping current-live clone test; set CHECK_MIGRATIONS_CURRENT_DB_URL (migrations 001+002 only)."
    return 0
  fi

  url="$(scratch_url_for "$name")"
  drop_scratch "$name"
  create_scratch "$name"
  trap 'drop_scratch "$name"' RETURN

  echo "Cloning disposable source database (never production)."
  pg_dump --no-owner --no-privileges "$source_url" | psql "$url" -v ON_ERROR_STOP=1

  apply_sql "$url" "$MIGRATIONS/004_open_tables_missing_columns.sql"
  apply_sql "$url" "$MIGRATIONS/003_validation_and_ratelimits.sql"
  apply_sql "$url" "$MIGRATIONS/007_places.sql"
  apply_sql "$url" "$MIGRATIONS/008_card_lifecycle.sql"
  apply_sql "$url" "$MIGRATIONS/009_availability.sql"
  apply_sql "$url" "$ROOT/supabase/admin.sql"
  apply_sql "$url" "$MIGRATIONS/010_meetup_followup.sql"
  apply_sql "$url" "$MIGRATIONS/011_messages.sql"
  apply_sql "$url" "$MIGRATIONS/012_invites.sql"
  apply_sql "$url" "$MIGRATIONS/013_retention.sql"
  apply_sql "$url" "$MIGRATIONS/014_security_hardening.sql"
  apply_sql "$url" "$MIGRATIONS/015_atomic_rsvp.sql"
  apply_sql "$url" "$MIGRATIONS/016_schedule_consistency.sql"
  apply_sql "$url" "$MIGRATIONS/017_admin_atomic_audit.sql"
  apply_sql "$url" "$MIGRATIONS/018_notification_events.sql"
  apply_sql "$url" "$ROOT/supabase/admin.sql"

  # Confirm which migration records would still be pending on a Supabase CLI
  # project. The cloned source must contain only 001 + 002 in schema_migrations.
  if psql "$url" -Atqc "SELECT to_regclass('supabase_migrations.schema_migrations')" | grep -q .; then
    psql "$url" -v ON_ERROR_STOP=1 -c \
      "SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;"
  fi
}

cleanup() {
  drop_scratch "${SCRATCH_PREFIX}_fresh"
  drop_scratch "${SCRATCH_PREFIX}_incremental"
  drop_scratch "${SCRATCH_PREFIX}_current"
  drop_scratch "$scratch_db_name"
}
trap cleanup EXIT

check_numbering

case "$MODE" in
  fresh)
    fresh_canonical
    fresh_incremental
    ;;
  current-live-001-002)
    current_live_001_002
    ;;
  both)
    fresh_canonical
    fresh_incremental
    current_live_001_002
    ;;
  *)
    echo "Usage: $0 [fresh|current-live-001-002|both]" >&2
    exit 2
    ;;
esac

echo "Migration checks passed for mode: $MODE"
