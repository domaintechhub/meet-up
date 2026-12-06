-- ============================================================================
-- Migration 001: Separate Private Neighbor Contacts from Public Directory Row
-- Run in Supabase Dashboard -> SQL Editor (or via Supabase CLI).
--
-- Audit note on open_tables:
--   open_tables.contact_method, contact_detail (public website URL), and
--   contact_verify_note describe public venue contact channels (e.g., cafes,
--   parks, museums) and remain intentionally public on open_tables.
-- ============================================================================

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

-- Backfill any existing contact_email / contact_phone before dropping columns
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'neighbors' AND column_name = 'contact_email'
  ) OR EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'neighbors' AND column_name = 'contact_phone'
  ) THEN
    EXECUTE $sql$
      INSERT INTO public.neighbor_contacts (neighbor_id, user_id, contact_email, contact_phone)
      SELECT id, user_id, contact_email, contact_phone
      FROM public.neighbors
      WHERE contact_email IS NOT NULL OR contact_phone IS NOT NULL
      ON CONFLICT (neighbor_id) DO UPDATE
        SET contact_email = COALESCE(EXCLUDED.contact_email, public.neighbor_contacts.contact_email),
            contact_phone = COALESCE(EXCLUDED.contact_phone, public.neighbor_contacts.contact_phone)
    $sql$;
  END IF;
END
$$;

ALTER TABLE public.neighbors
  DROP COLUMN IF EXISTS contact_email,
  DROP COLUMN IF EXISTS contact_phone;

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

-- If admin RBAC table already exists, ensure admins can also manage neighbor_contacts
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'is_admin'
  ) THEN
    DROP POLICY IF EXISTS "neighbor_contacts_admin_all" ON public.neighbor_contacts;
    CREATE POLICY "neighbor_contacts_admin_all" ON public.neighbor_contacts
      FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END
$$;
