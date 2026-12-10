# Supabase Load Audit — Findings + Fixes

Scope: repo `domaintechhub/meet-up`, production `https://meet-up-bice.vercel.app`.
This documents Part 1 read-only analysis. Findings describe the **original**
repo state; Part 2 fixes (this branch `resilience-supabase-loading`) are noted.
**No production DB changes / deploys were made.** Findings are code-level; what
actually happens in production (pool saturation vs paused/throttled project vs
test volume) is **not** proven from this repo — see
`supabase/manual/003_diagnose_stall.sql` to check live.

---

## Summary hypothesis check
Reported symptom: production renders fine + frontend fast; all PostgREST table
reads + RPCs hang (12s–90s); `/rest/v1/` root + realtime websocket respond;
earlier same queries returned 200 ~1s. Likely causes: **(a)** connection pool
saturation, **(b)** paused/throttled project, or **(c)** heavy test volume from
our own verification runs. **Not provable from code alone**; the repo contained
real **client-side request multiplication + no timeouts**, which can push a
marginal backend over the edge. Our own `scripts/verify-prod.sh` full runs,
repeated browser crawls, and test loops would add request volume; they are
sequential in `verify-prod.sh` but uncapped/untimed originally.

---

## Requests fired on mount / auth change / realtime / events / intervals

### Public directory hydration — `src/App.tsx`
- `App.tsx ~302-342` (original): `hydrateFromSupabase()` called on **mount**;
  called on **every** `supabase.auth.onAuthStateChange`; called on **every**
  `dataService.subscribePublicRealtime(...)` event; `checkIsAdmin()` +
  `syncAllFromSupabase()` started **concurrently** (`void`). No dedupe, no
  single-flight, no minimum interval, no timeout.
- `App.tsx ~455-480` `RETENTION_UPDATED_EVENT` listener `syncOnRetentionUpdate`
  calls `syncAllFromSupabase()` (full) on any retention event; `retentionService`
  emits `RETENTION_UPDATED_EVENT` at ~20+ call sites.
- `dataService.subscribePublicRealtime` `src/lib/dataService.ts ~124-155`
  (original): `subscribeLocalDataChanges` + Supabase `postgres_changes` on
  `neighbors`, `open_tables`, `table_rsvps`, `meetup_requests`. **250ms shared
  debounce** reduces bursts but `onUpdate` triggered **full re-sync** per flush;
  no per-table scope. `subscribeLocalDataChanges` can also fire `onUpdate`.

### `syncAllFromSupabase` — `src/lib/dataService.ts`
- `syncAllFromSupabase()` `~634` (original): reads **`neighbors`**, **`open_tables`**
  (public, full table reads, `order created_at`); when signed in adds:
  `table_rsvps`, `meetup_requests` (own + recipient), `neighbor_contacts`
  (unfiltered read; RLS filters server-side), `favorites`, `saved_places`,
  `blocked_neighbors`, `safety_reports`. 9+ concurrent queries via `Promise.all`.
  **No AbortController timeout, no retry/backoff, no single-flight, no
  rate-limit.** `getAuthenticatedSessionUser()` calls `supabase.auth.getUser()`
  (can hang); errors are not distinguished from empty: per-table `.error` →
  cached/empty returned; `Promise.all` itself would reject on a hard rejection
  but Supabase `{data,error}` results are not thrown; caller `.catch` only
  catches rejections. Consequence: timeouts can render **empty** states rather
  than error.
- Side effects inside reads: `void supabase.from('neighbors').delete()...` for
  `isUnwantedBrandArtifact` (fire-and-forget mutation inside a read path).

### Reviews — `src/lib/followupService.ts`
- `fetchFollowupsAndReviews()` `~127`: `reviews` (`is_hidden=false`, order,
  limit 250) + `meetup_followups` (limit 200) + `auth.getSession`. `.error`
  results silently produce `[]`. Used by `useFollowupData`.
