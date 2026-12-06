-- ============================================================================
-- Migration 007: Real Map Places Search (Cache, Rate Limits, Saved Places,
--                Place Reports, and Open Table Source Attribution)
-- ============================================================================

-- 1. Server-side cached map provider responses (TTL 7 days; service_role only)
CREATE TABLE IF NOT EXISTS public.places_cache (
  cache_key TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('osm', 'google', 'mapbox')),
  results JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_before_filter INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_places_cache_expires_at ON public.places_cache (expires_at);

ALTER TABLE public.places_cache ENABLE ROW LEVEL SECURITY;

-- 2. Hourly rate-limit buckets for Edge Function (30/hr user, 10/hr anon IP)
CREATE TABLE IF NOT EXISTS public.places_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE public.places_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_and_increment_places_rate_limit(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER DEFAULT 3600
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_row public.places_rate_limits%ROWTYPE;
BEGIN
  SELECT * INTO v_row
  FROM public.places_rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.places_rate_limits (bucket_key, window_start, request_count)
    VALUES (p_bucket_key, v_now, 1);
    RETURN TRUE;
  END IF;

  IF v_row.window_start + make_interval(secs => p_window_seconds) <= v_now THEN
    UPDATE public.places_rate_limits
    SET window_start = v_now,
        request_count = 1
    WHERE bucket_key = p_bucket_key;
    RETURN TRUE;
  END IF;

  IF v_row.request_count >= p_limit THEN
    RETURN FALSE;
  END IF;

  UPDATE public.places_rate_limits
  SET request_count = v_row.request_count + 1
  WHERE bucket_key = p_bucket_key;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_increment_places_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_and_increment_places_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- 3. Global 1 req/sec outbound provider throttle state
CREATE TABLE IF NOT EXISTS public.places_provider_throttle (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_request_at TIMESTAMPTZ NOT NULL DEFAULT to_timestamp(0)
);

INSERT INTO public.places_provider_throttle (id, last_request_at)
VALUES (1, to_timestamp(0))
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.places_provider_throttle ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_places_provider_slot(
  p_min_interval_ms INTEGER DEFAULT 1050
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := clock_timestamp();
  v_last TIMESTAMPTZ;
  v_wait_ms INTEGER := 0;
  v_next_at TIMESTAMPTZ;
BEGIN
  SELECT last_request_at INTO v_last
  FROM public.places_provider_throttle
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.places_provider_throttle (id, last_request_at)
    VALUES (1, v_now);
    RETURN 0;
  END IF;

  v_next_at := v_last + make_interval(secs => p_min_interval_ms::DOUBLE PRECISION / 1000.0);
  IF v_next_at > v_now THEN
    v_wait_ms := GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_next_at - v_now)) * 1000)::INTEGER);
    UPDATE public.places_provider_throttle
    SET last_request_at = v_next_at
    WHERE id = 1;
    RETURN v_wait_ms;
  END IF;

  UPDATE public.places_provider_throttle
  SET last_request_at = v_now
  WHERE id = 1;
  RETURN 0;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_places_provider_slot(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_places_provider_slot(INTEGER) TO service_role;

-- 4. Saved Places (own rows only; authenticated users)
CREATE TABLE IF NOT EXISTS public.saved_places (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL CHECK (char_length(btrim(place_id)) BETWEEN 1 AND 200),
  source TEXT NOT NULL CHECK (source IN ('osm', 'google', 'mapbox')),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 160),
  category TEXT NOT NULL CHECK (
    category IN ('Cafes & Chai', 'Parks & Trails', 'Markets & Music', 'Lakeside & Coast', 'Culture & Heritage')
  ),
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Kenya',
  area TEXT NOT NULL DEFAULT '',
  coords JSONB NOT NULL,
  website TEXT CHECK (website IS NULL OR website = '' OR website ~* '^https?://'),
  phone TEXT,
  opening_hours TEXT,
  attribution TEXT NOT NULL DEFAULT '© OpenStreetMap contributors',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, source, place_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_places_user_id ON public.saved_places (user_id);

ALTER TABLE public.saved_places ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "saved_places_own_all" ON public.saved_places;
CREATE POLICY "saved_places_own_all" ON public.saved_places
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 5. Place Reports (insert for authenticated users, read for admins & reporter)
CREATE TABLE IF NOT EXISTS public.place_reports (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  place_source TEXT NOT NULL CHECK (place_source IN ('osm', 'google', 'mapbox')),
  place_source_id TEXT NOT NULL CHECK (char_length(btrim(place_source_id)) BETWEEN 1 AND 200),
  place_name TEXT NOT NULL CHECK (char_length(btrim(place_name)) BETWEEN 1 AND 160),
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 120),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_place_reports_user_id ON public.place_reports (user_id);
CREATE INDEX IF NOT EXISTS idx_place_reports_created_at ON public.place_reports (created_at DESC);

ALTER TABLE public.place_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "place_reports_insert_own" ON public.place_reports;
CREATE POLICY "place_reports_insert_own" ON public.place_reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'submitted');

DROP POLICY IF EXISTS "place_reports_select_own" ON public.place_reports;
CREATE POLICY "place_reports_select_own" ON public.place_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'is_admin'
  ) THEN
    DROP POLICY IF EXISTS "place_reports_admin_all" ON public.place_reports;
    CREATE POLICY "place_reports_admin_all" ON public.place_reports
      FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());

    DROP POLICY IF EXISTS "saved_places_admin_select" ON public.saved_places;
    CREATE POLICY "saved_places_admin_select" ON public.saved_places
      FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END
$$;

-- 6. Link Open Tables back to map place provenance to prevent duplication
ALTER TABLE public.open_tables
  ADD COLUMN IF NOT EXISTS place_source TEXT CHECK (place_source IS NULL OR place_source IN ('osm', 'google', 'mapbox')),
  ADD COLUMN IF NOT EXISTS place_source_id TEXT;

CREATE INDEX IF NOT EXISTS idx_open_tables_place_source_id
  ON public.open_tables (place_source, place_source_id)
  WHERE place_source_id IS NOT NULL;
