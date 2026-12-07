-- ============================================================================
-- Migration 014: Safety reports, advisor hardening, server-controlled fields
-- New migration; does not alter migrations 001/002. Safe for existing + fresh.
-- Run after pending 003, 007-013. `admin.sql` may run before this migration.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- J1/J8 bootstrap: minimal admin primitives if admin.sql has not run yet.
-- `supabase/admin.sql` uses CREATE OR REPLACE and adds the remaining admin RPCs.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins a
    WHERE a.user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE TABLE IF NOT EXISTS public.migration_issues (
  id BIGSERIAL PRIMARY KEY,
  table_name TEXT NOT NULL,
  row_id TEXT,
  issue TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.migration_issues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "migration_issues_admin_select" ON public.migration_issues;
CREATE POLICY "migration_issues_admin_select" ON public.migration_issues
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- J2. Safety reports: strict, separated policies; immutable reporter rows.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  p RECORD;
BEGIN
  FOR p IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'safety_reports'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.safety_reports', p.policyname);
  END LOOP;
END
$$;

CREATE POLICY "safety_reports_own_select" ON public.safety_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "safety_reports_own_insert" ON public.safety_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'submitted'
    AND person_id NOT LIKE 'seed-%'
  );

CREATE POLICY "safety_reports_admin_all" ON public.safety_reports
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.enforce_safety_report_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Only admins can change a submitted safety report.' USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_safety_report_immutable() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_safety_reports_immutable ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_immutable
  BEFORE UPDATE ON public.safety_reports
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safety_report_immutable();

-- A separate append-only trigger protects deletes only for reporters. Admins
-- retain policy-level delete; no reporter DELETE policy exists. Reporter edits
-- are rejected above. (DELETE by admins is allowed by `safety_reports_admin_all`.)

-- Validate that a reported neighbor exists in the real directory. Keep invalid
-- legacy rows readable; this trigger applies to new inserts only.
CREATE OR REPLACE FUNCTION public.enforce_safety_report_insert_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_person_name TEXT;
BEGIN
  IF NEW.person_id LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Reports require a real directory row, not seed content.' USING ERRCODE = '42501';
  END IF;

  SELECT n.name INTO v_person_name
  FROM public.neighbors n
  WHERE n.id = NEW.person_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reported neighbor does not exist.' USING ERRCODE = '23503';
  END IF;

  NEW.person_name := COALESCE(v_person_name, NEW.person_name);
  NEW.status := 'submitted';
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_safety_report_insert_integrity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_safety_reports_insert_integrity ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_insert_integrity
  BEFORE INSERT ON public.safety_reports
  FOR EACH ROW EXECUTE FUNCTION public.enforce_safety_report_insert_integrity();

ALTER TABLE public.safety_reports
  DROP CONSTRAINT IF EXISTS chk_safety_reports_person_name_len;
ALTER TABLE public.safety_reports
  ADD CONSTRAINT chk_safety_reports_person_name_len
  CHECK (char_length(btrim(person_name)) BETWEEN 1 AND 120) NOT VALID;

-- ----------------------------------------------------------------------------
-- J4. Server-controlled insert timestamps across public tables.
-- Service-role imports may preserve explicit timestamps. Clients cannot.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.force_server_created_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    NEW.created_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.force_server_created_at() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.force_server_updated_at_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    NEW.updated_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.force_server_updated_at_on_insert() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT c.table_name
    FROM information_schema.columns c
    JOIN pg_tables t
      ON t.schemaname = 'public' AND t.tablename = c.table_name
    WHERE c.table_schema = 'public'
      AND c.column_name = 'created_at'
      AND c.data_type = 'timestamp with time zone'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_server_created_at ON public.%I', r.table_name);
    EXECUTE format(
      'CREATE TRIGGER trg_server_created_at BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.force_server_created_at()',
      r.table_name
    );
  END LOOP;

  FOR r IN
    SELECT DISTINCT c.table_name
    FROM information_schema.columns c
    JOIN pg_tables t
      ON t.schemaname = 'public' AND t.tablename = c.table_name
    WHERE c.table_schema = 'public'
      AND c.column_name = 'updated_at'
      AND c.data_type = 'timestamp with time zone'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_server_updated_at_insert ON public.%I', r.table_name);
    EXECUTE format(
      'CREATE TRIGGER trg_server_updated_at_insert BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.force_server_updated_at_on_insert()',
      r.table_name
    );
  END LOOP;
