-- ============================================================================
-- Migration 018: per-event notification deduplication (atomic claims)
-- Run after 017. Safe on empty + existing databases.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notification_events (
  id BIGSERIAL PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  request_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('created','accepted','declined','card_removed')),
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_events_request ON public.notification_events(request_id);
CREATE INDEX IF NOT EXISTS idx_notification_events_created_at ON public.notification_events(created_at DESC);

ALTER TABLE public.notification_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_notification_event(p_event_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row_count INTEGER;
BEGIN
  IF p_event_key IS NULL OR p_event_key = '' OR char_length(p_event_key) > 240 THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.notification_events(event_key, request_id, event_type, claimed_at)
  VALUES (
    p_event_key,
    split_part(p_event_key, ':', 1),
    split_part(p_event_key, ':', 2),
    NOW()
  )
  ON CONFLICT (event_key) DO NOTHING;

  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  RETURN v_row_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_notification_event(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notification_event(text) TO service_role;
