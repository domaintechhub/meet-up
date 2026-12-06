-- ============================================================================
-- ThirdPlace Kenya: Supabase Database & Storage Schema (User-Scoped RLS)
-- Synchronized with migrations 001_private_contacts, 002_real_requests, and
-- 003_validation_and_ratelimits.
-- Paste and run this script in Supabase Dashboard -> SQL Editor for fresh setups.
-- ============================================================================

-- Shared trigger function to automatically update `updated_at` on row edits
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Helper: verify user has confirmed their email in auth.users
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

-- ----------------------------------------------------------------------------
-- 1. Neighbors (public availability & meetup profile cards; NO private contacts)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.neighbors (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  initials TEXT,
  avatar_url TEXT,
  neighborhood TEXT NOT NULL CHECK (char_length(btrim(neighborhood)) BETWEEN 2 AND 80),
  coords JSONB,
  distance_label TEXT NOT NULL DEFAULT '',
  member_since TEXT NOT NULL DEFAULT '',
  member_since_iso TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  status_label TEXT NOT NULL DEFAULT 'Available',
  free_today BOOLEAN NOT NULL DEFAULT FALSE,
  card_bio TEXT NOT NULL CHECK (char_length(btrim(card_bio)) BETWEEN 20 AND 300),
  full_bio TEXT NOT NULL CHECK (char_length(btrim(full_bio)) BETWEEN 20 AND 1200),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  detail_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_time TEXT NOT NULL,
  next_time_iso TEXT NOT NULL,
  default_spot TEXT NOT NULL CHECK (char_length(btrim(default_spot)) BETWEEN 2 AND 120),
  open_times JSONB NOT NULL DEFAULT '[]'::jsonb,
  favorite_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_neighbors_user_id ON public.neighbors (user_id);
CREATE INDEX IF NOT EXISTS idx_neighbors_created_at ON public.neighbors (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_neighbors_neighborhood ON public.neighbors (neighborhood);

DROP TRIGGER IF EXISTS trg_neighbors_updated_at ON public.neighbors;
CREATE TRIGGER trg_neighbors_updated_at
  BEFORE UPDATE ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 1b. Private Neighbor Contacts (RLS-restricted to owner or accepted requester)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.neighbor_contacts (
  neighbor_id TEXT PRIMARY KEY REFERENCES public.neighbors(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_email TEXT CHECK (
    contact_email IS NULL OR (char_length(contact_email) <= 254 AND contact_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')
  ),
  contact_phone TEXT CHECK (
    contact_phone IS NULL OR contact_phone ~ '^\+254[17]\d{8}$'
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_neighbor_contacts_at_least_one CHECK (
    contact_email IS NOT NULL OR contact_phone IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_neighbor_contacts_user_id ON public.neighbor_contacts (user_id);

DROP TRIGGER IF EXISTS trg_neighbor_contacts_updated_at ON public.neighbor_contacts;
CREATE TRIGGER trg_neighbor_contacts_updated_at
  BEFORE UPDATE ON public.neighbor_contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Open Tables (user-hosted community meetups & public venue info)
--    Audit: contact_method, contact_detail, contact_verify_note are public
--    venue contact details (official website/desk) and intentionally public.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.open_tables (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 120),
  place_name TEXT NOT NULL CHECK (char_length(btrim(place_name)) BETWEEN 2 AND 120),
  city TEXT NOT NULL,
  area TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  coords JSONB,
  category TEXT NOT NULL CHECK (
    category IN ('Cafes & Chai', 'Parks & Trails', 'Markets & Music', 'Lakeside & Coast', 'Culture & Heritage')
  ),
  location_and_time TEXT NOT NULL,
  schedule TEXT NOT NULL,
  schedule_iso TEXT,
  going_count TEXT NOT NULL DEFAULT '1 going',
  going_num INTEGER NOT NULL DEFAULT 1,
  capacity INTEGER CHECK (capacity IS NULL OR (capacity >= 1 AND capacity <= 500)),
  entry_fee_kes INTEGER DEFAULT 0 CHECK (entry_fee_kes IS NULL OR entry_fee_kes >= 0),
  image_url TEXT,
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000),
  why_visit TEXT NOT NULL DEFAULT '',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  best_time TEXT NOT NULL DEFAULT '',
  entry_info TEXT NOT NULL DEFAULT '',
  host_name TEXT NOT NULL,
  price_tier TEXT CHECK (price_tier IS NULL OR price_tier IN ('Cheap', 'Common', 'High-end')),
  contact_method TEXT,
  contact_detail TEXT CHECK (contact_detail IS NULL OR contact_detail = '' OR contact_detail ~* '^https?://'),
  contact_verify_note TEXT,
  kids_allowed TEXT,
  family_friendly TEXT,
  safe_environment TEXT,
  kids_verify_note TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_open_tables_user_id ON public.open_tables (user_id);
CREATE INDEX IF NOT EXISTS idx_open_tables_created_at ON public.open_tables (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_open_tables_city ON public.open_tables (city);

DROP TRIGGER IF EXISTS trg_open_tables_updated_at ON public.open_tables;
CREATE TRIGGER trg_open_tables_updated_at
  BEFORE UPDATE ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Table RSVPs (seats joined & waitlists per authenticated user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.table_rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  table_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('joined', 'waitlist')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (table_id, user_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_table_rsvps_user_id ON public.table_rsvps (user_id);

-- ----------------------------------------------------------------------------
-- 4. Meetup Requests (two-way requester <-> recipient workflow)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetup_requests (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  person_avatar_url TEXT,
  neighborhood TEXT NOT NULL,
  spot TEXT NOT NULL CHECK (char_length(btrim(spot)) BETWEEN 2 AND 120),
  slot_label TEXT NOT NULL,
  slot_iso TEXT NOT NULL,
  note TEXT NOT NULL CHECK (char_length(btrim(note)) BETWEEN 5 AND 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_meetup_requests_no_self CHECK (user_id <> recipient_user_id)
);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_user_id ON public.meetup_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_meetup_requests_recipient_user_id ON public.meetup_requests (recipient_user_id);
CREATE INDEX IF NOT EXISTS idx_meetup_requests_created_at ON public.meetup_requests (created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_meetup_requests_unique_pending
  ON public.meetup_requests (user_id, person_id)
  WHERE status = 'pending';

DROP TRIGGER IF EXISTS trg_meetup_requests_updated_at ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_updated_at
  BEFORE UPDATE ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_meetup_request_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN := FALSE;
BEGIN
  IF auth.role() = 'service_role' THEN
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

  IF NEW.id <> OLD.id
     OR NEW.user_id <> OLD.user_id
     OR NEW.recipient_user_id <> OLD.recipient_user_id
     OR NEW.person_id <> OLD.person_id
     OR NEW.person_name <> OLD.person_name
     OR COALESCE(NEW.person_avatar_url, '') <> COALESCE(OLD.person_avatar_url, '')
     OR NEW.neighborhood <> OLD.neighborhood
     OR NEW.spot <> OLD.spot
     OR NEW.slot_label <> OLD.slot_label
     OR NEW.slot_iso <> OLD.slot_iso
     OR NEW.note <> OLD.note
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Meetup request details cannot be modified after sending.' USING ERRCODE = '42501';
  END IF;

  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending meetup requests can change status.' USING ERRCODE = '42501';
  END IF;

  IF auth.uid() = OLD.user_id AND NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  IF auth.uid() = OLD.recipient_user_id AND NEW.status IN ('accepted', 'declined') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'You are not allowed to set this meetup request status.' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_meetup_requests_transition ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_transition
  BEFORE UPDATE ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_meetup_request_transition();

-- ----------------------------------------------------------------------------
-- 5. Favorites (saved neighbors & open tables per authenticated user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('person', 'table')),
  target_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON public.favorites (user_id);

-- ----------------------------------------------------------------------------
-- 6. Blocked Neighbors (per authenticated user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blocked_neighbors (
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, person_id)
);

-- ----------------------------------------------------------------------------
-- 7. Safety Reports (submitted reports per authenticated user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.safety_reports (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 120),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_safety_reports_user_id ON public.safety_reports (user_id);

DROP TRIGGER IF EXISTS trg_safety_reports_updated_at ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_updated_at
  BEFORE UPDATE ON public.safety_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Verification & Daily Rate-Limit Guards
-- ----------------------------------------------------------------------------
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

  IF TG_TABLE_NAME IN ('neighbors', 'neighbor_contacts', 'open_tables', 'meetup_requests') THEN
    IF NOT public.is_email_verified() THEN
      RAISE EXCEPTION 'EMAIL_NOT_VERIFIED: Please verify your email address before continuing.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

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

-- ============================================================================
-- Enable Row Level Security (RLS) & Auth-Scoped Policies
-- ============================================================================
ALTER TABLE public.neighbors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neighbor_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.open_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_neighbors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_reports ENABLE ROW LEVEL SECURITY;

-- Neighbors: public directory read for active cards, owner-only write/edit/delete
DROP POLICY IF EXISTS "neighbors_select" ON public.neighbors;
CREATE POLICY "neighbors_select" ON public.neighbors
  FOR SELECT USING (status = 'active' OR auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbors_insert_own" ON public.neighbors;
CREATE POLICY "neighbors_insert_own" ON public.neighbors
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbors_update_own" ON public.neighbors;
CREATE POLICY "neighbors_update_own" ON public.neighbors
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbors_delete_own" ON public.neighbors;
CREATE POLICY "neighbors_delete_own" ON public.neighbors
  FOR DELETE USING (auth.uid() = user_id);

-- Neighbor Contacts: owner CRUD + SELECT only if an accepted meetup request links the users
DROP POLICY IF EXISTS "neighbor_contacts_owner_select" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_owner_select" ON public.neighbor_contacts
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbor_contacts_accepted_select" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_accepted_select" ON public.neighbor_contacts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meetup_requests mr
      WHERE mr.status = 'accepted'
        AND (
          (mr.user_id = auth.uid() AND mr.recipient_user_id = neighbor_contacts.user_id)
          OR (mr.recipient_user_id = auth.uid() AND mr.user_id = neighbor_contacts.user_id)
        )
    )
  );

DROP POLICY IF EXISTS "neighbor_contacts_owner_insert" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_owner_insert" ON public.neighbor_contacts
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.neighbors n
      WHERE n.id = neighbor_id AND n.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "neighbor_contacts_owner_update" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_owner_update" ON public.neighbor_contacts
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbor_contacts_owner_delete" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_owner_delete" ON public.neighbor_contacts
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Open tables: public directory read for open/full tables, owner-only write/edit/delete
DROP POLICY IF EXISTS "open_tables_select" ON public.open_tables;
CREATE POLICY "open_tables_select" ON public.open_tables
  FOR SELECT USING (status <> 'cancelled' OR auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_insert_own" ON public.open_tables;
CREATE POLICY "open_tables_insert_own" ON public.open_tables
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_update_own" ON public.open_tables;
CREATE POLICY "open_tables_update_own" ON public.open_tables
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_delete_own" ON public.open_tables;
CREATE POLICY "open_tables_delete_own" ON public.open_tables
  FOR DELETE USING (auth.uid() = user_id);

-- Meetup requests: requester + recipient visibility & role-scoped status changes
DROP POLICY IF EXISTS "meetup_requests_select_participant" ON public.meetup_requests;
CREATE POLICY "meetup_requests_select_participant" ON public.meetup_requests
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = recipient_user_id);

DROP POLICY IF EXISTS "meetup_requests_insert_requester" ON public.meetup_requests;
CREATE POLICY "meetup_requests_insert_requester" ON public.meetup_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND user_id <> recipient_user_id
    AND status = 'pending'
    AND EXISTS (
      SELECT 1
      FROM public.neighbors n
      WHERE n.id = person_id
        AND n.user_id = recipient_user_id
        AND n.status = 'active'
    )
  );

DROP POLICY IF EXISTS "meetup_requests_update_participant" ON public.meetup_requests;
CREATE POLICY "meetup_requests_update_participant" ON public.meetup_requests
  FOR UPDATE TO authenticated
  USING (
    status = 'pending'
    AND (auth.uid() = user_id OR auth.uid() = recipient_user_id)
  )
  WITH CHECK (
    (auth.uid() = user_id AND status = 'cancelled')
    OR (auth.uid() = recipient_user_id AND status IN ('accepted', 'declined'))
  );

-- Private user-owned tables: strictly accessible only by the row owner (auth.uid() = user_id)
DROP POLICY IF EXISTS "table_rsvps_own_all" ON public.table_rsvps;
CREATE POLICY "table_rsvps_own_all" ON public.table_rsvps
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "favorites_own_all" ON public.favorites;
CREATE POLICY "favorites_own_all" ON public.favorites
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "blocked_neighbors_own_all" ON public.blocked_neighbors;
CREATE POLICY "blocked_neighbors_own_all" ON public.blocked_neighbors
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "safety_reports_own_all" ON public.safety_reports;
CREATE POLICY "safety_reports_own_all" ON public.safety_reports
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 8. Storage bucket for neighbor profile photos (max 2 MB; jpg/png/webp only)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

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

DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;
CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