- `src/hooks/useFollowupData.ts` `reload()` on mount + `FOLLOWUP_UPDATED_EVENT`.
  No dedupe/single-flight/timeout; `FOLLOWUP_UPDATED_EVENT` can retrigger
  full review+followup fetch. `useTrustSummary()` uses `useFollowupData()`;
  **every** `useTrustSummary` instance calls `fetchFollowupsAndReviews` on
  mount independently — duplicate concurrent review fetches per page. Errors:
  `reload` `try/finally`, no `.catch` on `void reload()`; failures render as
  empty reviews. `FOLLOWUP_UPDATED_EVENT` handler not hidden-paused.

### Invites — `src/lib/invitesService.ts`
- `fetchConnectorUserIds()` `~146`: session check added; when signed in calls
  `get_connector_user_ids`. No in-flight dedupe. Used by `useConnectorUserIds`
  `src/hooks/useInvites.ts` on **mount** + `INVITES_UPDATED_EVENT`, per
  component instance. Every `emitInvitesUpdated()` (create/delete/redeem...)
  triggers reload. Errors → `new Set()`, conflated with "no connectors".
- `useMyInvites` on mount + `INVITES_UPDATED_EVENT`; `fetchMyInvites`.
- `lookupInviteByCode` `~267` `/invite/:code`, `redeemInviteCode`, `createInvite`,
  `deleteInvite`, `lookupInvite`, `listMyInvites`, `getConnectorUserIds` calls.
  `lookupInviteByCode` no timeout; `error` was returning `null` as if **not
  found**; this branch now `error != not found`. No CAPTCHA/abuse rate-limit
  in app; `lookup_invite_preview` migration 022 grants `anon` execute.
- `redeemInviteCode` + `createInvite` `getSession`; `redeem_invite` RPC;
  retries none. `getConnectorUserIds` `CONNECTOR_THRESHOLD`.

### Retention — `src/lib/retentionService.ts`
- ~20 `emitRetentionUpdated()` triggers; `RETENTION_UPDATED_EVENT`. Retention
  actions (`createInvite`, `redeem`, favorites, reports, follows, table RSVP
  join/leave, waitlist promote/expire/accept, etc.) emit. App listens and
  refetches. No app-level coalescing beyond `syncAllFromSupabase` min interval
  (this branch adds `force` for retention; per-table scoped refetch).
- `syncOnRetentionUpdate` originally full re-sync; this branch scopes
  `table_rsvps` + `open_tables` + RSVP applies.
- **Scheduled** `archive_expired_one_off_tables()` hourly via pg_cron if
  available, or external Edge Function per `docs/GO_LIVE.md`; any server-side
  hourly run can emit realtime `open_tables`/`table_rsvps` bursts.

### `checkIsAdmin` / admin
- `checkIsAdmin()` `src/admin/api/auth.ts` on `hydrateFromSupabase` + every
  auth change; `getSession` + `is_admin`. App `isAdmin` header. No timeout;
  `error → false`. `fetchAdminSessionStatus()` `AdminRoute.verify` on **mount**
  + `subscribeAdminAuthState` (every auth event); `is_admin`; error shown
  unless circuit breaker shared + timeout. No dedupe in `AdminRoute`.
- `AdminLayout.loadBadges` on mount + `subscribeAdminRealtime`
  (`onReportChange`, `onRequestChange`, `onDirectoryChange`) calling
  `fetchDashboardStats()`. **Admin realtime `src/admin/api/realtime.ts`
  ~20-58 has NO debounce**; per event it invokes callbacks; `onDirectoryChange`
  subscribed to `neighbors`, `open_tables`, `table_rsvps`, `favorites`,
  `blocked_neighbors`. Event storms cause concurrent `admin_dashboard_stats`
  calls. `AdminRoute` + `AdminLayout` + page-level `subscribeAdminRealtime`
  in `OverviewPage`, `ReportsPage`, `RequestsPage`, `RsvpsPage` multiply calls.
- Admin pages (`Overview`, `Reports`, `Requests`, `Rsvps`, `Users`, `Media`,
  `AuditLog`, `Neighbors`, `Tables`, `Media`, etc.) load on mount; any with
  auth reload on auth change + realtime. Admin **not** covered by Part 2
  browser-public hydration fixes; flag for follow-up. No `document.hidden`
  pause in admin realtime. No single-flight.