END
$$;

-- ----------------------------------------------------------------------------
-- J4. Meetup request insertion integrity.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.thirdplace_format_relative_slot(
  p_iso TEXT,
  p_fallback TEXT DEFAULT 'Flexible'
)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_slot_at TIMESTAMPTZ;
  v_local TIMESTAMP;
  v_now_local TIMESTAMP;
  v_time TEXT;
BEGIN
  IF p_iso IS NULL OR btrim(p_iso) = '' THEN
    RETURN p_fallback;
  END IF;

  BEGIN
    v_slot_at := p_iso::TIMESTAMPTZ;
  EXCEPTION WHEN OTHERS THEN
    RETURN p_fallback;
  END;

  v_local := v_slot_at AT TIME ZONE 'Africa/Nairobi';
  v_now_local := NOW() AT TIME ZONE 'Africa/Nairobi';
  v_time := to_char(v_local, 'FMHH12:MI AM');

  IF v_local::DATE = v_now_local::DATE THEN
    RETURN 'Today, ' || v_time;
  ELSIF v_local::DATE = (v_now_local::DATE + 1) THEN
    RETURN 'Tomorrow, ' || v_time;
  END IF;

  RETURN to_char(v_local, 'FMDy') || ', ' || v_time;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_meetup_request_insert_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_neighbor public.neighbors%ROWTYPE;
  v_slot_at TIMESTAMPTZ;
BEGIN
  IF NEW.person_id LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Requests require a real directory row, not seed content.' USING ERRCODE = '42501';
  END IF;

  SELECT n.* INTO v_neighbor
  FROM public.neighbors n
  WHERE n.id = NEW.person_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target neighbor does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_neighbor.status <> 'active' THEN
    RAISE EXCEPTION 'Target neighbor is not active.' USING ERRCODE = '42501';
  END IF;

  IF v_neighbor.user_id = NEW.user_id THEN
    RAISE EXCEPTION 'You cannot send a meetup request to your own card.' USING ERRCODE = '42501';
  END IF;

  IF NEW.recipient_user_id IS DISTINCT FROM v_neighbor.user_id THEN
    RAISE EXCEPTION 'Recipient does not match target neighbor.' USING ERRCODE = '42501';
  END IF;

  IF NEW.user_id = v_neighbor.user_id THEN
    RAISE EXCEPTION 'You cannot send a meetup request to your own card.' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.blocked_neighbors b
    WHERE b.user_id = NEW.user_id
      AND b.person_id = NEW.person_id
  ) THEN
    RAISE EXCEPTION 'Target neighbor is blocked.' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.blocked_neighbors b
    JOIN public.neighbors sender_card ON sender_card.id = b.person_id
    WHERE b.user_id = NEW.recipient_user_id
      AND sender_card.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Recipient has blocked sender.' USING ERRCODE = '42501';
  END IF;

  NEW.person_name := v_neighbor.name;
  NEW.person_avatar_url := v_neighbor.avatar_url;
  NEW.neighborhood := v_neighbor.neighborhood;

  BEGIN
    v_slot_at := NEW.slot_iso::TIMESTAMPTZ;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'slot_iso must be a valid timestamp.' USING ERRCODE = '22007';
  END;

  IF v_slot_at <= NOW() THEN
    RAISE EXCEPTION 'slot_iso must be in the future.' USING ERRCODE = '42501';
  END IF;

  IF v_slot_at > NOW() + INTERVAL '90 days' THEN
    RAISE EXCEPTION 'slot_iso cannot be more than 90 days ahead.' USING ERRCODE = '42501';
  END IF;

  NEW.slot_iso := v_slot_at::TEXT;
  NEW.slot_label := public.thirdplace_format_relative_slot(v_slot_at::TEXT);
  NEW.status := 'pending';

  IF char_length(btrim(COALESCE(NEW.spot, ''))) < 2 OR char_length(btrim(NEW.spot)) > 120 THEN
    RAISE EXCEPTION 'spot must contain between 2 and 120 characters.' USING ERRCODE = '23514';
  END IF;

  IF char_length(btrim(COALESCE(NEW.note, ''))) < 5 OR char_length(btrim(NEW.note)) > 500 THEN
    RAISE EXCEPTION 'note must contain between 5 and 500 characters.' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_meetup_request_insert_integrity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_meetup_requests_insert_integrity ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_insert_integrity
  BEFORE INSERT ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_meetup_request_insert_integrity();

