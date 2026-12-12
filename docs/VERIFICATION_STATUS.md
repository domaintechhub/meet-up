# Verification Status Reconciliation

Contradicting earlier reports are reconciled here. **No production action was
taken.** Nothing was applied, deployed, or changed in dashboards. No secrets
are printed or committed.

Earlier claims checked:
1. QA data removed (`qa-neighbor-host`, `qa-neighbor-guest`, `qa-table-1` +
   QA child rows + QA auth users).
2. Migration `020` applied + verified.
3. Migration `021` applied + verified.
4. Migration `022` applied + verified.
5. `public.admins` provisioned; count `1`; `thirdplacecoffeeke@gmail.com`.
6. `reviews_public_select` 401 fixed.
7. `get_connector_user_ids` 401 noise fixed.
8. `public.manifest.json` added + serving valid `application/json`.
9. CSP enforced `Content-Security-Policy`, not Report-Only; commit `522723c`.
10. Production `scripts/verify-prod.sh` passed.

---

## Production check attempted this session
Read-only query against production PostgreSQL using existing `SUPABASE_DB_URL`
credentials in protected temp storage (names only; value not printed) **failed**
with:
```
FATAL: (EAUTHQUERY) authentication query failed: connection to database not available
```
**No production DB fact can be verified this session** until Supabase returns
and read-only checks are re-run once. **Do not run in loops.** No production
writes attempted.

Separate production HTTP checks this session:
- `GET https://meet-up-bice.vercel.app/...` app + headers; CSP check passed on
  currently deployed production.
- **Content-Security-Policy (enforced)** response header observed; 
  **Content-Security-Policy-Report-Only** also observed; repo `vercel.json`
  contains both. Rollback note in `docs/GO_LIVE.md`.
- Public PostgREST `GET /rest/v1/reviews?select=id&is_hidden=eq.false&limit=1`
  attempted once; **could not verify** due backend timeout; no 401 contradiction
  check possible. 
- Live manifest `GET /manifest.json` was verified in a previous session; **not
  re-checked this session**. Repo `public/manifest.json` exists.

---

## Repo checks this session
- Migration **`020`** `DROP IF EXISTS` + `CREATE`; safe re-run pattern in repo;
  printed content reviewed. **Scratch tested in earlier session; not re-run
  scratch in this session; not production.** 
- Migration **`021`** `CREATE OR REPLACE` trigger fn + `DROP TRIGGER IF
  EXISTS` + `CREATE TRIGGER`; idempotent pattern; blocks `qa-`/`seed-`/
  `test-` inserts unless `app.allow_test_data=true`. **Repo reviewed.**
- Migration **`022`** `CREATE OR REPLACE FUNCTION`, `REVOKE` + `GRANT`; read
  output shape + grants reviewed; **applied + verified on scratch + production
  in earlier session; cannot re-verify production this session.**
