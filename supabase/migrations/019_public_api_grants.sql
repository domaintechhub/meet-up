-- 019_public_api_grants.sql
--
-- Why: tables created by these migrations have RLS enabled and policies in
-- place, but the PostgREST roles (`anon`, `authenticated`) were left without
-- the table privileges they need. Every API read/write failed with
-- "permission denied for table ...", so the app rendered empty data and the
-- home page crashed on an empty neighbor list.
--
-- Access control stays in RLS: these grants only make the tables reachable
-- through the API. Tables with RLS enabled and no policy still deny all rows.
--
-- Safe to re-run.

grant usage on schema public to anon, authenticated;

-- Anonymous visitors can read public content. RLS policies decide which rows.
grant select on all tables in schema public to anon;

-- Signed-in users get normal CRUD; RLS policies decide which rows.
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Inserts that use identity/serial columns need sequence access.
grant usage, select on all sequences in schema public to authenticated;

-- Keep future tables created by migrations reachable the same way.
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