### Messages — `src/hooks/useMessages.ts`
- `useUnreadMessagesCount` `refresh` on mount + `MESSAGES_UPDATED_EVENT` +
  realtime `messages`,`conversations` + `window.setInterval(...,15000)`. Only
  skips when `!currentUserId`. No debounce for `MESSAGES_UPDATED_EVENT` +
  realtime collision; no single-flight; no `document.hidden` pause. We added
  session check; shared wrapper applies only if adopted here; Part 2 did not
  rewrite messaging. Findings flagged.
- `useConversationChat` `load` on conversation open + `MESSAGES_UPDATED_EVENT`
  + realtime `messages INSERT`, `conversations UPDATE` + 12s interval when
  `isOpen`. `getSyncSnapshot`. No hidden pause; `load` no in-flight dedupe.
- `messagesService` `fetchConversationAndMessages`, `fetchTotalUnread...`,
  `sendChatMessage`, `markConversationRead`, `fetchConversationById...`. No
  timeouts unless shared wrapper adopted.

### Focus / visibility
- Original public `subscribePublicRealtime` no `document.visibilityState`
  pause. `useMessages` no pause. Admin no pause. Browser `storage` events in
  local mode `subscribeLocalDataChanges`. **This branch** adds pause + resume
  for public realtime + app hydration + per-table; not messaging/admin.
- No `window.addEventListener('focus',...)` reload found in scanned hooks
  (`grep`); `visibilitychange` in `subscribePublicRealtime` + app hydration +
  original browser rendered scans. Realtime channels pause naturally when
  browser kills sockets but no explicit resume full sync except this branch.

---

## Findings ranked by likely impact

1. **[HIGH] Full re-sync per realtime event + no single-flight.** One
   `INSERT/UPDATE` on `neighbors`, `open_tables`, `table_rsvps`, or
   `meetup_requests` triggers `syncAllFromSupabase()` reading 9+ tables; admin
   realtime triggers dashboard; retention `emitRetentionUpdated` also triggers.
   Concurrent triggers can pile up; Supabase `postgres_changes` chattiness +
   own verification runs amplify. **Fixed (public):** single-flight +
   min interval + per-table refetch + 1s per-table debounce.
2. **[HIGH] No request timeouts on any Supabase read/RPC.** A hanging
   PostgREST read keeps connections + promises open; retry storms can't fire
   because `await` never settles; app shows stale/empty. **Fixed (public +
   wrapped key reads):** shared `SupabaseResilientClient` 8s timeout,
   `AbortController`, max 2 retries + backoff + jitter, 4xx no retry, breaker
   3→60s + manual retry; `syncAllFromSupabase` table reads + `checkIsAdmin`
   `is_admin` + `get_connector_user_ids` + `fetchFollowupsAndReviews` reviews/
   followups + `lookupInviteByCode` + `fetchAdminSessionStatus.is_admin` + auth
   `getSession` in `checkIsAdmin`. NOT all calls (messaging/admin/pages/
   mutations) converted.
3. **[HIGH] Concurrent duplicate calls.** `hydrateFromSupabase` `checkIsAdmin`
   + full sync per trigger; `useTrustSummary` duplicates reviews; `useConnectorUserIds`
   per-instance; admin per-page + layout + realtime; messaging polling +
   realtime + event. **Partial fix (public):** keyed in-flight dedupe +
   syncAll single-flight. Admin/messaging flagged.
4. **[MEDIUM] Error rendered as empty.** `syncAllFromSupabase` per-table error →
   cached/empty; `fetchConnectorUserIds` error→empty; `fetchFollowupsAndReviews`
   error→[]; home/browse previously `No real neighbors yet`. **Fixed:**
   `syncIssue` + `syncLoading` + retry banner; Browse + Home empty-state
   suppression when `syncIssue`; `syncAllFromSupabase` public `neighbors` +
   `open_tables` read errors rethrown; `lookupInviteByCode` error→throw;
   `InvitePage` `error != not found` + retry. NOT every page.
