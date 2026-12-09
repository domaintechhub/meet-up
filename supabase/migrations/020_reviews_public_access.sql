-- 020_reviews_public_access.sql
-- Fix: The reviews_public_select policy calls public.is_admin(), denying anon access.
-- Split into two policies:
--   1) anon+authenticated can see non-hidden reviews (using is_hidden = false)
--   2) authenticated admins can also see hidden reviews (using public.is_admin())
-- This migration is safe to re-run.

-- Policy A: Anyone (anon + authenticated) can select reviews where is_hidden = false
DROP POLICY IF EXISTS reviews_public_select ON public.reviews;
CREATE POLICY reviews_public_select ON public.reviews
  FOR SELECT
  USING (is_hidden = FALSE);

-- Policy B: Authenticated users who are admins can also see hidden reviews
DROP POLICY IF EXISTS reviews_admin_select_hidden ON public.reviews;
CREATE POLICY reviews_admin_select_hidden ON public.reviews
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- Note: No re-grant of is_admin() to anon. The security hardening stays intact.