-- Conditional foreign keys for legacy databases. Invalid legacy rows are logged,
-- not silently deleted. New inserts are additionally checked by the trigger.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'meetup_requests_person_id_fkey'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.meetup_requests mr
      WHERE NOT EXISTS (SELECT 1 FROM public.neighbors n WHERE n.id = mr.person_id)
    ) THEN
      ALTER TABLE public.meetup_requests
        ADD CONSTRAINT meetup_requests_person_id_fkey
        FOREIGN KEY (person_id) REFERENCES public.neighbors(id) ON DELETE CASCADE;
    ELSE
      INSERT INTO public.migration_issues (table_name, row_id, issue, details)
      SELECT 'meetup_requests', mr.id, 'orphaned person_id; foreign key not added',
             jsonb_build_object('person_id', mr.person_id)
      FROM public.meetup_requests mr
      WHERE NOT EXISTS (SELECT 1 FROM public.neighbors n WHERE n.id = mr.person_id);
    END IF;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'table_rsvps_table_id_fkey'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.table_rsvps r
      WHERE NOT EXISTS (SELECT 1 FROM public.open_tables t WHERE t.id = r.table_id)
    ) THEN
      ALTER TABLE public.table_rsvps
        ADD CONSTRAINT table_rsvps_table_id_fkey
        FOREIGN KEY (table_id) REFERENCES public.open_tables(id) ON DELETE CASCADE;
    ELSE
      INSERT INTO public.migration_issues (table_name, row_id, issue, details)
      SELECT 'table_rsvps', r.id, 'orphaned table_id; foreign key not added',
             jsonb_build_object('table_id', r.table_id)
      FROM public.table_rsvps r
      WHERE NOT EXISTS (SELECT 1 FROM public.open_tables t WHERE t.id = r.table_id);
    END IF;
  END IF;
END
$$;

-- Validation triggers for ids and references that cannot always receive an FK
-- safely on legacy data. They still reject all new bad writes.
CREATE OR REPLACE FUNCTION public.enforce_favorite_target()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.target_id LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Favorites require real database rows, not seed content.' USING ERRCODE = '42501';
  END IF;

  IF NEW.target_type = 'person' THEN
    IF NOT EXISTS (SELECT 1 FROM public.neighbors n WHERE n.id = NEW.target_id) THEN
      RAISE EXCEPTION 'Favorite neighbor does not exist.' USING ERRCODE = '23503';
    END IF;
  ELSIF NEW.target_type = 'table' THEN
    IF NOT EXISTS (SELECT 1 FROM public.open_tables t WHERE t.id = NEW.target_id) THEN
      RAISE EXCEPTION 'Favorite table does not exist.' USING ERRCODE = '23503';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_favorite_target() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_favorites_target_validation ON public.favorites;
CREATE TRIGGER trg_favorites_target_validation
  BEFORE INSERT OR UPDATE ON public.favorites
  FOR EACH ROW EXECUTE FUNCTION public.enforce_favorite_target();

CREATE OR REPLACE FUNCTION public.enforce_blocked_neighbor_target()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.person_id LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Blocks require real database rows, not seed content.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.neighbors n WHERE n.id = NEW.person_id) THEN
    RAISE EXCEPTION 'Blocked neighbor does not exist.' USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_blocked_neighbor_target() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_blocked_neighbors_target_validation ON public.blocked_neighbors;
CREATE TRIGGER trg_blocked_neighbors_target_validation
  BEFORE INSERT OR UPDATE ON public.blocked_neighbors
  FOR EACH ROW EXECUTE FUNCTION public.enforce_blocked_neighbor_target();

-- Reject `seed-` ids at the database boundary.
CREATE OR REPLACE FUNCTION public.reject_seed_id_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id::TEXT LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Seed ids are read-only and cannot be written.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_neighbors_reject_seed_id ON public.neighbors;
CREATE TRIGGER trg_neighbors_reject_seed_id
  BEFORE INSERT ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.reject_seed_id_on_insert();

