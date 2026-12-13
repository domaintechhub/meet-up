-- ============================================================================
-- 028_storage_buckets.sql
--
-- Creates the public venue/asset buckets and owner-scoped upload policies.
-- The existing `avatars` bucket stays public (the app already stores public
-- avatar URLs); its upload policy is extended with owner update/delete.
--
-- CORS is a project-level Storage setting, not SQL. See
-- supabase/STORAGE_SETUP.md for the dashboard values.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('venue-images', 'venue-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('public-assets', 'public-assets', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ----------------------------------------------------------------------------
-- venue-images: public read, authenticated upload into own folder
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "venue_images_public_select" ON storage.objects;
CREATE POLICY "venue_images_public_select" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'venue-images');

DROP POLICY IF EXISTS "venue_images_auth_insert" ON storage.objects;
CREATE POLICY "venue_images_auth_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'venue-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
    AND COALESCE((metadata->>'size')::bigint, 0) <= 5242880
    AND (
      metadata->>'mimetype' IS NULL
      OR metadata->>'mimetype' IN ('image/jpeg', 'image/png', 'image/webp')
    )
  );

DROP POLICY IF EXISTS "venue_images_owner_update" ON storage.objects;
CREATE POLICY "venue_images_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'venue-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'venue-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
    AND COALESCE((metadata->>'size')::bigint, 0) <= 5242880
    AND (
      metadata->>'mimetype' IS NULL
      OR metadata->>'mimetype' IN ('image/jpeg', 'image/png', 'image/webp')
    )
  );

DROP POLICY IF EXISTS "venue_images_owner_delete" ON storage.objects;
CREATE POLICY "venue_images_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'venue-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ----------------------------------------------------------------------------
-- public-assets: public read, admin-only writes
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "public_assets_public_select" ON storage.objects;
CREATE POLICY "public_assets_public_select" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "public_assets_admin_insert" ON storage.objects;
CREATE POLICY "public_assets_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'public-assets' AND public.is_admin());

DROP POLICY IF EXISTS "public_assets_admin_update" ON storage.objects;
CREATE POLICY "public_assets_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'public-assets' AND public.is_admin())
  WITH CHECK (bucket_id = 'public-assets' AND public.is_admin());

DROP POLICY IF EXISTS "public_assets_admin_delete" ON storage.objects;
CREATE POLICY "public_assets_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'public-assets' AND public.is_admin());

-- ----------------------------------------------------------------------------
-- avatars: keep the existing owner insert policy, add replace/delete
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "avatars_owner_update" ON storage.objects;
CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
    AND COALESCE((metadata->>'size')::bigint, 0) <= 2097152
    AND (
      metadata->>'mimetype' IS NULL
      OR metadata->>'mimetype' IN ('image/jpeg', 'image/png', 'image/webp')
    )
  );

DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;
CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

COMMIT;
