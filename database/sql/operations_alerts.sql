-- PREPARE ONLY. Requires current runtime, campaign safety and operations-export SQL.
-- No activation, customer writes, provider sends or historical cleanup.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='45s';
DO $$BEGIN IF current_user<>'postgres' THEN RAISE EXCEPTION 'Run as postgres';END IF;END$$;
CREATE INDEX IF NOT EXISTS operations_campaign_terminal ON public.email_deliveries(created_at,id)WHERE template_key='intent_confirmation'AND safe_retry_count>=6 AND status NOT IN('sent','skipped');
CREATE INDEX IF NOT EXISTS operations_campaign_uncertain ON public.email_deliveries(attempted_at,id)WHERE template_key='intent_confirmation'AND metadata->>'_mail_outcome'='unknown'AND status NOT IN('sent','skipped');
CREATE TABLE IF NOT EXISTS public.operations_alert_controls(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT false,
 email_expected boolean NOT NULL DEFAULT false,crm_expected boolean NOT NULL DEFAULT false,campaign_expected boolean NOT NULL DEFAULT false,
 worker_interval_minutes integer NOT NULL DEFAULT 5 CHECK(worker_interval_minutes IN(1,5)),
 started_at timestamptz NOT NULL DEFAULT now(),last_checked_at timestamptz,monitor_url text);
INSERT INTO public.operations_alert_controls(singleton)VALUES(true)ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.operations_alert_incidents(
 code text PRIMARY KEY,active boolean NOT NULL,revision integer NOT NULL DEFAULT 1,first_seen_at timestamptz NOT NULL,
 last_seen_at timestamptz NOT NULL,resolved_at timestamptz,notified_revision integer NOT NULL DEFAULT 0,notified_at timestamptz,
 acknowledged_at timestamptz,acknowledged_by text);
CREATE TABLE IF NOT EXISTS public.operations_alert_deliveries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text NOT NULL CHECK(status IN('queued','preparing','sending','sent','review','failed')),
 items jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),available_at timestamptz NOT NULL DEFAULT now(),
 lease uuid,claimed_at timestamptz,started_at timestamptz,attempts integer NOT NULL DEFAULT 0,finished_at timestamptz,provider_id text);
CREATE UNIQUE INDEX IF NOT EXISTS operations_alert_single_active ON public.operations_alert_deliveries((true))WHERE status IN('queued','preparing','sending','review','failed');
CREATE INDEX IF NOT EXISTS operations_alert_due ON public.operations_alert_deliveries(status,available_at,id);
CREATE INDEX IF NOT EXISTS operations_alert_recent ON public.operations_alert_deliveries(created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS operations_alert_terminal ON public.operations_alert_deliveries(finished_at,id)WHERE status='sent';
CREATE TABLE IF NOT EXISTS public.operations_backup_health(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),attempt_at timestamptz NOT NULL,
 outcome text NOT NULL CHECK(outcome IN('success','failed')),snapshot_id uuid,last_success_at timestamptz,last_captured_at timestamptz);
CREATE TABLE IF NOT EXISTS public.operations_monitor_dispatch(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),invocation_id uuid NOT NULL,issued bigint NOT NULL,used_at timestamptz);
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['operations_alert_controls','operations_alert_incidents','operations_alert_deliveries','operations_backup_health','operations_monitor_dispatch']LOOP
 EXECUTE format('ALTER TABLE public.%I OWNER TO postgres',t);EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role',t);END LOOP;END$$;
CREATE OR REPLACE FUNCTION public.claim_operations_monitor(p_id uuid,p_issued bigint)RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF p_issued IS NULL OR p_issued<extract(epoch FROM now())-300 OR p_issued>extract(epoch FROM now())+30 THEN RETURN false;END IF;
 UPDATE public.operations_monitor_dispatch SET used_at=clock_timestamp() WHERE singleton AND invocation_id=p_id AND issued=p_issued AND used_at IS NULL;
 RETURN FOUND;
