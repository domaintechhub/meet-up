-- ============================================================================
-- Migration 016: single-source event times; derived labels; safe backfill.
-- Run after 015. Keeps legacy read-compatible columns synchronized.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.try_timestamptz(p_value TEXT)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF p_value IS NULL OR btrim(p_value) = '' THEN RETURN NULL; END IF;
  RETURN p_value::TIMESTAMPTZ;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

ALTER TABLE public.open_tables
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Africa/Nairobi';

ALTER TABLE public.neighbors
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Africa/Nairobi';

-- Backfill only parseable legacy timestamps; never fail a populated production DB.
UPDATE public.open_tables
SET starts_at = public.try_timestamptz(schedule_iso)
WHERE starts_at IS NULL
  AND public.try_timestamptz(schedule_iso) IS NOT NULL;

UPDATE public.open_tables
SET ends_at = starts_at + INTERVAL '1 hour'
WHERE starts_at IS NOT NULL AND ends_at IS NULL;

UPDATE public.open_tables
SET ends_at = starts_at + INTERVAL '1 hour'
WHERE starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at <= starts_at;

UPDATE public.open_tables
SET timezone = COALESCE(NULLIF(timezone, ''), 'Africa/Nairobi')
WHERE timezone IS NULL OR timezone = '';

UPDATE public.neighbors
SET starts_at = public.try_timestamptz(next_time_iso)
WHERE starts_at IS NULL
  AND public.try_timestamptz(next_time_iso) IS NOT NULL;

UPDATE public.neighbors
SET ends_at = starts_at + INTERVAL '1 hour'
WHERE starts_at IS NOT NULL AND ends_at IS NULL;

UPDATE public.neighbors
SET ends_at = starts_at + INTERVAL '1 hour'
WHERE starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at <= starts_at;

UPDATE public.neighbors
SET timezone = COALESCE(NULLIF(timezone, ''), 'Africa/Nairobi')
WHERE timezone IS NULL OR timezone = '';

INSERT INTO public.migration_issues (table_name, row_id, issue, details)
SELECT 'open_tables', id, 'unparseable or mismatched legacy schedule; needs review',
       jsonb_build_object('schedule_iso', schedule_iso, 'schedule', schedule, 'location_and_time', location_and_time)
FROM public.open_tables
WHERE (
    (schedule_iso IS NOT NULL AND btrim(schedule_iso) <> '' AND starts_at IS NULL)
    OR (starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at <= starts_at)
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.migration_issues mi
    WHERE mi.table_name = 'open_tables' AND mi.row_id = public.open_tables.id
      AND mi.issue = 'unparseable or mismatched legacy schedule; needs review'
  );

INSERT INTO public.migration_issues (table_name, row_id, issue, details)
SELECT 'neighbors', id, 'unparseable or mismatched legacy next time; needs review',
       jsonb_build_object('next_time_iso', next_time_iso, 'next_time', next_time)
FROM public.neighbors
WHERE (
    (next_time_iso IS NOT NULL AND btrim(next_time_iso) <> '' AND starts_at IS NULL)
    OR (starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at <= starts_at)
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.migration_issues mi
    WHERE mi.table_name = 'neighbors' AND mi.row_id = public.neighbors.id
      AND mi.issue = 'unparseable or mismatched legacy next time; needs review'
  );

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_open_tables_ends_after_starts') THEN
    ALTER TABLE public.open_tables
      ADD CONSTRAINT chk_open_tables_ends_after_starts
      CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_open_tables_timezone_len') THEN
    ALTER TABLE public.open_tables
      ADD CONSTRAINT chk_open_tables_timezone_len
      CHECK (char_length(btrim(timezone)) BETWEEN 1 AND 80) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_neighbors_ends_after_starts') THEN
    ALTER TABLE public.neighbors
      ADD CONSTRAINT chk_neighbors_ends_after_starts
      CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at);
  END IF;
END
$$;

-- Server derives legacy + display fields from starts_at / ends_at / timezone.
CREATE OR REPLACE FUNCTION public.derive_schedule_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_local_start TIMESTAMP;
  v_day_label TEXT;
  v_time_label TEXT;
  v_schedule TEXT;
BEGIN
  NEW.timezone := COALESCE(NULLIF(NEW.timezone, ''), 'Africa/Nairobi');

  IF NEW.starts_at IS NOT NULL THEN
    IF NEW.ends_at IS NULL THEN NEW.ends_at := NEW.starts_at + INTERVAL '1 hour'; END IF;
    IF NEW.ends_at <= NEW.starts_at THEN NEW.ends_at := NEW.starts_at + INTERVAL '1 hour'; END IF;

    v_local_start := NEW.starts_at AT TIME ZONE NEW.timezone;
    v_day_label := to_char(v_local_start, 'FMDay, FMMon FMDD');
    v_time_label := to_char(v_local_start, 'FMHH12:MI AM');
    v_schedule := v_day_label || ', ' || v_time_label;

    NEW.schedule_iso := NEW.starts_at::TEXT;
    NEW.schedule := v_schedule;
    NEW.location_and_time := COALESCE(NULLIF(NEW.place_name, ''), 'Venue') || ', ' || COALESCE(NULLIF(NEW.area, ''), NEW.city) || ' • ' || v_schedule;
    NEW.best_time := v_schedule;
    NEW.entry_info := COALESCE(NULLIF(NEW.entry_info, ''), 'Public venue · see schedule');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_open_tables_derive_schedule ON public.open_tables;
CREATE TRIGGER trg_open_tables_derive_schedule
  BEFORE INSERT OR UPDATE ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.derive_schedule_fields();

-- Scheduled expiry for one-off past tables. Recurring legacy rows without
-- starts_at are not silently archived. UI uses `starts_at` when present.
CREATE OR REPLACE FUNCTION public.archive_expired_one_off_tables()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin or service access required.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.open_tables
  SET status = 'cancelled'
  WHERE status <> 'cancelled'
    AND COALESCE(ends_at, starts_at) IS NOT NULL
    AND COALESCE(ends_at, starts_at) < NOW();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_expired_one_off_tables() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.archive_expired_one_off_tables() TO authenticated, service_role;

-- pg_cron is optional in Supabase. Register hourly expiry when available.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'thirdplace_archive_expired_open_tables',
      '17 * * * *',
      'SELECT public.archive_expired_one_off_tables();'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.migration_issues(table_name, issue, details)
  VALUES ('pg_cron', 'could not register expired table job; schedule an Edge Function instead', '{}'::jsonb);
END
$$;
