-- ============================================================================
-- Migration 003: Server-Side Validation, Email Verification Gate,
-- Daily Rate Limits & Avatar Storage Hardening
-- Run AFTER 002_real_requests.sql.
-- ============================================================================

-- 1. Helper: verify user has confirmed their email in auth.users
CREATE OR REPLACE FUNCTION public.is_email_verified()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
  );
$$;

REVOKE ALL ON FUNCTION public.is_email_verified() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_email_verified() TO authenticated;

-- 2. Server-side CHECK constraints (NOT VALID preserves legacy seed rows while strictly checking all new/updated rows)
ALTER TABLE public.neighbors
  DROP CONSTRAINT IF EXISTS chk_neighbors_name_len,
  DROP CONSTRAINT IF EXISTS chk_neighbors_neighborhood_len,
  DROP CONSTRAINT IF EXISTS chk_neighbors_card_bio_len,
  DROP CONSTRAINT IF EXISTS chk_neighbors_full_bio_len,
  DROP CONSTRAINT IF EXISTS chk_neighbors_default_spot_len;

ALTER TABLE public.neighbors
  ADD CONSTRAINT chk_neighbors_name_len CHECK (char_length(btrim(name)) BETWEEN 2 AND 80) NOT VALID,
  ADD CONSTRAINT chk_neighbors_neighborhood_len CHECK (char_length(btrim(neighborhood)) BETWEEN 2 AND 80) NOT VALID,
  ADD CONSTRAINT chk_neighbors_card_bio_len CHECK (char_length(btrim(card_bio)) BETWEEN 20 AND 300) NOT VALID,
  ADD CONSTRAINT chk_neighbors_full_bio_len CHECK (char_length(btrim(full_bio)) BETWEEN 20 AND 1200) NOT VALID,
  ADD CONSTRAINT chk_neighbors_default_spot_len CHECK (char_length(btrim(default_spot)) BETWEEN 2 AND 120) NOT VALID;

ALTER TABLE public.neighbor_contacts
  DROP CONSTRAINT IF EXISTS chk_neighbor_contacts_email,
  DROP CONSTRAINT IF EXISTS chk_neighbor_contacts_phone,
  DROP CONSTRAINT IF EXISTS chk_neighbor_contacts_at_least_one;

ALTER TABLE public.neighbor_contacts
  ADD CONSTRAINT chk_neighbor_contacts_email CHECK (
    contact_email IS NULL OR (char_length(contact_email) <= 254 AND contact_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')
  ) NOT VALID,
  ADD CONSTRAINT chk_neighbor_contacts_phone CHECK (
    contact_phone IS NULL OR contact_phone ~ '^\+254[17]\d{8}$'
  ) NOT VALID,
  ADD CONSTRAINT chk_neighbor_contacts_at_least_one CHECK (
    contact_email IS NOT NULL OR contact_phone IS NOT NULL
  ) NOT VALID;

ALTER TABLE public.open_tables
  DROP CONSTRAINT IF EXISTS chk_open_tables_title_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_place_name_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_description_len,
  DROP CONSTRAINT IF EXISTS chk_open_tables_entry_fee,
  DROP CONSTRAINT IF EXISTS chk_open_tables_capacity,
  DROP CONSTRAINT IF EXISTS chk_open_tables_price_tier,
  DROP CONSTRAINT IF EXISTS chk_open_tables_category,
  DROP CONSTRAINT IF EXISTS chk_open_tables_contact_detail_url;

ALTER TABLE public.open_tables
  ADD CONSTRAINT chk_open_tables_title_len CHECK (char_length(btrim(title)) BETWEEN 3 AND 120) NOT VALID,
  ADD CONSTRAINT chk_open_tables_place_name_len CHECK (char_length(btrim(place_name)) BETWEEN 2 AND 120) NOT VALID,
  ADD CONSTRAINT chk_open_tables_description_len CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000) NOT VALID,
  ADD CONSTRAINT chk_open_tables_entry_fee CHECK (entry_fee_kes IS NULL OR entry_fee_kes >= 0) NOT VALID,
  ADD CONSTRAINT chk_open_tables_capacity CHECK (capacity IS NULL OR (capacity >= 1 AND capacity <= 500)) NOT VALID,
  ADD CONSTRAINT chk_open_tables_price_tier CHECK (
    price_tier IS NULL OR price_tier IN ('Cheap', 'Common', 'High-end')
  ) NOT VALID,
  ADD CONSTRAINT chk_open_tables_category CHECK (
    category IN ('Cafes & Chai', 'Parks & Trails', 'Markets & Music', 'Lakeside & Coast', 'Culture & Heritage')
  ) NOT VALID,
  ADD CONSTRAINT chk_open_tables_contact_detail_url CHECK (
    contact_detail IS NULL OR contact_detail = '' OR contact_detail ~* '^https?://'
  ) NOT VALID;

