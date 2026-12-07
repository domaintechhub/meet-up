-- ============================================================================
-- Migration 010: Post-Meetup Check-In Followups & Time-Gated Reviews (I9)
-- Run AFTER 009_availability.sql.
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

-- ============================================================================
-- Reviews Table (1 review per accepted meetup per participant, time-gated)
-- ============================================================================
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

CREATE OR REPLACE FUNCTION public.enforce_review_eligibility()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.meetup_requests%ROWTYPE;
  v_has_followup BOOLEAN := FALSE;
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.author_user_id <> OLD.author_user_id
       OR NEW.request_id <> OLD.request_id
       OR NEW.target_type <> OLD.target_type
       OR NEW.target_id <> OLD.target_id
       OR NEW.is_hidden <> OLD.is_hidden THEN
      RAISE EXCEPTION 'Review ownership or moderation fields cannot be changed.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  SELECT * INTO v_req
  FROM public.meetup_requests
  WHERE id = NEW.request_id;

  IF NOT FOUND OR v_req.status <> 'accepted' THEN
    RAISE EXCEPTION 'Reviews are only allowed for accepted meetups.' USING ERRCODE = '42501';
  END IF;

  IF NEW.author_user_id <> v_req.user_id AND NEW.author_user_id <> v_req.recipient_user_id THEN
    RAISE EXCEPTION 'Only meetup participants can leave a review.' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.meetup_followups f
    WHERE f.request_id = NEW.request_id
      AND f.user_id = NEW.author_user_id
      AND f.did_meet = TRUE
  ) INTO v_has_followup;

  IF v_req.slot_iso > NOW() AND NOT v_has_followup THEN
    RAISE EXCEPTION 'You can review after the scheduled meetup time or after confirming you met.' USING ERRCODE = '42501';
  END IF;

  NEW.is_flagged := FALSE;
  NEW.is_hidden := FALSE;
  NEW.flag_reason := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_review_eligibility ON public.reviews;
CREATE TRIGGER trg_enforce_review_eligibility
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.enforce_review_eligibility();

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

CREATE OR REPLACE FUNCTION public.flag_review(p_review_id TEXT, p_reason TEXT DEFAULT 'Flagged by neighbor')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.reviews
  SET is_flagged = TRUE,
      flag_reason = left(coalesce(nullif(trim(p_reason), ''), 'Flagged by neighbor'), 250)
  WHERE id = p_review_id;
END;
$$;

REVOKE ALL ON FUNCTION public.flag_review(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.flag_review(TEXT, TEXT) TO authenticated;
