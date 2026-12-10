-- 023_lookup_invite_preview_rate_limit.sql
-- Per-code + per-IP throttling for anonymous-callable public.lookup_invite_preview(text).
-- Replaces the sanitized read-only preview function (migration 022) with a
-- rate-limited version that returns the SAME sanitized fields and returns NO
-- rows when throttled or when no matching invite exists. Throttled responses
-- are indistinguishable from "not found"; they never reveal whether a code exists.
-- Safe to re-run.
--
-- NOT APPLIED. Apply on staging first, then production, after migration 022,
-- following supabase/APPLY_ORDER.md. Backup first.
--
-- SECURITY:
--   * SECURITY DEFINER with fixed search_path = public
--   * extensions.digest used for code + IP hashing (pgcrypto in `extensions`)
--   * attempts table has RLS enabled + no anon/authenticated grants
--   * codes + IPs are stored only as SHA-256 hashes; no raw invite codes/IPs
--   * no secrets in repo
--
-- LIMITS (tune in migration; conservative defaults):
--   window:            1 minute
--   per-code:          20 attempts per minute
--   per-IP:            60 attempts per minute
--   per-code+IP:       10 attempts per minute
--   retention:         attempts older than 1 hour are pruned opportunistically
--
-- MANUAL TEST (STAGING ONLY; do not run on production; do not print secrets):
--   1. Create a confirmed test user in Authentication > Users (or use an
--      existing staging test account). Do not use production real users.
--   2. In a transaction, insert a non-public test invite (set session
--      `app.allow_test_data=true` if migration 021 is applied; ids starting
--      `test-`/`qa-`/`seed-` are blocked otherwise), e.g.
--      BEGIN;
--      SET LOCAL app.allow_test_data = 'true';
--      INSERT INTO public.invites(id, code, creator_user_id, creator_name, max_uses)
--      VALUES ('test-invite-rate-limit','TEST-RATELIMIT',
--              (SELECT id FROM auth.users WHERE email_confirmed_at IS NOT NULL LIMIT 1),
--              'Rate Limit Test', 10);
--   3. Call `SELECT * FROM public.lookup_invite_preview('TEST-RATELIMIT');`
--      repeatedly (> per-code limit + per-code+IP limit in a minute). 
--      First calls return the sanitized fields; later calls return 0 rows.
--   4. Call `SELECT * FROM public.lookup_invite_preview('DEFINITELY-NOT-REAL');`
--      repeatedly (> per-IP limit). Returns 0 rows for not found + throttled
--      alike. 
--   5. Verify output contains ONLY code/creator_name/table_id/table_title/
--      max_uses/uses_count/expires_at/is_valid; no creator_user_id/id/created_at.
--   6. Verify attempts table contains hashes only:
--      SELECT count(*) FROM public.invite_preview_attempts;
--      SELECT count(*) FROM public.invite_preview_attempts
--      WHERE code_hash ILIKE '%test%';  -- expect 0 (hashes don't contain plaintext)
--   7. ROLLBACK;  (scratch/staging cleanup; nothing persists)

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.invite_preview_attempts (
  id BIGSERIAL PRIMARY KEY,
  code_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invite_preview_attempts_code_time
  ON public.invite_preview_attempts (code_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invite_preview_attempts_ip_time
  ON public.invite_preview_attempts (ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invite_preview_attempts_code_ip_time
  ON public.invite_preview_attempts (code_hash, ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invite_preview_attempts_created_at
  ON public.invite_preview_attempts (created_at);

ALTER TABLE public.invite_preview_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.invite_preview_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.invite_preview_attempts_id_seq FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.lookup_invite_preview(p_code TEXT)
RETURNS TABLE (
  code TEXT,
  creator_name TEXT,
  table_id TEXT,
  table_title TEXT,
  max_uses INTEGER,
  uses_count INTEGER,
  expires_at TIMESTAMPTZ,
  is_valid BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_code TEXT := upper(btrim(coalesce(p_code, '')));
  v_code_hash TEXT;
  v_ip TEXT := '';
  v_ip_hash TEXT;
  v_headers JSONB := NULL;
  v_window INTERVAL := INTERVAL '1 minute';
  v_retention INTERVAL := INTERVAL '1 hour';
  v_per_code_limit INTEGER := 20;
  v_per_ip_limit INTEGER := 60;
  v_per_code_ip_limit INTEGER := 10;
  v_code_count INTEGER;
  v_ip_count INTEGER;
  v_code_ip_count INTEGER;
BEGIN
  v_code_hash := encode(extensions.digest(v_code, 'sha256'), 'hex');

  -- Best-effort IP extraction from PostgREST request headers; never reveal raw IP.
  BEGIN
    IF NULLIF(current_setting('request.headers', true), '') IS NOT NULL THEN
      v_headers := current_setting('request.headers', true)::jsonb;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_headers := NULL;
  END;

  IF v_headers IS NOT NULL THEN
    v_ip := btrim(split_part(
      coalesce(
        v_headers ->> 'x-forwarded-for',
        v_headers ->> 'x-real-ip',
        v_headers ->> 'cf-connecting-ip',
        ''
      ),
      ',',
      1
    ));
  END IF;
  IF v_ip = '' THEN v_ip := 'unknown'; END IF;
  v_ip_hash := encode(extensions.digest(v_ip, 'sha256'), 'hex');

  -- Record attempt (hashes only); prune old rows opportunistically.
  INSERT INTO public.invite_preview_attempts (code_hash, ip_hash)
  VALUES (v_code_hash, v_ip_hash);

  BEGIN
    DELETE FROM public.invite_preview_attempts
    WHERE created_at < NOW() - v_retention;
  EXCEPTION WHEN OTHERS THEN
    NULL; -- never break invite lookup on housekeeping failure
  END;

  SELECT count(*) INTO v_code_count
  FROM public.invite_preview_attempts
  WHERE code_hash = v_code_hash
    AND created_at > NOW() - v_window;

  SELECT count(*) INTO v_ip_count
  FROM public.invite_preview_attempts
  WHERE ip_hash = v_ip_hash
    AND created_at > NOW() - v_window;

  SELECT count(*) INTO v_code_ip_count
  FROM public.invite_preview_attempts
  WHERE code_hash = v_code_hash
    AND ip_hash = v_ip_hash
    AND created_at > NOW() - v_window;

  -- Throttled: return same no-row shape as not found. No code existence leak.
  IF v_code_count > v_per_code_limit
     OR v_ip_count > v_per_ip_limit
     OR v_code_ip_count > v_per_code_ip_limit THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    i.code,
    i.creator_name,
    i.table_id,
    i.table_title,
    i.max_uses,
    i.uses_count,
    i.expires_at,
    (
      i.uses_count < i.max_uses
      AND (i.expires_at IS NULL OR i.expires_at > NOW())
    ) AS is_valid
  FROM public.invites i
  WHERE i.code = v_code
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_invite_preview(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_invite_preview(TEXT) TO anon, authenticated;
