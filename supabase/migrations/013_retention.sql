-- ============================================================================
-- Migration 013: Retention Basics — Notifications, Preferences, Follows,
-- 12-Hour Waitlist Holds & Admin Retention Metrics (I14)
-- ============================================================================

-- 1. In-App Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (
    kind IN (
      'waitlist_promoted',
      'waitlist_expired',
      'meetup_request',
      'meetup_accepted',
      'digest',
      'follow_activity',
      'system'
    )
  ),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 600),
  link_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id)
  WHERE read_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_own_select" ON public.notifications;
CREATE POLICY "notifications_own_select" ON public.notifications
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_insert" ON public.notifications;
CREATE POLICY "notifications_own_insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_update" ON public.notifications;
CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_delete" ON public.notifications;
CREATE POLICY "notifications_own_delete" ON public.notifications
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 2. Notification Preferences (channels, digest cadence, quiet hours)
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  digest_frequency TEXT NOT NULL DEFAULT 'weekly' CHECK (digest_frequency IN ('weekly', 'daily', 'off')),
  quiet_hours_start SMALLINT NOT NULL DEFAULT 22 CHECK (quiet_hours_start BETWEEN 0 AND 23),
  quiet_hours_end SMALLINT NOT NULL DEFAULT 7 CHECK (quiet_hours_end BETWEEN 0 AND 23),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_preferences_own_all" ON public.notification_preferences;
CREATE POLICY "notification_preferences_own_all" ON public.notification_preferences
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Followed Neighborhoods & Hosts
CREATE TABLE IF NOT EXISTS public.follows (
  id TEXT PRIMARY KEY,
  follower_user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('neighborhood', 'host')),
  target_value TEXT NOT NULL CHECK (char_length(btrim(target_value)) BETWEEN 1 AND 140),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (follower_user_id, target_type, target_value)
);

