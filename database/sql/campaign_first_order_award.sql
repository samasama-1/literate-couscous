-- REVIEW ONLY: apply after campaign_marketing_offer.sql and campaign_registration_safety.sql.
-- Do not rewrite existing registrations, codes, or mail deliveries.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='45s';
DO $$BEGIN
 IF current_user<>'postgres' OR to_regprocedure('public.register_campaign_intent_discount(jsonb,jsonb)') IS NULL
 OR to_regprocedure('public.register_campaign_intent_v2(jsonb,jsonb)') IS NULL THEN RAISE EXCEPTION 'CAMPAIGN_PREREQUISITES'; END IF;
END$$;
CREATE OR REPLACE FUNCTION public.register_campaign_intent_discount(p jsonb,p_coupon jsonb)RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET timezone='Asia/Singapore' SET lock_timeout='2s' AS $$
DECLARE r jsonb;l public.campaign_leads;c public.campaigns;ct public.contacts;v public.campaign_discount_codes;gate public.campaign_discount_controls;n timestamptz;replayed boolean;
BEGIN
 SELECT EXISTS(SELECT 1 FROM public.campaign_requests WHERE id=(p->>'request_id')::uuid)INTO replayed;
 r:=public.register_campaign_intent(p);
 SELECT * INTO l FROM public.campaign_leads WHERE id=(r->>'lead_id')::uuid;
 SELECT * INTO c FROM public.campaigns WHERE id=l.campaign_id;SELECT * INTO ct FROM public.contacts WHERE id=l.contact_id;
 SELECT * INTO gate FROM public.campaign_discount_controls WHERE singleton FOR SHARE;n:=clock_timestamp();
 IF c.is_test OR l.purchase_intent<>'yes'OR NOT coalesce(gate.enabled,false)THEN RETURN r;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('campaign-discount:'||ct.email_normalized,0));
 -- A verified or refunded first order makes a new first-order award ineligible.
 -- The same advisory lock is used when deposits are verified.
 IF EXISTS(SELECT 1 FROM public.orders x WHERE lower(btrim(x.customer_email))=ct.email_normalized
   AND (x.deposit_verified_at IS NOT NULL OR x.payment_status IN('VERIFIED','REFUNDED'))) THEN RETURN r; END IF;
 SELECT * INTO v FROM public.campaign_discount_codes WHERE email_normalized=ct.email_normalized;
 IF NOT FOUND THEN
 -- Existing opt-outs/no-consent records cannot be resubscribed by an unverified public request.
 IF NOT coalesce(ct.marketing_consent,false) OR ct.unsubscribed_at IS NOT NULL OR p->>'marketing_consent' IS DISTINCT FROM 'true' OR p->>'marketing_consent_version' IS DISTINCT FROM 'campaign-email-offer-2026-11-17' THEN RETURN r;END IF;
 -- Never retroactively award prior registrations, or extend validity on re-voting/retry.
 IF replayed OR (r->>'already_registered')::boolean OR gate.opened_at IS NULL OR l.created_at<gate.opened_at THEN RETURN r;END IF;
 IF coalesce(p_coupon->>'hash','')!~'^[a-f0-9]{64}$'OR coalesce(p_coupon->>'token_hash','')!~'^[a-f0-9]{64}$'OR coalesce(p_coupon->>'envelope','')!~'^[A-Za-z0-9_-]{123}$'THEN RAISE EXCEPTION 'DISCOUNT_CONFIGURATION';END IF;
 INSERT INTO public.campaign_discount_codes(id,campaign_id,lead_id,email_normalized,code_hash,token_hash,envelope,issued_at,expires_at)
 VALUES((p_coupon->>'id')::uuid,c.id,l.id,ct.email_normalized,p_coupon->>'hash',p_coupon->>'token_hash',p_coupon->>'envelope',n,n+interval '6 months')RETURNING * INTO v;
 INSERT INTO public.campaign_discount_events(coupon_id,action,actor)VALUES(v.id,'issued','campaign-registration');
 END IF;
 IF r->>'delivery_id'IS NOT NULL THEN
 UPDATE public.email_deliveries SET metadata=metadata||jsonb_build_object('campaign_coupon_id',v.id)WHERE id=(r->>'delivery_id')::uuid AND status='queued'AND attempted_at IS NULL;
 END IF;RETURN r;
