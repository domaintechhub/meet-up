-- ============================================================================
-- ThirdPlace Kenya — Full Canonical Supabase Schema (Synced through Migration 013)
-- Run in Supabase Dashboard -> SQL Editor on a fresh project, then run supabase/admin.sql.
-- For existing databases, apply incremental files in supabase/migrations/.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Admin bootstrap required by RLS/policies below. `supabase/admin.sql`
-- replaces `is_admin`, adds admin RPCs/RLS, and grants only trusted roles.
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
AS $$ SELECT EXISTS(SELECT 1 FROM public.admins WHERE user_id = auth.uid()); $$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ============================================================================
-- 1. Neighbors & Private Contacts
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.neighbors (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  initials TEXT,
  avatar_url TEXT,
  neighborhood TEXT NOT NULL,
  coords JSONB,
  distance_label TEXT NOT NULL DEFAULT 'Nearby',
  member_since TEXT NOT NULL DEFAULT '',
  member_since_iso TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  status_label TEXT NOT NULL DEFAULT 'Free today',
  free_today BOOLEAN NOT NULL DEFAULT TRUE,
  card_bio TEXT NOT NULL,
  full_bio TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  detail_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_time TEXT NOT NULL,
  next_time_iso TEXT NOT NULL,
  default_spot TEXT NOT NULL,
  open_times JSONB NOT NULL DEFAULT '[]'::jsonb,
  favorite_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  availability JSONB NOT NULL DEFAULT '{"mode":"slots","recurrence":"this_week","timezone":"Africa/Nairobi","slots":[]}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_neighbors_user_id ON public.neighbors(user_id);
CREATE INDEX IF NOT EXISTS idx_neighbors_status ON public.neighbors(status);

DROP TRIGGER IF EXISTS trg_neighbors_updated_at ON public.neighbors;
CREATE TRIGGER trg_neighbors_updated_at
  BEFORE UPDATE ON public.neighbors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.neighbors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "neighbors_public_select" ON public.neighbors;
CREATE POLICY "neighbors_public_select" ON public.neighbors
  FOR SELECT
  USING (status = 'active' OR auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbors_owner_insert" ON public.neighbors;
CREATE POLICY "neighbors_owner_insert" ON public.neighbors
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbors_owner_update" ON public.neighbors;
CREATE POLICY "neighbors_owner_update" ON public.neighbors
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "neighbors_owner_delete" ON public.neighbors;
CREATE POLICY "neighbors_owner_delete" ON public.neighbors
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.neighbor_contacts (
  neighbor_id TEXT PRIMARY KEY REFERENCES public.neighbors(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_email TEXT,
  contact_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_neighbor_contacts_user_id
  ON public.neighbor_contacts (user_id);

DROP TRIGGER IF EXISTS trg_neighbor_contacts_updated_at ON public.neighbor_contacts;
CREATE TRIGGER trg_neighbor_contacts_updated_at
  BEFORE UPDATE ON public.neighbor_contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.neighbor_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "neighbor_contacts_owner_select" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_owner_select" ON public.neighbor_contacts
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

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

-- ============================================================================
-- 2. Open Tables & Table RSVPs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.open_tables (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  place_name TEXT NOT NULL,
  city TEXT NOT NULL,
  area TEXT NOT NULL,
  address TEXT NOT NULL,
  coords JSONB,
  category TEXT NOT NULL,
  location_and_time TEXT NOT NULL DEFAULT '',
  schedule TEXT NOT NULL,
  schedule_iso TEXT,
  going_count TEXT NOT NULL DEFAULT '1 going',
  going_num INTEGER NOT NULL DEFAULT 1,
  capacity INTEGER,
  entry_fee_kes INTEGER,
  image_url TEXT,
  description TEXT NOT NULL,
  why_visit TEXT NOT NULL DEFAULT '',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  best_time TEXT NOT NULL DEFAULT '',
  entry_info TEXT NOT NULL DEFAULT '',
  host_name TEXT NOT NULL,
  price_tier TEXT,
  contact_method TEXT,
  contact_detail TEXT,
  contact_verify_note TEXT,
  kids_allowed TEXT,
  family_friendly TEXT,
  safe_environment TEXT,
  kids_verify_note TEXT,
  place_source TEXT CHECK (place_source IS NULL OR place_source IN ('osm', 'google', 'mapbox')),
  place_source_id TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_open_tables_user_id ON public.open_tables(user_id);
CREATE INDEX IF NOT EXISTS idx_open_tables_status ON public.open_tables(status);
CREATE INDEX IF NOT EXISTS idx_open_tables_place_source_id
  ON public.open_tables (place_source, place_source_id)
  WHERE place_source_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_open_tables_updated_at ON public.open_tables;
CREATE TRIGGER trg_open_tables_updated_at
  BEFORE UPDATE ON public.open_tables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.open_tables ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "open_tables_public_select" ON public.open_tables;
CREATE POLICY "open_tables_public_select" ON public.open_tables
  FOR SELECT
  USING (status <> 'cancelled' OR auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_owner_insert" ON public.open_tables;
CREATE POLICY "open_tables_owner_insert" ON public.open_tables
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_owner_update" ON public.open_tables;
CREATE POLICY "open_tables_owner_update" ON public.open_tables
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "open_tables_owner_delete" ON public.open_tables;
CREATE POLICY "open_tables_owner_delete" ON public.open_tables
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.table_rsvps (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  table_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('joined', 'waitlist')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (table_id, user_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_table_rsvps_user_id ON public.table_rsvps(user_id);
CREATE INDEX IF NOT EXISTS idx_table_rsvps_table_id ON public.table_rsvps(table_id);

ALTER TABLE public.table_rsvps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "table_rsvps_own_all" ON public.table_rsvps;
CREATE POLICY "table_rsvps_own_all" ON public.table_rsvps
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 3. Two-Way Meetup Requests & Contact Sharing Upon Acceptance
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.meetup_requests (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  person_avatar_url TEXT,
  neighborhood TEXT NOT NULL,
  spot TEXT NOT NULL,
  slot_label TEXT NOT NULL,
  slot_iso TEXT NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_meetup_requests_no_self CHECK (user_id <> recipient_user_id)
);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_user_id ON public.meetup_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_meetup_requests_recipient_user_id ON public.meetup_requests(recipient_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_meetup_requests_unique_pending
  ON public.meetup_requests (user_id, person_id)
  WHERE status = 'pending';

DROP TRIGGER IF EXISTS trg_meetup_requests_updated_at ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_updated_at
  BEFORE UPDATE ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meetup_requests ENABLE ROW LEVEL SECURITY;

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

DROP POLICY IF EXISTS "neighbor_contacts_accepted_select" ON public.neighbor_contacts;
CREATE POLICY "neighbor_contacts_accepted_select" ON public.neighbor_contacts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.meetup_requests mr
      WHERE mr.status = 'accepted'
        AND mr.person_id = neighbor_contacts.neighbor_id
        AND (
          (mr.user_id = auth.uid() AND mr.recipient_user_id = neighbor_contacts.user_id)
          OR (mr.recipient_user_id = auth.uid() AND mr.user_id = neighbor_contacts.user_id)
        )
    )
  );

-- ============================================================================
-- 4. Favorites, Blocked Neighbors & Safety Reports
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.favorites (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('person', 'table')),
  target_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON public.favorites(user_id);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "favorites_own_all" ON public.favorites;
CREATE POLICY "favorites_own_all" ON public.favorites
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.blocked_neighbors (
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, person_id)
);

ALTER TABLE public.blocked_neighbors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "blocked_neighbors_own_all" ON public.blocked_neighbors;
CREATE POLICY "blocked_neighbors_own_all" ON public.blocked_neighbors
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.safety_reports (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_safety_reports_user_id ON public.safety_reports(user_id);

DROP TRIGGER IF EXISTS trg_safety_reports_updated_at ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_updated_at
  BEFORE UPDATE ON public.safety_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.safety_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "safety_reports_own_select" ON public.safety_reports;
CREATE POLICY "safety_reports_own_select" ON public.safety_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "safety_reports_own_insert" ON public.safety_reports;
CREATE POLICY "safety_reports_own_insert" ON public.safety_reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'submitted');

-- ============================================================================
-- 5. Email Verification Gate, Validation Constraints & Daily Rate Limits (Migration 003)
-- ============================================================================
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

-- ============================================================================
-- 6. Real Map Places Cache, Rate Limits, Saved Places & Reports (Migration 007)
-- ============================================================================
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

CREATE TABLE IF NOT EXISTS public.places_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE public.places_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.places_provider_throttle (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_request_at TIMESTAMPTZ NOT NULL DEFAULT to_timestamp(0)
);

INSERT INTO public.places_provider_throttle (id, last_request_at)
VALUES (1, to_timestamp(0))
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.places_provider_throttle ENABLE ROW LEVEL SECURITY;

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
ALTER TABLE public.place_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "place_reports_insert_own" ON public.place_reports;
CREATE POLICY "place_reports_insert_own" ON public.place_reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'submitted');

DROP POLICY IF EXISTS "place_reports_select_own" ON public.place_reports;
CREATE POLICY "place_reports_select_own" ON public.place_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- 7. Card Lifecycle & Availability Triggers (Migrations 008 & 009)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.enforce_meetup_request_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN := FALSE;
BEGIN
  IF auth.role() = 'service_role'
     OR current_setting('thirdplace.card_delete_cleanup', TRUE) = '1' THEN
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

CREATE OR REPLACE FUNCTION public.delete_own_neighbor_card(p_person_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner UUID;
  v_cancelled_pending_ids TEXT[] := ARRAY[]::TEXT[];
  v_revoked_accepted_ids TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT user_id INTO v_owner
  FROM public.neighbors
  WHERE id = p_person_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Neighbor card not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_owner <> v_uid THEN
    RAISE EXCEPTION 'You can only delete your own neighbor card.' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(array_agg(id), ARRAY[]::TEXT[]) INTO v_cancelled_pending_ids
  FROM public.meetup_requests
  WHERE person_id = p_person_id AND status = 'pending';

  SELECT COALESCE(array_agg(id), ARRAY[]::TEXT[]) INTO v_revoked_accepted_ids
  FROM public.meetup_requests
  WHERE person_id = p_person_id AND status = 'accepted';

  PERFORM set_config('thirdplace.card_delete_cleanup', '1', TRUE);

  UPDATE public.meetup_requests
  SET status = 'cancelled'
  WHERE person_id = p_person_id AND status IN ('pending', 'accepted');

  DELETE FROM public.neighbor_contacts
  WHERE neighbor_id = p_person_id AND user_id = v_uid;

  DELETE FROM public.neighbors
  WHERE id = p_person_id AND user_id = v_uid;

  RETURN jsonb_build_object(
    'deleted', TRUE,
    'cancelled_pending_ids', to_jsonb(v_cancelled_pending_ids),
    'revoked_accepted_ids', to_jsonb(v_revoked_accepted_ids)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_neighbor_card(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_neighbor_card(TEXT) TO authenticated;

-- ============================================================================
-- 8. Post-Meetup Check-In Followups & Time-Gated Reviews (Migration 010)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.meetup_followups (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES public.meetup_requests(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  neighbor_id TEXT REFERENCES public.neighbors(id) ON DELETE SET NULL,
  table_id TEXT REFERENCES public.open_tables(id) ON DELETE SET NULL,
  did_meet BOOLEAN NOT NULL,
  feedback TEXT NOT NULL DEFAULT '' CHECK (char_length(feedback) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_meetup_followups_neighbor ON public.meetup_followups(neighbor_id);
CREATE INDEX IF NOT EXISTS idx_meetup_followups_user ON public.meetup_followups(user_id);

DROP TRIGGER IF EXISTS trg_meetup_followups_updated_at ON public.meetup_followups;
CREATE TRIGGER trg_meetup_followups_updated_at
  BEFORE UPDATE ON public.meetup_followups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.meetup_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meetup_followups_participant_select" ON public.meetup_followups;
CREATE POLICY "meetup_followups_participant_select" ON public.meetup_followups
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.meetup_requests mr
      WHERE mr.id = meetup_followups.request_id
        AND mr.status = 'accepted'
        AND (mr.user_id = auth.uid() OR mr.recipient_user_id = auth.uid())
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "meetup_followups_participant_insert" ON public.meetup_followups;
CREATE POLICY "meetup_followups_participant_insert" ON public.meetup_followups
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.meetup_requests mr
      WHERE mr.id = meetup_followups.request_id
        AND mr.status = 'accepted'
        AND (mr.user_id = auth.uid() OR mr.recipient_user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "meetup_followups_participant_update" ON public.meetup_followups;
CREATE POLICY "meetup_followups_participant_update" ON public.meetup_followups
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "meetup_followups_participant_delete" ON public.meetup_followups;
CREATE POLICY "meetup_followups_participant_delete" ON public.meetup_followups
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  author_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL REFERENCES public.meetup_requests(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('neighbor', 'table')),
  target_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 400),
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  flag_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, author_user_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_target ON public.reviews(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reviews_flagged ON public.reviews(is_flagged, is_hidden);

DROP TRIGGER IF EXISTS trg_reviews_updated_at ON public.reviews;
CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviews_public_select" ON public.reviews;
CREATE POLICY "reviews_public_select" ON public.reviews
  FOR SELECT
  USING (
    is_hidden = FALSE
    OR auth.uid() = author_user_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "reviews_author_insert" ON public.reviews;
CREATE POLICY "reviews_author_insert" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = author_user_id);

DROP POLICY IF EXISTS "reviews_author_update" ON public.reviews;
CREATE POLICY "reviews_author_update" ON public.reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = author_user_id)
  WITH CHECK (auth.uid() = author_user_id);

DROP POLICY IF EXISTS "reviews_author_delete" ON public.reviews;
CREATE POLICY "reviews_author_delete" ON public.reviews
  FOR DELETE TO authenticated
  USING (auth.uid() = author_user_id);

DROP POLICY IF EXISTS "reviews_admin_all" ON public.reviews;
CREATE POLICY "reviews_admin_all" ON public.reviews
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 9. In-App Messaging After Meetup Request Accept (Migration 011)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.conversations (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE REFERENCES public.meetup_requests(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL DEFAULT '',
  spot TEXT NOT NULL DEFAULT '',
  slot_label TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'locked')),
  sender_last_read_at TIMESTAMPTZ,
  recipient_last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (sender_user_id <> recipient_user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_sender ON public.conversations(sender_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_recipient ON public.conversations(recipient_user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  flag_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_created
  ON public.messages(sender_user_id, created_at DESC);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations_participant_select" ON public.conversations;
CREATE POLICY "conversations_participant_select" ON public.conversations
  FOR SELECT TO authenticated
  USING (auth.uid() = sender_user_id OR auth.uid() = recipient_user_id OR public.is_admin());

DROP POLICY IF EXISTS "conversations_participant_update_read" ON public.conversations;
CREATE POLICY "conversations_participant_update_read" ON public.conversations
  FOR UPDATE TO authenticated
  USING (auth.uid() = sender_user_id OR auth.uid() = recipient_user_id OR public.is_admin())
  WITH CHECK (auth.uid() = sender_user_id OR auth.uid() = recipient_user_id OR public.is_admin());

-- Helper: check if either user has blocked the neighbor card or counterpart
CREATE OR REPLACE FUNCTION public.is_conversation_blocked(
  p_sender UUID,
  p_recipient UUID,
  p_person_id TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blocked_neighbors bn
    WHERE (bn.user_id = p_sender AND bn.person_id = p_person_id)
       OR (bn.user_id = p_recipient AND bn.person_id = p_person_id)
       OR EXISTS (
         SELECT 1 FROM public.neighbors n
         WHERE n.id = bn.person_id
           AND (
             (bn.user_id = p_sender AND n.user_id = p_recipient)
             OR (bn.user_id = p_recipient AND n.user_id = p_sender)
           )
       )
  );
$$;

REVOKE ALL ON FUNCTION public.is_conversation_blocked(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_conversation_blocked(UUID, UUID, TEXT) TO authenticated;

DROP POLICY IF EXISTS "messages_participant_select" ON public.messages;
CREATE POLICY "messages_participant_select" ON public.messages
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.sender_user_id = auth.uid() OR c.recipient_user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "messages_participant_insert" ON public.messages;
CREATE POLICY "messages_participant_insert" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_user_id
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND c.status = 'open'
        AND (c.sender_user_id = auth.uid() OR c.recipient_user_id = auth.uid())
        AND NOT public.is_conversation_blocked(c.sender_user_id, c.recipient_user_id, c.person_id)
    )
  );

CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.conversations
  SET sender_last_read_at = CASE WHEN sender_user_id = v_uid THEN NOW() ELSE sender_last_read_at END,
      recipient_last_read_at = CASE WHEN recipient_user_id = v_uid THEN NOW() ELSE recipient_last_read_at END
  WHERE id = p_conversation_id
    AND (sender_user_id = v_uid OR recipient_user_id = v_uid);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_read(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.flag_message(p_message_id TEXT, p_reason TEXT DEFAULT 'Inappropriate message')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.messages m
  SET is_flagged = TRUE,
      flag_reason = left(coalesce(nullif(trim(p_reason), ''), 'Inappropriate message'), 250)
  FROM public.conversations c
  WHERE m.id = p_message_id
    AND m.conversation_id = c.id
    AND (c.sender_user_id = v_uid OR c.recipient_user_id = v_uid);
END;
$$;

REVOKE ALL ON FUNCTION public.flag_message(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.flag_message(TEXT, TEXT) TO authenticated;

-- ============================================================================
-- Migration 012: Invites, Referral Attribution & Connector Badges (I11)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{4,20}$'),
  creator_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  creator_name TEXT NOT NULL DEFAULT '',
  table_id TEXT REFERENCES public.open_tables(id) ON DELETE SET NULL,
  table_title TEXT,
  max_uses INTEGER NOT NULL DEFAULT 10 CHECK (max_uses BETWEEN 1 AND 100),
  uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invites_creator ON public.invites(creator_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invites_code ON public.invites(code);

CREATE TABLE IF NOT EXISTS public.invite_redemptions (
  id TEXT PRIMARY KEY,
  invite_id TEXT NOT NULL REFERENCES public.invites(id) ON DELETE CASCADE,
  invited_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (invite_id, invited_user_id)
);

CREATE INDEX IF NOT EXISTS idx_invite_redemptions_invite ON public.invite_redemptions(invite_id);
CREATE INDEX IF NOT EXISTS idx_invite_redemptions_user ON public.invite_redemptions(invited_user_id);

CREATE OR REPLACE FUNCTION public.enforce_invite_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent INTEGER := 0;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  NEW.code := upper(btrim(NEW.code));
  NEW.uses_count := 0;

  SELECT COUNT(*) INTO v_recent
  FROM public.invites
  WHERE creator_user_id = NEW.creator_user_id
    AND created_at >= NOW() - INTERVAL '24 hours';

  IF v_recent >= 10 THEN
    RAISE EXCEPTION 'RATE_LIMIT: Maximum of 10 invite links per day reached.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invites_rate_limit ON public.invites;
CREATE TRIGGER trg_invites_rate_limit
  BEFORE INSERT ON public.invites
  FOR EACH ROW EXECUTE FUNCTION public.enforce_invite_rate_limit();

CREATE OR REPLACE FUNCTION public.lookup_invite(p_code TEXT)
RETURNS TABLE (
  id TEXT,
  code TEXT,
  creator_user_id UUID,
  creator_name TEXT,
  table_id TEXT,
  table_title TEXT,
  max_uses INTEGER,
  uses_count INTEGER,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  is_valid BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    i.id,
    i.code,
    i.creator_user_id,
    i.creator_name,
    i.table_id,
    i.table_title,
    i.max_uses,
    i.uses_count,
    i.expires_at,
    i.created_at,
    (
      i.uses_count < i.max_uses
      AND (i.expires_at IS NULL OR i.expires_at > NOW())
    ) AS is_valid
  FROM public.invites i
  WHERE i.code = upper(btrim(p_code))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_invite(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_invite(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.redeem_invite(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_invite public.invites%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to redeem an invite.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_invite
  FROM public.invites
  WHERE code = upper(btrim(p_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite link was not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_invite.creator_user_id = v_uid THEN
    RAISE EXCEPTION 'You cannot redeem your own invite link.' USING ERRCODE = '42501';
  END IF;

  IF v_invite.expires_at IS NOT NULL AND v_invite.expires_at <= NOW() THEN
    RAISE EXCEPTION 'This invite link has expired.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.invite_redemptions r
    WHERE r.invite_id = v_invite.id AND r.invited_user_id = v_uid
  ) THEN
    RETURN jsonb_build_object(
      'status', 'already_redeemed',
      'invite_id', v_invite.id,
      'code', v_invite.code,
      'table_id', v_invite.table_id,
      'creator_name', v_invite.creator_name
    );
  END IF;

  IF v_invite.uses_count >= v_invite.max_uses THEN
    RAISE EXCEPTION 'This invite link has reached its maximum uses.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.invite_redemptions (id, invite_id, invited_user_id)
  VALUES ('red-' || replace(gen_random_uuid()::TEXT, '-', ''), v_invite.id, v_uid);

  UPDATE public.invites
  SET uses_count = uses_count + 1
  WHERE id = v_invite.id;

  RETURN jsonb_build_object(
    'status', 'redeemed',
    'invite_id', v_invite.id,
    'code', v_invite.code,
    'table_id', v_invite.table_id,
    'creator_name', v_invite.creator_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_invite(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.redeem_invite(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_connector_user_ids()
RETURNS TABLE (user_id UUID, referral_count BIGINT)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    i.creator_user_id AS user_id,
    SUM(i.uses_count)::BIGINT AS referral_count
  FROM public.invites i
  GROUP BY i.creator_user_id
  HAVING SUM(i.uses_count) >= 3;
$$;

REVOKE ALL ON FUNCTION public.get_connector_user_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_connector_user_ids() TO anon, authenticated;

ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invites_select_own_or_admin" ON public.invites;
CREATE POLICY "invites_select_own_or_admin" ON public.invites
  FOR SELECT TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_admin());

DROP POLICY IF EXISTS "invites_insert_own" ON public.invites;
CREATE POLICY "invites_insert_own" ON public.invites
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = creator_user_id);

DROP POLICY IF EXISTS "invites_delete_own_or_admin" ON public.invites;
CREATE POLICY "invites_delete_own_or_admin" ON public.invites
  FOR DELETE TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_admin());

DROP POLICY IF EXISTS "invite_redemptions_select_involved" ON public.invite_redemptions;
CREATE POLICY "invite_redemptions_select_involved" ON public.invite_redemptions
  FOR SELECT TO authenticated
  USING (
    auth.uid() = invited_user_id
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.invites i
      WHERE i.id = invite_redemptions.invite_id AND i.creator_user_id = auth.uid()
    )
  );

-- ============================================================================
-- Migration 013: Retention Basics — Notifications, Preferences, Follows,
-- 12-Hour Waitlist Holds & Admin Retention Metrics (I14)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (
    kind IN (
      'waitlist_promoted',
      'waitlist_expired',
      'meetup_request',
      'meetup_accepted',
      'digest',
      'follow_activity',
      'system'
    )
  ),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 600),
  link_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id)
  WHERE read_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_own_select" ON public.notifications;
CREATE POLICY "notifications_own_select" ON public.notifications
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_insert" ON public.notifications;
CREATE POLICY "notifications_own_insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_update" ON public.notifications;
CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_delete" ON public.notifications;
CREATE POLICY "notifications_own_delete" ON public.notifications
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  digest_frequency TEXT NOT NULL DEFAULT 'weekly' CHECK (digest_frequency IN ('weekly', 'daily', 'off')),
  quiet_hours_start SMALLINT NOT NULL DEFAULT 22 CHECK (quiet_hours_start BETWEEN 0 AND 23),
  quiet_hours_end SMALLINT NOT NULL DEFAULT 7 CHECK (quiet_hours_end BETWEEN 0 AND 23),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_preferences_own_all" ON public.notification_preferences;
CREATE POLICY "notification_preferences_own_all" ON public.notification_preferences
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.follows (
  id TEXT PRIMARY KEY,
  follower_user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('neighborhood', 'host')),
  target_value TEXT NOT NULL CHECK (char_length(btrim(target_value)) BETWEEN 1 AND 140),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (follower_user_id, target_type, target_value)
);

CREATE INDEX IF NOT EXISTS idx_follows_follower
  ON public.follows(follower_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_follows_target
  ON public.follows(target_type, target_value);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "follows_own_all" ON public.follows;
CREATE POLICY "follows_own_all" ON public.follows
  FOR ALL TO authenticated
  USING (auth.uid() = follower_user_id)
  WITH CHECK (auth.uid() = follower_user_id);

DROP POLICY IF EXISTS "follows_admin_select" ON public.follows;
CREATE POLICY "follows_admin_select" ON public.follows
  FOR SELECT TO authenticated
  USING (public.is_admin());

ALTER TABLE public.table_rsvps
  ADD COLUMN IF NOT EXISTS promoted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_table_rsvps_waitlist_queue
  ON public.table_rsvps(table_id, kind, created_at ASC);

CREATE OR REPLACE FUNCTION public.promote_waitlist_candidate(p_table_id TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_candidate public.table_rsvps%ROWTYPE;
  v_place_name TEXT;
  v_expires TIMESTAMPTZ := NOW() + INTERVAL '12 hours';
BEGIN
  SELECT * INTO v_candidate
  FROM public.table_rsvps
  WHERE table_id = p_table_id
    AND kind = 'waitlist'
    AND promoted_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  UPDATE public.table_rsvps
  SET promoted_at = NOW(),
      hold_expires_at = v_expires
  WHERE id = v_candidate.id;

  SELECT place_name INTO v_place_name
  FROM public.open_tables
  WHERE id = p_table_id;

  INSERT INTO public.notifications (
    id,
    user_id,
    kind,
    title,
    body,
    link_url,
    metadata
  )
  VALUES (
    'notif-' || replace(gen_random_uuid()::TEXT, '-', ''),
    v_candidate.user_id,
    'waitlist_promoted',
    'A seat opened at ' || COALESCE(NULLIF(v_place_name, ''), 'an open table'),
    'You are first on the waitlist. Claim your seat within 12 hours before it passes to the next neighbor.',
    '/tables/' || p_table_id,
    jsonb_build_object(
      'table_id', p_table_id,
      'hold_expires_at', v_expires
    )
  );

  RETURN v_candidate.user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.promote_waitlist_candidate(TEXT) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.trg_promote_waitlist_on_leave()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.kind = 'joined' THEN
    PERFORM public.promote_waitlist_candidate(OLD.table_id);
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_table_rsvps_promote_waitlist ON public.table_rsvps;
CREATE TRIGGER trg_table_rsvps_promote_waitlist
  AFTER DELETE ON public.table_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.trg_promote_waitlist_on_leave();

CREATE OR REPLACE FUNCTION public.accept_waitlist_hold(p_table_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_waitlist public.table_rsvps%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_waitlist
  FROM public.table_rsvps
  WHERE table_id = p_table_id
    AND user_id = v_uid
    AND kind = 'waitlist'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No waitlist entry found for this open table.' USING ERRCODE = 'P0002';
  END IF;

  IF v_waitlist.hold_expires_at IS NULL THEN
    RAISE EXCEPTION 'This waitlist spot has not been promoted yet.' USING ERRCODE = 'P0001';
  END IF;

  IF v_waitlist.hold_expires_at <= NOW() THEN
    DELETE FROM public.table_rsvps WHERE id = v_waitlist.id;
    PERFORM public.promote_waitlist_candidate(p_table_id);
    RAISE EXCEPTION 'Your 12-hour seat hold expired and moved to the next neighbor.' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.table_rsvps
  WHERE table_id = p_table_id
    AND user_id = v_uid
    AND kind = 'joined'
    AND id <> v_waitlist.id;

  UPDATE public.table_rsvps
  SET kind = 'joined',
      hold_expires_at = NULL
  WHERE id = v_waitlist.id;

  UPDATE public.notifications
  SET read_at = NOW()
  WHERE user_id = v_uid
    AND kind = 'waitlist_promoted'
    AND metadata->>'table_id' = p_table_id
    AND read_at IS NULL;

  RETURN jsonb_build_object(
    'claimed', TRUE,
    'table_id', p_table_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_waitlist_hold(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_waitlist_hold(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.expire_waitlist_holds()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expired RECORD;
  v_count INTEGER := 0;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin or service access required.' USING ERRCODE = '42501';
  END IF;

  FOR v_expired IN
    SELECT id, user_id, table_id
    FROM public.table_rsvps
    WHERE kind = 'waitlist'
      AND hold_expires_at IS NOT NULL
      AND hold_expires_at <= NOW()
    FOR UPDATE SKIP LOCKED
  LOOP
    DELETE FROM public.table_rsvps WHERE id = v_expired.id;
    INSERT INTO public.notifications (id, user_id, kind, title, body, link_url, metadata)
    VALUES (
      'notif-' || replace(gen_random_uuid()::TEXT, '-', ''),
      v_expired.user_id,
      'waitlist_expired',
      'Waitlist seat hold expired',
      'Your 12-hour hold passed to the next neighbor on the waitlist.',
      '/tables/' || v_expired.table_id,
      jsonb_build_object('table_id', v_expired.table_id)
    );
    PERFORM public.promote_waitlist_candidate(v_expired.table_id);
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_waitlist_holds() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_waitlist_holds() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_retention_metrics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
DECLARE
  v_d7_eligible BIGINT := 0;
  v_d7_returned BIGINT := 0;
  v_d30_eligible BIGINT := 0;
  v_d30_returned BIGINT := 0;
  v_waitlist_promoted BIGINT := 0;
  v_waitlist_active_holds BIGINT := 0;
  v_waitlist_total BIGINT := 0;
  v_notifications_total BIGINT := 0;
  v_notifications_unread BIGINT := 0;
  v_follows_total BIGINT := 0;
  v_unique_followers BIGINT := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE created_at <= NOW() - INTERVAL '7 days'),
    COUNT(*) FILTER (
      WHERE created_at <= NOW() - INTERVAL '7 days'
        AND last_sign_in_at IS NOT NULL
        AND last_sign_in_at >= created_at + INTERVAL '6 days'
    ),
    COUNT(*) FILTER (WHERE created_at <= NOW() - INTERVAL '30 days'),
    COUNT(*) FILTER (
      WHERE created_at <= NOW() - INTERVAL '30 days'
        AND last_sign_in_at IS NOT NULL
        AND last_sign_in_at >= created_at + INTERVAL '25 days'
    )
  INTO v_d7_eligible, v_d7_returned, v_d30_eligible, v_d30_returned
  FROM auth.users;

  SELECT
    COUNT(*) FILTER (WHERE kind = 'waitlist'),
    COUNT(*) FILTER (WHERE promoted_at IS NOT NULL),
    COUNT(*) FILTER (
      WHERE kind = 'waitlist'
        AND hold_expires_at IS NOT NULL
        AND hold_expires_at > NOW()
    )
  INTO v_waitlist_total, v_waitlist_promoted, v_waitlist_active_holds
  FROM public.table_rsvps;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE read_at IS NULL)
  INTO v_notifications_total, v_notifications_unread
  FROM public.notifications;

  SELECT
    COUNT(*),
    COUNT(DISTINCT follower_user_id)
  INTO v_follows_total, v_unique_followers
  FROM public.follows;

  RETURN jsonb_build_object(
    'd7_eligible_users', v_d7_eligible,
    'd7_returned_users', v_d7_returned,
    'd7_retention_pct', CASE WHEN v_d7_eligible > 0 THEN ROUND((v_d7_returned::NUMERIC / v_d7_eligible::NUMERIC) * 100, 1) ELSE 0 END,
    'd30_eligible_users', v_d30_eligible,
    'd30_returned_users', v_d30_returned,
    'd30_retention_pct', CASE WHEN v_d30_eligible > 0 THEN ROUND((v_d30_returned::NUMERIC / v_d30_eligible::NUMERIC) * 100, 1) ELSE 0 END,
    'waitlist_total_count', v_waitlist_total,
    'waitlist_promoted_count', v_waitlist_promoted,
    'waitlist_active_holds_count', v_waitlist_active_holds,
    'notifications_total', v_notifications_total,
    'notifications_unread', v_notifications_unread,
    'follows_total', v_follows_total,
    'unique_followers', v_unique_followers
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_retention_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_retention_metrics() TO authenticated;

