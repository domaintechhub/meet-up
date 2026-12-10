-- supabase/manual/001_remove_qa_data.sql
-- MANUAL SCRIPT — DO NOT RUN AUTOMATICALLY.
-- Purpose: remove QA/test rows that were accidentally created in production.
-- Target rows (ids starting with 'qa-' / 'seed-' / 'test-' ONLY — no broader patterns):
--   neighbors:    qa-neighbor-guest, qa-neighbor-host, seed-* test-*
--   open_tables:  qa-table-1
--   any child rows referencing them
--
-- BEFORE RUNNING:
--   1. Take a full backup (pg_dump) and store it encrypted off-site.
--   2. Run this script in STAGING first and verify counts are 0.
--   3. Review the PREVIEW output carefully. If anything looks like real user data, STOP.
--   4. Run in a maintenance window.
--
-- ROLLBACK: if the DELETE section counts look wrong, run: ROLLBACK;
--   (the DELETE section is wrapped in begin;...commit; so ROLLBACK is valid before commit.)

-- ============================================================
-- PREVIEW (read-only) — review before deleting
-- ============================================================
SELECT 'PREVIEW: neighbors' AS section, id::text, user_id::text, name, neighborhood
FROM public.neighbors WHERE id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: open_tables' AS section, id::text, user_id::text, title, place_name
FROM public.open_tables WHERE id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: meetup_requests' AS section, id::text, user_id::text, person_id::text, recipient_user_id::text, status
FROM public.meetup_requests WHERE id ~ '^(qa-|seed-|test-)' OR person_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: table_rsvps' AS section, id::text, user_id::text, table_id::text, kind
FROM public.table_rsvps WHERE id::text ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: invites' AS section, id::text, creator_user_id::text, table_id::text, code
FROM public.invites WHERE id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: invite_redemptions' AS section, id::text, invite_id::text, invited_user_id::text
FROM public.invite_redemptions WHERE invite_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: meetup_followups' AS section, id::text, user_id::text, neighbor_id::text, table_id::text
FROM public.meetup_followups WHERE neighbor_id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)' OR id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: neighbor_contacts' AS section, neighbor_id::text, neighbor_id::text AS target_neighbor_id, user_id::text
FROM public.neighbor_contacts WHERE neighbor_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: favorites' AS section, id::text, user_id::text, target_type::text, target_id::text
FROM public.favorites WHERE id::text ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: reviews' AS section, id::text, author_user_id::text, target_type::text, target_id::text
FROM public.reviews WHERE id ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)';

SELECT 'PREVIEW: notifications' AS section, id::text, user_id::text, kind, title
FROM public.notifications
WHERE (metadata->>'neighbor_id') ~ '^(qa-|seed-|test-)'
   OR (metadata->>'table_id') ~ '^(qa-|seed-|test-)'
   OR (metadata->>'request_id') ~ '^(qa-|seed-|test-)';

-- Owning/auth users for QA rows (DO NOT DELETE automatically — review emails, then remove via Supabase Auth dashboard if they are test-only)
SELECT 'PREVIEW: auth.users (QA owners) — DO NOT DELETE VIA SQL' AS section,
  id::text, email, created_at::text, email_confirmed_at::text
FROM auth.users
WHERE id IN (
  SELECT user_id FROM public.neighbors WHERE id ~ '^(qa-|seed-|test-)'
  UNION
  SELECT user_id FROM public.open_tables WHERE id ~ '^(qa-|seed-|test-)'
);

-- ============================================================
-- DELETE (transactional) — run only after reviewing PREVIEW
-- ============================================================
BEGIN;

-- Delete dependent rows first (guarded by table existence)
DO $$
BEGIN
  IF to_regclass('public.invite_redemptions') IS NOT NULL THEN
    DELETE FROM public.invite_redemptions WHERE invite_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.invites') IS NOT NULL THEN
    DELETE FROM public.invites WHERE id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.meetup_followups') IS NOT NULL THEN
    DELETE FROM public.meetup_followups WHERE id ~ '^(qa-|seed-|test-)' OR neighbor_id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.neighbor_contacts') IS NOT NULL THEN
    DELETE FROM public.neighbor_contacts WHERE neighbor_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.table_rsvps') IS NOT NULL THEN
    DELETE FROM public.table_rsvps WHERE id::text ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.meetup_requests') IS NOT NULL THEN
    DELETE FROM public.meetup_requests WHERE id ~ '^(qa-|seed-|test-)' OR person_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.favorites') IS NOT NULL THEN
    DELETE FROM public.favorites WHERE id::text ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.reviews') IS NOT NULL THEN
    DELETE FROM public.reviews WHERE id ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.notifications') IS NOT NULL THEN
    DELETE FROM public.notifications
    WHERE (metadata->>'neighbor_id') ~ '^(qa-|seed-|test-)'
       OR (metadata->>'table_id') ~ '^(qa-|seed-|test-)'
       OR (metadata->>'request_id') ~ '^(qa-|seed-|test-)';
  END IF;
  -- Parents last
  IF to_regclass('public.open_tables') IS NOT NULL THEN
    DELETE FROM public.open_tables WHERE id ~ '^(qa-|seed-|test-)';
  END IF;
  IF to_regclass('public.neighbors') IS NOT NULL THEN
    DELETE FROM public.neighbors WHERE id ~ '^(qa-|seed-|test-)';
  END IF;
END $$;

-- Final count check (must all be 0 before COMMIT)
SELECT 'POST-DELETE CHECK: neighbors' AS section, COUNT(*) AS remaining FROM public.neighbors WHERE id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: open_tables', COUNT(*) FROM public.open_tables WHERE id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: meetup_requests', COUNT(*) FROM public.meetup_requests WHERE id ~ '^(qa-|seed-|test-)' OR person_id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: table_rsvps', COUNT(*) FROM public.table_rsvps WHERE id::text ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: invites', COUNT(*) FROM public.invites WHERE id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: invite_redemptions', COUNT(*) FROM public.invite_redemptions WHERE invite_id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: meetup_followups', COUNT(*) FROM public.meetup_followups WHERE neighbor_id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)' OR id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: neighbor_contacts', COUNT(*) FROM public.neighbor_contacts WHERE neighbor_id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: favorites', COUNT(*) FROM public.favorites WHERE id::text ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)'
UNION ALL SELECT 'POST-DELETE CHECK: reviews', COUNT(*) FROM public.reviews WHERE id ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)';

-- If any count above is not 0, or anything unexpected was deleted, run:
--   ROLLBACK;
-- Otherwise:
COMMIT;

-- After COMMIT: remove QA auth users from Supabase Dashboard > Authentication > Users
-- (only after confirming the emails listed in PREVIEW are test-only accounts).
