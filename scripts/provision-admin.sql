-- scripts/provision-admin.sql
-- Provision the first admin after sign-up and email confirmation.
-- Run via: psql "SUPABASE_DB_URL" -f scripts/provision-admin.sql
-- Do not run automatically. This is a MANUAL script.

-- First admin provisioning:
insert into public.admins(user_id)
select id from auth.users
where email = '<ADMIN_EMAIL>'
  and email_confirmed_at is not null
on conflict do nothing;

-- Verification SELECT:
select a.user_id, u.email, a.created_at
from public.admins a
join auth.users u on u.id = a.user_id
where u.email = '<ADMIN_EMAIL>';

-- If the verification SELECT returns no row, the user has not signed up
-- or has not confirmed their email yet. Have the user sign up and confirm,
-- then re-run this script. Replace <ADMIN_EMAIL> with the real confirmed email.
