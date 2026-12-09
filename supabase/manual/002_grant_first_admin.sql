-- supabase/manual/002_grant_first_admin.sql
-- MANUAL SCRIPT — DO NOT RUN AUTOMATICALLY.
-- Purpose: grant the first admin role to a confirmed user.
--
-- BEFORE RUNNING:
--   1. The person must sign up at https://meet-up-bice.vercel.app and confirm their email.
--   2. Replace <REPLACE_WITH_ADMIN_EMAIL> with their real email.
--   3. Run in staging first if possible.

BEGIN;

INSERT INTO public.admins (user_id)
SELECT id
FROM auth.users
WHERE email = '<REPLACE_WITH_ADMIN_EMAIL>'
  AND email_confirmed_at IS NOT NULL
ON CONFLICT (user_id) DO NOTHING;

-- Verification
SELECT a.user_id, u.email, a.created_at
FROM public.admins a
JOIN auth.users u ON u.id = a.user_id
WHERE u.email = '<REPLACE_WITH_ADMIN_EMAIL>';

COMMIT;

-- If the verification row is missing: the user has not signed up or not confirmed email.
-- To revoke (manual, emergency only):
-- DELETE FROM public.admins WHERE user_id = (SELECT id FROM auth.users WHERE email = '<REPLACE_WITH_ADMIN_EMAIL>');
