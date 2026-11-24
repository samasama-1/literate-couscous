-- REVIEW ONLY: after runtime, campaign consent, discounts, verified capacity and batch pricing.
-- No new triggers/jobs/schedules, sending activation, or historical rewrites.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='45s';
DO $$BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'Run as postgres';END IF;
 IF to_regprocedure('public.order_job_contexts(jsonb)') IS NULL OR to_regclass('public.batch_verified_capacity') IS NULL THEN RAISE EXCEPTION 'EMAIL_RUNTIME_PREREQUISITES';END IF;
END$$;
-- One bounded indexed lookup added to the EXISTING batched runtime context call.
CREATE OR REPLACE FUNCTION public.order_customer_email_contexts(p_claims jsonb)RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF jsonb_typeof(p_claims)IS DISTINCT FROM 'array' OR jsonb_array_length(p_claims)>10 THEN RAISE EXCEPTION 'INVALID_CONTEXT_BATCH';END IF;
 SELECT coalesce(jsonb_agg(x.item||jsonb_build_object('email_details',jsonb_build_object(
  'deposit_cents',o.deposit_due_cents,'total_cents',o.final_total_cents,'balance_cents',o.balance_due_cents,
  'discount_cents',o.campaign_discount_cents,'product_subtotal_cents',o.quoted_unit_cents::bigint*o.quantity,
  'delivery_cents',o.delivery_charge_cents,'received_cents',receipt.metadata->'amount_cents',
  'outstanding_cents',CASE WHEN o.balance_paid_at IS NOT NULL THEN 0 ELSE o.balance_due_cents END,
  'can_share',coalesce(c.marketing_consent AND c.marketing_consent_at IS NOT NULL AND c.unsubscribed_at IS NULL AND j.event='deposit_received' AND b.status='OPEN' AND b.proceed_approved_at IS NULL AND (b.closes_at IS NULL OR b.closes_at>statement_timestamp()) AND cap.verified_units<cap.capacity AND (
   (b.tier_2_start IS NOT NULL AND cap.verified_units<b.tier_2_start AND b.tier_2_price<b.tier_1_price) OR
   (b.tier_3_start IS NOT NULL AND cap.verified_units<b.tier_3_start AND b.tier_3_price<coalesce(b.tier_2_price,b.tier_1_price))),false),
  'consent_id',c.id,'consent_at',c.marketing_consent_at
 ))),'[]'::jsonb)INTO result
 FROM jsonb_array_elements(public.order_job_contexts(p_claims))x(item)
 JOIN public.order_integration_jobs j ON j.id=(x.item->>'job_id')::uuid AND j.kind='email'
 JOIN public.orders o ON o.id=j.order_id
 JOIN public.batches b ON b.id=o.batch_id
 LEFT JOIN public.batch_verified_capacity cap ON cap.batch_id=b.id
 LEFT JOIN public.contacts c ON c.email_normalized=lower(btrim(o.customer_email))
 LEFT JOIN LATERAL(SELECT a.metadata FROM public.order_activity a WHERE j.event='balance_paid' AND a.order_id=o.id AND a.action='balance_paid' ORDER BY a.created_at DESC,a.id DESC LIMIT 1)receipt ON true;
 RETURN result;
END$$;
-- Recheck consent and the public batch at the existing exclusive pre-send boundary.
-- If changed, rebuild a plain receipt on the next pass; never skip the receipt.
CREATE OR REPLACE FUNCTION public.begin_order_customer_email_send(p_id uuid,p_lease uuid,p_revision bigint,p_contact uuid,p_consent_at timestamptz,p_promotional boolean)RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE j public.order_integration_jobs;o public.orders;c public.contacts;b public.batches;cap public.batch_verified_capacity;
BEGIN
 SELECT * INTO j FROM public.order_integration_jobs WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.kind<>'email' OR j.status<>'processing' OR j.lease_token IS DISTINCT FROM p_lease OR j.send_started_at IS NOT NULL THEN RETURN 'stale';END IF;
 IF p_promotional THEN
  SELECT * INTO o FROM public.orders WHERE id=j.order_id FOR SHARE;
  SELECT * INTO c FROM public.contacts WHERE id=p_contact AND email_normalized=lower(btrim(o.customer_email)) FOR SHARE;
  SELECT * INTO b FROM public.batches WHERE id=o.batch_id FOR SHARE;
  SELECT * INTO cap FROM public.batch_verified_capacity WHERE batch_id=o.batch_id FOR SHARE;
  IF j.event<>'deposit_received' OR NOT coalesce(c.marketing_consent,false) OR c.unsubscribed_at IS NOT NULL OR c.marketing_consent_at IS NULL OR c.marketing_consent_at IS DISTINCT FROM p_consent_at OR b.status IS DISTINCT FROM 'OPEN' OR b.proceed_approved_at IS NOT NULL OR b.closes_at<=clock_timestamp() OR cap.verified_units IS NULL OR cap.verified_units>=cap.capacity OR NOT coalesce(
   (b.tier_2_start IS NOT NULL AND cap.verified_units<b.tier_2_start AND b.tier_2_price<b.tier_1_price) OR
   (b.tier_3_start IS NOT NULL AND cap.verified_units<b.tier_3_start AND b.tier_3_price<coalesce(b.tier_2_price,b.tier_1_price)),false) THEN
   UPDATE public.order_integration_jobs SET status='queued',available_at=clock_timestamp()+interval '1 minute',error_code='EMAIL_CONTEXT_CHANGED' WHERE id=p_id;RETURN 'changed';
  END IF;
 END IF;
 RETURN public.begin_order_job_send(p_id,p_lease,p_revision);
END$$;
ALTER FUNCTION public.order_customer_email_contexts(jsonb)OWNER TO postgres;
ALTER FUNCTION public.begin_order_customer_email_send(uuid,uuid,bigint,uuid,timestamptz,boolean)OWNER TO postgres;
REVOKE ALL ON FUNCTION public.order_customer_email_contexts(jsonb),public.begin_order_customer_email_send(uuid,uuid,bigint,uuid,timestamptz,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.order_customer_email_contexts(jsonb),public.begin_order_customer_email_send(uuid,uuid,bigint,uuid,timestamptz,boolean) TO service_role;
COMMIT;
