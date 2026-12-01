-- REVIEW/APPROVE SEPARATELY. THIS ENABLES SCHEDULED DELETION OF EXPIRED DATA.
-- No new secrets, network requests or payment/fulfilment/billing changes.
-- Apply only after the bounded export migration, reviewed function metadata,
-- three schedule installers, retention review and explicit owner approval.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='45s';
DO $$DECLARE j bigint;cfg record;BEGIN
 IF current_user<>'postgres'OR NOT EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron')THEN RAISE EXCEPTION 'Requires postgres and Cron';END IF;
 IF EXISTS(SELECT 1 FROM(VALUES
 ('start_operations_export','67e4f4585d821b95ce68dc27d40efcac'),
 ('cleanup_operations_exports','3e7e569b1dba4d0d0a5e63bc9a54870f'),
 ('cleanup_order_runtime','d9c7c4aa8e4688a0c012e772ea170f7c'),
 ('cleanup_named_collectors','e142c73d52ab4295ddf2a6c6a7bd866d'))e(name,body_hash)LEFT JOIN pg_proc p ON p.proname=e.name AND p.pronamespace='public'::regnamespace
 WHERE p.oid IS NULL OR md5(p.prosrc)IS DISTINCT FROM e.body_hash OR pg_get_userbyid(p.proowner)<>'postgres'OR NOT p.prosecdef
 OR has_function_privilege('anon',p.oid,'EXECUTE')OR has_function_privilege('authenticated',p.oid,'EXECUTE')
 OR(e.name LIKE 'cleanup_%'AND has_function_privilege('service_role',p.oid,'EXECUTE'))
 OR NOT('search_path=pg_catalog, pg_temp'=ANY(coalesce(p.proconfig,ARRAY[]::text[]))))THEN RAISE EXCEPTION 'Maintenance functions differ from reviewed revision';END IF;
 FOR cfg IN SELECT * FROM(VALUES
 ('operations-export-expiry-cleanup','* * * * *','SET lock_timeout=''2s'';SET statement_timeout=''10s'';SELECT public.cleanup_operations_exports();'),
 ('samasama-runtime-cleanup','*/15 * * * *','SET lock_timeout=''2s'';SET statement_timeout=''10s'';SELECT public.cleanup_order_runtime(500);'),
 ('samasama-named-collector-cleanup','*/15 * * * *','SET lock_timeout=''2s'';SET statement_timeout=''10s'';SELECT public.cleanup_named_collectors(500);'))s(name,cadence,command_text)LOOP
  SELECT jobid INTO j FROM cron.job WHERE jobname=cfg.name AND username=current_user;
  IF j IS NULL THEN RAISE EXCEPTION 'Required owned maintenance schedule missing';END IF;
  PERFORM cron.alter_job(j,schedule:=cfg.cadence,command:=cfg.command_text,active:=true);
 END LOOP;
END$$;
COMMIT;
