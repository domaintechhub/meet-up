-- ============================================================================
-- 026_backend_launch_hardening.sql
--
-- Aligns RLS, table privileges and indexes with the real app schema.
--
-- Important differences from the generic audit checklist:
--   * public.neighbors has no `city`, `verified_at` or `last_active_at`.
--     "Verified" is enforced by public.enforce_verified_and_rate_limit() via
--     auth.users.email_confirmed_at, and visibility uses `status = 'active'`.
--   * public.open_tables uses `open | full | cancelled`, not `active`.
--   * Anonymous roles already lack INSERT/UPDATE/DELETE, but they still had
--     TRUNCATE/REFERENCES/TRIGGER. Those are revoked here.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Normalise RLS policies (public read, authenticated owner writes)
-- ----------------------------------------------------------------------------

ALTER TABLE public.neighbors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.open_tables ENABLE ROW LEVEL SECURITY;

-- Remove the older policy names so there is exactly one public-select policy
-- and one policy per write command.
DROP POLICY IF EXISTS "neighbors_select" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_insert_own" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_update_own" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_delete_own" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_public_select" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_owner_insert" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_owner_update" ON public.neighbors;
DROP POLICY IF EXISTS "neighbors_owner_delete" ON public.neighbors;

CREATE POLICY "neighbors_public_select" ON public.neighbors
  FOR SELECT TO anon, authenticated
  USING (status = 'active' OR auth.uid() = user_id);

CREATE POLICY "neighbors_owner_insert" ON public.neighbors
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "neighbors_owner_update" ON public.neighbors
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "neighbors_owner_delete" ON public.neighbors
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_select" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_insert_own" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_update_own" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_delete_own" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_public_select" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_owner_insert" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_owner_update" ON public.open_tables;
DROP POLICY IF EXISTS "open_tables_owner_delete" ON public.open_tables;

CREATE POLICY "open_tables_public_select" ON public.open_tables
  FOR SELECT TO anon, authenticated
  USING (status <> 'cancelled' OR auth.uid() = user_id);

CREATE POLICY "open_tables_owner_insert" ON public.open_tables
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "open_tables_owner_update" ON public.open_tables
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "open_tables_owner_delete" ON public.open_tables
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Admin policies are created by admin.sql / migration 014-017. Recreate them
-- defensively only when the helper exists, so this migration also works on a
-- fresh database that has not run admin.sql yet.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'is_admin'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "neighbors_admin_all" ON public.neighbors';
    EXECUTE 'CREATE POLICY "neighbors_admin_all" ON public.neighbors FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())';
    EXECUTE 'DROP POLICY IF EXISTS "open_tables_admin_all" ON public.open_tables';
    EXECUTE 'CREATE POLICY "open_tables_admin_all" ON public.open_tables FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())';
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. Least-privilege table grants
-- ----------------------------------------------------------------------------

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.neighbors FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.open_tables FROM anon;

REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.neighbors FROM authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.open_tables FROM authenticated;

GRANT SELECT ON TABLE public.neighbors TO anon;
GRANT SELECT ON TABLE public.open_tables TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.neighbors TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.open_tables TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Query indexes that match the actual columns used by the app
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_neighbors_neighborhood_status
  ON public.neighbors (neighborhood, status)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_neighbors_free_today
  ON public.neighbors (free_today)
  WHERE free_today = true AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_neighbors_search
  ON public.neighbors (neighborhood, free_today, status)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_open_tables_city_status
  ON public.open_tables (city, status)
  WHERE status <> 'cancelled';

CREATE INDEX IF NOT EXISTS idx_open_tables_area_status
  ON public.open_tables (area, status)
  WHERE status <> 'cancelled';

CREATE INDEX IF NOT EXISTS idx_open_tables_starts_at
  ON public.open_tables (starts_at)
  WHERE status <> 'cancelled' AND starts_at IS NOT NULL;

COMMIT;
