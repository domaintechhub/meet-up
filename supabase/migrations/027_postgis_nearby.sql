-- ============================================================================
-- 027_postgis_nearby.sql
--
-- Adds PostGIS-backed location columns, sync triggers, GIST indexes and
-- radius-search RPCs for the real tables.
--
-- `coords` remains the source of truth in the app. `location` is derived and
-- must never be written by clients.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

-- Supabase convention: keep extension objects out of `public`.
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- 1. Derive geography points from coords
-- ----------------------------------------------------------------------------

ALTER TABLE public.neighbors
  ADD COLUMN IF NOT EXISTS location extensions.geography(Point, 4326);

ALTER TABLE public.open_tables
  ADD COLUMN IF NOT EXISTS location extensions.geography(Point, 4326);

UPDATE public.neighbors
SET location = extensions.ST_SetSRID(
      extensions.ST_MakePoint(
        (coords->>'lng')::double precision,
        (coords->>'lat')::double precision
      ),
      4326
    )::extensions.geography
WHERE coords IS NOT NULL
  AND coords->>'lat' ~ '^-?[0-9]{1,2}(\.[0-9]+)?$'
  AND coords->>'lng' ~ '^-?[0-9]{1,3}(\.[0-9]+)?$'
  AND (coords->>'lat')::double precision BETWEEN -90 AND 90
  AND (coords->>'lng')::double precision BETWEEN -180 AND 180;

UPDATE public.open_tables
SET location = extensions.ST_SetSRID(
      extensions.ST_MakePoint(
        (coords->>'lng')::double precision,
        (coords->>'lat')::double precision
      ),
      4326
    )::extensions.geography
WHERE coords IS NOT NULL
  AND coords->>'lat' ~ '^-?[0-9]{1,2}(\.[0-9]+)?$'
  AND coords->>'lng' ~ '^-?[0-9]{1,3}(\.[0-9]+)?$'
  AND (coords->>'lat')::double precision BETWEEN -90 AND 90
  AND (coords->>'lng')::double precision BETWEEN -180 AND 180;

-- ----------------------------------------------------------------------------
-- 2. Keep location in sync on every insert/update
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_neighbor_location()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  v_lat double precision;
  v_lng double precision;
BEGIN
  IF NEW.coords IS NULL
     OR NEW.coords->>'lat' IS NULL
     OR NEW.coords->>'lng' IS NULL
     OR (NEW.coords->>'lat') !~ '^-?[0-9]{1,2}(\.[0-9]+)?$'
     OR (NEW.coords->>'lng') !~ '^-?[0-9]{1,3}(\.[0-9]+)?$' THEN
    NEW.location := NULL;
    RETURN NEW;
  END IF;

  v_lat := (NEW.coords->>'lat')::double precision;
  v_lng := (NEW.coords->>'lng')::double precision;

  IF v_lat BETWEEN -90 AND 90 AND v_lng BETWEEN -180 AND 180 THEN
    NEW.location := extensions.ST_SetSRID(
      extensions.ST_MakePoint(v_lng, v_lat),
      4326
    )::extensions.geography;
  ELSE
    NEW.location := NULL;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_open_table_location()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  v_lat double precision;
  v_lng double precision;
BEGIN
  IF NEW.coords IS NULL
     OR NEW.coords->>'lat' IS NULL
     OR NEW.coords->>'lng' IS NULL
     OR (NEW.coords->>'lat') !~ '^-?[0-9]{1,2}(\.[0-9]+)?$'
     OR (NEW.coords->>'lng') !~ '^-?[0-9]{1,3}(\.[0-9]+)?$' THEN
    NEW.location := NULL;
    RETURN NEW;
  END IF;

  v_lat := (NEW.coords->>'lat')::double precision;
  v_lng := (NEW.coords->>'lng')::double precision;

  IF v_lat BETWEEN -90 AND 90 AND v_lng BETWEEN -180 AND 180 THEN
    NEW.location := extensions.ST_SetSRID(
      extensions.ST_MakePoint(v_lng, v_lat),
      4326
    )::extensions.geography;
  ELSE
    NEW.location := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_neighbors_location ON public.neighbors;
