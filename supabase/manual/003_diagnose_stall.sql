-- supabase/manual/003_diagnose_stall.sql
-- READ-ONLY DIAGNOSTICS — safe to run in the Supabase SQL editor or psql.
-- DO NOT run anything here that writes. This file contains only SELECTs.
--
-- Purpose: diagnose "Supabase PostgREST reads + RPCs hang; /rest/v1/ root +
-- realtime websocket respond; queries sometimes returned 200 in ~1s."
--
-- ============================================================================
-- README — what to check, in what order, and when to restart
-- ============================================================================
--
-- Run sections top-to-bottom while the app is slow/unresponsive. Re-run once.
-- Do NOT wrap in a transaction. No DDL/DML. Compare against a healthy baseline.
--
-- 1) Connection counts + oldest query age (A)
--    Healthy: active+idle+idle_in_transaction+others well below `max_connections`;
--    oldest active query age small. `active` with a large age + `wait_event`
--    pointing at `Lock`/`IO`/`Client` explains hangs. `idle in transaction`
--    sessions with large age hold locks/snapshot; app servers should not leave
--    transactions open.
-- 2) Idle in transaction + long-running active (B)
--    `idle_in_transaction` older than seconds/minutes => a session never sent
--    COMMIT/ROLLBACK; it can hold locks + bloat. `active` older than
--    `statement_timeout` (if set) would be killed; `statement_timeout=0` means
--    "never" so queries can run forever. Identify `pid`, `application_name`,
--    `query`, `query_start`, `xact_start`. We list query text for diagnosis;
--    do not paste secrets.
-- 3) Blocking / blocked locks (C)
--    Rows = sessions currently blocked. `blocked_pid`, `blocking_pid`,
--    `blocked_query`, `blocking_query`, `locktype`, `relation`, `mode`,
--    `granted`. A short `blocking_query` + `locktype=relation` on `neighbors`
--    suggests a concurrent writer / migration / long transaction.
-- 4) Timeouts + capacity (D)
--    `statement_timeout` (0 = disabled), `idle_in_transaction_session_timeout`
--    (0 = disabled), `max_connections`. Compare to `A`. `lock_timeout` (0=no
--    timeout). If `max_connections` is nearly used, pool saturation or too many
--    serverless instances; reduce app retry bursts + check pooler (6543 vs
--    5432; transaction pooler can share slots but can't do `SET`/prepared
--    statements across transactions).
-- 5) Table sizes + missing indexes (E/F)
--    `pg_total_relation_size` total bytes incl indexes/TOAST; `n_live_tup`
--    estimated live rows; `n_dead_tup` bloat. Rebuild stats with `ANALYZE`
--    manually in a controlled window if stale (not run here). `F` checks whether
--    columns the app filters/sorts on are covered by *any* index; absence on a
--    large table can cause seq scans. Real plans need `EXPLAIN (ANALYZE,
--    BUFFERS)` on slow queries (that runs the query; only do that separately,
--    read-only `SELECT`, with a `statement_timeout`, on staging or prod
--    cautiously). Missing indexes are advisory; don't add indexes blindly.
-- 6) RLS policy per-row functions (G)
--    Policies calling functions/subqueries per row are the classic "was ~1s,
--    now hangs as tables grow". `public.is_admin()` (SECURITY DEFINER STABLE)
--    called per row in USING/WITH CHECK; correlated subqueries referencing
--    `auth.uid()` per row; `public.*` lookups inside policy; `OR`s across
--    user + admin + author checks multiply evaluation. `is_admin` checks
--    `auth.uid()`, which is session-local + cheap, but the `public.admins`
--    lookup inside it is evaluated per row unless Postgres caches it; wrap
--    `(select auth.uid())` to make it InitPlan per query. Policies with
--    `roles=public/anon` on tables with no relevant public rows still scan.
--
-- WHEN TO RESTART THE PROJECT (Supabase dashboard > Project > Restart, or
-- pause+unpause on Free):
--   - `max_connections` ~all slots `active`/`idle in transaction`, and
--     `blocking` list shows no killable blocker; connection pool saturation
--     that can't drain.
--   - `active` queries stuck for minutes with `wait_event=Client`/`Lock`/
--     `LWLock`, no `statement_timeout`, after `B` + `C` show nothing killable
--     and app requests have stopped. Consider setting `statement_timeout` +
--     `idle_in_transaction_session_timeout` before restart to prevent re-spike.
--   - PostgREST/API root responds + realtime websocket connects but SQL reads
--     hang + section `A` shows backend `active` saturation, suggesting DB
--     project throttling/pause; check Supabase project status + recent
--     migrations, restart after confirming no migration is mid-flight.
--   - Restarting drops active connections; safe once app retry breaker is
--     open (60s) + a short maintenance pause. Re-run `scripts/verify-prod.sh
--     --light`, never in loops.
-- ============================================================================

