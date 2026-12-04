import DiscountQuoteForm from '@/components/admin/DiscountQuoteForm';
import CollectionPaymentDesk from '@/components/admin/CollectionPaymentDesk';
import CollectionManagement from '@/components/CollectionManagement';
import {collectorActive} from '@/lib/collections/access';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {verifyAdminAccess} from '@/lib/adminAuth';
import {orderDb} from '@/lib/orders/db';
import OrderOperationForm from '@/components/OrderOperationForm';
import CollectionCheckoff from '@/components/CollectionCheckoff';
import AdminWorkspace from '@/components/admin/AdminWorkspace';
import {dateTime, money, orderStatus, paymentCleared} from '@/components/admin/order-presentation';
import styles from '@/components/admin/workspace.module.css';
export const dynamic='force-dynamic';
export default async function OrderDetail({params}:{params:Promise<{id:string}>}){
 await verifyAdminAccess();const {id}=await params;if(!/^[a-f0-9-]{36}$/i.test(id))notFound();
 const {data:o}=await supabaseAdmin.from('orders').select('*').eq('id',id).single();if(!o)notFound();
 const {data:batch}=await supabaseAdmin.from('batches').select('*').eq('id',o.batch_id).single();
 const {data:product}=batch?await supabaseAdmin.from('products').select('name').eq('id',batch.product_id).single():{data:null};
 const {data:history,error}=await orderDb().from('order_activity').select('action,actor,metadata,created_at').eq('order_id',id).order('created_at',{ascending:false}).limit(100);
 const jobs=process.env.ORDER_INTEGRATIONS_INSTALLED==='true'?await orderDb().from('order_integration_jobs').select('id,kind,event,status,available_at,completed_at,error_code,provider_id').eq('order_id',id).order('created_at',{ascending:false}).limit(30):null;
 const manualBalances=process.env.MANUAL_BALANCE_INSTALLED==='true';
 const collectionEnabled=process.env.COLLECTION_AUTH_INSTALLED==='true'||process.env.FULFILMENT_V2_ENABLED==='true';
 const fees=collectionEnabled?await orderDb().rpc('collection_fee_summary',{p_id:id}):null;
 const collectorResult=collectionEnabled?await orderDb().from('order_collectors').select('id,name,expires_at,revoked_at,used_at').eq('order_id',id).maybeSingle():null;
 const collector=collectorResult?.data;
 const validCollector=collectorActive(collector)?collector:null;
 const deposit=o.deposit_due_cents??Math.round(Number(batch?.deposit_amount||0)*100)*o.quantity;
 const active=o.payment_status!=='REFUNDED'&&!o.fulfilled_at&&!o.cancelled_at;
 const full=paymentCleared(o);
 const badge=orderStatus(o);
 return <AdminWorkspace>
 <Link href="/admin" className={styles.backLink}>← Back to order book</Link>
 <header className={styles.heading}><div><div className={styles.eyebrow}>ORDER DETAILS</div><h1>{o.order_code}</h1><p>{product?.name || 'Product unavailable'} · {o.quantity} unit(s) · Batch {o.batch_id.slice(0,8)}</p></div><span className={`${styles.badge} ${styles[badge.tone]}`}>{badge.label}</span></header>
 {batch?.minimum_verified_units!=null&&<p className={styles.notice}>Batch minimum: {batch.minimum_verified_units} verified units. {batch.proceed_approved_at?'Proceed approval recorded. New quotes also require the minimum to remain met.':'Proceed approval is required before a final quote can be saved.'} <Link href={`/admin/batches/${o.batch_id}`}>Review participation and approve batch →</Link> Final prices remain an admin decision.</p>}
 <div className={styles.detailGrid}>
 <div className={styles.panel}>
 <section className={styles.detailSection}><h2>Customer & fulfilment</h2><dl className={styles.descriptionList}>
 <div><dt>Customer name</dt><dd>{o.customer_name}</dd></div><div><dt>Phone</dt><dd>{o.customer_phone}</dd></div>
 <div><dt>Email</dt><dd>{o.customer_email || 'Not provided'}</dd></div><div><dt>Fulfilment preference</dt><dd>{o.fulfilment_method==='delivery'?'Delivery':'Self-collection'}</dd></div>
 <div><dt>Address saved for fulfilment</dt><dd>{o.address_line1||'Address missing — older order'}{o.address_line2&&<><br/>{o.address_line2}</>}{o.postal_code&&<><br/>Singapore {o.postal_code}</>}</dd></div><div><dt>Registered · Singapore time</dt><dd>{dateTime(o.created_at)}</dd></div>
 </dl></section>
 <section className={styles.detailSection}><h2>Payment overview</h2><div className={styles.paymentGrid}>
 <div>Deposit<strong>{money(o.deposit_due_cents)}</strong><small>{o.payment_status==='VERIFIED'?'Verified':o.payment_status==='REFUNDED'?'Refunded':'Not verified'}</small></div>
 <div>Remaining balance<strong>{money(o.balance_due_cents)}</strong><small>{o.balance_due_cents===0?'No balance due':o.balance_paid_at?'Verified':'Not verified'}</small></div>
 <div>Final total<strong>{money(o.final_total_cents)}</strong><small>Whole order · SGD</small></div>
 </div><dl className={styles.descriptionList}><div><dt>Deposit verified</dt><dd>{dateTime(o.deposit_verified_at)}</dd></div><div><dt>Balance verified</dt><dd>{dateTime(o.balance_paid_at)}</dd></div><div><dt>Marked ready</dt><dd>{dateTime(o.ready_at)}</dd></div><div><dt>Handover recorded</dt><dd>{dateTime(o.fulfilled_at)}</dd></div></dl>{o.quoted_unit_cents!=null&&<p>Product subtotal before discount: {money(o.quoted_unit_cents*o.quantity)} · Agreed delivery charge: {money(o.delivery_charge_cents||0)}</p>}{!!o.campaign_discount_cents&&<p>Campaign discount: {money(o.campaign_discount_cents)} · S$10 × {o.quantity} unit(s). Net total and balance already include this discount.</p>}</section>
 {jobs&&<section className={styles.detailSection}><h2>Email & CRM deliveries</h2>{jobs.error?<p>Unable to read integration jobs. Check the queue setup.</p>:jobs.data?.length?<div className={styles.timeline}>{jobs.data.map(j=><article key={j.id} className={styles.event}><strong>{j.kind==='email'?'Email':'CRM'} · {j.event.replaceAll('_',' ')}</strong><p>{j.status==='sent'?(j.kind==='email'?'Accepted by email provider':'Synced to CRM'):j.status} · {dateTime(j.completed_at||j.available_at)}</p>{j.error_code&&<small>{j.error_code} — {['PAYMENT_SETUP_REQUIRED','COLLECTION_SETUP_REQUIRED','PRODUCT_REQUIRED','PRODUCT_IMAGE_REQUIRED','PAYMENT_BREAKDOWN_MISMATCH','PAYMENT_RECEIPT_MISMATCH','EMAIL_CONTEXT_REQUIRED','FEE_NOTICE_REVIEW_REQUIRED','DELIVERY_ONLY_EMAIL','INVALID_PUBLIC_EMAIL_LINK'].includes(j.error_code)?'Not sent. Correct the setup or order data, then review before retrying.':'Review the job and provider outcome before retrying.'}</small>}</article>)}</div>:<p>No integration jobs yet. Only new order events are queued after installation.</p>}</section>}
 {collectionEnabled&&<section className={styles.detailSection}><h2>Collection & storage</h2>
 {fees?.error||collectorResult?.error?<p role="alert">Collection setup is unavailable. Check the new migration before handover.</p>:<>
 {fees?.data?.accrual_mode&&<p>Storage accrual is {fees.data.accrual_mode}. Existing balances remain subject to reconciliation; no new fee clock is started by email acceptance.{fees.data.notice_held?' Notification needs admin review.':''}</p>}{fees?.data?.eligible?<><p>Accepted revised terms. No retrospective fees apply to older orders.</p><dl className={styles.descriptionList}><div><dt>Ready notice accepted</dt><dd>{dateTime(fees.data.notice_at)}</dd></div><div><dt>Free until · Singapore time</dt><dd>{dateTime(fees.data.free_until)}</dd></div><div><dt>Storage accrued / reductions / paid</dt><dd>{money(fees.data.gross_cents)} / {money(fees.data.discount_cents)} / {money(fees.data.paid_cents)}</dd></div><div><dt>Storage outstanding</dt><dd>{money(fees.data.due_cents)}</dd></div></dl><p>{fees.data.paused?'Clock paused. ':''}{fees.data.stopped?'Clock stopped. ':''}{fees.data.review_due?'Cancellation / resale review due. No automatic cancellation.':''}</p></>:<p>No storage charges under these revised terms. Existing order terms remain applicable.</p>}
 {validCollector&&<p>Authorised collector: {validCollector.name}. Expires {dateTime(validCollector.expires_at)}. Match their original photo ID and order code at handover; do not record the ID number or a copy.</p>}

 {active&&o.fulfilment_method==='collection'&&<CollectionManagement id={id} eligible={process.env.FULFILMENT_V2_ENABLED==='true'&&!!fees?.data?.eligible} feesHeld={!!fees?.data?.accrual_mode} noticeControls={process.env.COLLECTION_FEE_HOLD_INSTALLED==='true'}/>}
 </>}
 </section>}
 <section className={styles.detailSection}><h2>Recent activity</h2><p>Latest 100 events. The complete audit history remains in the database.</p>{error?<p role="alert">Unable to load activity. Check the fulfilment setup.</p>:history?.length?<div className={styles.timeline}>{history.map(h=><article key={`${h.created_at}-${h.action}`} className={styles.event}><strong>{h.action.replaceAll('_',' ')}</strong><small>{dateTime(h.created_at)} · {h.actor}</small><details><summary>View recorded details</summary><pre>{JSON.stringify(h.metadata,null,2)}</pre></details></article>)}</div>:<p>No recorded activity yet.</p>}</section>
 </div>
 <aside className={styles.panel}><section className={styles.detailSection}><h2>Next steps</h2>
 {error?<p role="alert">Apply order_fulfilment.sql before using payment and fulfilment actions.</p>:<>
 {active&&o.payment_status==='PENDING_PAYNOW'&&<OrderOperationForm id={id} operation="deposit" label="Verify deposit" amount={deposit} referenceLabel="Bank transaction reference (check the bank receipt first)"/>}
 {active&&o.payment_status==='VERIFIED'&&o.deposit_due_cents==null&&<OrderOperationForm id={id} operation="legacy_deposit" label="Record historical deposit" amount={deposit} referenceLabel="Original bank reference — confirm amount actually received"/>}
 {active&&!manualBalances&&o.payment_status==='VERIFIED'&&o.deposit_due_cents!=null&&!o.balance_paid_at&&!o.ready_at&&<OrderOperationForm id={id} operation="balance_request" label="Create / replace balance request" amount={o.final_total_cents??Math.max(deposit,Math.round(Number(batch?.tier_1_price||0)*100)*o.quantity)}/>}
 {active&&(!manualBalances||o.fulfilment_method==='delivery')&&o.payment_status==='VERIFIED'&&o.balance_due_cents!=null&&o.balance_due_cents>0&&!o.balance_paid_at&&<OrderOperationForm id={id} operation="balance_paid" label="Verify remaining payment" amount={o.balance_due_cents} referenceLabel="Bank transaction reference"/>}
 {active&&full&&!o.ready_at&&(!manualBalances||o.fulfilment_method==='delivery')&&<OrderOperationForm id={id} operation="ready" label="Mark ready for collection / delivery"/>}
 {active&&manualBalances&&o.fulfilment_method==='collection'&&<CollectionPaymentDesk order={o} verifier={history?.find(h=>h.action==='balance_paid')?.actor}/>}
 {active&&manualBalances&&o.fulfilment_method==='delivery'&&!o.ready_at&&!o.balance_paid_at&&<>{process.env.CAMPAIGN_DISCOUNTS_INSTALLED==='true'?<DiscountQuoteForm productName={product?.name||''} key={`discount-quote:${id}:${o.balance_revision}`} id={id} revision={o.balance_revision} quantity={o.quantity} method={o.fulfilment_method} unit={o.quoted_unit_cents} delivery={o.delivery_charge_cents} discount={o.campaign_discount_cents}/>:<OrderOperationForm id={id} operation="final_total" label="Confirm final delivery order total" amount={o.final_total_cents} revision={o.balance_revision}/>}<p>Include all agreed delivery charges. <Link href="/admin/delivery-payments">Preview and send delivery balance emails →</Link></p></>}
 {active&&full&&o.ready_at&&(o.fulfilment_method==='delivery'?<OrderOperationForm id={id} operation="fulfil" label="Mark delivered" referenceLabel="Delivery proof / recipient reference"/>:<div className={styles.handover}><h3>Confirm handover</h3><p>Check the customer, order code and all {o.quantity} unit(s).</p><CollectionCheckoff id={id} customerName={o.customer_name} collector={validCollector} requireAuthorisation={collectionEnabled}/></div>)}

 {o.fulfilled_at&&<div className={styles.completed} role="status"><h3>{o.fulfilment_method==='delivery'?'Delivery':'Collection'} recorded</h3><p>{dateTime(o.fulfilled_at)}<br/>Received by {o.received_by}<br/>Recorded by {o.fulfilled_by}</p></div>}
 {o.cancelled_at&&<p>Unpaid order cancelled when its campaign code was reinstated. Do not collect a deposit or release goods for this order.</p>}
 {o.payment_status==='REFUNDED'&&<p>This order is refunded. Payment and handover actions are unavailable.</p>}
 </>}
 <p className={styles.note}>Verify payments against your bank records before recording them here.</p>
 </section></aside>
 </div>
 </AdminWorkspace>;
}