CREATE INDEX IF NOT EXISTS idx_follows_follower
  ON public.follows(follower_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_follows_target
  ON public.follows(target_type, target_value);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "follows_own_all" ON public.follows;
CREATE POLICY "follows_own_all" ON public.follows
  FOR ALL TO authenticated
  USING (auth.uid() = follower_user_id)
  WITH CHECK (auth.uid() = follower_user_id);

DROP POLICY IF EXISTS "follows_admin_select" ON public.follows;
CREATE POLICY "follows_admin_select" ON public.follows
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- 4. Waitlist 12-Hour Hold Columns & Automatic Seat Promotion
ALTER TABLE public.table_rsvps
  ADD COLUMN IF NOT EXISTS promoted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_table_rsvps_waitlist_queue
  ON public.table_rsvps(table_id, kind, created_at ASC);

CREATE OR REPLACE FUNCTION public.promote_waitlist_candidate(p_table_id TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_candidate public.table_rsvps%ROWTYPE;
  v_place_name TEXT;
  v_expires TIMESTAMPTZ := NOW() + INTERVAL '12 hours';
BEGIN
  SELECT * INTO v_candidate
  FROM public.table_rsvps
  WHERE table_id = p_table_id
    AND kind = 'waitlist'
    AND promoted_at IS NULL
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  UPDATE public.table_rsvps
  SET promoted_at = NOW(),
      hold_expires_at = v_expires
  WHERE id = v_candidate.id;

  SELECT place_name INTO v_place_name
  FROM public.open_tables
  WHERE id = p_table_id;

  INSERT INTO public.notifications (
    id,
    user_id,
    kind,
    title,
    body,
    link_url,
    metadata
  )
  VALUES (
    'notif-' || replace(gen_random_uuid()::TEXT, '-', ''),
    v_candidate.user_id,
    'waitlist_promoted',
    'A seat opened at ' || COALESCE(NULLIF(v_place_name, ''), 'an open table'),
    'You are first on the waitlist. Claim your seat within 12 hours before it passes to the next neighbor.',
    '/tables/' || p_table_id,
    jsonb_build_object(
      'table_id', p_table_id,
      'hold_expires_at', v_expires
    )
  );

  RETURN v_candidate.user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.promote_waitlist_candidate(TEXT) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.trg_promote_waitlist_on_leave()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.kind = 'joined' THEN
    PERFORM public.promote_waitlist_candidate(OLD.table_id);
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_table_rsvps_promote_waitlist ON public.table_rsvps;
CREATE TRIGGER trg_table_rsvps_promote_waitlist
  AFTER DELETE ON public.table_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.trg_promote_waitlist_on_leave();

CREATE OR REPLACE FUNCTION public.accept_waitlist_hold(p_table_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_waitlist public.table_rsvps%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_waitlist
  FROM public.table_rsvps
  WHERE table_id = p_table_id
    AND user_id = v_uid
    AND kind = 'waitlist'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No waitlist entry found for this open table.' USING ERRCODE = 'P0002';
  END IF;

  IF v_waitlist.hold_expires_at IS NULL THEN
    RAISE EXCEPTION 'This waitlist spot has not been promoted yet.' USING ERRCODE = 'P0001';
  END IF;

  IF v_waitlist.hold_expires_at <= NOW() THEN
    DELETE FROM public.table_rsvps WHERE id = v_waitlist.id;
    PERFORM public.promote_waitlist_candidate(p_table_id);
    RAISE EXCEPTION 'Your 12-hour seat hold expired and moved to the next neighbor.' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.table_rsvps
  WHERE table_id = p_table_id
    AND user_id = v_uid
    AND kind = 'joined'
    AND id <> v_waitlist.id;

  UPDATE public.table_rsvps
  SET kind = 'joined',
      hold_expires_at = NULL
  WHERE id = v_waitlist.id;

  UPDATE public.notifications
  SET read_at = NOW()
  WHERE user_id = v_uid
    AND kind = 'waitlist_promoted'
    AND metadata->>'table_id' = p_table_id
    AND read_at IS NULL;

  RETURN jsonb_build_object(
    'claimed', TRUE,
    'table_id', p_table_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_waitlist_hold(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_waitlist_hold(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.expire_waitlist_holds()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expired RECORD;
  v_count INTEGER := 0;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin or service access required.' USING ERRCODE = '42501';
  END IF;

  FOR v_expired IN
    SELECT id, user_id, table_id
    FROM public.table_rsvps
    WHERE kind = 'waitlist'
      AND hold_expires_at IS NOT NULL
      AND hold_expires_at <= NOW()
    FOR UPDATE SKIP LOCKED
  LOOP
    DELETE FROM public.table_rsvps WHERE id = v_expired.id;
    INSERT INTO public.notifications (id, user_id, kind, title, body, link_url, metadata)
    VALUES (
      'notif-' || replace(gen_random_uuid()::TEXT, '-', ''),
      v_expired.user_id,
      'waitlist_expired',
      'Waitlist seat hold expired',
      'Your 12-hour hold passed to the next neighbor on the waitlist.',
      '/tables/' || v_expired.table_id,
      jsonb_build_object('table_id', v_expired.table_id)
    );
    PERFORM public.promote_waitlist_candidate(v_expired.table_id);
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_waitlist_holds() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_waitlist_holds() TO authenticated, service_role;

-- 5. Admin Retention Metrics RPC
CREATE OR REPLACE FUNCTION public.admin_retention_metrics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
DECLARE
  v_d7_eligible BIGINT := 0;
  v_d7_returned BIGINT := 0;
  v_d30_eligible BIGINT := 0;
  v_d30_returned BIGINT := 0;
  v_waitlist_promoted BIGINT := 0;
  v_waitlist_active_holds BIGINT := 0;
  v_waitlist_total BIGINT := 0;
  v_notifications_total BIGINT := 0;
  v_notifications_unread BIGINT := 0;
  v_follows_total BIGINT := 0;
  v_unique_followers BIGINT := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE created_at <= NOW() - INTERVAL '7 days'),
    COUNT(*) FILTER (
      WHERE created_at <= NOW() - INTERVAL '7 days'
        AND last_sign_in_at IS NOT NULL
        AND last_sign_in_at >= created_at + INTERVAL '6 days'
    ),
    COUNT(*) FILTER (WHERE created_at <= NOW() - INTERVAL '30 days'),
    COUNT(*) FILTER (
      WHERE created_at <= NOW() - INTERVAL '30 days'
        AND last_sign_in_at IS NOT NULL
        AND last_sign_in_at >= created_at + INTERVAL '25 days'
    )
  INTO v_d7_eligible, v_d7_returned, v_d30_eligible, v_d30_returned
  FROM auth.users;

  SELECT
    COUNT(*) FILTER (WHERE kind = 'waitlist'),
    COUNT(*) FILTER (WHERE promoted_at IS NOT NULL),
    COUNT(*) FILTER (
      WHERE kind = 'waitlist'
        AND hold_expires_at IS NOT NULL
        AND hold_expires_at > NOW()
    )
  INTO v_waitlist_total, v_waitlist_promoted, v_waitlist_active_holds
  FROM public.table_rsvps;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE read_at IS NULL)
  INTO v_notifications_total, v_notifications_unread
  FROM public.notifications;

  SELECT
    COUNT(*),
    COUNT(DISTINCT follower_user_id)
  INTO v_follows_total, v_unique_followers
  FROM public.follows;

  RETURN jsonb_build_object(
    'd7_eligible_users', v_d7_eligible,
    'd7_returned_users', v_d7_returned,
    'd7_retention_pct', CASE WHEN v_d7_eligible > 0 THEN ROUND((v_d7_returned::NUMERIC / v_d7_eligible::NUMERIC) * 100, 1) ELSE 0 END,
    'd30_eligible_users', v_d30_eligible,
    'd30_returned_users', v_d30_returned,
    'd30_retention_pct', CASE WHEN v_d30_eligible > 0 THEN ROUND((v_d30_returned::NUMERIC / v_d30_eligible::NUMERIC) * 100, 1) ELSE 0 END,
    'waitlist_total_count', v_waitlist_total,
    'waitlist_promoted_count', v_waitlist_promoted,
    'waitlist_active_holds_count', v_waitlist_active_holds,
    'notifications_total', v_notifications_total,
    'notifications_unread', v_notifications_unread,
    'follows_total', v_follows_total,
    'unique_followers', v_unique_followers
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_retention_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_retention_metrics() TO authenticated;
