-- ============================================================================
-- Migration 034: Public-venue safety enforcement, OSM cleanup, and auto-expiry
-- Safe to re-run. Apply manually in Supabase SQL Editor or via Supabase CLI.
-- ============================================================================

BEGIN;

-- 1. Widen open_tables.status CHECK constraint to allow 'ended' and 'archived'
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'open_tables'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%status%'
      AND pg_get_constraintdef(c.oid) ILIKE '%cancelled%'
  LOOP
    EXECUTE format('ALTER TABLE public.open_tables DROP CONSTRAINT %I', v_conname);
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_open_tables_status_values'
  ) THEN
    ALTER TABLE public.open_tables
      ADD CONSTRAINT chk_open_tables_status_values
      CHECK (status IN ('open', 'full', 'cancelled', 'ended', 'archived'));
  END IF;
END
$$;

-- 2. Server-side detector for private homes, residential addresses, & home invites
CREATE OR REPLACE FUNCTION public.is_disallowed_private_venue(p_value TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_norm TEXT;
BEGIN
  IF p_value IS NULL OR btrim(p_value) = '' THEN
    RETURN FALSE;
  END IF;

  v_norm := lower(regexp_replace(regexp_replace(btrim(p_value), '[^a-zA-Z0-9\s#-]', ' ', 'g'), '\s+', ' ', 'g'));

  IF v_norm IN (
    'home', 'my home', 'at home', 'house', 'my house', 'my place',
    'my flat', 'my apartment', 'apartment', 'flat', 'bedroom',
    'living room', 'private home', 'private house', 'private residence',
    'residence', 'residential', 'hostel room', 'dorm room', 'bedsitter'
  ) THEN
    RETURN TRUE;
  END IF;

  IF p_value ~* '\m(at\s+my\s+home|my\s+home|at\s+home|come\s+over\s+to\s+my|come\s+over|my\s+house|my\s+apartment|my\s+flat|my\s+place|my\s+room|private\s+residence|private\s+home|private\s+house|bedsitter|p\.?o\.?\s*box)\M' THEN
    RETURN TRUE;
  END IF;

  IF p_value ~* '\m(apt\.?\s*#?\d+[a-z]?|apartment\s*#?\d+[a-z]?|flat\s*#?\d+[a-z]?|house\s*(no\.?|#)\s*\d+[a-z]?|door\s*#?\d+[a-z]?)\M' THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

-- Enforce public venue on neighbors
CREATE OR REPLACE FUNCTION public.enforce_public_venue_neighbors()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.is_disallowed_private_venue(NEW.default_spot)
     OR COALESCE(NEW.card_bio, '') ~* '\m(at\s+home\s+come\s+over|am\s+at\s+home|come\s+over\s+to\s+my\s+(home|house|place|flat|apartment)|meet\s+at\s+my\s+(home|house|place))\M'
     OR COALESCE(NEW.full_bio, '') ~* '\m(at\s+home\s+come\s+over|am\s+at\s+home|come\s+over\s+to\s+my\s+(home|house|place|flat|apartment)|meet\s+at\s+my\s+(home|house|place))\M' THEN
    RAISE EXCEPTION 'PRIVATE_VENUE_NOT_ALLOWED: Please choose a named public venue (café, park, or library). Homes and private addresses are not allowed.'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_neighbors_enforce_public_venue ON public.neighbors;
CREATE TRIGGER trg_neighbors_enforce_public_venue
  BEFORE INSERT OR UPDATE OF default_spot, card_bio, full_bio ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.enforce_public_venue_neighbors();

-- Enforce public venue on open_tables
CREATE OR REPLACE FUNCTION public.enforce_public_venue_open_tables()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.is_disallowed_private_venue(NEW.place_name) THEN
    RAISE EXCEPTION 'PRIVATE_VENUE_NOT_ALLOWED: Please choose a named public venue (café, park, or library). Homes and private addresses are not allowed.'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_open_tables_enforce_public_venue ON public.open_tables;
CREATE TRIGGER trg_open_tables_enforce_public_venue
  BEFORE INSERT OR UPDATE OF place_name ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.enforce_public_venue_open_tables();

-- Enforce public venue on meetup_requests
CREATE OR REPLACE FUNCTION public.enforce_public_venue_meetup_requests()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.is_disallowed_private_venue(NEW.spot) THEN
    RAISE EXCEPTION 'PRIVATE_VENUE_NOT_ALLOWED: Meetups must take place at a named public venue, not a private home or residential address.'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_meetup_requests_enforce_public_venue ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_enforce_public_venue
  BEFORE INSERT OR UPDATE OF spot ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_public_venue_meetup_requests();

-- 3. Quarantine existing private/home neighbor profiles (pause without data loss)
-- Note: runs as migration owner so existing rows matching the unsafe rule are paused.
ALTER TABLE public.neighbors DISABLE TRIGGER trg_neighbors_enforce_public_venue;
UPDATE public.neighbors
SET status = 'paused'
WHERE status = 'active'
  AND (
    public.is_disallowed_private_venue(default_spot)
    OR COALESCE(card_bio, '') ~* '\m(at\s+home\s+come\s+over|am\s+at\s+home|come\s+over\s+to\s+my\s+(home|house|place|flat|apartment)|meet\s+at\s+my\s+(home|house|place))\M'
    OR COALESCE(full_bio, '') ~* '\m(at\s+home\s+come\s+over|am\s+at\s+home|come\s+over\s+to\s+my\s+(home|house|place|flat|apartment)|meet\s+at\s+my\s+(home|house|place))\M'
  );
ALTER TABLE public.neighbors ENABLE TRIGGER trg_neighbors_enforce_public_venue;

-- 4. Archive auto-generated OpenStreetMap rows so they are not shown as hosted events
UPDATE public.open_tables
SET status = 'archived'
WHERE status IN ('open', 'full')
  AND (
    lower(COALESCE(place_source, '')) = 'osm'
    OR id LIKE 'nearby-osm-%'
    OR lower(btrim(COALESCE(host_name, ''))) = 'local open table'
  );

-- 5. Auto-expire past events to status = 'ended'
CREATE OR REPLACE FUNCTION public.expire_past_open_tables()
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
  SET status = 'ended'
  WHERE status IN ('open', 'full')
    AND COALESCE(ends_at, starts_at, public.try_timestamptz(schedule_iso)) IS NOT NULL
    AND COALESCE(ends_at, starts_at, public.try_timestamptz(schedule_iso)) <= NOW();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_past_open_tables() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_past_open_tables() TO authenticated, service_role;

-- Run initial expiry pass for any past open_tables
UPDATE public.open_tables
SET status = 'ended'
WHERE status IN ('open', 'full')
  AND COALESCE(ends_at, starts_at, public.try_timestamptz(schedule_iso)) IS NOT NULL
  AND COALESCE(ends_at, starts_at, public.try_timestamptz(schedule_iso)) <= NOW();

-- Keep legacy cron name pointing at the new 'ended' behavior
CREATE OR REPLACE FUNCTION public.archive_expired_one_off_tables()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.expire_past_open_tables();
END;
$$;

-- Schedule hourly expiry if pg_cron is enabled
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'thirdplace_archive_expired_open_tables') THEN
      PERFORM cron.unschedule('thirdplace_archive_expired_open_tables');
    END IF;
    PERFORM cron.schedule(
      'thirdplace_archive_expired_open_tables',
      '17 * * * *',
      $cron$SELECT public.expire_past_open_tables();$cron$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.migration_issues (table_name, issue, details)
  VALUES ('pg_cron', 'could not schedule expire_past_open_tables; run via Edge Function instead', '{}'::jsonb);
END
$$;

-- 6. Active upcoming non-OSM open tables view (Africa/Nairobi fresh filtering)
CREATE OR REPLACE VIEW public.public_upcoming_open_tables AS
SELECT *
FROM public.open_tables
WHERE status IN ('open', 'full')
  AND lower(COALESCE(place_source, '')) <> 'osm'
  AND id NOT LIKE 'nearby-osm-%'
  AND lower(btrim(COALESCE(host_name, ''))) <> 'local open table'
  AND COALESCE(ends_at, starts_at, public.try_timestamptz(schedule_iso)) > NOW();

GRANT SELECT ON public.public_upcoming_open_tables TO anon, authenticated;

COMMIT;