DROP TRIGGER IF EXISTS trg_open_tables_reject_seed_id ON public.open_tables;
CREATE TRIGGER trg_open_tables_reject_seed_id
  BEFORE INSERT ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.reject_seed_id_on_insert();

DROP TRIGGER IF EXISTS trg_table_rsvps_reject_seed_id ON public.table_rsvps;
-- `table_rsvps` has no `id` payload conflict; `table_id`, not `id`, must not be
-- a seed id. Separate trigger body follows.
CREATE OR REPLACE FUNCTION public.reject_seed_table_id_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.table_id LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Seed table ids are read-only and cannot be written.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_table_rsvps_reject_seed_id
  BEFORE INSERT ON public.table_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.reject_seed_table_id_on_insert();

-- Free-text hardening not already in migration 003 (NOT VALID protects legacy).
ALTER TABLE public.open_tables
  DROP CONSTRAINT IF EXISTS chk_open_tables_city_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_area_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_address_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_location_and_time_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_schedule_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_host_name_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_why_visit_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_best_time_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_entry_info_len;

ALTER TABLE public.open_tables
  ADD CONSTRAINT chk_open_tables_city_len CHECK (char_length(btrim(city)) BETWEEN 1 AND 120) NOT VALID,
  ADD CONSTRAINT chk_open_tables_area_len CHECK (char_length(btrim(area)) BETWEEN 1 AND 120) NOT VALID,
  ADD CONSTRAINT chk_open_tables_address_len CHECK (char_length(btrim(address)) BETWEEN 1 AND 240) NOT VALID,
  ADD CONSTRAINT chk_open_tables_location_and_time_len CHECK (char_length(location_and_time) <= 500) NOT VALID,
  ADD CONSTRAINT chk_open_tables_schedule_len CHECK (char_length(btrim(schedule)) BETWEEN 1 AND 240) NOT VALID,
  ADD CONSTRAINT chk_open_tables_host_name_len CHECK (char_length(btrim(host_name)) BETWEEN 1 AND 120) NOT VALID,
  ADD CONSTRAINT chk_open_tables_why_visit_len CHECK (char_length(why_visit) <= 1000) NOT VALID,
  ADD CONSTRAINT chk_open_tables_best_time_len CHECK (char_length(best_time) <= 240) NOT VALID,
  ADD CONSTRAINT chk_open_tables_entry_info_len CHECK (char_length(entry_info) <= 500) NOT VALID;

-- ----------------------------------------------------------------------------
-- J3. Supabase Security Advisor: fixed search paths + least-privilege grants.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.set_updated_at() SET search_path = public;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- Apply a fixed search path to every SECURITY DEFINER function in public.
-- Specific app RPCs retain their explicit grants; no anonymous grants remain.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure::TEXT AS func
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', r.func);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', r.func);
  END LOOP;
END
$$;

REVOKE ALL ON FUNCTION public.enforce_meetup_request_transition() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_safety_report_immutable() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='enforce_verified_and_rate_limit'
  ) THEN
    REVOKE ALL ON FUNCTION public.enforce_verified_and_rate_limit() FROM PUBLIC, anon, authenticated;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='rls_auto_enable'
  ) THEN
    REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;

-- Re-grant only functions the application genuinely calls as authenticated.
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

DO $$
DECLARE
  fn TEXT;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.is_email_verified()',
    'public.admin_list_users()',
    'public.admin_dashboard_stats()',
    'public.admin_signups_last_30_days()',
    'public.admin_retention_metrics()',
    'public.delete_own_neighbor_card(text)',
    'public.accept_waitlist_hold(text)',
    'public.flag_review(text,text)',
    'public.get_connector_user_ids()',
    'public.lookup_invite(text)',
    'public.redeem_invite(text)',
    'public.mark_conversation_read(text)',
    'public.flag_message(text,text)'
  ]
  LOOP
    BEGIN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
    EXCEPTION WHEN undefined_function THEN
      NULL;
    END;
  END LOOP;
END
$$;

-- Re-run `supabase/admin.sql`, which grants its exact functions without relying
-- on names. Apply `supabase/admin.sql` after this migration on a fresh database.

-- Public avatar URLs work without permission to list objects. Public SELECT on
-- storage.objects is removed; folder-scoped write policies remain.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'avatars_public_read'
  ) THEN
    DROP POLICY avatars_public_read ON storage.objects;
  END IF;
END
$$;