CREATE TRIGGER trg_neighbors_location
  BEFORE INSERT OR UPDATE ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.sync_neighbor_location();

DROP TRIGGER IF EXISTS trg_open_tables_location ON public.open_tables;
CREATE TRIGGER trg_open_tables_location
  BEFORE INSERT OR UPDATE ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.sync_open_table_location();

-- ----------------------------------------------------------------------------
-- 3. GIST indexes
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_neighbors_location
  ON public.neighbors USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_open_tables_location
  ON public.open_tables USING GIST (location);

-- ----------------------------------------------------------------------------
-- 4. Radius-search RPCs
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.nearby_neighbors(
  center_lng double precision,
  center_lat double precision,
  radius_km double precision DEFAULT 5,
  limit_count integer DEFAULT 20
)
RETURNS TABLE (
  id text,
  name text,
  initials text,
  avatar_url text,
  neighborhood text,
  distance_km double precision,
  status_label text,
  free_today boolean
)
LANGUAGE plpgsql
STABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_radius_m double precision;
  v_limit integer;
BEGIN
  IF center_lng IS NULL OR center_lat IS NULL
     OR center_lng NOT BETWEEN -180 AND 180
     OR center_lat NOT BETWEEN -90 AND 90 THEN
    RETURN;
  END IF;

  v_radius_m := LEAST(GREATEST(COALESCE(radius_km, 5), 0.1), 50) * 1000;
  v_limit := LEAST(GREATEST(COALESCE(limit_count, 20), 1), 100);

  RETURN QUERY
  SELECT
    n.id,
    n.name,
    n.initials,
    n.avatar_url,
    n.neighborhood,
    extensions.ST_Distance(
      n.location,
      extensions.ST_SetSRID(
        extensions.ST_MakePoint(center_lng, center_lat),
        4326
      )::extensions.geography
    ) / 1000.0 AS distance_km,
    n.status_label,
    n.free_today
  FROM public.neighbors n
  WHERE n.status = 'active'
    AND n.location IS NOT NULL
    AND extensions.ST_DWithin(
      n.location,
      extensions.ST_SetSRID(
        extensions.ST_MakePoint(center_lng, center_lat),
        4326
      )::extensions.geography,
      v_radius_m
    )
  ORDER BY 6
  LIMIT v_limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.nearby_open_tables(
  center_lng double precision,
  center_lat double precision,
  radius_km double precision DEFAULT 5,
  limit_count integer DEFAULT 20
)
RETURNS TABLE (
  id text,
  title text,
  place_name text,
  city text,
  area text,
  category text,
  distance_km double precision,
  status text,
  starts_at timestamptz
)
LANGUAGE plpgsql
STABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_radius_m double precision;
  v_limit integer;
BEGIN
  IF center_lng IS NULL OR center_lat IS NULL
     OR center_lng NOT BETWEEN -180 AND 180
     OR center_lat NOT BETWEEN -90 AND 90 THEN
    RETURN;
  END IF;

  v_radius_m := LEAST(GREATEST(COALESCE(radius_km, 5), 0.1), 50) * 1000;
  v_limit := LEAST(GREATEST(COALESCE(limit_count, 20), 1), 100);

  RETURN QUERY
  SELECT
    t.id,
    t.title,
    t.place_name,
    t.city,
    t.area,
    t.category,
    extensions.ST_Distance(
      t.location,
      extensions.ST_SetSRID(
        extensions.ST_MakePoint(center_lng, center_lat),
        4326
      )::extensions.geography
    ) / 1000.0 AS distance_km,
    t.status,
    t.starts_at
  FROM public.open_tables t
  WHERE t.status <> 'cancelled'
    AND t.location IS NOT NULL
    AND extensions.ST_DWithin(
      t.location,
      extensions.ST_SetSRID(
        extensions.ST_MakePoint(center_lng, center_lat),
        4326
      )::extensions.geography,
      v_radius_m
    )
  ORDER BY 7
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.nearby_neighbors(double precision, double precision, double precision, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nearby_open_tables(double precision, double precision, double precision, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nearby_neighbors(double precision, double precision, double precision, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nearby_open_tables(double precision, double precision, double precision, integer) TO anon, authenticated;

COMMIT;
