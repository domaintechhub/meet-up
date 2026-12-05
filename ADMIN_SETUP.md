# ThirdPlace Kenya Admin Dashboard Setup Guide

This guide explains how to enable the live Supabase Admin Dashboard at `/admin/*`, provision database permissions, deploy the `admin-users` Edge Function, and verify security controls.

---

## 1. Run Database Migrations

In your Supabase project **SQL Editor**:

1. Ensure the base schema (`supabase/schema.sql`) has already been executed.
2. Open `supabase/admin.sql` and run the entire script. It is idempotent and safely creates:
   - `public.admins` table with RLS enabled (admins can view and manage rows; self-revocation is blocked).
   - `public.is_admin()` (`SECURITY DEFINER`, `STABLE`, `search_path = public`).
   - Permissive admin RLS policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) across all 7 tables (`neighbors`, `open_tables`, `table_rsvps`, `meetup_requests`, `favorites`, `blocked_neighbors`, `safety_reports`), including `paused` neighbors and `cancelled` open tables.
   - Admin `storage.objects` policies on the `avatars` bucket across all folders.
   - `public.admin_list_users()`, `public.admin_dashboard_stats()`, and `public.admin_signups_last_30_days()` RPCs guarded by `public.is_admin()`.
   - `public.admin_audit_log` (append-only audit log for admin actions).
   - Supabase Realtime publication entries for `safety_reports` and `meetup_requests`.

---

## 2. Create Your First Admin User

1. Sign up or sign in once through the app (`/signup` or `/login`) using your admin email address.
2. In the Supabase **SQL Editor**, insert your user into `public.admins`:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'your-email@example.com'
on conflict (user_id) do nothing;
```

3. Refresh the app. When signed in with that account, a subtle **Admin** button appears in the top header and `/admin` unlocks.

---

## 3. Deploy the `admin-users` Edge Function

Banning, unbanning, deleting, and triggering password resets for `auth.users` require the Supabase service role key, which lives strictly server-side in the `admin-users` Edge Function (`supabase/functions/admin-users/index.ts`).

1. Install and link the Supabase CLI if not already configured:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

2. Set the required Edge Function secrets (never store `SUPABASE_SERVICE_ROLE_KEY` in `.env` or any `VITE_*` variable):

```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
# Optional: restrict allowed browser origins (comma-separated)
supabase secrets set ALLOWED_ADMIN_ORIGINS=https://your-production-domain.com,http://localhost:3000
```

3. Deploy the function:

```bash
supabase functions deploy admin-users
```

---

## 4. Verification Checklist

### Stage 1: Database & RBAC Verification
- Signed out or signed in as a non-admin user:
  - Navigating to `/admin` redirects to `/login` (if signed out) or renders a **403 Forbidden** page (if signed in without an entry in `public.admins`).
- Verify non-admin API access is blocked directly against Supabase REST/RPC:

```bash
# Replace with your project URL, anon key, and a NON-ADMIN user JWT:
curl -s -X POST "https://YOUR_PROJECT_REF.supabase.co/rest/v1/rpc/admin_list_users" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer NON_ADMIN_USER_JWT" \
  -H "Content-Type: application/json"
# Expected: error 42501 / "Forbidden: admin privileges required"

curl -s -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/admin-users" \
  -H "Authorization: Bearer NON_ADMIN_USER_JWT" \
  -H "Content-Type: application/json" \
  -d '{"action":"ban","targetUserId":"00000000-0000-0000-0000-000000000000"}'
# Expected: HTTP 403 {"error":"Forbidden: admin privileges required."}
```

### Stage 2: Directory & Moderation CRUD Verification
- `/admin`: Overview stats, 30-day signup chart, unresolved reports preview, and latest activity load from Supabase RPCs/tables.
- `/admin/neighbors`: Create, edit, pause/activate, bulk update, upload avatar to `avatars` bucket, delete, and export CSV. Verify paused neighbors disappear from public `/browse` yet remain visible in `/admin/neighbors`.
- `/admin/tables`: Create, edit, change status (`open` / `full` / `cancelled`), filter by category/city, bulk update, delete, and export CSV.
- `/admin/requests` & `/admin/rsvps`: Filter, sort, update statuses, manage RSVPs/favorites/blocks, and test Realtime updates by submitting a request on the public site.
- `/admin/reports`: Inspect a report, preview the reported neighbor's live card, test **Pause neighbor** / **Activate neighbor**, and mark the report `reviewed` -> `resolved`.
- `/admin/users`: Grant/revoke admin (verify self-revoke, self-ban, and self-delete are blocked), test Ban/Unban/Reset PW/Delete via the Edge Function.
- `/admin/media` & `/admin/audit-log`: Browse `avatars`, detect orphaned files, and verify every mutation wrote a record to `admin_audit_log`.
