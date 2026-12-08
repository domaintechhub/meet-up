-- scripts/cleanup-qa-data.sql
-- List and delete all QA test rows from production DB.
-- Run via: psql "SUPABASE_DB_URL" -f scripts/cleanup-qa-data.sql
-- This script is NOT auto-run; output for manual review and run.

-- -------------------------------------------------------
-- STEP 1: List every QA row to be deleted (read-only)
-- -------------------------------------------------------
-- neighbors: QA test profiles
SELECT 'neighbors' AS tbl, id, user_id, neighborhood FROM public.neighbors WHERE id LIKE 'qa-%';

-- open_tables: QA-hosted tables
SELECT 'open_tables' AS tbl, id, user_id, title FROM public.open_tables WHERE id LIKE 'qa-%';

-- invites: QA-created invites (may reference QA users/tables)
SELECT 'invites' AS tbl, id, creator_user_id FROM public.invites WHERE id LIKE 'qa-%';

-- meetup_requests: QA meetup requests (person_id may reference QA neighbors)
SELECT 'meetup_requests' AS tbl, id, person_id, recipient_user_id FROM public.meetup_requests WHERE id LIKE 'qa-%';

-- favorites: QA favorited items (FK to neighbors/open_tables)
SELECT 'favorites' AS tbl, id::text, user_id FROM public.favorites WHERE id::text LIKE 'qa-%';

-- -------------------------------------------------------
-- STEP 2: Delete children before parents (single transaction)
-- -------------------------------------------------------
BEGIN;

-- Delete favorites referencing QA rows first (they FK to neighbors/open_tables)
DELETE FROM public.favorites WHERE id::text LIKE 'qa-%';

-- Delete meetup_requests referencing QA neighbors/requests
DELETE FROM public.meetup_requests WHERE id LIKE 'qa-%';

-- Delete QA invites
DELETE FROM public.invites WHERE id LIKE 'qa-%';

-- Delete QA open tables (these may be referenced by RSVPs/requests)
DELETE FROM public.open_tables WHERE id LIKE 'qa-%';

-- Delete QA neighbor cards (last, as many other tables FK to them)
DELETE FROM public.neighbors WHERE id LIKE 'qa-%';

COMMIT;

-- -------------------------------------------------------
-- STEP 3: Verification SELECTs — confirm 0 QA rows remain
-- -------------------------------------------------------
SELECT 'neighbors' AS tbl, COUNT(*) AS qa_row_count FROM public.neighbors WHERE id LIKE 'qa-%' UNION ALL
SELECT 'open_tables', COUNT(*) FROM public.open_tables WHERE id LIKE 'qa-%' UNION ALL
SELECT 'invites', COUNT(*) FROM public.invites WHERE id LIKE 'qa-%' UNION ALL
SELECT 'meetup_requests', COUNT(*) FROM public.meetup_requests WHERE id LIKE 'qa-%' UNION ALL
SELECT 'favorites', COUNT(*) FROM public.favorites WHERE id::text LIKE 'qa-%';

-- All rows above should return 0 for a clean production DB.
