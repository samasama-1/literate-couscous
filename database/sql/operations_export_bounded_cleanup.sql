-- PREPARE ONLY. Apply after current warehouse_v3 operations_export.sql, as postgres.
-- Replaces maintenance/start functions only. No cleanup invocation or schedule changes.
-- Existing cron calls use the preserved no-argument integer-returning signature.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='45s';
DO $$BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'Run as postgres';END IF;
 IF to_regprocedure('public.start_operations_export(uuid)')IS NULL OR to_regprocedure('public.page_operations_export(uuid,text,bigint,integer)')IS NULL THEN RAISE EXCEPTION 'EXPORT_PREREQUISITES';END IF;
END$$;
CREATE OR REPLACE FUNCTION public.cleanup_operations_exports()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s' AS $$
DECLARE snap record;removed integer:=0;deleted_rows integer;remaining_rows integer:=5000;
BEGIN
  -- A separate maintenance lock never serializes fresh exports behind cleanup.
  IF NOT pg_try_advisory_xact_lock(817430123) THEN RETURN 0; END IF;
  -- Index-backed bounded header selection; skip maintenance already in progress.
  FOR snap IN SELECT id FROM public.operations_export_snapshots
    WHERE expires_at<=statement_timestamp() ORDER BY expires_at LIMIT 20 FOR UPDATE SKIP LOCKED LOOP
    IF remaining_rows>0 THEN
      WITH doomed AS(
        SELECT snapshot_id,kind,ordinal FROM public.operations_export_rows WHERE snapshot_id=snap.id
        ORDER BY kind,ordinal LIMIT remaining_rows FOR UPDATE SKIP LOCKED
      )DELETE FROM public.operations_export_rows r USING doomed d
        WHERE (r.snapshot_id,r.kind,r.ordinal)=(d.snapshot_id,d.kind,d.ordinal);
      GET DIAGNOSTICS deleted_rows=ROW_COUNT;
      remaining_rows:=remaining_rows-deleted_rows;
    END IF;
    -- Header lock prevents concurrent FK inserts. Never trigger a large cascade.
    DELETE FROM public.operations_export_snapshots s WHERE s.id=snap.id
      AND NOT EXISTS(SELECT 1 FROM public.operations_export_rows r WHERE r.snapshot_id=s.id);
    GET DIAGNOSTICS deleted_rows=ROW_COUNT;removed:=removed+deleted_rows;
  END LOOP;
  -- Preserve the existing no-argument scheduler contract: removed HEADER count.
  RETURN removed;
