-- supabase/manual/003_diagnose_stall.sql
-- READ-ONLY DIAGNOSTICS — safe to run in the Supabase SQL editor or psql.
-- DO NOT run anything here that writes. This file contains only SELECTs.
--
-- Purpose: diagnose "Supabase PostgREST reads + RPCs hang; /rest/v1/ root +
-- realtime websocket respond; queries sometimes returned 200 in ~1s."

-- ============================================================================
-- README — what to check, in what order, and when to restart
-- ============================================================================
-- Run sections top-to-bottom while the app is slow/unresponsive. Re-run once.
-- Do NOT wrap in a transaction. No DDL/DML. Compare against a healthy baseline.

-- 1) Connection counts + oldest query age (A)
--    Healthy: active+idle+idle_in_transaction+others well below max_connections;
--    oldest active query age small. active with large age + wait_event Lock/IO/
--    Client explains hangs. idle in transaction holds locks/snapshot; app
--    servers should not leave transactions open.
-- 2) Idle in transaction + long-running active (B)
--    idle_in_transaction older than seconds/minutes holds locks + bloat. 
--    active query older than statement_timeout (if set) would be killed;
--    statement_timeout=0 means never; queries can run forever. 
--    Identify pid, application_name, query, query_start, xact_start.
-- 3) Blocking / blocked locks (C)
--    blocked session waits on locks held by pg_blocking_pids(blocked.pid).
--    blocked_pid, blocking_pid, queries, locktype, relation, mode, granted.
-- 4) Timeouts + capacity (D)
--    statement_timeout (0=disabled), idle_in_transaction_session_timeout
--    (0=disabled), max_connections; lock_timeout (0=no timeout). Compare to A.
--    max_connections ~all slots active/idle-in-transaction suggests pool
--    saturation or too many serverless instances. Supabase pooler 6543 vs
--    direct 5432; transaction pooler shares slots but can't persist SET /
--    prepared statements across transactions.
-- 5) Table sizes + missing indexes (E/F)
--    pg_total_relation_size total bytes; n_live_tup; n_dead_tup; vacuum/analyze.
--    F checks any index mentioning app columns; absence on large tables can
--    cause seq scans. Real plans need EXPLAIN (ANALYZE, BUFFERS) separately,
--    read-only SELECT, with statement_timeout; staging or cautious prod.
-- 6) RLS per-row functions / subqueries (G)
--    Policies calling functions or subqueries per row are classic slow reads.
--    public.is_admin() SECURITY DEFINER STABLE called per row; correlated
--    subqueries referencing auth.uid(); public.* inside policy; ORs across
--    user/admin/author checks; roles=public on tables without public rows.
--    Wrap (select auth.uid()) to make it InitPlan per query when applicable.

-- WHEN TO RESTART
--   - max_connections ~all slots active/idle in transaction; no killable
--     blocker in C; pool saturation that can't drain.
--   - active queries stuck minutes wait_event Client/Lock/LWLock; no
--     statement_timeout; B + C show no killable blocker; app requests stopped.
--   - API root responds + realtime websocket connects + SQL reads hang +
--     A shows backend active saturation; check Supabase project status +
--     recent migrations + pooler logs; restart pause only after breaker.
--   - Restarting drops active connections; prefer short maintenance pause;
--     re-run verify-prod.sh --light only, never in loops. Consider setting
--     conservative statement_timeout + idle_in_transaction_session_timeout
--     to prevent re-spike (apply separately, not in this read-only script).

-- POOLER (6543) vs DIRECT (5432): what hangs?
-- Supabase connection styles:
--   * Transaction pooler (Shared Pooler port 6543): short pooled transactions;
--     cannot persist session SET / prepared statements across transactions;
--     SET LOCAL only inside one transaction; apps need simple statements.
--     Shares DB slots across many clients; saturated pool queues.
--   * Session pooler session mode / direct (5432): one DB session per client;
--     session SET allowed; higher connection use; check max_connections;
--     SSL + network restrictions; IPv6 vs IPv4 for direct.
--   * Supabase Data API / PostgREST (https://<project>.supabase.co/rest/v1/):
--     GET /rest/v1/ root responding proves PostgREST + internet reachable,
--     NOT table reads / RPCs / DB pool health. Realtime websocket responding
--     proves socket + auth, not SQL query capacity.
--
-- Read-only tests. Replace placeholders via real env var NAMES; NEVER print
-- connection URLs (they contain passwords). Shell sketch:
--   psql "$SUPABASE_DB_URL_DIRECT" -c 'select 1;'   -- direct 5432
--   psql "$SUPABASE_DB_URL_POOLER" -c 'select 1;'   -- pooler 6543
--   psql "$SUPABASE_DB_URL_DIRECT" -c "select count(*) from public.neighbors;"  -- table read
-- Compare pooler vs direct on staging / cautious diagnosis; don't point
-- production at direct without reviewing connection limits + prepared
-- statements + session SET + pooler settings.
--
-- Tell which is hanging:
--   - select 1 direct + pooler + app-shaped query all slow: DB server/project
--     saturated, locks, paused/throttled; run A-D; project status; restart.
--   - select 1 responds but app-shaped query hangs BOTH pooler + direct:
--     query shape, RLS per-row functions, missing indexes, locks,
--     statement_timeout=0; inspect B,C,F,G; EXPLAIN (ANALYZE,BUFFERS)
--     read-only SELECT on staging / cautious prod with timeout.
--   - select 1 responds direct but NOT pooler: pooler queue/pool exhaustion,
--     pooler settings, too many app retries; reduce concurrency + retry bursts;
--     check pooler logs; test direct only to isolate.
--   - select 1 responds pooler but NOT direct: direct connection limit,
--     IPv6/IPv4, SSL, network restriction; check max_connections + network.
--   - API root + realtime ok + pooler + direct hang: backend DB/PostgREST
--     query layer, not frontend; check pg_stat_activity, locks, pooler logs,
--     project status.
--   - app uses pooler 6543 + app queries hang but pooler select 1 responds:
--     pool has no free backend; reduce concurrent sync + retry bursts;
--     breaker helps; inspect A,C,D.

-- ============================================================================

-- A) Connection counts by state + oldest query age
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

