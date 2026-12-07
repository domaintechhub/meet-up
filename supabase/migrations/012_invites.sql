-- ============================================================================
-- Migration 012: Invites, Referral Attribution & Connector Badges (I11)
-- Run AFTER 011_messages.sql.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{4,20}$'),
  creator_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  creator_name TEXT NOT NULL DEFAULT '',
  table_id TEXT REFERENCES public.open_tables(id) ON DELETE SET NULL,
  table_title TEXT,
  max_uses INTEGER NOT NULL DEFAULT 10 CHECK (max_uses BETWEEN 1 AND 100),
  uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invites_creator ON public.invites(creator_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invites_code ON public.invites(code);

CREATE TABLE IF NOT EXISTS public.invite_redemptions (
  id TEXT PRIMARY KEY,
  invite_id TEXT NOT NULL REFERENCES public.invites(id) ON DELETE CASCADE,
  invited_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (invite_id, invited_user_id)
);

CREATE INDEX IF NOT EXISTS idx_invite_redemptions_invite ON public.invite_redemptions(invite_id);
CREATE INDEX IF NOT EXISTS idx_invite_redemptions_user ON public.invite_redemptions(invited_user_id);

-- Rate-limit invite creation to max 10 codes per user per 24 hours
CREATE OR REPLACE FUNCTION public.enforce_invite_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent INTEGER := 0;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  NEW.code := upper(btrim(NEW.code));
  NEW.uses_count := 0;

  SELECT COUNT(*) INTO v_recent
  FROM public.invites
  WHERE creator_user_id = NEW.creator_user_id
    AND created_at >= NOW() - INTERVAL '24 hours';

  IF v_recent >= 10 THEN
    RAISE EXCEPTION 'RATE_LIMIT: Maximum of 10 invite links per day reached.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invites_rate_limit ON public.invites;
CREATE TRIGGER trg_invites_rate_limit
  BEFORE INSERT ON public.invites
  FOR EACH ROW EXECUTE FUNCTION public.enforce_invite_rate_limit();

-- Public sanitized invite lookup for /invite/:code landing pages (even while signed out)
CREATE OR REPLACE FUNCTION public.lookup_invite(p_code TEXT)
RETURNS TABLE (
  id TEXT,
  code TEXT,
  creator_user_id UUID,
  creator_name TEXT,
  table_id TEXT,
  table_title TEXT,
  max_uses INTEGER,
  uses_count INTEGER,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  is_valid BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    i.id,
    i.code,
    i.creator_user_id,
    i.creator_name,
    i.table_id,
    i.table_title,
    i.max_uses,
    i.uses_count,
    i.expires_at,
    i.created_at,
    (
      i.uses_count < i.max_uses
      AND (i.expires_at IS NULL OR i.expires_at > NOW())
    ) AS is_valid
  FROM public.invites i
  WHERE i.code = upper(btrim(p_code))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_invite(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_invite(TEXT) TO anon, authenticated;

-- Safe redemption RPC: enforces auth, prevents self-redemption & duplicate redemptions
CREATE OR REPLACE FUNCTION public.redeem_invite(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_invite public.invites%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to redeem an invite.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_invite
  FROM public.invites
  WHERE code = upper(btrim(p_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite link was not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_invite.creator_user_id = v_uid THEN
    RAISE EXCEPTION 'You cannot redeem your own invite link.' USING ERRCODE = '42501';
  END IF;

  IF v_invite.expires_at IS NOT NULL AND v_invite.expires_at <= NOW() THEN
    RAISE EXCEPTION 'This invite link has expired.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.invite_redemptions r
    WHERE r.invite_id = v_invite.id AND r.invited_user_id = v_uid
  ) THEN
    RETURN jsonb_build_object(
      'status', 'already_redeemed',
      'invite_id', v_invite.id,
      'code', v_invite.code,
      'table_id', v_invite.table_id,
      'creator_name', v_invite.creator_name
    );
  END IF;

  IF v_invite.uses_count >= v_invite.max_uses THEN
    RAISE EXCEPTION 'This invite link has reached its maximum uses.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.invite_redemptions (id, invite_id, invited_user_id)
  VALUES ('red-' || replace(gen_random_uuid()::TEXT, '-', ''), v_invite.id, v_uid);

  UPDATE public.invites
  SET uses_count = uses_count + 1
  WHERE id = v_invite.id;

  RETURN jsonb_build_object(
    'status', 'redeemed',
    'invite_id', v_invite.id,
    'code', v_invite.code,
    'table_id', v_invite.table_id,
    'creator_name', v_invite.creator_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_invite(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.redeem_invite(TEXT) TO authenticated;

-- Connector badge helper: users with >= 3 successful invite redemptions
CREATE OR REPLACE FUNCTION public.get_connector_user_ids()
RETURNS TABLE (user_id UUID, referral_count BIGINT)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    i.creator_user_id AS user_id,
    SUM(i.uses_count)::BIGINT AS referral_count
  FROM public.invites i
  GROUP BY i.creator_user_id
  HAVING SUM(i.uses_count) >= 3;
$$;

REVOKE ALL ON FUNCTION public.get_connector_user_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_connector_user_ids() TO anon, authenticated;

-- RLS Policies
ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invites_select_own_or_admin" ON public.invites;
CREATE POLICY "invites_select_own_or_admin" ON public.invites
  FOR SELECT TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_admin());

DROP POLICY IF EXISTS "invites_insert_own" ON public.invites;
CREATE POLICY "invites_insert_own" ON public.invites
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = creator_user_id);

DROP POLICY IF EXISTS "invites_delete_own_or_admin" ON public.invites;
CREATE POLICY "invites_delete_own_or_admin" ON public.invites
  FOR DELETE TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_admin());

DROP POLICY IF EXISTS "invite_redemptions_select_involved" ON public.invite_redemptions;
CREATE POLICY "invite_redemptions_select_involved" ON public.invite_redemptions
  FOR SELECT TO authenticated
  USING (
    auth.uid() = invited_user_id
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.invites i
      WHERE i.id = invite_redemptions.invite_id AND i.creator_user_id = auth.uid()
    )
  );
