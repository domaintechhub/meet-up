-- scripts/cleanup-qa-data.sql
-- List and delete all QA test rows from production DB.
-- Run via: psql "SUPABASE_DB_URL" -f scripts/cleanup-qa-data.sql
-- This script is NOT auto-run; output for manual review and run.
-- Take a backup first! Test in staging before production.
--
-- QA rows to clean (ids starting with qa-):
--   neighbors:  qa-neighbor-guest, qa-neighbor-host
--   open_tables: qa-table-1
--   invites:    qa-invite-1, qa-guest-invite-1
--   meetup_requests: qa-request-1
-- No QA rows currently exist in favorites, reviews, notifications, messages,
-- invite_redemptions, conversations, or migration_issues.
--
-- Foreign-key dependencies (child tables referenced above):
--   invites.table_id          → open_tables.id
--   meetup_followups.neighbor_id → neighbors.id
--   meetup_followups.table_id    → open_tables.id
--   meetup_requests.person_id   → neighbors.id
--   neighbor_contacts.neighbor_id → neighbors.id
--   table_rsvps.table_id        → open_tables.id
--
-- auth.users rows are NOT deleted by this script.
-- If any auth.users accounts were created only for QA, remove them separately.

-- -------------------------------------------------------
-- STEP 1: Preview — list every QA row that will be deleted
-- -------------------------------------------------------
SELECT 'neighbors'     AS tbl, id::text   AS row_id, user_id::text   AS user_id, neighborhood FROM public.neighbors WHERE id LIKE 'qa-%' UNION ALL
SELECT 'open_tables'   AS tbl, id::text   AS row_id, user_id::text   AS user_id, title        FROM public.open_tables WHERE id LIKE 'qa-%' UNION ALL
SELECT 'invites'       AS tbl, id::text   AS row_id, creator_user_id::text AS creator_user_id FROM public.invites WHERE id LIKE 'qa-%' UNION ALL
SELECT 'meetup_requests' AS tbl, id::text AS row_id, person_id::text AS person_id, recipient_user_id::text AS recipient_user_id FROM public.meetup_requests WHERE id LIKE 'qa-%' UNION ALL
SELECT 'meetup_followups'  AS tbl, id::text   AS row_id, neighbor_id::text AS neighbor_id, NULL::text AS extra_info FROM public.meetup_followups WHERE id LIKE 'qa-%' UNION ALL
SELECT 'neighbor_contacts' AS tbl, neighbor_id::text AS row_id, neighbor_id::text AS neighbor_id, NULL::text AS extra_info FROM public.neighbor_contacts WHERE neighbor_id LIKE 'qa-%' UNION ALL
SELECT 'table_rsvps'     AS tbl, id::text   AS row_id, table_id::text AS table_id, NULL::text AS extra_info FROM public.table_rsvps WHERE id LIKE 'qa-%';

-- -------------------------------------------------------
-- STEP 2: Delete children before parents (single transaction)
-- -------------------------------------------------------
BEGIN;

-- 1. Delete table_rsvps referencing QA open tables
DELETE FROM public.table_rsvps WHERE id LIKE 'qa-%';

-- 2. Delete meetup_followups referencing QA neighbors/tables
DELETE FROM public.meetup_followups WHERE id LIKE 'qa-%';

-- 3. Delete neighbor_contacts referencing QA neighbors
DELETE FROM public.neighbor_contacts WHERE neighbor_id LIKE 'qa-%';

-- 4. Delete meetup_requests referencing QA neighbors
DELETE FROM public.meetup_requests WHERE id LIKE 'qa-%';

-- 5. Delete invites referencing QA open tables (via FK invites.table_id → open_tables.id)
DELETE FROM public.invites WHERE id LIKE 'qa-%';

-- 6. Delete QA open tables (these may be referenced by RSVPs/requests, already handled above)
DELETE FROM public.open_tables WHERE id LIKE 'qa-%';

-- 7. Delete QA neighbor cards (last, as many other tables FK to them)
DELETE FROM public.neighbors WHERE id LIKE 'qa-%';

COMMIT;

-- -------------------------------------------------------
-- STEP 3: Verification SELECTs — confirm 0 QA rows remain
-- -------------------------------------------------------
SELECT 'neighbors'     AS tbl, COUNT(*) AS qa_row_count FROM public.neighbors WHERE id LIKE 'qa-%' UNION ALL
SELECT 'open_tables'   AS tbl, COUNT(*) FROM public.open_tables WHERE id LIKE 'qa-%' UNION ALL
SELECT 'invites'       AS tbl, COUNT(*) FROM public.invites WHERE id LIKE 'qa-%' UNION ALL
SELECT 'meetup_requests' AS tbl, COUNT(*) FROM public.meetup_requests WHERE id LIKE 'qa-%' UNION ALL
SELECT 'meetup_followups'  AS tbl, COUNT(*) FROM public.meetup_followups WHERE id LIKE 'qa-%' UNION ALL
SELECT 'neighbor_contacts' AS tbl, COUNT(*) FROM public.neighbor_contacts WHERE neighbor_id LIKE 'qa-%' UNION ALL
SELECT 'table_rsvps'     AS tbl, COUNT(*) FROM public.table_rsvps WHERE id LIKE 'qa-%';

-- All rows above should return 0 for a clean production DB.