END$$;
CREATE OR REPLACE FUNCTION public.record_operations_backup(p_attempt timestamptz,p_outcome text,p_snapshot uuid DEFAULT NULL)RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE captured timestamptz;
BEGIN
 IF p_attempt IS NULL OR p_attempt<now()-interval '30 minutes' OR p_attempt>now()+interval '30 seconds' OR p_outcome NOT IN('success','failed')OR p_outcome IS NULL THEN RAISE EXCEPTION 'INVALID_BACKUP_REPORT';END IF;
 IF p_outcome='success' THEN
 SELECT captured_at INTO captured FROM public.operations_export_snapshots WHERE id=p_snapshot AND expires_at>now() AND schema_version=3 AND orders_count IS NOT NULL AND activity_count IS NOT NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_BACKUP_REPORT';END IF;END IF;
 INSERT INTO public.operations_backup_health(singleton,attempt_at,outcome,snapshot_id,last_success_at,last_captured_at)
 VALUES(true,p_attempt,p_outcome,p_snapshot,CASE WHEN p_outcome='success' THEN clock_timestamp()END,captured)
 ON CONFLICT(singleton)DO UPDATE SET attempt_at=excluded.attempt_at,outcome=excluded.outcome,snapshot_id=excluded.snapshot_id,
 last_success_at=coalesce(excluded.last_success_at,operations_backup_health.last_success_at),last_captured_at=coalesce(excluded.last_captured_at,operations_backup_health.last_captured_at)
 WHERE excluded.attempt_at>operations_backup_health.attempt_at OR(excluded.attempt_at=operations_backup_health.attempt_at AND excluded.outcome='success');
