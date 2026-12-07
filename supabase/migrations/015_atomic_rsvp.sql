-- ============================================================================
-- Migration 015: atomic capacity-safe join / leave / waitlist + derived counts
-- Run after 014. Safe for existing data and fresh databases. No seed writes.
-- ============================================================================

-- Remove duplicate kind rows before enforcing one RSVP per user per table.
DELETE FROM public.table_rsvps r
WHERE r.kind = 'waitlist'
  AND EXISTS (
    SELECT 1
    FROM public.table_rsvps j
    WHERE j.table_id = r.table_id
      AND j.user_id = r.user_id
      AND j.kind = 'joined'
  );

-- Keep any oldest row if legacy data has duplicate `joined` or `waitlist`.
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY table_id, user_id ORDER BY created_at ASC, id ASC) AS rn
  FROM public.table_rsvps
)
DELETE FROM public.table_rsvps r
USING ranked x
WHERE r.id = x.id AND x.rn > 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'table_rsvps_table_id_user_id_kind_key'
      AND conrelid = 'public.table_rsvps'::regclass
  ) THEN
    ALTER TABLE public.table_rsvps DROP CONSTRAINT table_rsvps_table_id_user_id_kind_key;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'table_rsvps_table_id_user_id_key'
      AND conrelid = 'public.table_rsvps'::regclass
  ) THEN
    ALTER TABLE public.table_rsvps
      ADD CONSTRAINT table_rsvps_table_id_user_id_key UNIQUE (table_id, user_id);
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.sync_table_capacity(p_table_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_joined_count INTEGER;
  v_capacity INTEGER;
  v_status TEXT;
BEGIN
  SELECT count(*)::INTEGER INTO v_joined_count
  FROM public.table_rsvps
  WHERE table_id = p_table_id AND kind = 'joined';

  SELECT capacity, status INTO v_capacity, v_status
  FROM public.open_tables
  WHERE id = p_table_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.open_tables
  SET going_num = v_joined_count,
      going_count = v_joined_count::TEXT || ' going',
      status = CASE
        WHEN v_status = 'cancelled' THEN 'cancelled'
        WHEN COALESCE(v_capacity, 10) > 0 AND v_joined_count >= COALESCE(v_capacity, 10) THEN 'full'
        ELSE 'open'
      END
  WHERE id = p_table_id;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_table_capacity(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_sync_table_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table_id TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_table_id := OLD.table_id;
  ELSE
    v_table_id := NEW.table_id;
  END IF;

  PERFORM public.sync_table_capacity(v_table_id);
  IF TG_OP = 'UPDATE' AND OLD.table_id IS DISTINCT FROM NEW.table_id THEN
    PERFORM public.sync_table_capacity(OLD.table_id);
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_sync_table_capacity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_table_rsvps_sync_capacity ON public.table_rsvps;
CREATE TRIGGER trg_table_rsvps_sync_capacity
  AFTER INSERT OR UPDATE OR DELETE ON public.table_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_table_capacity();

-- Rebuild derived counts for legacy rows without changing cancelled tables.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM public.open_tables WHERE id NOT LIKE 'seed-%' LOOP
    PERFORM public.sync_table_capacity(r.id);
  END LOOP;
END
$$;

CREATE OR REPLACE FUNCTION public.table_rsvp_state(p_table_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_joined_count INTEGER;
  v_waitlist_count INTEGER;
  v_capacity INTEGER;
  v_is_joined BOOLEAN := FALSE;
  v_is_waitlisted BOOLEAN := FALSE;
BEGIN
  SELECT count(*)::INTEGER INTO v_joined_count
  FROM public.table_rsvps WHERE table_id = p_table_id AND kind = 'joined';

  SELECT count(*)::INTEGER INTO v_waitlist_count
  FROM public.table_rsvps WHERE table_id = p_table_id AND kind = 'waitlist';

  SELECT COALESCE(capacity, 10) INTO v_capacity
  FROM public.open_tables WHERE id = p_table_id;

  IF v_uid IS NOT NULL THEN
    SELECT
      EXISTS (SELECT 1 FROM public.table_rsvps WHERE table_id = p_table_id AND user_id = v_uid AND kind = 'joined'),
      EXISTS (SELECT 1 FROM public.table_rsvps WHERE table_id = p_table_id AND user_id = v_uid AND kind = 'waitlist')
    INTO v_is_joined, v_is_waitlisted;
  END IF;

  RETURN jsonb_build_object(
    'table_id', p_table_id,
    'joined_count', COALESCE(v_joined_count, 0),
    'waitlist_count', COALESCE(v_waitlist_count, 0),
    'capacity', COALESCE(v_capacity, 10),
    'spots_left', GREATEST(0, COALESCE(v_capacity, 10) - COALESCE(v_joined_count, 0)),
    'is_joined', v_is_joined,
    'is_waitlisted', v_is_waitlisted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.table_rsvp_state(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.table_rsvp_state(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.join_table(table_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_table public.open_tables%ROWTYPE;
  v_existing_kind TEXT;
  v_joined_count INTEGER;
  v_capacity INTEGER;
  v_result TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF table_id LIKE 'seed-%' THEN
    RAISE EXCEPTION 'Seed tables cannot receive RSVPs.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_table
  FROM public.open_tables t
  WHERE t.id = join_table.table_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Open table not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_table.user_id = v_uid THEN
    RAISE EXCEPTION 'Hosts cannot RSVP to their own table.' USING ERRCODE = '42501';
  END IF;

  IF v_table.status = 'cancelled' THEN
    RAISE EXCEPTION 'This table has been cancelled.' USING ERRCODE = '42501';
  END IF;

  IF v_table.schedule_iso IS NOT NULL AND btrim(v_table.schedule_iso) <> '' THEN
    BEGIN
      IF v_table.schedule_iso::TIMESTAMPTZ <= NOW() THEN
        RAISE EXCEPTION 'This table is in the past.' USING ERRCODE = '42501';
      END IF;
    EXCEPTION WHEN invalid_datetime_format THEN
      -- Recurring / free-text legacy schedules are checked by migration 017.
      NULL;
    END;
  END IF;

  SELECT kind INTO v_existing_kind
  FROM public.table_rsvps r
  WHERE r.table_id = join_table.table_id AND r.user_id = v_uid;

  IF v_existing_kind = 'joined' THEN
    RETURN public.table_rsvp_state(join_table.table_id);
  END IF;

  SELECT count(*)::INTEGER INTO v_joined_count
  FROM public.table_rsvps r
  WHERE r.table_id = join_table.table_id AND r.kind = 'joined';

  v_capacity := COALESCE(v_table.capacity, 10);

  IF v_joined_count < v_capacity THEN
    DELETE FROM public.table_rsvps
    WHERE table_id = join_table.table_id AND user_id = v_uid;

    INSERT INTO public.table_rsvps (table_id, user_id, kind)
    VALUES (join_table.table_id, v_uid, 'joined');

    v_result := 'joined';
  ELSE
    DELETE FROM public.table_rsvps
    WHERE table_id = join_table.table_id AND user_id = v_uid;

    INSERT INTO public.table_rsvps (table_id, user_id, kind)
    VALUES (join_table.table_id, v_uid, 'waitlist');

    v_result := 'waitlisted';
  END IF;

  RETURN public.table_rsvp_state(join_table.table_id) || jsonb_build_object('result', v_result);
END;
$$;

REVOKE ALL ON FUNCTION public.join_table(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_table(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.join_waitlist(table_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_table public.open_tables%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_table
  FROM public.open_tables t
  WHERE t.id = join_waitlist.table_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Open table not found.' USING ERRCODE = 'P0002'; END IF;
  IF table_id LIKE 'seed-%' THEN RAISE EXCEPTION 'Seed tables cannot receive RSVPs.' USING ERRCODE = '42501'; END IF;
  IF v_table.user_id = v_uid THEN RAISE EXCEPTION 'Hosts cannot join their own waitlist.' USING ERRCODE = '42501'; END IF;
  IF v_table.status = 'cancelled' THEN RAISE EXCEPTION 'This table has been cancelled.' USING ERRCODE = '42501'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.table_rsvps r
    WHERE r.table_id = join_waitlist.table_id AND r.user_id = v_uid AND r.kind = 'joined'
  ) THEN
    RETURN public.table_rsvp_state(join_waitlist.table_id) || jsonb_build_object('result', 'joined');
  END IF;

  INSERT INTO public.table_rsvps (table_id, user_id, kind)
  VALUES (join_waitlist.table_id, v_uid, 'waitlist')
  ON CONFLICT (table_id, user_id) DO NOTHING;

  RETURN public.table_rsvp_state(join_waitlist.table_id) || jsonb_build_object('result', 'waitlisted');
END;
$$;

REVOKE ALL ON FUNCTION public.join_waitlist(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_waitlist(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.leave_table(table_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_was_joined BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.table_rsvps r
    WHERE r.table_id = leave_table.table_id AND r.user_id = v_uid AND r.kind = 'joined'
  ) INTO v_was_joined;

  DELETE FROM public.table_rsvps r
  WHERE r.table_id = leave_table.table_id AND r.user_id = v_uid;

  -- On a capacity-limited table, a joined seat frees exactly one place. The
  -- migration 013 hold-promotion trigger runs for deleted joined rows.
  IF v_was_joined THEN
    PERFORM 1;
  END IF;

  RETURN public.table_rsvp_state(leave_table.table_id) || jsonb_build_object('result', 'left');
END;
$$;

REVOKE ALL ON FUNCTION public.leave_table(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_table(text) TO authenticated;

-- Regular users must use the atomic RPCs. Admins retain separate admin policy.
DROP POLICY IF EXISTS "table_rsvps_own_all" ON public.table_rsvps;
DROP POLICY IF EXISTS "table_rsvps_own_select" ON public.table_rsvps;
CREATE POLICY "table_rsvps_own_select" ON public.table_rsvps
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
