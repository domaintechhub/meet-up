-- ============================================================================
-- Migration 004: Backfill open_tables columns present in canonical
-- schema.sql but never added incrementally to pre-existing databases.
-- Run AFTER 002_real_requests.sql and BEFORE
-- 003_validation_and_ratelimits.sql (003 adds CHECK constraints on
-- price_tier and contact_detail that require these columns to exist).
-- Safe to run multiple times: every ADD COLUMN uses IF NOT EXISTS.
-- ============================================================================

ALTER TABLE public.open_tables
  ADD COLUMN IF NOT EXISTS price_tier TEXT,
  ADD COLUMN IF NOT EXISTS contact_method TEXT,
  ADD COLUMN IF NOT EXISTS contact_detail TEXT,
  ADD COLUMN IF NOT EXISTS contact_verify_note TEXT,
  ADD COLUMN IF NOT EXISTS kids_allowed TEXT,
  ADD COLUMN IF NOT EXISTS family_friendly TEXT,
  ADD COLUMN IF NOT EXISTS safe_environment TEXT,
  ADD COLUMN IF NOT EXISTS kids_verify_note TEXT,
  ADD COLUMN IF NOT EXISTS place_source TEXT,
  ADD COLUMN IF NOT EXISTS place_source_id TEXT;

ALTER TABLE public.open_tables
  DROP CONSTRAINT IF EXISTS chk_open_tables_place_source;
ALTER TABLE public.open_tables
  ADD CONSTRAINT chk_open_tables_place_source CHECK (
    place_source IS NULL OR place_source IN ('osm', 'google', 'mapbox')
  ) NOT VALID;