-- B1) Idle in transaction sessions (oldest first)
SELECT
  pid, application_name, client_addr, state,
  clock_timestamp() - xact_start    AS transaction_age,
  clock_timestamp() - query_start   AS since_last_query_age,
  query                             AS last_query
FROM pg_stat_activity
WHERE state ILIKE 'idle in transaction%'
ORDER BY xact_start ASC NULLS LAST
LIMIT 50;

-- B2) Long-running active queries (oldest first)
SELECT
  pid, application_name, client_addr,
  clock_timestamp() - query_start   AS query_age,
  clock_timestamp() - xact_start    AS transaction_age,
  wait_event_type, wait_event, query
FROM pg_stat_activity
WHERE state = 'active'
  AND query_start IS NOT NULL
  AND query <> '<IDLE>'
ORDER BY query_start ASC
LIMIT 50;

-- C) Blocking / blocked locks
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
  ON locks.pid = blocked.pid AND NOT locks.granted
ORDER BY blocked.query_start ASC
LIMIT 50;

-- D) Timeouts + capacity settings
SELECT
  current_setting('statement_timeout', true)                 AS statement_timeout,
  current_setting('idle_in_transaction_session_timeout', true) AS idle_in_transaction_session_timeout,
  current_setting('lock_timeout', true)                      AS lock_timeout,
  current_setting('max_connections', true)::int              AS max_connections,
  (SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend') AS current_client_connections,
  (SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend' AND state='active') AS current_active,
  (SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend' AND state ILIKE 'idle in transaction%') AS current_idle_in_transaction;

-- E) Table sizes + estimated row counts / bloat
SELECT
  n.nspname AS schema, c.relname AS table,
  pg_total_relation_size(c.oid) AS total_bytes,
  pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size,
  pg_relation_size(c.oid) AS heap_bytes, pg_indexes_size(c.oid) AS index_bytes,
  s.n_live_tup AS est_live_rows, s.n_dead_tup AS est_dead_rows,
  s.last_vacuum, s.last_autovacuum, s.last_analyze, s.last_autoanalyze
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
WHERE n.nspname = 'public' AND c.relkind = 'r'
  AND c.relname IN (
    'neighbors','open_tables','favorites','messages','reviews',
    'meetup_requests','table_rsvps','conversations','neighbor_contacts'
  )
ORDER BY pg_total_relation_size(c.oid) DESC;

-- F) Index coverage (advisory; verify actual leading column)
WITH needed AS (
  SELECT * FROM (VALUES
    ('neighbors','id'),('neighbors','user_id'),('neighbors','status'),('neighbors','created_at'),
    ('open_tables','id'),('open_tables','user_id'),('open_tables','status'),('open_tables','created_at'),
    ('open_tables','schedule_iso'),('open_tables','starts_at'),
    ('favorites','user_id'),('favorites','target_type'),('favorites','target_id'),
    ('messages','conversation_id'),('messages','sender_user_id'),('messages','created_at'),('messages','is_flagged'),
    ('reviews','id'),('reviews','author_user_id'),('reviews','request_id'),('reviews','target_type'),
    ('reviews','target_id'),('reviews','is_hidden'),('reviews','created_at')
  ) AS v(table_name, column_name)
)
SELECT
  n.table_name, n.column_name,
  EXISTS (
    SELECT 1 FROM pg_indexes i
    WHERE i.schemaname='public' AND i.tablename=n.table_name
      AND i.indexdef ILIKE '%(' || n.column_name || '%' AND i.indexdef ILIKE 'CREATE%INDEX%'
  ) AS has_leading_or_contained_index,
  (SELECT string_agg(i.indexname, ', ') FROM pg_indexes i
   WHERE i.schemaname='public' AND i.tablename=n.table_name AND i.indexdef ILIKE '%' || n.column_name || '%') AS indexes_mentioning_column
FROM needed n ORDER BY n.table_name, n.column_name;

-- G) RLS policies calling functions / subqueries per row (advisory scan)
SELECT
  schemaname, tablename, policyname, permissive, roles, cmd,
  qual AS using_expression, with_check AS with_check_expression,
  CASE WHEN qual ILIKE '%(SELECT%' THEN true ELSE false END AS has_subquery_in_using,
  CASE WHEN with_check ILIKE '%(SELECT%' THEN true ELSE false END AS has_subquery_in_check,
  CASE WHEN qual ILIKE '%public.%' OR with_check ILIKE '%public.%' THEN true ELSE false END AS references_public_fn_or_table,
  CASE WHEN qual ILIKE '%is_admin%' OR with_check ILIKE '%is_admin%' THEN true ELSE false END AS calls_is_admin,
  CASE WHEN qual ILIKE '%auth.uid()%' OR with_check ILIKE '%auth.uid()%' THEN true ELSE false END AS calls_auth_uid
FROM pg_policies
WHERE schemaname='public'
  AND tablename IN ('neighbors','open_tables','favorites','messages','reviews','meetup_requests','table_rsvps')
ORDER BY tablename, policyname;
