-- READ ONLY. No cleanup, provider calls, job claims, secrets or customer rows.
-- Function body fingerprints identify this reviewed revision; presence alone is insufficient.
BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';
WITH expected(name,body_hash)AS(VALUES
 ('start_operations_export','67e4f4585d821b95ce68dc27d40efcac'),
 ('cleanup_operations_exports','3e7e569b1dba4d0d0a5e63bc9a54870f'),
 ('cleanup_order_runtime','d9c7c4aa8e4688a0c012e772ea170f7c'),
 ('cleanup_named_collectors','e142c73d52ab4295ddf2a6c6a7bd866d')),checked AS(
 SELECT e.name,p.oid IS NOT NULL installed,md5(p.prosrc)=e.body_hash matches_reviewed_body,
 pg_get_userbyid(p.proowner)owner,p.proconfig settings,p.prosecdef security_definer,
 CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('anon',p.oid,'EXECUTE')END anon_execute,
 CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('authenticated',p.oid,'EXECUTE')END authenticated_execute,
 CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('service_role',p.oid,'EXECUTE')END service_execute
 FROM expected e LEFT JOIN pg_proc p ON p.proname=e.name AND p.pronamespace='public'::regnamespace
)
SELECT coalesce(jsonb_agg(to_jsonb(c)ORDER BY name),'[]'::jsonb)AS maintenance_functions FROM checked c;
ROLLBACK;
-- Separately, once pg_cron is confirmed, inspect ONLY jobname/schedule/active.
-- Do not share command text, Vault contents, HTTP headers or response bodies.
