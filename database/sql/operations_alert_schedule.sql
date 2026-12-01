-- PREPARE ONLY. Creates a PAUSED schedule after operations_alerts.sql.
BEGIN;
DO $$BEGIN IF current_user<>'postgres' OR NOT EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron') OR NOT EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_net') OR NOT EXISTS(SELECT 1 FROM pg_extension WHERE extname='supabase_vault')THEN RAISE EXCEPTION 'Requires postgres, Cron, pg_net and Vault';END IF;END$$;
CREATE OR REPLACE FUNCTION public.dispatch_operations_monitor()RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE cfg public.operations_alert_controls;secret_value text;nonce uuid;issued bigint;signature text;request_id bigint;
BEGIN
 SELECT * INTO cfg FROM public.operations_alert_controls WHERE singleton;
 IF NOT cfg.enabled THEN RETURN NULL;END IF;
 IF cfg.monitor_url IS NULL OR cfg.monitor_url!~'^https://[a-z0-9]+[.]supabase[.]co/functions/v1/operations-alerts$'THEN RAISE EXCEPTION 'MONITOR_SETUP';END IF;
 IF NOT pg_try_advisory_xact_lock(817430132)THEN RETURN NULL;END IF;
 IF EXISTS(SELECT 1 FROM public.operations_monitor_dispatch d WHERE d.singleton AND d.issued>extract(epoch FROM now())-240)THEN RETURN NULL;END IF;
 SELECT decrypted_secret INTO secret_value FROM vault.decrypted_secrets WHERE name='operations_alert_secret';
 IF secret_value IS NULL OR secret_value!~'^[a-f0-9]{64}$'THEN RAISE EXCEPTION 'MONITOR_SETUP';END IF;
 nonce:=gen_random_uuid();issued:=floor(extract(epoch FROM clock_timestamp()))::bigint;
 signature:=encode(extensions.hmac(convert_to('operations-monitor:'||nonce::text||':'||issued::text,'UTF8'),convert_to(secret_value,'UTF8'),'sha256'),'hex');
 SELECT net.http_post(url:=cfg.monitor_url,headers:=jsonb_build_object('Content-Type','application/json','x-monitor-id',nonce::text,'x-monitor-issued',issued::text,'x-monitor-signature',signature),body:='{}'::jsonb,timeout_milliseconds:=60000)INTO request_id;
 INSERT INTO public.operations_monitor_dispatch(singleton,invocation_id,issued)VALUES(true,nonce,issued)ON CONFLICT(singleton)DO UPDATE SET invocation_id=excluded.invocation_id,issued=excluded.issued,used_at=NULL;
 RETURN request_id;
EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Operations monitor dispatch failed; review configuration';
END$$;
ALTER FUNCTION public.dispatch_operations_monitor()OWNER TO postgres;
REVOKE ALL ON FUNCTION public.dispatch_operations_monitor() FROM PUBLIC,anon,authenticated,service_role;
DO $$DECLARE existing bigint;BEGIN
 SELECT jobid INTO existing FROM cron.job WHERE jobname='samasama-operations-monitor';
 IF existing IS NULL THEN SELECT cron.schedule('samasama-operations-monitor','*/5 * * * *','SELECT public.dispatch_operations_monitor();')INTO existing;PERFORM cron.alter_job(existing,active:=false);END IF;
END$$;
COMMIT;
