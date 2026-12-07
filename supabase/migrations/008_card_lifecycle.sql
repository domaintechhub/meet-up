-- ============================================================================
-- Migration 008: Card Lifecycle (Owner-Only Delete Cleanup, Contact Grant
--                Revocation & Polite Request Cancellation)
-- Run AFTER 007_places.sql.
-- ============================================================================

-- 1. Scope accepted neighbor_contacts grant strictly to the card whose request
--    was accepted so deleting/cancelling that card's requests revokes access.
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

-- 2. Allow internal card-delete cleanup trigger/RPC to cancel active requests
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

-- 3. Owner-only card deletion RPC:
--    - Verifies auth.uid() owns the card
--    - Cancels all pending & accepted requests tied to the card (revoking grants)
--    - Deletes neighbor_contacts & neighbors row
--    - Returns affected request IDs so the client can trigger polite notifications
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
  WHERE person_id = p_person_id
    AND status = 'pending';

  SELECT COALESCE(array_agg(id), ARRAY[]::TEXT[]) INTO v_revoked_accepted_ids
  FROM public.meetup_requests
  WHERE person_id = p_person_id
    AND status = 'accepted';

  PERFORM set_config('thirdplace.card_delete_cleanup', '1', TRUE);

  UPDATE public.meetup_requests
  SET status = 'cancelled'
  WHERE person_id = p_person_id
    AND status IN ('pending', 'accepted');

  DELETE FROM public.neighbor_contacts
  WHERE neighbor_id = p_person_id
    AND user_id = v_uid;

  DELETE FROM public.neighbors
  WHERE id = p_person_id
    AND user_id = v_uid;

  RETURN jsonb_build_object(
    'deleted', TRUE,
    'cancelled_pending_ids', to_jsonb(v_cancelled_pending_ids),
    'revoked_accepted_ids', to_jsonb(v_revoked_accepted_ids)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_neighbor_card(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_neighbor_card(TEXT) TO authenticated;