-- -------------------------------------------------------
-- A) Connection counts by state + oldest query age
-- -------------------------------------------------------
SELECT
  state,
  count(*)                                                    AS sessions,
  count(*) FILTER (WHERE query_start IS NOT NULL)             AS with_query_start,
  max(clock_timestamp() - query_start)                        AS oldest_query_age,
  max(clock_timestamp() - query_start)
      FILTER (WHERE query_start IS NOT NULL)                  AS oldest_query_age_nonnull,
  max(clock_timestamp() - backend_start)                      AS oldest_session_age,
  max(clock_timestamp() - xact_start)                         AS oldest_transaction_age
FROM pg_stat_activity
WHERE backend_type = 'client backend'
GROUP BY state
ORDER BY sessions DESC;

-- -------------------------------------------------------
-- B1) Idle in transaction sessions (oldest first)
-- -------------------------------------------------------
SELECT
  pid,
  application_name,
  client_addr,
  state,
  clock_timestamp() - xact_start    AS transaction_age,
  clock_timestamp() - query_start   AS since_last_query_age,
  query                             AS last_query
FROM pg_stat_activity
WHERE state ILIKE 'idle in transaction%'
ORDER BY xact_start ASC NULLS LAST
LIMIT 50;

-- -------------------------------------------------------
-- B2) Long-running active queries (oldest first)
-- -------------------------------------------------------
SELECT
  pid,
  application_name,
  client_addr,
  clock_timestamp() - query_start   AS query_age,
  clock_timestamp() - xact_start    AS transaction_age,
  wait_event_type,
  wait_event,
  query
FROM pg_stat_activity
WHERE state = 'active'
  AND query_start IS NOT NULL
  AND query <> '<IDLE>'
ORDER BY query_start ASC
LIMIT 50;

-- -------------------------------------------------------
-- C) Blocking / blocked locks
--    blocked session waits on lock held by `pg_blocking_pids(blocked.pid)`.
-- -------------------------------------------------------
SELECT
  blocked.pid                          AS blocked_pid,
  blocked.application_name             AS blocked_app,
  blocked.query                        AS blocked_query,
  blocked.state                        AS blocked_state,
  blocker.pid                          AS blocking_pid,
  blocker.application_name             AS blocking_app,
  blocker.query                        AS blocking_query,
  blocker.state                        AS blocking_state,
  locks.locktype                       AS locktype,
  locks.relation::regclass             AS relation,
  locks.mode                           AS mode,
  locks.granted                        AS granted,
  clock_timestamp() - blocked.query_start AS blocked_query_age
FROM pg_stat_activity blocked
JOIN pg_stat_activity blocker
  ON blocker.pid = ANY(pg_blocking_pids(blocked.pid))
LEFT JOIN pg_locks locks
  ON locks.pid = blocked.pid
 AND NOT locks.granted
ORDER BY blocked.query_start ASC
LIMIT 50;

