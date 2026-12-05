-- ============================================================================
-- ThirdPlace Kenya: Supabase Database & Storage Schema (User-Scoped RLS)
-- Paste and run this script in Supabase Dashboard -> SQL Editor.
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

-- ----------------------------------------------------------------------------
-- 1. Neighbors (user-posted availability & meetup profile cards)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.neighbors (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  initials TEXT,
  avatar_url TEXT,
  neighborhood TEXT NOT NULL,
  coords JSONB,
  distance_label TEXT NOT NULL DEFAULT '',
  member_since TEXT NOT NULL DEFAULT '',
  member_since_iso TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  status_label TEXT NOT NULL DEFAULT 'Available',
  free_today BOOLEAN NOT NULL DEFAULT FALSE,
  card_bio TEXT NOT NULL,
  full_bio TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  detail_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_time TEXT NOT NULL,
  next_time_iso TEXT NOT NULL,
  default_spot TEXT NOT NULL,
  open_times JSONB NOT NULL DEFAULT '[]'::jsonb,
  favorite_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  contact_email TEXT,
  contact_phone TEXT,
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
-- 2. Open Tables (user-hosted community meetups & neighborhood spots)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.open_tables (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  place_name TEXT NOT NULL,
  city TEXT NOT NULL,
  area TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  coords JSONB,
  category TEXT NOT NULL,
  location_and_time TEXT NOT NULL,
  schedule TEXT NOT NULL,
  schedule_iso TEXT,
  going_count TEXT NOT NULL DEFAULT '1 going',
  going_num INTEGER NOT NULL DEFAULT 1,
  capacity INTEGER,
  entry_fee_kes INTEGER DEFAULT 0,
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
-- 4. Meetup Requests (sent requests & status per authenticated user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetup_requests (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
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
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_user_id ON public.meetup_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_meetup_requests_created_at ON public.meetup_requests (created_at DESC);

DROP TRIGGER IF EXISTS trg_meetup_requests_updated_at ON public.meetup_requests;
CREATE TRIGGER trg_meetup_requests_updated_at
  BEFORE UPDATE ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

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
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_safety_reports_user_id ON public.safety_reports (user_id);

DROP TRIGGER IF EXISTS trg_safety_reports_updated_at ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_updated_at
  BEFORE UPDATE ON public.safety_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Enable Row Level Security (RLS) & Auth-Scoped Policies
-- ============================================================================
ALTER TABLE public.neighbors ENABLE ROW LEVEL SECURITY;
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

-- Private user-owned tables: strictly accessible only by the row owner (auth.uid() = user_id)
DROP POLICY IF EXISTS "table_rsvps_own_all" ON public.table_rsvps;
CREATE POLICY "table_rsvps_own_all" ON public.table_rsvps
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "meetup_requests_own_all" ON public.meetup_requests;
CREATE POLICY "meetup_requests_own_all" ON public.meetup_requests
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
-- 8. Storage bucket for neighbor profile photos
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_authenticated_upload" ON storage.objects;
CREATE POLICY "avatars_authenticated_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;
CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
