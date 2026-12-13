-- ============================================================================
-- 031_admin_query_indexes.sql
--
-- Adds indexes for the admin list endpoints, which filter by `status` and
-- order by `created_at DESC` (with `count: 'exact'`):
--   * src/admin/api/reports.ts   -> safety_reports
--   * src/admin/api/requests.ts  -> meetup_requests
--   * src/admin/api/rsvps.ts     -> blocked_neighbors
--
-- Regular CREATE INDEX is intentional: the tables are empty today, so the
-- locks are trivial, and CONCURRENTLY cannot run inside a transaction.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

CREATE INDEX IF NOT EXISTS idx_safety_reports_created_at
  ON public.safety_reports (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_safety_reports_status_created
  ON public.safety_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_safety_reports_user_created
  ON public.safety_reports (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_status_created
  ON public.meetup_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_recipient_status
  ON public.meetup_requests (recipient_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_blocked_neighbors_created_at
  ON public.blocked_neighbors (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_blocked_neighbors_person_id
  ON public.blocked_neighbors (person_id);

COMMIT;
