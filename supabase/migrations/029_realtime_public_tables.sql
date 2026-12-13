-- ============================================================================
-- 029_realtime_public_tables.sql
--
-- The app already subscribes to postgres_changes on `neighbors`,
-- `open_tables` and `table_rsvps`, but those tables were never added to the
-- Supabase Realtime publication, so the subscriptions were dead.
--
-- Add only the tables the app actually listens to. RLS still decides which
-- rows each subscriber may see.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'neighbors'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.neighbors';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'open_tables'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.open_tables';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'table_rsvps'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.table_rsvps';
    END IF;
  END IF;
END
$$;

COMMIT;
