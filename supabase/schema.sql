-- ThirdPlace Kenya — Supabase Database & Storage Schema
-- Run this script once in your Supabase Dashboard -> SQL Editor.

-- 1. Neighbors directory cards
CREATE TABLE IF NOT EXISTS public.neighbors (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  name TEXT NOT NULL,
  initials TEXT,
  avatar_url TEXT,
  neighborhood TEXT NOT NULL,
  coords JSONB,
  distance_label TEXT NOT NULL DEFAULT '',
  member_since TEXT NOT NULL DEFAULT '',
  member_since_iso TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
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
  contact_phone TEXT
);

CREATE INDEX IF NOT EXISTS idx_neighbors_created_at ON public.neighbors (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_neighbors_neighborhood ON public.neighbors (neighborhood);
CREATE INDEX IF NOT EXISTS idx_neighbors_client_id ON public.neighbors (client_id);

-- 2. Open tables & hosted community places
CREATE TABLE IF NOT EXISTS public.open_tables (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_open_tables_created_at ON public.open_tables (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_open_tables_city ON public.open_tables (city);

-- 3. Table RSVPs (joined seats & waitlists per browser/client)
CREATE TABLE IF NOT EXISTS public.table_rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('joined', 'waitlist')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (table_id, client_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_table_rsvps_client_id ON public.table_rsvps (client_id);

-- 4. Meetup requests ("Say hello" / "Suggest a meetup")
CREATE TABLE IF NOT EXISTS public.meetup_requests (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  person_avatar_url TEXT,
  neighborhood TEXT NOT NULL,
  spot TEXT NOT NULL,
  slot_label TEXT NOT NULL,
  slot_iso TEXT NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_client_id ON public.meetup_requests (client_id);
CREATE INDEX IF NOT EXISTS idx_meetup_requests_created_at ON public.meetup_requests (created_at DESC);

-- 5. Saved neighbors & open tables
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('person', 'table')),
  target_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_client_id ON public.favorites (client_id);

-- 6. Blocked neighbors
CREATE TABLE IF NOT EXISTS public.blocked_neighbors (
  client_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (client_id, person_id)
);

-- 7. Safety reports
CREATE TABLE IF NOT EXISTS public.safety_reports (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS) across all tables
ALTER TABLE public.neighbors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.open_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_neighbors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_reports ENABLE ROW LEVEL SECURITY;

-- Public directory policies (note: if you add Supabase Auth later, tighten write policies using auth.uid())
DROP POLICY IF EXISTS "neighbors_select_public" ON public.neighbors;
CREATE POLICY "neighbors_select_public" ON public.neighbors
  FOR SELECT USING (status = 'active');

DROP POLICY IF EXISTS "neighbors_insert_public" ON public.neighbors;
CREATE POLICY "neighbors_insert_public" ON public.neighbors
  FOR INSERT WITH CHECK (char_length(name) >= 2 AND char_length(card_bio) >= 20);

DROP POLICY IF EXISTS "neighbors_delete_public" ON public.neighbors;
CREATE POLICY "neighbors_delete_public" ON public.neighbors
  FOR DELETE USING (true);

DROP POLICY IF EXISTS "open_tables_select_public" ON public.open_tables;
CREATE POLICY "open_tables_select_public" ON public.open_tables
  FOR SELECT USING (status <> 'cancelled');

DROP POLICY IF EXISTS "open_tables_insert_public" ON public.open_tables;
CREATE POLICY "open_tables_insert_public" ON public.open_tables
  FOR INSERT WITH CHECK (char_length(title) >= 2 AND char_length(place_name) >= 2);

DROP POLICY IF EXISTS "table_rsvps_all_public" ON public.table_rsvps;
CREATE POLICY "table_rsvps_all_public" ON public.table_rsvps
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "meetup_requests_all_public" ON public.meetup_requests;
CREATE POLICY "meetup_requests_all_public" ON public.meetup_requests
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "favorites_all_public" ON public.favorites;
CREATE POLICY "favorites_all_public" ON public.favorites
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "blocked_neighbors_all_public" ON public.blocked_neighbors;
CREATE POLICY "blocked_neighbors_all_public" ON public.blocked_neighbors
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "safety_reports_insert_select" ON public.safety_reports;
CREATE POLICY "safety_reports_insert_select" ON public.safety_reports
  FOR ALL USING (true) WITH CHECK (char_length(reason) >= 1);

-- 8. Storage bucket for neighbor profile photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_public_upload" ON storage.objects;
CREATE POLICY "avatars_public_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars');
