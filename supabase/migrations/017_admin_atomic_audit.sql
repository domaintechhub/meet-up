-- ============================================================================
-- Migration 017: atomic admin role changes, append-only audit, rate limits.
-- Run after 016 + supabase/admin.sql. Safe on empty + existing databases.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON public.admin_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_table_name ON public.admin_audit_log(table_name);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin_id ON public.admin_audit_log(admin_id);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$ SELECT EXISTS(SELECT 1 FROM public.admins WHERE user_id = auth.uid()); $$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Admins table: own-row read only; all mutations occur in SECURITY DEFINER RPCs
-- or trusted service/SQL administration, never authenticated table writes.
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='admins' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.admins', p.policyname);
  END LOOP;
END
$$;

CREATE POLICY "admins_select_own" ON public.admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE INSERT, UPDATE, DELETE ON public.admins FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admins TO authenticated;

-- Append-only audit log.
DROP POLICY IF EXISTS "admin_audit_log_insert" ON public.admin_audit_log;
DROP POLICY IF EXISTS "admin_audit_log_update" ON public.admin_audit_log;
DROP POLICY IF EXISTS "admin_audit_log_delete" ON public.admin_audit_log;
DROP POLICY IF EXISTS "admin_audit_log_select" ON public.admin_audit_log;
CREATE POLICY "admin_audit_log_select" ON public.admin_audit_log
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE INSERT, UPDATE, DELETE ON public.admin_audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_audit_log TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_audit_log_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_log is append-only.' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_audit_log_no_update ON public.admin_audit_log;
CREATE TRIGGER trg_admin_audit_log_no_update
  BEFORE UPDATE ON public.admin_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.admin_audit_log_append_only();

DROP TRIGGER IF EXISTS trg_admin_audit_log_no_delete ON public.admin_audit_log;
CREATE TRIGGER trg_admin_audit_log_no_delete
  BEFORE DELETE ON public.admin_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.admin_audit_log_append_only();

-- Atomic table-change audit for every mutation path using admin privileges.
CREATE OR REPLACE FUNCTION public.audit_admin_table_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payload JSONB;
  v_row_id TEXT;
  v_admin_id UUID;
BEGIN
  -- Atomic audit is for admin/service-role changes. Reporter-owned changes have
  -- their own safety/moderation workflows and are not admin mutations.
  IF NOT (auth.role() = 'service_role' OR public.is_admin()) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  v_payload := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_row_id := COALESCE(
    v_payload->>'id',
    v_payload->>'user_id',
    v_payload->>'neighbor_id',
    v_payload->>'table_id',
    v_payload->>'person_id',
    v_payload->>'request_id',
    'unknown'
  );
  v_admin_id := auth.uid();

  INSERT INTO public.admin_audit_log(admin_id, action, table_name, row_id, details)
  VALUES (
    v_admin_id,
    lower(TG_OP),
    TG_TABLE_NAME,
    v_row_id,
    jsonb_build_object(
      'old', CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) ELSE NULL END,
      'new', CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) ELSE NULL END
    )
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_admin_table_change() FROM PUBLIC, anon, authenticated;

-- Attach to application tables. Trigger output is atomic with each mutation;
-- migration-017 `writeAuditLog` callers must not also insert duplicate rows.
DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'neighbors',
    'neighbor_contacts',
    'open_tables',
    'table_rsvps',
    'meetup_requests',
    'favorites',
    'blocked_neighbors',
    'safety_reports',
    'admins',
    'places_cache',
    'saved_places',
    'place_reports',
    'meetup_followups',
    'conversations',
    'messages',
    'invites',
    'notifications',
    'follows'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename=table_name) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_admin_atomic_audit ON public.%I', table_name);
      EXECUTE format(
        'CREATE TRIGGER trg_admin_atomic_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_admin_table_change()',
        table_name
      );
    END IF;
  END LOOP;
END
$$;

-- Atomic role changes.
CREATE OR REPLACE FUNCTION public.admin_grant_role(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
BEGIN
  IF v_caller IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE='42501';
  END IF;
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Invalid target user.' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Target user not found.' USING ERRCODE='P0002';
  END IF;

  INSERT INTO public.admins(user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_revoke_role(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_admin_count INTEGER;
BEGIN
  IF v_caller IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE='42501';
  END IF;
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Invalid target user.' USING ERRCODE='22023'; END IF;
  IF p_user_id = v_caller THEN RAISE EXCEPTION 'You cannot revoke your own admin role.' USING ERRCODE='42501'; END IF;

  SELECT count(*)::INTEGER INTO v_admin_count FROM public.admins;
  IF v_admin_count <= 1 THEN RAISE EXCEPTION 'Cannot remove the last remaining admin.' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id) THEN
    RETURN;
  END IF;

  DELETE FROM public.admins WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_grant_role(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_revoke_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_grant_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revoke_role(uuid) TO authenticated;

-- Because `audit_admin_table_change` logs admins INSERT/DELETE, atomic
-- `admin_grant_role` and `admin_revoke_role` need no separate client audit insert.

-- Admin action rate limits (fixed-window; called by trusted Edge Functions).
CREATE TABLE IF NOT EXISTS public.admin_action_rate_limits (
  admin_id UUID NOT NULL,
  action TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (admin_id, action)
);

ALTER TABLE public.admin_action_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_action_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_admin_action(
  p_admin_id UUID,
  p_action TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER DEFAULT 3600
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.admin_action_rate_limits%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF p_admin_id IS NULL OR p_action IS NULL OR char_length(p_action) > 80 OR p_limit < 1 THEN
    RETURN FALSE;
  END IF;

  SELECT * INTO v_row FROM public.admin_action_rate_limits
  WHERE admin_id = p_admin_id AND action = p_action
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.admin_action_rate_limits(admin_id, action, window_start, request_count)
    VALUES (p_admin_id, p_action, v_now, 1);
    RETURN TRUE;
  END IF;

  IF v_row.window_start + make_interval(secs => p_window_seconds) <= v_now THEN
    UPDATE public.admin_action_rate_limits
    SET window_start=v_now, request_count=1
    WHERE admin_id=p_admin_id AND action=p_action;
    RETURN TRUE;
  END IF;

  IF v_row.request_count >= p_limit THEN RETURN FALSE; END IF;

  UPDATE public.admin_action_rate_limits
  SET request_count = request_count + 1
  WHERE admin_id=p_admin_id AND action=p_action;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_admin_action(uuid,text,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_admin_action(uuid,text,integer,integer) TO service_role;