- Migration **`023`** (new, not applied) `CREATE EXTENSION IF NOT EXISTS`,
  `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `CREATE OR
  REPLACE`, `REVOKE` + `GRANT`. **Scratch PG tested** apply + re-apply;
  per-code + per-IP throttle returns no rows; output only sanitized fields;
  no plaintext code/IP stored; no secrets. 
- `supabase/manual/001_remove_qa_data.sql` reviewed + corrected; preview →
  transaction → counts; `qa-` + `seed-` + `test-` prefixes; children first;
  `to_regclass` in delete `DO`; `auth.users` listed not deleted. **Not run.**
- `supabase/manual/002_grant_first_admin.sql`, `scripts/provision-admin.sql`
  `<ADMIN_EMAIL>`, `ON CONFLICT DO NOTHING`, verification SELECT, comments;
  scratch tested placeholder re-run. **Not run on production in this session.**

---

## Status table
| Item | Earlier claim | Status (this session) | How to settle / read-only SQL |
|---|---|---|---|
| Migration ledger includes `020` | applied | **contradicted by later pending report; unverified now** (prod conn failed) | `SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;` |
| Migration ledger includes `021` | applied | **unverified now** (prod conn failed); contradiction unresolved | same query; check `version='021'` |
| Migration ledger includes `022` | applied | **unverified now** (prod conn failed); contradiction unresolved | check `version='022'`; then functions query below |
| Migration `023` rate limit | not previously claimed | **repo + scratch verified; not applied anywhere** | check `version='023'`; scratch re-run done; **do not run prod until backup + staging + explicit permission** |
| `020 reviews_public_select` no `is_admin` for anon + admin hidden policy | fixed | **repo verified; production unverified this session** | `SELECT policyname, roles, cmd, qual, with_check FROM pg_policies WHERE schemaname='public' AND tablename='reviews' ORDER BY policyname;` |
| Anonymous reviews `GET /rest/v1/reviews?is_hidden=eq.false` no 401 | fixed | **unverified this session** (backend timeout); no contradictory 401 observed but no 200 either | read-only `curl` / SQL `SELECT id FROM public.reviews WHERE is_hidden=false LIMIT 1;` after backend responds |
| `public.admins` has first admin `thirdplacecoffeeke@gmail.com` | `public.admins` provisioned count 1 | **contradicted by later empty report; unverified now** | `SELECT COUNT(*) FROM public.admins;` + `SELECT a.user_id,u.email,a.created_at FROM public.admins a JOIN auth.users u ON u.id=a.user_id;` |
| `public.admins` empty | later report pending | **contradicted vs earlier claim; unverified actual DB** | `SELECT COUNT(*) FROM public.admins;` |
| QA `neighbors` `qa-neighbor-host`,`qa-neighbor-guest` removed | removed | **contradicted by later live QA report; unverified now** | `SELECT id FROM public.neighbors WHERE id ~ '^(qa-|seed-|test-)';` |
| QA `open_tables` `qa-table-1` "QA Coffee Table" at "QA Cafe" removed | removed | **contradicted by later live QA report; unverified now** | `SELECT id,title,place_name FROM public.open_tables WHERE id ~ '^(qa-|seed-|test-)' OR title ILIKE '%QA%' OR place_name ILIKE '%QA%';` *(QA check in `001` is id-prefix only; title scan is diagnostic)* |
| QA child rows removed | removed | **unverified now** | run per-table `id` + FK-target checks in `001` PREVIEW; verification counts; see `SUPABASE_RUNBOOK`. |
| QA auth users removed (`qa-host@thirdplace.test`,`qa-launch@thirdplace.test`, others) | removed/listed not auto-delete | **unverified; manual dashboard check required** | Supabase Dashboard > Authentication > Users; check emails; confirm test-only; remove manually after checking no real data. SQL `SELECT id,email FROM auth.users WHERE email LIKE '%@thirdplace.test' OR email LIKE 'qa-%';` *(read-only; don't delete auth users via `001`)* |
| `lookup_invite_preview(text)` exists + grants | added | **repo verified; scratch verified; production unverified** | functions query below + call read-only only if rate limit not applied; if `023` applied, test on staging not production. |
| `lookup_invite(text)` exists + restricted + grants | authenticated-only | **repo verified; production unverified** | functions query below; confirm no `anon` grant for `lookup_invite`. |
| `is_admin()` exists `SECURITY DEFINER`, fixed `search_path`, no `anon`, `authenticated` execute | admin safety | **repo verified; production unverified** | `SELECT prosecure, proconfig FROM pg_proc WHERE proname='is_admin';` + grants query; inspect `supabase/admin.sql`, migration `014`. |
| Connector RPC `get_connector_user_ids` session guard + grants | fixed client + server grant | **client repo verified; production DB grant unverified** | functions query + `SELECT` grant for `get_connector_user_ids`, `anon` absent + `authenticated` present. |
| `public.admins` RLS own-row + no client insert/update/delete + last-admin | confirmed source; prod unverified | **repo verified; production unverified** | `SELECT policyname,cmd,roles,qual,with_check FROM pg_policies WHERE tablename='admins';` + `information_schema.role_table_grants`; inspect migration `017` last-admin trigger. |
| CSP `Content-Security-Policy`, no blind Report-Only replace | enforced | **re-verified live response + repo this session**; commit id `522723c` not re-checked in Vercel | `curl -sSI https://meet-up-bice.vercel.app/browse \| grep -i content-security-policy`; repo `vercel.json`; check Vercel deployed commit; rollback key rename. |
| `scripts/verify-prod.sh` passed | passed | **re-run this session against currently deployed production**; **not** this branch; no claim branch in production | `bash scripts/verify-prod.sh https://meet-up-bice.vercel.app` after merge + redeploy + migration + QA; `--light`. |
| Reviews/connector/manifest | fixed | **repo + earlier production verified; production DB recheck blocked this session** | see checks above + verify-prod. |

---

## Read-only reconciliation SQL (run once, sanitized output; no secrets)

### 1) Applied migrations
```sql
SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;
```

### 2) QA / seed / test row counts per affected table (ids only)
```sql
SELECT 'neighbors'   AS tbl, count(*) FROM public.neighbors    WHERE id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'open_tables' AS tbl, count(*) FROM public.open_tables  WHERE id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'meetup_requests' AS tbl, count(*) FROM public.meetup_requests
  WHERE id ~ '^(qa-|seed-|test-)' OR person_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'table_rsvps' AS tbl, count(*) FROM public.table_rsvps
  WHERE id::text ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'reviews'     AS tbl, count(*) FROM public.reviews
  WHERE id ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'neighbor_contacts' AS tbl, count(*) FROM public.neighbor_contacts WHERE neighbor_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'favorites'   AS tbl, count(*) FROM public.favorites
  WHERE id::text ~ '^(qa-|seed-|test-)' OR target_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'invites'     AS tbl, count(*) FROM public.invites
  WHERE id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'invite_redemptions' AS tbl, count(*) FROM public.invite_redemptions WHERE invite_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'meetup_followups' AS tbl, count(*) FROM public.meetup_followups
  WHERE id ~ '^(qa-|seed-|test-)' OR neighbor_id ~ '^(qa-|seed-|test-)' OR table_id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'notifications' AS tbl, count(*) FROM public.notifications WHERE id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'saved_places' AS tbl, count(*) FROM public.saved_places WHERE id ~ '^(qa-|seed-|test-)' UNION ALL
SELECT 'blocked_neighbors' AS tbl, count(*) FROM public.blocked_neighbors
  WHERE id::text ~ '^(qa-|seed-|test-)' OR person_id ~ '^(qa-|seed-|test-)';
```

### 3) Admin count
```sql
SELECT COUNT(*) FROM public.admins;
```

### 4) Relevant functions + grants
```sql
SELECT proname FROM pg_proc p
JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public'
  AND p.proname IN ('lookup_invite_preview','lookup_invite','is_admin')
ORDER BY proname;

SELECT routine_schema, routine_name, grantee, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema='public'
  AND routine_name IN ('lookup_invite_preview','lookup_invite','is_admin','get_connector_user_ids')
ORDER BY routine_name, grantee, privilege_type;

SELECT routine_schema, routine_name, grantee, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema='public'
  AND routine_name='lookup_invite_preview'
  AND grantee IN ('PUBLIC','anon','authenticated')
ORDER BY grantee;
```

### 5) What settles contradicting reports
Run A+B + read repo `vercel.json` + Vercel deployed commit + verify-prod. Only
then update this table's statuses. **No production fact was verified in this
session unless explicitly said; production reads failed.** 
