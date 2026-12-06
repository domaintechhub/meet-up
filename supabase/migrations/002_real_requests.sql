-- ============================================================================
-- Migration 002: Real Two-Way Meetup Requests, Strict Status Transitions &
-- Contact Sharing Upon Acceptance
-- Run AFTER 001_private_contacts.sql.
-- ============================================================================

ALTER TABLE public.meetup_requests
  ADD COLUMN IF NOT EXISTS recipient_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Backfill recipient_user_id from the target neighbor card's owner
UPDATE public.meetup_requests mr
SET recipient_user_id = n.user_id
FROM public.neighbors n
WHERE mr.person_id = n.id
  AND mr.recipient_user_id IS NULL;

-- Remove orphaned requests that have no valid recipient or point to self
DELETE FROM public.meetup_requests
WHERE recipient_user_id IS NULL
   OR user_id = recipient_user_id;

ALTER TABLE public.meetup_requests
  ALTER COLUMN recipient_user_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_meetup_requests_recipient_user_id
  ON public.meetup_requests (recipient_user_id);

ALTER TABLE public.meetup_requests
  DROP CONSTRAINT IF EXISTS chk_meetup_requests_no_self;
ALTER TABLE public.meetup_requests
  ADD CONSTRAINT chk_meetup_requests_no_self CHECK (user_id <> recipient_user_id);

-- Deduplicate any existing duplicate pending requests before adding unique partial index
WITH ranked_pending AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY user_id, person_id ORDER BY created_at DESC) AS rn
  FROM public.meetup_requests
  WHERE status = 'pending'
)
DELETE FROM public.meetup_requests mr
USING ranked_pending rp
WHERE mr.id = rp.id AND rp.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_meetup_requests_unique_pending
  ON public.meetup_requests (user_id, person_id)
  WHERE status = 'pending';

-- Replace permissive requester-only policy with participant-scoped policies
DROP POLICY IF EXISTS "meetup_requests_own_all" ON public.meetup_requests;
DROP POLICY IF EXISTS "meetup_requests_select_participant" ON public.meetup_requests;
DROP POLICY IF EXISTS "meetup_requests_insert_requester" ON public.meetup_requests;
DROP POLICY IF EXISTS "meetup_requests_update_participant" ON public.meetup_requests;

CREATE POLICY "meetup_requests_select_participant" ON public.meetup_requests
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = recipient_user_id);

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

-- Enforce immutable request metadata and legal state transitions on UPDATE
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

-- Grant SELECT on neighbor_contacts ONLY when an accepted request links the viewer & contact owner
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

-- Ensure realtime emits updates for meetup_requests and neighbor_contacts
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'meetup_requests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.meetup_requests;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'neighbor_contacts'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.neighbor_contacts;
    END IF;
  END IF;
END
$$;