ALTER TABLE public.meetup_requests
  DROP CONSTRAINT IF EXISTS chk_meetup_requests_note_len,
  DROP CONSTRAINT IF EXISTS chk_meetup_requests_spot_len;

ALTER TABLE public.meetup_requests
  ADD CONSTRAINT chk_meetup_requests_note_len CHECK (char_length(btrim(note)) BETWEEN 5 AND 500) NOT VALID,
  ADD CONSTRAINT chk_meetup_requests_spot_len CHECK (char_length(btrim(spot)) BETWEEN 2 AND 120) NOT VALID;

ALTER TABLE public.safety_reports
  DROP CONSTRAINT IF EXISTS chk_safety_reports_reason_len,
  DROP CONSTRAINT IF EXISTS chk_safety_reports_note_len;

ALTER TABLE public.safety_reports
  ADD CONSTRAINT chk_safety_reports_reason_len CHECK (char_length(btrim(reason)) BETWEEN 3 AND 120) NOT VALID,
  ADD CONSTRAINT chk_safety_reports_note_len CHECK (char_length(note) <= 1000) NOT VALID;

-- 3. Email-verified + daily rate-limit BEFORE INSERT trigger
CREATE OR REPLACE FUNCTION public.enforce_verified_and_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_is_admin BOOLEAN := FALSE;
  v_recent_count INTEGER := 0;
BEGIN
  IF auth.role() = 'service_role' OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'is_admin'
  ) THEN
    SELECT public.is_admin() INTO v_is_admin;
    IF COALESCE(v_is_admin, FALSE) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Require verified email before posting a neighbor card, hosting a table, or sending a meetup request
  IF TG_TABLE_NAME IN ('neighbors', 'neighbor_contacts', 'open_tables', 'meetup_requests') THEN
    IF NOT public.is_email_verified() THEN
      RAISE EXCEPTION 'EMAIL_NOT_VERIFIED: Please verify your email address before continuing.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Daily rate limits per user
  IF TG_TABLE_NAME = 'meetup_requests' THEN
    SELECT COUNT(*) INTO v_recent_count
    FROM public.meetup_requests
    WHERE user_id = NEW.user_id AND created_at >= NOW() - INTERVAL '24 hours';
    IF v_recent_count >= 15 THEN
      RAISE EXCEPTION 'RATE_LIMIT: Daily limit of 15 meetup requests reached. Please try again tomorrow.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF TG_TABLE_NAME = 'safety_reports' THEN
    SELECT COUNT(*) INTO v_recent_count
    FROM public.safety_reports
    WHERE user_id = NEW.user_id AND created_at >= NOW() - INTERVAL '24 hours';
    IF v_recent_count >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMIT: Daily limit of 5 safety reports reached. Please contact support for urgent help.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF TG_TABLE_NAME = 'neighbors' THEN
    SELECT COUNT(*) INTO v_recent_count
    FROM public.neighbors
    WHERE user_id = NEW.user_id AND created_at >= NOW() - INTERVAL '24 hours';
    IF v_recent_count >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMIT: Daily limit of 5 neighbor cards reached. Please edit an existing card or try tomorrow.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF TG_TABLE_NAME = 'open_tables' THEN
    SELECT COUNT(*) INTO v_recent_count
    FROM public.open_tables
    WHERE user_id = NEW.user_id AND created_at >= NOW() - INTERVAL '24 hours';
    IF v_recent_count >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMIT: Daily limit of 5 open tables reached. Please try again tomorrow.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_neighbors_guard ON public.neighbors;
CREATE TRIGGER trg_neighbors_guard
  BEFORE INSERT ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_and_rate_limit();

DROP TRIGGER IF EXISTS trg_neighbor_contacts_guard ON public.neighbor_contacts;
CREATE TRIGGER trg_neighbor_contacts_guard
  BEFORE INSERT ON public.neighbor_contacts
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_and_rate_limit();

DROP TRIGGER IF EXISTS trg_open_tables_guard ON public.open_tables;
CREATE TRIGGER trg_open_tables_guard
  BEFORE INSERT ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_and_rate_limit();

DROP TRIGGER IF EXISTS trg_meetup_requests_guard ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_guard
  BEFORE INSERT ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_and_rate_limit();

DROP TRIGGER IF EXISTS trg_safety_reports_guard ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_guard
  BEFORE INSERT ON public.safety_reports
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_and_rate_limit();

-- 4. Harden avatars storage policy (max 2 MB, jpg/jpeg/png/webp only, user-scoped folder)
UPDATE storage.buckets
SET file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'avatars';

DROP POLICY IF EXISTS "avatars_authenticated_upload" ON storage.objects;
CREATE POLICY "avatars_authenticated_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
    AND COALESCE((metadata->>'size')::bigint, 0) <= 2097152
    AND (
      metadata->>'mimetype' IS NULL
      OR metadata->>'mimetype' IN ('image/jpeg', 'image/png', 'image/webp')
    )
  );
