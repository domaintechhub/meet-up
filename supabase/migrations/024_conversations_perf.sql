-- 024_conversations_perf.sql
-- Preserve reported production perf fixes in repo; safe to re-run. Not applied.
-- Adds missing FK indexes + evaluates session `auth.uid()` once per query in
-- conversations RLS. Access rules preserved exactly. No policy broadening.

-- Foreign-key indexes (reported added in DB; keep repo reproducible)
BEGIN;
CREATE INDEX IF NOT EXISTS idx_invites_table_id
  ON public.invites(table_id);

CREATE INDEX IF NOT EXISTS idx_meetup_followups_table_id
  ON public.meetup_followups(table_id);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_person_id
  ON public.meetup_requests(person_id);

CREATE INDEX IF NOT EXISTS idx_reviews_author_user_id
  ON public.reviews(author_user_id);

-- Existing conversation participation indexes (already present; no duplicates)
CREATE INDEX IF NOT EXISTS idx_conversations_sender
  ON public.conversations(sender_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_recipient
  ON public.conversations(recipient_user_id, updated_at DESC);

-- Conversations SELECT: same checks, session auth uid evaluated once.
DROP POLICY IF EXISTS "conversations_participant_select" ON public.conversations;
CREATE POLICY "conversations_participant_select" ON public.conversations
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = sender_user_id
    OR (SELECT auth.uid()) = recipient_user_id
    OR (SELECT public.is_admin())
  );

-- Conversations UPDATE read: same checks USING + WITH CHECK; session auth uid
-- evaluated once per check instead of per row; policy result preserved.
DROP POLICY IF EXISTS "conversations_participant_update_read" ON public.conversations;
CREATE POLICY "conversations_participant_update_read" ON public.conversations
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = sender_user_id
    OR (SELECT auth.uid()) = recipient_user_id
    OR (SELECT public.is_admin())
  )
  WITH CHECK (
    (SELECT auth.uid()) = sender_user_id
    OR (SELECT auth.uid()) = recipient_user_id
    OR (SELECT public.is_admin())
  );

COMMIT;
