-- READ ONLY. Optional owner-run evidence collection in the intended Supabase project.
-- No jobs claimed, secrets read, provider requests, cleanup, activation or customer rows.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';
SELECT current_database() AS database_name,current_user AS checked_as,statement_timestamp() AS checked_at;
SELECT extname AS installed_extension FROM pg_catalog.pg_extension
WHERE extname IN('pg_cron','pg_net','supabase_vault') ORDER BY extname;
WITH expected(signature,service_expected)AS(VALUES
 ('public.claim_order_jobs_v2(text,integer)',true),
 ('public.order_job_contexts(jsonb)',true),
 ('public.begin_order_job_send(uuid,uuid,bigint)',true),
 ('public.order_runtime_report()',true),
 ('public.dispatch_order_worker(text)',false),
 ('public.dispatch_order_worker_v2(text)',false),
 ('public.claim_order_worker_invocation(text,uuid,bigint)',true),
 ('public.cleanup_order_runtime(integer)',false),
 ('public.cleanup_operations_exports()',false),
 ('public.cleanup_named_collectors(integer)',false),
 ('public.campaign_confirmation_report()',true))
SELECT e.signature,p.oid IS NOT NULL AS installed,pg_catalog.pg_get_userbyid(p.proowner)AS owner,
 p.prosecdef AS security_definer,p.proconfig AS settings,
 CASE WHEN p.oid IS NOT NULL THEN pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE') END AS anon_execute,
 CASE WHEN p.oid IS NOT NULL THEN pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE') END AS authenticated_execute,
 CASE WHEN p.oid IS NOT NULL THEN pg_catalog.has_function_privilege('service_role',p.oid,'EXECUTE') END AS service_execute,
 e.service_expected
FROM expected e LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(e.signature)
ORDER BY e.signature;
WITH expected(name)AS(VALUES
 ('order_runtime_limits'),('order_worker_metrics'),('order_queue_counts'),
 ('order_worker_dispatches'),('operations_export_snapshots'),('operations_export_rows'),
 ('operations_export_control'),('order_collectors'),('campaign_confirmation_run'))
SELECT e.name,c.oid IS NOT NULL AS installed,c.relrowsecurity AS rls,
 CASE WHEN c.oid IS NOT NULL THEN pg_catalog.has_table_privilege('anon',c.oid,'SELECT') END AS anon_select,
 CASE WHEN c.oid IS NOT NULL THEN pg_catalog.has_table_privilege('authenticated',c.oid,'SELECT') END AS authenticated_select
FROM expected e LEFT JOIN pg_catalog.pg_class c ON c.oid=pg_catalog.to_regclass('public.'||e.name)
ORDER BY e.name;
ROLLBACK;
