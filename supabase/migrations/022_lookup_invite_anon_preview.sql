-- 022_lookup_invite_anon_preview.sql
-- Anon-safe read-only invite preview for /invite/:code when signed out.
-- Keeps authenticated-only `lookup_invite()` restricted (migration 014); adds a
-- separate sanitized read-only preview function for anonymous visitors.
-- Returns only fields needed to render the invitation landing page.
-- No `creator_user_id`, no `id`, no `created_at`, no auth-only data.
-- Safe to re-run.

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
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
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
  WHERE i.code = upper(btrim(p_code))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_invite_preview(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_invite_preview(TEXT) TO anon, authenticated;