-- -------------------------------------------------------
-- D) Timeouts + capacity settings
-- -------------------------------------------------------
SELECT
  current_setting('statement_timeout', true)                 AS statement_timeout,
  current_setting('idle_in_transaction_session_timeout', true) AS idle_in_transaction_session_timeout,
  current_setting('lock_timeout', true)                      AS lock_timeout,
  current_setting('max_connections', true)::int              AS max_connections,
  (SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend') AS current_client_connections,
  (SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend' AND state='active') AS current_active,
  (SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend' AND state ILIKE 'idle in transaction%') AS current_idle_in_transaction;

-- -------------------------------------------------------
-- E) Table sizes + estimated row counts / bloat
--    Focus tables: neighbors, open_tables, favorites, messages, reviews
--    (also relevant: meetup_requests, table_rsvps, conversations)
-- -------------------------------------------------------
SELECT
  n.nspname                              AS schema,
  c.relname                              AS table,
  pg_total_relation_size(c.oid)          AS total_bytes,
  pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size,
  pg_relation_size(c.oid)                AS heap_bytes,
  pg_indexes_size(c.oid)                 AS index_bytes,
  s.n_live_tup                           AS est_live_rows,
  s.n_dead_tup                           AS est_dead_rows,
  s.last_vacuum,
  s.last_autovacuum,
  s.last_analyze,
  s.last_autoanalyze
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'neighbors','open_tables','favorites','messages','reviews',
    'meetup_requests','table_rsvps','conversations','neighbor_contacts'
  )
ORDER BY pg_total_relation_size(c.oid) DESC;

-- -------------------------------------------------------
-- F) Index coverage for columns the app filters/sorts on (advisory)
-- -------------------------------------------------------
WITH needed AS (
  SELECT * FROM (VALUES
    ('neighbors',   'id'),
    ('neighbors',   'user_id'),
    ('neighbors',   'status'),
    ('neighbors',   'created_at'),
    ('open_tables', 'id'),
    ('open_tables', 'user_id'),
    ('open_tables', 'status'),
    ('open_tables', 'created_at'),
    ('open_tables', 'schedule_iso'),
    ('open_tables', 'starts_at'),
    ('favorites',   'user_id'),
    ('favorites',   'target_type'),
    ('favorites',   'target_id'),
    ('messages',    'conversation_id'),
    ('messages',    'sender_user_id'),
    ('messages',    'created_at'),
    ('messages',    'is_flagged'),
    ('reviews',     'id'),
    ('reviews',     'author_user_id'),
    ('reviews',     'request_id'),
    ('reviews',     'target_type'),
    ('reviews',     'target_id'),
    ('reviews',     'is_hidden'),
    ('reviews',     'created_at')
  ) AS v(table_name, column_name)
)
SELECT
  n.table_name,
  n.column_name,
  EXISTS (
    SELECT 1
    FROM pg_indexes i
    WHERE i.schemaname = 'public'
      AND i.tablename = n.table_name
      AND i.indexdef ILIKE '%(' || n.column_name || '%'
      AND i.indexdef ILIKE 'CREATE%INDEX%'
  ) AS has_leading_or_contained_index,   -- advisory; verify actual leading column
  (
    SELECT string_agg(i.indexname, ', ')
    FROM pg_indexes i
    WHERE i.schemaname='public' AND i.tablename=n.table_name AND i.indexdef ILIKE '%' || n.column_name || '%'
  ) AS indexes_mentioning_column
FROM needed n
ORDER BY n.table_name, n.column_name;

-- -------------------------------------------------------
-- G) RLS policies that call functions or subqueries per row (advisory scan)
-- -------------------------------------------------------
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual                                  AS using_expression,
  with_check                            AS with_check_expression,
  CASE
    WHEN qual ILIKE '%(SELECT%'      THEN true ELSE false END   AS has_subquery_in_using,
  CASE
    WHEN with_check ILIKE '%(SELECT%' THEN true ELSE false END  AS has_subquery_in_check,
  CASE
    WHEN qual ILIKE '%public.%' OR with_check ILIKE '%public.%' THEN true ELSE false END AS references_public_fn_or_table,
  CASE
    WHEN qual ILIKE '%is_admin%' OR with_check ILIKE '%is_admin%' THEN true ELSE false END AS calls_is_admin,
  CASE
    WHEN qual ILIKE '%auth.uid()%' OR with_check ILIKE '%auth.uid()%' THEN true ELSE false END AS calls_auth_uid
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('neighbors','open_tables','favorites','messages','reviews','meetup_requests','table_rsvps')
ORDER BY tablename, policyname;