END$$;
CREATE OR REPLACE FUNCTION public.evaluate_operations_alerts()RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE cfg public.operations_alert_controls;n timestamptz:=clock_timestamp();k text;last_tick timestamptz;flag boolean;codes text[]:=ARRAY[]::text[];rule_code text;v_items jsonb;j public.operations_alert_deliveries;threshold integer;
BEGIN
 IF NOT pg_try_advisory_xact_lock(817430131)THEN RETURN jsonb_build_object('busy',true);END IF;
 SELECT * INTO cfg FROM public.operations_alert_controls WHERE singleton FOR UPDATE;
 IF NOT cfg.enabled THEN RETURN jsonb_build_object('enabled',false);END IF;
 IF NOT EXISTS(SELECT 1 FROM public.order_runtime_meta WHERE singleton AND counts_ready)THEN RAISE EXCEPTION 'MONITORING_STATE_UNAVAILABLE';END IF;
 threshold:=CASE WHEN cfg.worker_interval_minutes=1 THEN 5 ELSE 15 END;
 FOREACH k IN ARRAY ARRAY['email','crm']LOOP
 SELECT minute INTO last_tick FROM public.order_worker_metrics WHERE kind=k ORDER BY minute DESC LIMIT 1;
 IF (CASE WHEN k='email' THEN cfg.email_expected ELSE cfg.crm_expected END)AND EXISTS(SELECT 1 FROM public.order_runtime_limits WHERE kind=k AND enabled)
 AND coalesce(last_tick,cfg.started_at)<n-make_interval(mins=>threshold)THEN codes:=array_append(codes,k||'_worker_stale');END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.order_integration_jobs WHERE kind='email' AND lane='lifecycle' AND status='queued' AND available_at<n-interval '15 minutes' ORDER BY available_at,id LIMIT 1)
 OR EXISTS(SELECT 1 FROM public.order_integration_jobs WHERE kind='email' AND lane='security' AND status='queued' AND available_at<n-interval '15 minutes' ORDER BY available_at,id LIMIT 1)THEN codes:=array_append(codes,'important_mail_delayed');END IF;
 IF EXISTS(SELECT 1 FROM public.order_queue_counts WHERE status='failed' AND jobs>0) OR EXISTS(SELECT 1 FROM public.email_deliveries WHERE template_key='intent_confirmation'AND safe_retry_count>=6 AND status NOT IN('sent','skipped')ORDER BY created_at,id LIMIT 1)THEN codes:=array_append(codes,'jobs_failed');END IF;
 IF EXISTS(SELECT 1 FROM public.order_queue_counts WHERE status='review' AND jobs>0) OR EXISTS(SELECT 1 FROM public.email_deliveries WHERE template_key='intent_confirmation'AND metadata->>'_mail_outcome'='unknown'AND status NOT IN('sent','skipped')AND attempted_at<n-interval '10 minutes'ORDER BY attempted_at,id LIMIT 1)THEN codes:=array_append(codes,'send_uncertain');END IF;
 IF cfg.campaign_expected THEN
 IF coalesce((SELECT ran_at FROM public.campaign_confirmation_run WHERE singleton),cfg.started_at)<n-make_interval(mins=>threshold) THEN codes:=array_append(codes,'campaign_worker_stale');END IF;
 IF EXISTS(SELECT 1 FROM public.email_deliveries WHERE template_key='intent_confirmation' AND metadata->>'registration_v2'='true' AND safe_retry_count<6 AND retry_due_at<n-interval '15 minutes'
 AND ((status='queued'AND attempted_at IS NULL)OR(status IN('queued','failed','sending')AND metadata->>'_mail_outcome'IN('not_sent','preparing'))) ORDER BY retry_due_at,id LIMIT 1)THEN codes:=array_append(codes,'campaign_mail_delayed');END IF;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.operations_backup_health WHERE last_captured_at IS NOT NULL)THEN codes:=array_append(codes,'backup_unknown');
 ELSIF (SELECT last_captured_at FROM public.operations_backup_health WHERE singleton)<n-interval '30 hours' THEN codes:=array_append(codes,'backup_stale');END IF;
 IF EXISTS(SELECT 1 FROM public.operations_backup_health WHERE singleton AND outcome='failed')THEN codes:=array_append(codes,'backup_failed');END IF;
 UPDATE public.operations_alert_deliveries SET status='review',finished_at=n WHERE status='sending' AND started_at<n-interval '10 minutes';
 UPDATE public.operations_alert_deliveries SET status=CASE WHEN attempts>=4 THEN 'failed' ELSE 'queued' END,attempts=attempts+1,available_at=n,lease=NULL WHERE status='preparing'AND claimed_at<n-interval '10 minutes';
 FOREACH rule_code IN ARRAY ARRAY['email_worker_stale','crm_worker_stale','important_mail_delayed','jobs_failed','send_uncertain','campaign_worker_stale','campaign_mail_delayed','backup_unknown','backup_stale','backup_failed']LOOP
 flag:=rule_code=ANY(codes);
 INSERT INTO public.operations_alert_incidents(code,active,first_seen_at,last_seen_at,resolved_at)
 SELECT rule_code,flag,n,n,NULL WHERE flag
 ON CONFLICT(code)DO NOTHING;
 UPDATE public.operations_alert_incidents i SET last_seen_at=n WHERE i.code=rule_code;
 -- Resolve and bump only on transitions; fluctuating ages/counts do not cause spam.
 UPDATE public.operations_alert_incidents i SET revision=i.revision+1,active=flag,resolved_at=CASE WHEN flag THEN NULL ELSE n END,acknowledged_at=NULL,acknowledged_by=NULL
 WHERE i.code=rule_code AND i.active IS DISTINCT FROM flag;
 END LOOP;
 -- Bound background retention; unresolved/failed/uncertain notices remain for review.
 WITH doomed AS(SELECT id FROM public.operations_alert_deliveries WHERE status='sent'AND finished_at<n-interval '30 days' ORDER BY finished_at,id LIMIT 100 FOR UPDATE SKIP LOCKED)
 DELETE FROM public.operations_alert_deliveries d USING doomed x WHERE d.id=x.id;
 UPDATE public.operations_alert_controls SET last_checked_at=n WHERE singleton;
 -- Rebuild only a known-unsent queue entry to reflect newly recovered incidents.
 SELECT coalesce(jsonb_agg(jsonb_build_object('code',code,'revision',revision,'state',CASE WHEN active THEN 'open' ELSE 'recovered'END)ORDER BY code),'[]'::jsonb)INTO v_items
 FROM public.operations_alert_incidents WHERE(active AND(notified_revision<revision OR notified_at<n-interval '1 hour' OR notified_at IS NULL))OR(NOT active AND notified_revision>0 AND notified_revision<revision);
 IF EXISTS(SELECT 1 FROM public.operations_alert_deliveries WHERE status IN('preparing','sending','review','failed')) THEN RETURN jsonb_build_object('enabled',true,'held',true);END IF;
 IF jsonb_array_length(v_items)=0 THEN DELETE FROM public.operations_alert_deliveries WHERE status='queued';RETURN jsonb_build_object('enabled',true,'due',false);END IF;
 SELECT * INTO j FROM public.operations_alert_deliveries WHERE status='queued' ORDER BY available_at,id LIMIT 1 FOR UPDATE;
 IF j.id IS NULL THEN INSERT INTO public.operations_alert_deliveries(status,items)VALUES('queued',v_items)RETURNING * INTO j;
 ELSE UPDATE public.operations_alert_deliveries SET items=v_items WHERE id=j.id RETURNING * INTO j;END IF;
 IF j.available_at>n THEN RETURN jsonb_build_object('enabled',true,'due',false);END IF;
 UPDATE public.operations_alert_deliveries SET status='preparing',lease=gen_random_uuid(),claimed_at=n WHERE id=j.id RETURNING * INTO j;
 RETURN jsonb_build_object('enabled',true,'id',j.id,'lease',j.lease,'items',j.items);
