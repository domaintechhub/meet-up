-- ============================================================================
-- ThirdPlace Kenya: Admin RBAC, RLS Policies, RPCs, Storage & Audit Log
-- Run this idempotent script in Supabase Dashboard -> SQL Editor AFTER schema.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Admins table (strictly protected; only admins can read via RLS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. Security-definer helper: public.is_admin()
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Admins RLS policies (migration 017): own-row read only; no client writes.
DROP POLICY IF EXISTS "admins_select_admin_only" ON public.admins;
DROP POLICY IF EXISTS "admins_insert_admin_only" ON public.admins;
DROP POLICY IF EXISTS "admins_delete_admin_not_self" ON public.admins;
DROP POLICY IF EXISTS "admins_select_own" ON public.admins;
CREATE POLICY "admins_select_own" ON public.admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE INSERT, UPDATE, DELETE ON public.admins FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admins TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Additional Admin RLS policies on all 7 application tables
--    (Existing user-scoped policies in schema.sql remain intact)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "neighbors_admin_all" ON public.neighbors;
CREATE POLICY "neighbors_admin_all" ON public.neighbors
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "neighbor_contacts_admin_all" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_admin_all" ON public.neighbor_contacts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "open_tables_admin_all" ON public.open_tables;
CREATE POLICY "open_tables_admin_all" ON public.open_tables
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "table_rsvps_admin_all" ON public.table_rsvps;
CREATE POLICY "table_rsvps_admin_all" ON public.table_rsvps
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "meetup_requests_admin_all" ON public.meetup_requests;
CREATE POLICY "meetup_requests_admin_all" ON public.meetup_requests
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "favorites_admin_all" ON public.favorites;
CREATE POLICY "favorites_admin_all" ON public.favorites
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "blocked_neighbors_admin_all" ON public.blocked_neighbors;
CREATE POLICY "blocked_neighbors_admin_all" ON public.blocked_neighbors
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "safety_reports_admin_all" ON public.safety_reports;
CREATE POLICY "safety_reports_admin_all" ON public.safety_reports
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. Storage policies for `avatars` bucket (admin full access across folders)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "avatars_admin_select" ON storage.objects;
CREATE POLICY "avatars_admin_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND public.is_admin());

DROP POLICY IF EXISTS "avatars_admin_insert" ON storage.objects;
CREATE POLICY "avatars_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND public.is_admin());

DROP POLICY IF EXISTS "avatars_admin_update" ON storage.objects;
CREATE POLICY "avatars_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND public.is_admin())
  WITH CHECK (bucket_id = 'avatars' AND public.is_admin());

DROP POLICY IF EXISTS "avatars_admin_delete" ON storage.objects;
CREATE POLICY "avatars_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. Admin RPCs (SECURITY DEFINER; raises 42501 unless public.is_admin())
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  id UUID,
  email TEXT,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  banned_until TIMESTAMPTZ,
  is_admin BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::TEXT,
    u.created_at,
    u.last_sign_in_at,
    u.banned_until,
    EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = u.id) AS is_admin
  FROM auth.users u
  ORDER BY u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_dashboard_stats()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
DECLARE
  result JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'neighbors_total', (SELECT COUNT(*) FROM public.neighbors),
    'neighbors_active', (SELECT COUNT(*) FROM public.neighbors WHERE status = 'active'),
    'neighbors_paused', (SELECT COUNT(*) FROM public.neighbors WHERE status = 'paused'),
    'open_tables_total', (SELECT COUNT(*) FROM public.open_tables),
    'open_tables_open', (SELECT COUNT(*) FROM public.open_tables WHERE status = 'open'),
    'open_tables_full', (SELECT COUNT(*) FROM public.open_tables WHERE status = 'full'),
    'open_tables_cancelled', (SELECT COUNT(*) FROM public.open_tables WHERE status = 'cancelled'),
    'meetup_requests_total', (SELECT COUNT(*) FROM public.meetup_requests),
    'meetup_requests_pending', (SELECT COUNT(*) FROM public.meetup_requests WHERE status = 'pending'),
    'table_rsvps_total', (SELECT COUNT(*) FROM public.table_rsvps),
    'favorites_total', (SELECT COUNT(*) FROM public.favorites),
    'blocked_neighbors_total', (SELECT COUNT(*) FROM public.blocked_neighbors),
    'safety_reports_total', (SELECT COUNT(*) FROM public.safety_reports),
    'safety_reports_unresolved', (SELECT COUNT(*) FROM public.safety_reports WHERE status IN ('submitted', 'reviewed')),
    'users_total', (SELECT COUNT(*) FROM auth.users),
    'signups_this_week', (SELECT COUNT(*) FROM auth.users WHERE created_at >= NOW() - INTERVAL '7 days')
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_dashboard_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_stats() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_signups_last_30_days()
RETURNS TABLE (
  signup_date DATE,
  signup_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH days AS (
    SELECT generate_series(
      (CURRENT_DATE - INTERVAL '29 days')::DATE,
      CURRENT_DATE,
      INTERVAL '1 day'
    )::DATE AS day
  ),
  counts AS (
    SELECT
      DATE(u.created_at) AS day,
      COUNT(*)::INTEGER AS total
    FROM auth.users u
    WHERE u.created_at >= (CURRENT_DATE - INTERVAL '29 days')::TIMESTAMPTZ
    GROUP BY DATE(u.created_at)
  )
  SELECT
    d.day AS signup_date,
    COALESCE(c.total, 0)::INTEGER AS signup_count
  FROM days d
  LEFT JOIN counts c ON c.day = d.day
  ORDER BY d.day ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_signups_last_30_days() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_signups_last_30_days() TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Admin Audit Log (append-only for admins)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON public.admin_audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_table_name ON public.admin_audit_log (table_name);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin_id ON public.admin_audit_log (admin_id);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_audit_log_select" ON public.admin_audit_log;
CREATE POLICY "admin_audit_log_select" ON public.admin_audit_log
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "admin_audit_log_insert" ON public.admin_audit_log;
DROP POLICY IF EXISTS "admin_audit_log_update" ON public.admin_audit_log;
DROP POLICY IF EXISTS "admin_audit_log_delete" ON public.admin_audit_log;
REVOKE INSERT, UPDATE, DELETE ON public.admin_audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_audit_log TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Realtime publication for live safety reports and meetup requests
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'safety_reports'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.safety_reports;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'meetup_requests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.meetup_requests;
    END IF;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 8. Make yourself the first admin (replace MY_EMAIL with your account email)
-- ----------------------------------------------------------------------------
-- insert into public.admins (user_id) select id from auth.users where email = 'MY_EMAIL';