END $$;
REVOKE ALL ON FUNCTION public.cleanup_operations_exports() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.start_operations_export(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE result jsonb;
BEGIN
  IF p_id IS NULL THEN RAISE EXCEPTION 'INVALID_EXPORT_ID'; END IF;
  -- Fail fast instead of queuing costly requests on a database connection.
  IF NOT pg_try_advisory_xact_lock(817430122) THEN RAISE EXCEPTION 'EXPORT_BUSY'; END IF;
  -- Retrieval expiry is enforced without doing maintenance on this request.
  IF EXISTS(SELECT 1 FROM public.operations_export_snapshots WHERE id=p_id AND expires_at<=statement_timestamp()) THEN RAISE EXCEPTION 'EXPORT_EXPIRED'; END IF;
  IF EXISTS(SELECT 1 FROM public.operations_export_snapshots WHERE id=p_id AND schema_version<>3) THEN RAISE EXCEPTION 'EXPORT_SCHEMA_CHANGED'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.operations_export_snapshots WHERE id=p_id) THEN
    IF (SELECT last_started_at FROM public.operations_export_control WHERE singleton) > statement_timestamp()-interval '5 minutes' THEN RAISE EXCEPTION 'EXPORT_COOLDOWN'; END IF;
    IF (SELECT count(*) FROM (SELECT 1 FROM public.operations_export_snapshots WHERE expires_at>statement_timestamp() LIMIT 12) active_snapshots)>=12 THEN RAISE EXCEPTION 'EXPORT_BUSY'; END IF;
    -- Enforce the consumer's bound BEFORE materialising a customer-data copy.
    -- LIMIT bounds counting work; exports never silently truncate the dataset.
    IF (SELECT count(*) FROM (SELECT 1 FROM public.orders LIMIT 50001) q)>50000
      OR (SELECT count(*) FROM (SELECT 1 FROM public.order_activity LIMIT 50001) q)>50000 THEN
      RAISE EXCEPTION 'EXPORT_TOO_LARGE';
    END IF;
    INSERT INTO public.operations_export_snapshots(id,schema_version) VALUES(p_id,3);
    -- One statement captures both datasets from the same database snapshot.
    INSERT INTO public.operations_export_rows(snapshot_id,kind,ordinal,data)
    -- Warehouse v3: approved operational email/phone, but no addresses,
    -- transaction references or actor/recipient details. Dispatch stays in admin.
    SELECT p_id,'orders',row_number() OVER(ORDER BY o.created_at,o.id),jsonb_build_array(
      o.order_code,o.batch_id,p.name,o.customer_name,o.fulfilment_method,o.quantity,o.payment_status,
      o.deposit_due_cents,o.deposit_verified_at,o.final_total_cents,o.balance_due_cents,
      o.balance_requested_at,o.balance_paid_at,o.ready_at,o.fulfilled_at,o.created_at,
      CASE
        WHEN o.payment_status='REFUNDED' THEN 'refunded'
        WHEN o.fulfilled_at IS NOT NULL THEN 'fulfilled'
        WHEN o.payment_status='VERIFIED' AND o.ready_at IS NOT NULL
          AND nullif(btrim(o.order_code),'') IS NOT NULL AND o.quantity>0
          AND o.final_total_cents IS NOT NULL AND o.deposit_due_cents IS NOT NULL
          AND o.balance_due_cents IS NOT NULL AND o.final_total_cents=o.deposit_due_cents::bigint+o.balance_due_cents::bigint
          AND (o.balance_due_cents=0 OR o.balance_paid_at IS NOT NULL) THEN 'ready_for_handover'
        ELSE 'not_cleared'
      END,o.customer_email,o.customer_phone)
    FROM public.orders o LEFT JOIN public.batches b ON b.id=o.batch_id LEFT JOIN public.products p ON p.id=b.product_id
    UNION ALL
    SELECT p_id,'activity',row_number() OVER(ORDER BY a.created_at,a.id),jsonb_build_array(
      o.order_code,a.action,a.created_at,
      CASE WHEN a.metadata->>'amount_cents' ~ '^[0-9]{1,9}$' THEN (a.metadata->>'amount_cents')::bigint END,
      CASE WHEN a.metadata->>'final_total_cents' ~ '^[0-9]{1,9}$' THEN (a.metadata->>'final_total_cents')::bigint END,
      CASE WHEN a.metadata->>'balance_due_cents' ~ '^[0-9]{1,9}$' THEN (a.metadata->>'balance_due_cents')::bigint END,
      o.fulfilment_method)
    FROM public.order_activity a JOIN public.orders o ON o.id=a.order_id
    WHERE a.action IN ('deposit','legacy_deposit','balance_request','balance_paid','ready','fulfil');
    -- Recheck actual captured counts to cover concurrent inserts after preflight.
    IF EXISTS(SELECT 1 FROM public.operations_export_rows WHERE snapshot_id=p_id GROUP BY kind HAVING count(*)>50000) THEN
      RAISE EXCEPTION 'EXPORT_TOO_LARGE';
    END IF;
    UPDATE public.operations_export_control SET last_started_at=statement_timestamp() WHERE singleton;
  END IF;
  -- Cache once, including older snapshots migrated with NULL counts. Retries do
  -- not scan all exported rows just to return the same manifest.
  UPDATE public.operations_export_snapshots s SET
    orders_count=(SELECT count(*) FROM public.operations_export_rows WHERE snapshot_id=s.id AND kind='orders'),
    activity_count=(SELECT count(*) FROM public.operations_export_rows WHERE snapshot_id=s.id AND kind='activity')
    WHERE s.id=p_id AND (s.orders_count IS NULL OR s.activity_count IS NULL);
  SELECT jsonb_build_object('id',s.id,'captured_at',s.captured_at,'expires_at',s.expires_at,
    'orders',s.orders_count,'activity',s.activity_count,'schema_version',s.schema_version,'profile','warehouse_v3')
  INTO result FROM public.operations_export_snapshots s WHERE s.id=p_id;
  RETURN result;
END $$;


ALTER FUNCTION public.cleanup_operations_exports()OWNER TO postgres;
ALTER FUNCTION public.start_operations_export(uuid)OWNER TO postgres;
REVOKE ALL ON FUNCTION public.cleanup_operations_exports() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.start_operations_export(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.start_operations_export(uuid) TO service_role;
COMMIT;
