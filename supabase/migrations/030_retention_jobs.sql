-- ============================================================================
-- 030_retention_jobs.sql
--
-- Enables pg_cron and schedules only cleanup jobs that are safe against the
-- real schema. The audit's `invites.status` and `neighbors.last_active_at`
-- columns do not exist, and archiving active profiles from `updated_at` would
-- hide legitimate members. Those jobs are intentionally omitted.
--
-- Safe to re-run.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_cron';
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'clean-old-read-notifications') THEN
      PERFORM cron.unschedule('clean-old-read-notifications');
    END IF;
    PERFORM cron.schedule(
      'clean-old-read-notifications',
      '0 3 * * 0',
      $cron$DELETE FROM public.notifications WHERE created_at < NOW() - INTERVAL '90 days' AND read_at IS NOT NULL$cron$
    );

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'clean-invite-preview-attempts') THEN
      PERFORM cron.unschedule('clean-invite-preview-attempts');
    END IF;
    PERFORM cron.schedule(
      'clean-invite-preview-attempts',
      '15 2 * * *',
      $cron$DELETE FROM public.invite_preview_attempts WHERE created_at < NOW() - INTERVAL '2 days'$cron$
    );

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'clean-expired-places-cache') THEN
      PERFORM cron.unschedule('clean-expired-places-cache');
    END IF;
    PERFORM cron.schedule(
      'clean-expired-places-cache',
      '30 2 * * *',
      $cron$DELETE FROM public.places_cache WHERE expires_at < NOW() - INTERVAL '1 day'$cron$
    );

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'clean-places-rate-limits') THEN
      PERFORM cron.unschedule('clean-places-rate-limits');
    END IF;
    PERFORM cron.schedule(
      'clean-places-rate-limits',
      '45 2 * * *',
      $cron$DELETE FROM public.places_rate_limits WHERE window_start < NOW() - INTERVAL '2 days'$cron$
    );
  END IF;
END
$$;

COMMIT;
