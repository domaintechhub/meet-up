BEGIN;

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
    DELETE FROM public.table_rsvps AS r
    WHERE r.table_id = join_table.table_id AND r.user_id = v_uid;

    INSERT INTO public.table_rsvps (table_id, user_id, kind)
    VALUES (join_table.table_id, v_uid, 'joined');

    v_result := 'joined';
  ELSE
    DELETE FROM public.table_rsvps AS r
    WHERE r.table_id = join_table.table_id AND r.user_id = v_uid;

    INSERT INTO public.table_rsvps (table_id, user_id, kind)
    VALUES (join_table.table_id, v_uid, 'waitlist');

    v_result := 'waitlisted';
  END IF;

  RETURN public.table_rsvp_state(join_table.table_id) || jsonb_build_object('result', v_result);
END;
$$;

REVOKE ALL ON FUNCTION public.join_table(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_table(text) TO authenticated;

COMMIT;