END$$;
CREATE OR REPLACE FUNCTION public.begin_operations_alert(p_id uuid,p_lease uuid)RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE j public.operations_alert_deliveries;
BEGIN
 SELECT * INTO j FROM public.operations_alert_deliveries WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.status<>'preparing'OR j.lease IS DISTINCT FROM p_lease OR j.claimed_at<now()-interval '10 minutes'THEN RETURN 'stale';END IF;
 IF NOT(SELECT enabled FROM public.operations_alert_controls WHERE singleton) OR NOT public.consume_runtime_capacity('email',1,clock_timestamp())THEN
 UPDATE public.operations_alert_deliveries SET status='queued',available_at=now()+interval '5 minutes',lease=NULL WHERE id=p_id;RETURN 'deferred';END IF;
 UPDATE public.operations_alert_deliveries SET status='sending',started_at=clock_timestamp()WHERE id=p_id;RETURN 'allowed';
END$$;
CREATE OR REPLACE FUNCTION public.finish_operations_alert(p_id uuid,p_lease uuid,p_outcome text,p_provider text DEFAULT NULL)RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE j public.operations_alert_deliveries;
BEGIN
 SELECT * INTO j FROM public.operations_alert_deliveries WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.lease IS DISTINCT FROM p_lease THEN RETURN;END IF;
 IF p_outcome='sent'AND j.status='sending'AND coalesce(p_provider,'')~'^[A-Za-z0-9_-]{1,128}$'THEN
 UPDATE public.operations_alert_deliveries SET status='sent',finished_at=now(),provider_id=p_provider WHERE id=p_id;
 UPDATE public.operations_alert_incidents i SET notified_revision=(x->>'revision')::integer,notified_at=now()FROM jsonb_array_elements(j.items)x WHERE i.code=x->>'code';
 ELSIF p_outcome='review'AND j.status='sending'THEN UPDATE public.operations_alert_deliveries SET status='review',finished_at=now()WHERE id=p_id;
 ELSIF p_outcome='not_sent'AND j.status='preparing'THEN UPDATE public.operations_alert_deliveries SET status=CASE WHEN attempts>=4 THEN 'failed' ELSE 'queued'END,attempts=attempts+1,available_at=now()+interval '5 minutes',lease=NULL WHERE id=p_id;
 ELSE RAISE EXCEPTION 'INVALID_ALERT_OUTCOME';END IF;
END$$;
CREATE OR REPLACE FUNCTION public.acknowledge_operations_alert(p_code text,p_actor text)RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF p_actor IS NULL OR length(p_actor)>254 OR p_actor!~'^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RAISE EXCEPTION 'INVALID_ACTOR';END IF;
 UPDATE public.operations_alert_incidents SET acknowledged_at=clock_timestamp(),acknowledged_by=p_actor WHERE code=p_code AND active;
END$$;
CREATE OR REPLACE FUNCTION public.operations_alert_report()RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT jsonb_build_object('controls',(SELECT jsonb_build_object('enabled',enabled,'last_checked_at',last_checked_at,'email_expected',email_expected,'crm_expected',crm_expected,'campaign_expected',campaign_expected,'worker_interval_minutes',worker_interval_minutes)FROM public.operations_alert_controls WHERE singleton),
 'incidents',(SELECT coalesce(jsonb_agg(to_jsonb(i)),'[]'::jsonb)FROM public.operations_alert_incidents i),
 'deliveries',(SELECT coalesce(jsonb_agg(x),'[]'::jsonb)FROM(SELECT id,status,created_at,finished_at FROM public.operations_alert_deliveries ORDER BY created_at DESC,id DESC LIMIT 20)x),
 'backup',(SELECT jsonb_build_object('outcome',outcome,'attempt_at',attempt_at,'last_success_at',last_success_at,'last_captured_at',last_captured_at)FROM public.operations_backup_health WHERE singleton))
$$;
DO $$DECLARE f regprocedure;BEGIN FOR f IN SELECT oid::regprocedure FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('claim_operations_monitor','record_operations_backup','evaluate_operations_alerts','begin_operations_alert','finish_operations_alert','operations_alert_report','acknowledge_operations_alert')LOOP
 EXECUTE format('ALTER FUNCTION %s OWNER TO postgres',f);EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f);END LOOP;END$$;
COMMIT;