5. **[MEDIUM] No hidden pause.** Realtime + polling + retention re-sync while
   tab hidden. **Public fixed**; messaging/admin flagged.
6. **[MEDIUM] Retry loops without backoff / unsafe retries.** App realtime
   would re-call on every event; no backoff. **Shared wrapper** adds exponential
   backoff + jitter + 4xx no retry; breaker. Circuit breaker emits
   `supabaseResilient` listener API. App banner uses `syncIssue`.
7. **[MEDIUM] No min interval + rate limiting.** Public `syncAll` min interval
   3s added; `lookup_invite_preview` anon-callable code scanning considered;
   app `lookupInviteByCode` per mount; **no server rate limit added** (see
   recommendation below).
8. **[LOW] `unwanted` mutation in read.** `syncAllFromSupabase` deletes
   unwanted brand artifacts in a read. Not changed; avoid test volume.
9. **[LOW] Own testing load.** Browser crawls + `verify-prod.sh` repeated +
   test runs add volume. `verify-prod.sh` hardened; `docs` note not in loops.

---

## Part 2 implementation status (this branch)

| Fix | Status |
|---|---|
| Shared `supabaseRequest`/`SupabaseResilientClient` (8s, 2 retries, backoff+jitter, 4xx no retry, keyed in-flight dedupe, breaker 3→60s + reset) | ✅ `src/lib/supabaseResilient.ts` + tests |
| `syncAllFromSupabase` single-flight + min interval + `onlyTable` scoped + `force` | ✅ `src/lib/dataService.ts` |
| Table reads in `syncAllFromSupabase` through shared wrapper + AbortSignal where supported | ✅ |
| Realtime 1s per-table debounce + hidden pause + visibility resume | ✅ `subscribePublicRealtime` |
| Realtime App `refetchRealtimeTable(table)` only affected; not full re-sync | ✅ `App.tsx` |
| Pause background sync when hidden; resume on visibility | ✅ public app + realtime |
| Circuit breaker UI + manual retry banner | ✅ `syncIssue`, `retrySync`; renders when `syncIssue` |
| Loading / empty / error separation | ✅ shared `syncLoading`, `syncIssue`, `syncReady`; Browse + Home + Invite; others partial |
| `checkIsAdmin`, `fetchConnectorUserIds`, `fetchFollowupsAndReviews`, `lookupInviteByCode`, `fetchAdminSessionStatus`, reviews | ✅ shared wrapper applied; not exhaustive |
| `InvitePage` error != not found + retry + reset breaker | ✅ tested |
| `InvitePage` no false empty on timeout | ✅ tested |
| Unit tests: timeout, retry/backoff, single-flight, breaker open/close, error-vs-empty, 4xx | ✅ `supabaseResilient.test.ts`, `InvitePage.test.tsx`, `invitesService.test.ts` |

**Test count (this session local runs):** lint ✅; `npx vitest run` **147+**
(this branch); build ✅. No production verification claimed.

---

## `scripts/verify-prod.sh` + test tooling audit

**`scripts/verify-prod.sh`** (rewritten Part 3):
- `safe_curl` `-m CURL_TIMEOUT` per request (10s); `REQUEST_DELAY=0.2`; 
  `MAX_REQUESTS=100`; **strictly sequential**; no parallel `xargs`/background.
- `BACKEND_UNRESPONSIVE` distinct (exit **2** vs real failure **1**); detects
  curl `28`, `7`, `52`, `56`, `6`, cap reached. Route/content failures remain
  real failure. `set -euo pipefail` but `safe_curl` guarded.
- `--light`: only `check_route /`, headers, **one** cheap Supabase
  `neighbors?select=id&limit=1`, if creds; skips full crawl + QA + secret scan.
