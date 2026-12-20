-- ============================================================================
-- Migration 033: Ensure Realtime Delivery & Self-Healing Conversation Rows
--
-- Fixes three backend causes of users not receiving each other's messages:
--   1. Ensures public.meetup_requests, public.conversations, and public.messages
--      are all in the supabase_realtime publication.
--   2. Backfills any accepted meetup_requests missing a conversations row.
--   3. Adds public.ensure_conversation_for_request(p_request_id) so either
--      participant of an accepted request can safely recover a missing
--      conversation row without weakening RLS.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

-- 1. Backfill any accepted meetup requests that are missing a conversation row
INSERT INTO public.conversations (
  id,
  request_id,
  sender_user_id,
  recipient_user_id,
  person_id,
  person_name,
  spot,
  slot_label,
  status
)
SELECT
  'conv-' || mr.id,
  mr.id,
  mr.user_id,
  mr.recipient_user_id,
  mr.person_id,
  mr.person_name,
  mr.spot,
  mr.slot_label,
  CASE
    WHEN public.is_conversation_blocked(mr.user_id, mr.recipient_user_id, mr.person_id)
      THEN 'locked'
    ELSE 'open'
  END
FROM public.meetup_requests mr
WHERE mr.status = 'accepted'
  AND mr.user_id IS NOT NULL
  AND mr.recipient_user_id IS NOT NULL
  AND mr.user_id <> mr.recipient_user_id
ON CONFLICT (request_id) DO NOTHING;

-- 2. Participant-only self-healing RPC to ensure a conversation row exists
CREATE OR REPLACE FUNCTION public.ensure_conversation_for_request(p_request_id TEXT)
RETURNS public.conversations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_req public.meetup_requests%ROWTYPE;
  v_conv public.conversations%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req
  FROM public.meetup_requests
  WHERE id = p_request_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_uid <> v_req.user_id AND v_uid <> v_req.recipient_user_id THEN
    RAISE EXCEPTION 'Only meetup participants can access this conversation.' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'accepted' THEN
    SELECT * INTO v_conv FROM public.conversations WHERE request_id = v_req.id;
    RETURN v_conv;
  END IF;

  INSERT INTO public.conversations (
    id,
    request_id,
    sender_user_id,
    recipient_user_id,
    person_id,
    person_name,
    spot,
    slot_label,
    status
  )
  VALUES (
    'conv-' || v_req.id,
    v_req.id,
    v_req.user_id,
    v_req.recipient_user_id,
    v_req.person_id,
    v_req.person_name,
    v_req.spot,
    v_req.slot_label,
    CASE
      WHEN public.is_conversation_blocked(v_req.user_id, v_req.recipient_user_id, v_req.person_id)
        THEN 'locked'
      ELSE 'open'
    END
  )
  ON CONFLICT (request_id) DO UPDATE
    SET updated_at = public.conversations.updated_at
  RETURNING * INTO v_conv;

  RETURN v_conv;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_conversation_for_request(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_conversation_for_request(TEXT) TO authenticated;

-- 3. Ensure Realtime publication covers meetup_requests, conversations, and messages
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'meetup_requests'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.meetup_requests';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'conversations'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'messages'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.messages';
    END IF;
  END IF;
END
$$;

COMMIT;
