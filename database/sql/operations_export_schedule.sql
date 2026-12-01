-- REVIEW/APPLY SEPARATELY, after bounded-cleanup follow-up, as postgres.
-- New job is PAUSED; existing job cadence/activation is never changed here.
-- Enable Supabase Cron (pg_cron) via the dashboard first. No HTTP/keys involved.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='45s';
DO $$ BEGIN
  IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Run as postgres administrator'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_extension WHERE extname='pg_cron') THEN
    RAISE EXCEPTION 'Enable Supabase Cron (pg_cron) first';
  END IF;
  IF to_regprocedure('public.cleanup_operations_exports()')IS NULL THEN RAISE EXCEPTION 'Export cleanup function missing';END IF;
END $$;
DO $$DECLARE existing bigint;BEGIN
 SELECT jobid INTO existing FROM cron.job WHERE jobname='operations-export-expiry-cleanup';
 IF existing IS NULL THEN
  SELECT cron.schedule('operations-export-expiry-cleanup','* * * * *',
   $job$SET lock_timeout='2s';SET statement_timeout='10s';SELECT public.cleanup_operations_exports();$job$)INTO existing;
  PERFORM cron.alter_job(existing,active:=false);
 END IF;
END$$;
COMMIT;