- `docs` + header comment: **do not run in loops**.
- Full checks: app shell routes; query/trailing; unknown 404; headers; CSP
  **enforced** check + report-only; `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, HSTS; shipped JS scan `service_role`,
  `sb_secret_`, `sb_service_role_`, known env secrets; anon private reads;
  no `qa-`/`seed-`/`test-`; CSP correct.
- **What verify-prod does NOT test** (honest): it checks `/tables/<id>` and
  `/people/<id>` only app shell, not real content; `/admin` authorization needs
  real session; CSP violations need real browser; realtime needs browser; map/
  avatar/auth/email need staging two-account (see `docs/QA_TWO_ACCOUNTS.md`).
- Request volume reduced + capped; my session verified `full` + `--light`
  against **currently deployed production**, NOT this branch. No claims about
  production being verified with this branch's changes until merged + deployed
  + `bash scripts/verify-prod.sh https://meet-up-bice.vercel.app` re-run.

**`scripts/check-migrations.sh`:** local scratch PostgreSQL + `SUPABASE_TEST_*`;
not run in repo checks against production. Applies full migration chain on
scratch only. No request volume against production. Cannot run here (no local
Supabase PG at 54322 in this environment); diagnostic SQL `003` tested syntax
in scratch PG only.
**`scripts/test-db.mjs`:** disposable-only `SUPABASE_TEST_DISPOSABLE=1`; local/
staging; RLS + capacity + admin tests; not production; not run here.
**`scripts/smoke-functions.sh`:** targets staging Supabase + test data; not
production; no loop; timeouts per function check inside script (review before
running; not run here).
**Playwright:** none in repo. (Requirement asks Playwright test scripts audit;
none found. A Playwright CSP check was described for `csp-enforce` + preview;
not implemented in repo. No Playwright dependency added.)

---

## `docs/AUTH_EMAIL_SETUP.md`, provisioning, rate limiting
- `docs/AUTH_EMAIL_SETUP.md` created (Part5 checklists).
- `scripts/provision-admin.sql` + `supabase/manual/002_grant_first_admin.sql`
  `<ADMIN_EMAIL>` + `ON CONFLICT DO NOTHING`; verification SELECT; comments
  signup + confirm; revoke example; syntax + re-run tested on scratch PG;
  referenced in `docs/GO_LIVE.md`. `public.admins` `user_id` PK; `created_at`
  default `now()`; `is_admin()` `SECURITY DEFINER` `search_path=public`;
  revoked PUBLIC; `authenticated` execute; own-row `admins_select_own`; no
  client insert/update/delete (`revoke` in `supabase/admin.sql`); `017`
  last-admin trigger `admin_revoke_role` + trigger blocks removing last admin;
  check `supabase/migrations/017_admin_atomic_audit.sql ~217`. NOT applied to
  production here.
- **Rate-limit / abuse for `lookup_invite_preview`:** app shared retries don't
  add server rate-limiting. Simplest *cheap safe* production protection
  recommended but **not** added as migration: Supabase platform rate limits /
  API gateway; retain only minimal fields; `p_code` `upper(btrim(...))` +
  unique `invites_code_key`; `LIMIT 1`; return empty on miss; no enumeration
  data; rate-limit anonymous `/rest/v1/rpc/lookup_invite_preview` at Vercel
  Firewall or Supabase API gateway per IP. A SQL per-IP rate limit would need
  trusted `request.headers`, a `rate_key` table + `VOLATILE` function and
  careful privacy retention; not cheap-and-certain; none added. Vercel
  Firewall manual note in `docs/AUTH_EMAIL_SETUP`. **No migration file created
  for rate limiting; nothing applied.**
- Alternative `lookup_invite_preview` restrict `GRANT` to `authenticated` +
  signed-out "sign in to see invitation" render would avoid anon scanning but
  was NOT chosen; currently `anon, authenticated`. 

---

## Manual actions to diagnose current production stall (no production changes made here)
1. `supabase/manual/003_diagnose_stall.sql` in Supabase SQL editor / psql.
   Re-run once while slow. Check `A`,`B`,`C`,`D`,`E`,`F`,`G`. `README` in file.
2. Supabase project status + logs; pooler `6543` vs session `5432`; paused/
   throttled check; recent migrations; `pg_stat_activity`. 
3. Confirm app no verification loops; run `verify-prod.sh --light` only.
4. If pool saturated + nothing killable: brief restart in a maintenance pause
   after breaker resets; then `verify-prod.sh --light`.
