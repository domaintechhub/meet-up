-- ============================================================================
-- Migration 011: In-App Messaging After Meetup Request Accept (I10)
-- Run AFTER 010_meetup_followup.sql.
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

-- Auto-create / open conversation when meetup_request transitions to 'accepted',
-- and lock it if cancelled or declined later.
CREATE OR REPLACE FUNCTION public.sync_conversation_for_meetup_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'accepted' THEN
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
      'conv-' || NEW.id,
      NEW.id,
      NEW.user_id,
      NEW.recipient_user_id,
      NEW.person_id,
      NEW.person_name,
      NEW.spot,
      NEW.slot_label,
      CASE
        WHEN public.is_conversation_blocked(NEW.user_id, NEW.recipient_user_id, NEW.person_id)
          THEN 'locked'
        ELSE 'open'
      END
    )
    ON CONFLICT (request_id) DO UPDATE
      SET status = CASE
            WHEN public.is_conversation_blocked(NEW.user_id, NEW.recipient_user_id, NEW.person_id)
              THEN 'locked'
            ELSE 'open'
          END,
          updated_at = NOW();
  ELSIF NEW.status IN ('cancelled', 'declined') THEN
    UPDATE public.conversations
    SET status = 'locked',
        updated_at = NOW()
    WHERE request_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_meetup_request_sync_conversation ON public.meetup_requests;
CREATE TRIGGER trg_meetup_request_sync_conversation
  AFTER INSERT OR UPDATE OF status ON public.meetup_requests
  FOR EACH ROW EXECUTE FUNCTION public.sync_conversation_for_meetup_request();

-- Backfill conversations for already-accepted meetup requests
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
ON CONFLICT (request_id) DO NOTHING;

-- Lock conversations automatically when a neighbor is blocked
CREATE OR REPLACE FUNCTION public.lock_conversations_on_block()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations c
  SET status = 'locked',
      updated_at = NOW()
  WHERE c.status = 'open'
    AND (c.sender_user_id = NEW.user_id OR c.recipient_user_id = NEW.user_id)
    AND (
      c.person_id = NEW.person_id
      OR EXISTS (
        SELECT 1 FROM public.neighbors n
        WHERE n.id = NEW.person_id
          AND (n.user_id = c.sender_user_id OR n.user_id = c.recipient_user_id)
      )
    );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_blocked_neighbors_lock_conversations ON public.blocked_neighbors;
CREATE TRIGGER trg_blocked_neighbors_lock_conversations
  AFTER INSERT ON public.blocked_neighbors
  FOR EACH ROW EXECUTE FUNCTION public.lock_conversations_on_block();

-- Enforce message send rules (participant, open thread, unblocked, 60 msgs/hour rate limit)
CREATE OR REPLACE FUNCTION public.enforce_message_send_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conv public.conversations%ROWTYPE;
  v_recent_count INTEGER := 0;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_conv
  FROM public.conversations
  WHERE id = NEW.conversation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversation not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NEW.sender_user_id <> v_conv.sender_user_id AND NEW.sender_user_id <> v_conv.recipient_user_id THEN
    RAISE EXCEPTION 'Only meetup participants can send messages here.' USING ERRCODE = '42501';
  END IF;

  IF v_conv.status <> 'open'
     OR public.is_conversation_blocked(v_conv.sender_user_id, v_conv.recipient_user_id, v_conv.person_id) THEN
    RAISE EXCEPTION 'This conversation is closed.' USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_recent_count
  FROM public.messages m
  WHERE m.sender_user_id = NEW.sender_user_id
    AND m.created_at >= NOW() - INTERVAL '1 hour';

  IF v_recent_count >= 60 THEN
    RAISE EXCEPTION 'RATE_LIMIT: Message limit reached (60 per hour). Please try again shortly.'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.is_flagged := FALSE;
  NEW.flag_reason := NULL;

  UPDATE public.conversations
  SET updated_at = NOW()
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_send_rules ON public.messages;
CREATE TRIGGER trg_messages_send_rules
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_message_send_rules();

-- RLS Policies
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations_participant_select" ON public.conversations;
CREATE POLICY "conversations_participant_select" ON public.conversations
  FOR SELECT TO authenticated
  USING (
    auth.uid() = sender_user_id
    OR auth.uid() = recipient_user_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "conversations_participant_update_read" ON public.conversations;
CREATE POLICY "conversations_participant_update_read" ON public.conversations
  FOR UPDATE TO authenticated
  USING (auth.uid() = sender_user_id OR auth.uid() = recipient_user_id OR public.is_admin())
  WITH CHECK (auth.uid() = sender_user_id OR auth.uid() = recipient_user_id OR public.is_admin());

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

-- Enable Realtime on conversations & messages
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
  END IF;
END
$$;