END$$;

CREATE OR REPLACE FUNCTION public.register_campaign_intent_v2(p jsonb,p_coupon jsonb)RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE r jsonb;ct public.contacts;l public.campaign_leads;j public.email_deliveries;cid uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'request_id',0));
 SELECT result INTO r FROM public.campaign_requests WHERE id=(p->>'request_id')::uuid;
 IF FOUND THEN RETURN r; END IF;
 IF p_coupon IS NULL THEN r:=public.register_campaign_intent(p);ELSE r:=public.register_campaign_intent_discount(p,p_coupon);END IF;
 IF (r->>'is_test')::boolean THEN RETURN r; END IF;
 SELECT * INTO l FROM public.campaign_leads WHERE id=(r->>'lead_id')::uuid;
 SELECT * INTO ct FROM public.contacts WHERE id=l.contact_id FOR UPDATE;
 IF r->>'delivery_id'IS NULL THEN
  -- Do not create another message for repeat public submissions within ten minutes.
  SELECT * INTO j FROM public.email_deliveries WHERE contact_id=ct.id AND template_key='intent_confirmation'ORDER BY created_at DESC,id DESC LIMIT 1;
  IF j.id IS NOT NULL AND j.created_at>clock_timestamp()-interval '10 minutes' THEN
   r:=r||jsonb_build_object('cooldown',true);
   UPDATE public.campaign_requests SET result=r WHERE id=(p->>'request_id')::uuid;RETURN r;
  END IF;
  INSERT INTO public.email_deliveries(contact_id,campaign_lead_id,template_key,recipient_email,provider,status,metadata)
   VALUES(ct.id,l.id,'intent_confirmation',ct.email,'zoho','queued',jsonb_build_object('product_name',r->>'product_name','price_shown_cents',(p->>'price_shown_cents')::integer,'currency',p->>'currency','purchase_intent',p->>'purchase_intent')) RETURNING * INTO j;
 ELSE SELECT * INTO j FROM public.email_deliveries WHERE id=(r->>'delivery_id')::uuid FOR UPDATE;END IF;
 -- Reuse the existing coupon and original expiry; never require another customer step.
 SELECT v.id INTO cid FROM public.campaign_discount_codes v
 WHERE v.email_normalized=ct.email_normalized AND v.status='issued' AND v.expires_at>clock_timestamp()
 AND NOT EXISTS(SELECT 1 FROM public.orders x WHERE lower(btrim(x.customer_email))=ct.email_normalized
   AND (x.deposit_verified_at IS NOT NULL OR x.payment_status IN('VERIFIED','REFUNDED'))
   AND NOT coalesce(v.override_at IS NOT NULL AND x.payment_status='REFUNDED' AND x.deposit_verified_at<=v.override_at,false));
 UPDATE public.email_deliveries SET metadata=metadata||jsonb_build_object('registration_v2',true)||CASE WHEN cid IS NOT NULL THEN jsonb_build_object('campaign_coupon_id',cid) ELSE '{}'::jsonb END WHERE id=j.id;
 r:=r||jsonb_build_object('delivery_id',j.id,'cooldown',false);
 UPDATE public.campaign_requests SET result=r WHERE id=(p->>'request_id')::uuid;RETURN r;
END$$;

-- Safe candidate lookup is bounded; deliverOnce still owns the exclusive pre-POST marker.
ALTER FUNCTION public.register_campaign_intent_discount(jsonb,jsonb) OWNER TO postgres;
ALTER FUNCTION public.register_campaign_intent_v2(jsonb,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.register_campaign_intent_discount(jsonb,jsonb),public.register_campaign_intent_v2(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.register_campaign_intent_discount(jsonb,jsonb),public.register_campaign_intent_v2(jsonb,jsonb) TO service_role;
COMMIT;
