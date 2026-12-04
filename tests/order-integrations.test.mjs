import * as batchPricingModule from '../src/lib/batches/pricing.ts';
import {ORDER_AVAILABILITY_NOTICE,ORDER_CAPACITY_REFUND_NOTICE} from '../src/lib/orders/availability.ts';
import {workerMetrics,observeQuery,observeOperation} from '../src/lib/operations/telemetry.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {productImage,COLLECTION_POLICY_TEXT} from '../src/lib/collections/policy.ts';
import {collectionToken} from '../src/lib/collections/access.ts';
import {sealLink,openLink} from '../src/lib/order-integrations/links.ts';
import {emailStillRelevant,publicOrigin} from '../src/lib/order-integrations/policy.ts';
import {handleWorker,scheduledInvocation} from '../src/lib/order-integrations/endpoint.ts';
import {crmRecord,prepareCrm,orderSummary,orderFieldTypes,validateOrderFields} from '../src/lib/order-integrations/crm.ts';
const secret='a'.repeat(64);
const fieldMetadata={fields:Object.entries(orderFieldTypes).map(([api_name,types])=>({api_name,data_type:types[0],operation_type:{api_create:true,api_update:true},field_read_only:false,read_only:false}))};
test('worker rejects missing/wrong credentials and malformed kinds without dispatch or leaking errors',async()=>{
 let calls=0;const run=async()=>{calls++;throw Error('PRIVATE TOKEN');};
 for(const auth of [null,'Bearer wrong'])assert.equal((await handleWorker(new Request('https://example.com/?kind=email',{headers:auth?{authorization:auth}:{}}),secret,run)).status,401);
 assert.equal(calls,0);
 const headers={authorization:`Bearer ${secret}`};
 assert.equal((await handleWorker(new Request('https://example.com/?kind=bad',{headers}),secret,run)).status,400);
 const res=await handleWorker(new Request('https://example.com/?kind=email',{headers}),secret,run);assert.equal(res.status,503);assert.ok(!(await res.text()).includes('PRIVATE'));assert.equal(calls,1);
});
test('encrypted payment tokens are bound to order/key/hash and mail eligibility rejects stale states',()=>{
 const token='b'.repeat(64),id=randomUUID(),hash=createHash('sha256').update(token).digest('hex');const envelope=sealLink(token,id,secret);
 assert.ok(!envelope.includes(token));assert.equal(openLink(envelope,id,hash,secret),token);
 for(const args of [[envelope,randomUUID(),hash,secret],[envelope,id,'c'.repeat(64),secret],[envelope,id,hash,'d'.repeat(64)],['bad',id,hash,secret]])assert.throws(()=>openLink(...args));
 const o={fulfilment_method:'delivery',customer_email:'test@example.com',payment_status:'VERIFIED',deposit_verified_at:'2026-01-01',balance_token_hash:hash,balance_token_expires_at:'2099-01-01',balance_paid_at:null,ready_at:null,fulfilled_at:null,final_total_cents:10000,deposit_due_cents:5000,balance_due_cents:5000};
 const p={email:o.customer_email,balance_hash:hash};assert.equal(emailStillRelevant('balance_requested',p,o),true);
 for(const change of [{payment_status:'REFUNDED'},{customer_email:'other@example.com'},{balance_paid_at:'2026-01-01'},{balance_token_hash:'other'},{balance_token_expires_at:'2000-01-01'},{fulfilled_at:'2026-01-01'}])assert.equal(emailStillRelevant('balance_requested',p,{...o,...change}),false);
 assert.equal(emailStillRelevant('order_received',p,o),false);assert.equal(emailStillRelevant('ready',p,{...o,ready_at:'2026-01-01'}),false);
 assert.equal(emailStillRelevant('ready',p,{...o,ready_at:'2026-01-01',balance_paid_at:'2026-01-01'}),true);
 assert.equal(emailStillRelevant('ready',{...p,method:'collection'},{...o,ready_at:'2026-01-01',balance_paid_at:'2026-01-01',fulfilment_method:'delivery'}),false);
 const named={...o,ready_at:'2026-01-01T00:00:00Z',collection_access_version:2,fulfilment_method:'collection'};
 assert.equal(emailStillRelevant('collector_changed',{...p,access_version:2,ready_at:'2026-01-01T00:00:00+00:00'},named),true);
 assert.equal(emailStillRelevant('collection_access',{...p,access_version:1,ready_at:named.ready_at},named),false);
 assert.throws(()=>publicOrigin('https://user:pass@example.com'));assert.throws(()=>publicOrigin('http://example.com'));
});
test('CRM mapping excludes bank references, addresses and tokens; upserts by unique order and suppresses workflows',async()=>{
 const record=crmRecord({order_code:'SAMA-0123456789ABCDEF',customer_name:'Test',customer_email:'test@example.com',address_line1:'PRIVATE',payment_reference:'PRIVATE',balance_token_hash:'PRIVATE'});assert.ok(!JSON.stringify(record).includes('PRIVATE'));assert.equal(record.Email,'test@example.com');assert.equal(record.Name,'SAMA-0123456789ABCDEF');const second=crmRecord({order_code:'SAMA-1123456789ABCDEF',customer_email:'test@example.com'});assert.equal(second.Email,record.Email);assert.notEqual(second.Name,record.Name);assert.deepEqual(Object.keys(record).sort(),Object.keys(orderFieldTypes).sort());
 const c={clientId:'id',clientSecret:'secret',refreshToken:'refresh',accountsUrl:'https://accounts.zoho.com',apiUrl:'https://www.zohoapis.com',module:'SamaSama_Orders'};
 let calls=0;const request=async(url,init)=>{calls++;assert.equal(init.redirect,'error');if(url.includes('/token'))return Response.json({access_token:'access'});if(url.includes('/settings/fields'))return Response.json(fieldMetadata);const body=JSON.parse(init.body);assert.deepEqual(body.trigger,[]);assert.deepEqual(body.duplicate_check_fields,['Name']);assert.deepEqual(body.skip_feature_execution,[{name:'cadences',action:'insert'},{name:'cadences',action:'update'}]);return Response.json({data:[{status:'success',details:{id:'123456'}}]});};
 const send=await prepareCrm(c,request);assert.equal(await send(record),'123456');
 await assert.rejects(prepareCrm({...c,apiUrl:'https://evil.example.com'},request));assert.equal(calls,3);
 const fail=await prepareCrm(c,async url=>url.includes('/token')?Response.json({access_token:'access'}):url.includes('/settings/fields')?Response.json(fieldMetadata):Response.json({data:[{status:'error',message:'PRIVATE'}]}));await assert.rejects(fail(record),/CRM_WRITE_UNCONFIRMED/);
});
test('reduced CRM schema rejects missing/read-only/wrong-type fields and per-customer uniqueness before any order write',async()=>{
 validateOrderFields(fieldMetadata);
 for(const change of [f=>f.filter(x=>x.api_name!=='Email'),f=>f.map(x=>x.api_name==='Email'?{...x,read_only:true}:x),f=>f.map(x=>x.api_name==='Quantity'?{...x,data_type:'text'}:x),f=>f.map(x=>x.api_name==='Email'?{...x,unique:{casesensitive:false}}:x),f=>f.map(x=>x.api_name==='Name'?{...x,operation_type:{api_create:false,api_update:true}}:x)])assert.throws(()=>validateOrderFields({fields:change(fieldMetadata.fields)}),/CRM_FIELD_CONFIGURATION/);
 let writes=0;
 const c={clientId:'id',clientSecret:'secret',refreshToken:'refresh',accountsUrl:'https://accounts.zoho.com',apiUrl:'https://www.zohoapis.com',module:'SamaSama_Orders'};
 await assert.rejects(prepareCrm(c,async(url,init)=>{if(url.includes('/token'))return Response.json({access_token:'access'});if(url.includes('/settings/fields'))return Response.json({fields:[]});if(init.method==='POST')writes++;throw Error('should not write');}),/CRM_FIELD_CONFIGURATION/);assert.equal(writes,0);
});
test('payment and fulfilment summaries retain website history without omitted CRM fields or changing dates on sync',()=>{
 const registered='2026-10-20T01:00:00Z',deposit='2026-10-20T02:00:00Z',ready='2026-10-20T03:00:00Z',fulfilled='2026-10-20T04:00:00Z';
 const base={order_code:'SAMA-0123456789ABCDEF',payment_status:'PENDING_PAYNOW',created_at:registered,fulfilment_method:'collection'};
 assert.deepEqual(orderSummary(base),{payment:'Awaiting deposit',fulfilment:'Pending',changed:'2026-10-20T01:00:00+00:00'});
 const paid={...base,payment_status:'VERIFIED',deposit_verified_at:deposit,deposit_due_cents:5000};
 assert.equal(orderSummary(paid).payment,'Deposit verified');assert.equal(orderSummary(paid).fulfilment,'Preparing');
 const due={...paid,final_total_cents:10000,balance_due_cents:5000,balance_requested_at:ready};
 assert.equal(orderSummary(due).payment,'Balance due at collection');assert.equal(orderSummary(due).changed,'2026-10-20T02:00:00+00:00');
 const full={...due,balance_paid_at:ready};assert.equal(orderSummary(full).payment,'Fully paid');
 assert.equal(orderSummary({...paid,final_total_cents:5000,balance_due_cents:0}).payment,'Fully paid');
 assert.equal(orderSummary({...full,final_total_cents:1}).payment,'Awaiting balance');
 assert.equal(orderSummary({...due,ready_at:ready}).fulfilment,'Ready — balance due at collection');
 assert.equal(orderSummary({...full,ready_at:ready}).fulfilment,'Ready');
 assert.equal(orderSummary({...full,fulfilled_at:fulfilled}).fulfilment,'Collected');
 assert.equal(orderSummary({...full,fulfilled_at:fulfilled,fulfilment_method:'delivery'}).fulfilment,'Delivered');
 const cancelled={...full,payment_status:'REFUNDED',fulfilment_status_changed_at:fulfilled};
 assert.deepEqual(orderSummary(cancelled),{payment:'Refunded',fulfilment:'Cancelled',changed:'2026-10-20T04:00:00+00:00'});
 assert.equal(orderSummary({...cancelled,fulfilment_status_changed_at:null}).changed,null);
 assert.deepEqual(crmRecord(full),crmRecord(full));assert.ok(!('Order_Code' in crmRecord(full)));assert.ok(!('Created_By' in crmRecord(full)));assert.ok(!('Modified_By' in crmRecord(full)));
});
test('transactional queue rolls back with orders, preserves payment guards, serialises claims and quarantines uncertain work',async()=>{
 const db=new PGlite();await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE TABLE batches(id uuid PRIMARY KEY,deposit_amount numeric,status text DEFAULT 'OPEN',closes_at timestamptz DEFAULT now()+interval '1 day'); CREATE TABLE orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_code text,batch_id uuid,quantity integer,payment_status text,payment_reference text,customer_name text,customer_phone text,customer_email text,created_at timestamptz DEFAULT now());`);
 await db.exec(await readFile(new URL('../database/sql/order_fulfilment.sql',import.meta.url),'utf8'));
 const sql=await readFile(new URL('../database/sql/order_integrations.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);
 const batch=randomUUID();await db.query('INSERT INTO batches(id,deposit_amount) VALUES($1,50)',[batch]);
 const insert=()=>db.query("INSERT INTO orders(order_code,batch_id,quantity,payment_status,customer_email,deposit_due_cents) VALUES('SAMA-0123456789ABCDEF',$1,1,'PENDING_PAYNOW','owner@example.com',5000) RETURNING id",[batch]);
 await db.exec('BEGIN');await insert();await db.exec('ROLLBACK');assert.equal((await db.query('SELECT count(*)::int n FROM order_integration_jobs')).rows[0].n,0);
 const id=(await insert()).rows[0].id;
 assert.equal((await db.query('SELECT count(*)::int n FROM order_integration_jobs')).rows[0].n,2);
 const op=(action,amount=null,ref=null,hash=null,envelope=null)=>db.query('SELECT order_operation_with_email($1,$2,$3,$4,$5,$6,$7)',[id,action,'owner@example.com',amount,ref,hash,envelope]);
 await assert.rejects(op('deposit',4999,'BANK'),/PAYMENT_MISMATCH/);
 const registeredStamp=(await db.query('SELECT fulfilment_status_changed_at FROM orders WHERE id=$1',[id])).rows[0].fulfilment_status_changed_at;assert.ok(registeredStamp);
 await op('deposit',5000,'BANK');await op('deposit',5000,'BANK');
 const depositStamp=(await db.query('SELECT fulfilment_status_changed_at FROM orders WHERE id=$1',[id])).rows[0].fulfilment_status_changed_at;assert.ok(depositStamp);
 await db.query("UPDATE orders SET payment_reference='BANK-EDIT',fulfilment_status_changed_at='1999-01-01' WHERE id=$1",[id]);
 assert.equal(String((await db.query('SELECT fulfilment_status_changed_at FROM orders WHERE id=$1',[id])).rows[0].fulfilment_status_changed_at),String(depositStamp));
 assert.equal((await db.query("SELECT count(*)::int n FROM order_integration_jobs WHERE event='deposit_received' AND kind='email'")).rows[0].n,1);
 await assert.rejects(op('balance_request',10000,null,'a'.repeat(64)),/EMAIL_LINK_REQUIRED/);
 await op('balance_request',10000,null,'a'.repeat(64),'encrypted');
 assert.equal(String((await db.query('SELECT fulfilment_status_changed_at FROM orders WHERE id=$1',[id])).rows[0].fulfilment_status_changed_at),String(depositStamp));
 await op('balance_paid',5000,'BALANCE');await op('ready');await op('fulfil',null,'Owner collection');
 assert.equal((await db.query('SELECT order_fulfilment_stage(o) stage FROM orders o WHERE id=$1',[id])).rows[0].stage,'Collected');
 await db.query("UPDATE orders SET payment_status='REFUNDED' WHERE id=$1",[id]);
 assert.equal((await db.query('SELECT order_fulfilment_stage(o) stage FROM orders o WHERE id=$1',[id])).rows[0].stage,'Cancelled');
 assert.equal((await db.query("SELECT payload->>'link_envelope' val FROM order_integration_jobs WHERE event='balance_requested' AND kind='email'")).rows[0].val,'encrypted');
 const claim=()=>db.query("SELECT * FROM claim_order_jobs('email',10)");const a=await claim();assert.equal(a.rows.length,1);assert.equal((await claim()).rows.length,0);
 await db.query("UPDATE order_integration_jobs SET claimed_at=now()-interval '6 minutes' WHERE id=$1",[a.rows[0].id]);const retry=await claim();assert.equal(retry.rows[0].id,a.rows[0].id);assert.notEqual(retry.rows[0].lease_token,a.rows[0].lease_token);
 await db.query("UPDATE order_integration_jobs SET claimed_at=now()-interval '6 minutes',send_started_at=now() WHERE id=$1",[retry.rows[0].id]);assert.equal((await claim()).rows.length,0);
 assert.equal((await db.query('SELECT status FROM order_integration_jobs WHERE id=$1',[a.rows[0].id])).rows[0].status,'review');
 await assert.rejects(db.query("SELECT * FROM claim_order_jobs('email',999)"),/INVALID_CLAIM/);
 for(const role of ['anon','authenticated']){assert.equal((await db.query(`SELECT has_table_privilege('${role}','order_integration_jobs','SELECT') ok`)).rows[0].ok,false);for(const fn of ['order_fulfilment_stage(orders)','track_order_fulfilment_time()','claim_order_jobs(text,integer)','enqueue_order_integrations()','order_operation_with_email(uuid,text,text,integer,text,text,text)'])assert.equal((await db.query(`SELECT has_function_privilege('${role}',$1,'EXECUTE') ok`,[fn])).rows[0].ok,false);}
 const funcs=(await db.query("SELECT proconfig,pg_get_userbyid(proowner) owner FROM pg_proc WHERE proname IN ('track_order_fulfilment_time','order_fulfilment_stage','claim_order_jobs','enqueue_order_integrations','order_operation_with_email')")).rows;for(const fn of funcs){assert.equal(fn.owner,'postgres');assert.deepEqual(fn.proconfig,['search_path=pg_catalog, pg_temp']);}
 await db.close();
});

async function loadTs(relative,imports){
 const ts=(await import('typescript')).default,vm=(await import('node:vm')).default;
 const source=await readFile(new URL(relative,import.meta.url),'utf8');const mod={exports:{}};
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+code+'\n})')(name=>{if(name==='server-only')return {};assert.ok(name in imports,`Unexpected import ${name}`);return imports[name];},mod,mod.exports);return mod.exports;
}
test('actual email templates escape customer text and encrypt/decrypt private balance links without exposing them to CRM',async()=>{
 const {orderMessage}=await loadTs('../src/lib/order-integrations/messages.ts',{'../mail/layout':await loadTs('../src/lib/mail/layout.ts',{}),'../batches/pricing':batchPricingModule,'../site-settings':await loadTs('../src/lib/site-settings.ts',{}),'../orders/availability':{ORDER_AVAILABILITY_NOTICE,ORDER_CAPACITY_REFUND_NOTICE},'./policy':{publicOrigin},'./links':{openLink},'../collections/policy':{productImage,COLLECTION_POLICY_TEXT}});
 const id=randomUUID(),token='b'.repeat(64),hash=createHash('sha256').update(token).digest('hex');
 const p={batch_id:randomUUID(),order_code:'SAMA-0123456789ABCDEF',name:'<script>bad</script>',email:'owner@example.com',quantity:1,deposit_cents:5000,balance_cents:1000,product:'Dryer',balance_hash:hash,link_envelope:sealLink(token,id,secret)};
 const pending=orderMessage('order_received',p,id,'https://example.com',secret);assert.match(pending.text,/deposit verification/);assert.ok(!pending.html.includes('<script>'));assert.ok(pending.html.includes('&lt;script&gt;'));
 assert.ok(pending.text.includes(ORDER_CAPACITY_REFUND_NOTICE));assert.ok(pending.html.includes(ORDER_CAPACITY_REFUND_NOTICE));
 assert.ok(!orderMessage('deposit_received',p,id,'https://example.com',secret).text.includes(ORDER_CAPACITY_REFUND_NOTICE));
 for(const event of ['order_received','deposit_received','balance_requested','balance_paid','ready']){const message=orderMessage(event,p,id,'https://example.com',secret);assert.ok(message.text.includes('Product: Dryer'));assert.ok(message.text.includes(`Batch ID: ${p.batch_id}`));assert.ok(message.text.includes(`https://example.com/group-buys/${p.batch_id}`));assert.ok(message.html.includes(`/group-buys/${p.batch_id}`));}
 const collectionReady=orderMessage('ready',{...p,method:'collection',balance_cents:1000},id,'https://example.com',secret);assert.match(collectionReady.text,/S\$10.00, payable at collection/);assert.ok(!orderMessage('ready',{...p,method:'collection',balance_cents:0},id,'https://example.com',secret).text.includes('payable at collection'));
 for(const event of ['order_received','deposit_received','balance_requested','balance_paid','ready','collection_access','collector_changed']){
  const message=orderMessage(event,{...p,collection_url:'https://example.com/collection/OWNER-ONLY'},id,'https://example.com',secret);
  assert.match(message.html,/Tested first\. Bought together\./);
  assert.match(message.html,/background:#FAF8F5/);
 }
 const collectorNotice=orderMessage('collector_changed',{...p,change:'authorised',collector_name:'<script>Collector</script>'},id,'https://example.com',secret);assert.ok(!collectorNotice.html.includes('<script>'));assert.match(collectorNotice.text,/original photo ID/);
 const accessMail=orderMessage('collection_access',{...p,collection_url:'https://example.com/collection/OWNER-ONLY'},id,'https://example.com',secret);assert.match(accessMail.text,/24 hours/);assert.match(accessMail.text,/OWNER-ONLY/);
 const illustrated=orderMessage('balance_requested',{...p,image_url:'/dryer.png'},id,'https://example.com',secret);assert.match(illustrated.html,/<img src="https:\/\/example.com\/dryer.png"/);assert.match(illustrated.text,/hello@samasama.sg/);assert.ok(!orderMessage('balance_requested',{...p,image_url:'javascript:alert(1)'},id,'https://example.com',secret).html.includes('<img'));
 assert.throws(()=>orderMessage('order_received',{...p,batch_id:'https://evil.example.com'},id,'https://example.com',secret),/INVALID_BATCH/);
 assert.ok(orderMessage('balance_requested',p,id,'https://example.com',secret).text.includes(`/balance/${token}`));
 assert.throws(()=>orderMessage('balance_requested',{...p,link_envelope:'bad'},id,'https://example.com',secret));
});
test('worker leases, pre-send retries, changed state, RPC failure and ambiguous provider outcomes fail safely',async()=>{
 const previous={...process.env};Object.assign(process.env,{ORDER_EMAIL_ENABLED:'true',ORDER_EMAIL_LINK_KEY:secret,NEXT_PUBLIC_SITE_URL:'https://example.com'});
 try{
 for(const scenario of ['success','preparation','timeout','save_failure','changed','lost_marker','rpc_failure']){
 let sends=0,reads=0,claimed=false;const job={id:randomUUID(),order_id:randomUUID(),kind:'email',event:'order_received',payload:{email:'owner@example.com'},lease_token:randomUUID(),attempts:1,status:'queued',send_started_at:null};
 const order={id:job.order_id,batch_id:randomUUID(),customer_email:'owner@example.com',payment_status:'PENDING_PAYNOW'};
 const db={rpc:async()=>{if(scenario==='rpc_failure')return {error:{message:'PRIVATE'}};if(claimed)return {data:[]};claimed=true;job.status='processing';return {data:[{...job}]};},from(table){
 let patch=null,filters=[];const q={update(v){patch=v;return q;},select(){return q;},eq(k,v){filters.push([k,v]);return q;},is(k,v){filters.push([k,v]);return q;},async single(){
 if(table==='orders'){reads++;return {data:scenario==='changed'&&reads>1?{...order,payment_status:'VERIFIED'}:order};}
 return {data:table==='batches'?{product_id:randomUUID()}:{name:'Dryer'}};
 },async maybeSingle(){return apply(true);},then(resolve,reject){return Promise.resolve(apply(false)).then(resolve,reject);}};
 function apply(single){
 if(scenario==='lost_marker'&&patch?.send_started_at)return {data:null};
 if(scenario==='save_failure'&&patch?.status==='sent')return {error:{message:'PRIVATE'}};
 if(!filters.every(([k,v])=>job[k]===v))return {data:null};
 Object.assign(job,patch);return single?{data:{id:job.id}}:{data:null};
 }return q;
 }};
 const {processOrderJobs}=await loadTs('../src/lib/order-integrations/worker.ts',{'../batches/pricing':batchPricingModule,
 '@/lib/operations/telemetry':{workerMetrics,observeQuery,observeOperation},'@/lib/collections/access':{collectionToken},'@/lib/orders/db':{orderDb:()=>db},'@/lib/mail/config':{mailSendingConfig:()=>({})},
 '@/lib/mail/zoho-transport':{prepareZohoMail:async()=>{if(scenario==='preparation')throw Error('PRIVATE');return async()=>{sends++;if(scenario==='timeout')throw Error('PRIVATE');return '123';};}},
 './policy':{emailStillRelevant,publicOrigin},'./messages':{orderMessage:()=>({to:'owner@example.com',text:'Test'})},'./crm':{validateCrm:()=>{},prepareCrm:()=>{},crmRecord:()=>{}}
 });
 if(scenario==='rpc_failure'){await assert.rejects(processOrderJobs('email'),/QUEUE_UNAVAILABLE/);assert.equal(sends,0);continue;}
 await Promise.all([processOrderJobs('email'),processOrderJobs('email')]);
 if(scenario==='success'){assert.equal(sends,1);assert.equal(job.status,'sent');assert.deepEqual(job.payload,{});}
 if(scenario==='preparation'){assert.equal(sends,0);assert.equal(job.status,'queued');assert.equal(job.error_code,'PREPARATION_FAILED');}
 if(['timeout','save_failure'].includes(scenario)){assert.equal(sends,1);assert.equal(job.status,'review');assert.equal(job.error_code,'PROVIDER_OUTCOME_UNCERTAIN');}
 if(scenario==='changed'){assert.equal(sends,0);assert.equal(job.status,'skipped');}
 if(scenario==='lost_marker')assert.equal(sends,0);
 }
 }finally{for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous);}
});

test('V2 worker batches contexts, reuses invocation auth and never POSTs a deferred or changed job',async()=>{
 const previous={...process.env};Object.assign(process.env,{ORDER_RUNTIME_V2:'true',ORDER_EMAIL_ENABLED:'true',ORDER_EMAIL_LINK_KEY:secret,NEXT_PUBLIC_SITE_URL:'https://example.com',FULFILMENT_V2_ENABLED:'false'});
 try{
 for(const scenario of ['allowed','deferred','changed','context_failure','unsupported']){
 let sends=0,preparations=0,contexts=0,markers=0,metrics=0;const state=new Map();
 const jobs=Array.from({length:2},()=>({id:randomUUID(),order_id:randomUUID(),kind:'email',event:scenario==='unsupported'?'owner_otp':'order_received',priority:1,payload:{email:'owner@example.com'},lease_token:randomUUID(),attempts:99,preparation_failures:0,status:'processing'}));
 for(const j of jobs)state.set(j.id,j);
 const order=j=>({id:j.order_id,batch_id:randomUUID(),customer_email:'owner@example.com',payment_status:'PENDING_PAYNOW',integration_revision:7});
 const db={async rpc(name,args){
 if(name==='claim_order_jobs_v2'){assert.equal(args.p_limit,10);return {data:jobs.map(j=>({...j}))};}
 if(name==='order_job_contexts'){contexts++;assert.equal(args.p_claims.length,2);return scenario==='context_failure'?{error:{message:'PRIVATE'}}:{data:jobs.map(j=>({job_id:j.id,order:order(j),product:'Dryer'}))};}
 if(name==='begin_order_job_send'){markers++;assert.equal(args.p_revision,7);assert.ok(state.has(args.p_id));return {data:scenario};}
 if(name==='record_order_worker_metrics'){metrics++;return {};}
 throw Error('Unexpected RPC '+name);
 },from(table){let patch;const filters=[];const q={select(){return q;},update(v){patch=v;return q;},eq(k,v){filters.push([k,v]);return q;},async single(){assert.equal(table,'orders');return {data:order(jobs[0])};},async maybeSingle(){return apply();},then(resolve,reject){return Promise.resolve(apply()).then(resolve,reject);}};
 function apply(){const j=state.get(filters.find(([k])=>k==='id')?.[1]);assert.ok(j);assert.ok(filters.every(([k,v])=>j[k]===v));Object.assign(j,patch);return {data:{id:j.id}};}return q;}};
 const {processOrderJobs}=await loadTs('../src/lib/order-integrations/worker.ts',{'../batches/pricing':batchPricingModule,
 '@/lib/operations/telemetry':{workerMetrics,observeQuery},'@/lib/collections/access':{collectionToken},'@/lib/orders/db':{orderDb:()=>db},'@/lib/mail/config':{mailSendingConfig:()=>({})},
 '@/lib/mail/zoho-transport':{prepareZohoMail:async()=>{preparations++;return async()=>{sends++;return '123';};}},
 './policy':{emailStillRelevant,publicOrigin},'./messages':{orderMessage:()=>({to:'owner@example.com',text:'Test'})},'./crm':{validateCrm:()=>{},prepareCrm:()=>{},crmRecord:()=>{}}
 });
 await processOrderJobs('email');assert.equal(contexts,1);assert.equal(metrics,1);
 if(scenario==='allowed'){assert.equal(sends,2);assert.equal(preparations,1);assert.ok(jobs.every(j=>j.status==='sent'));}
 else assert.equal(sends,0);
 if(scenario==='deferred'||scenario==='changed'){assert.equal(markers,2);assert.equal(preparations,1);assert.ok(jobs.every(j=>j.preparation_failures===0));}
 if(scenario==='context_failure'){assert.equal(preparations,0);assert.ok(jobs.every(j=>j.status==='queued'&&j.preparation_failures===1));}
 if(scenario==='unsupported')assert.ok(jobs.every(j=>j.status==='failed'&&j.error_code==='UNSUPPORTED_EVENT'));
 }
 }finally{for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous);}
});

 test('scheduled worker signatures expire, bind the channel and require a single-use claim before dispatch',async()=>{
 const id=randomUUID(),issued=String(Math.floor(Date.now()/1000));
 const signature=createHmac('sha256',secret).update(`email:${id}:${issued}`).digest('hex');
 const request=new Request('https://example.com/?kind=email',{headers:{'x-order-worker-id':id,'x-order-worker-issued':issued,'x-order-worker-signature':signature}});
 assert.ok(scheduledInvocation(request,secret));assert.equal(scheduledInvocation(request,secret,Number(issued)*1000+301000),null);assert.equal(scheduledInvocation(request,secret,Number(issued)*1000-31000),null);
 assert.equal(scheduledInvocation(new Request('https://example.com/?kind=crm',{headers:request.headers}),secret),null);
 let used=false,calls=0;const run=async()=>{calls++;return {enabled:true,processed:0};};const claim=async()=>{if(used)return false;used=true;return true;};
 assert.equal((await handleWorker(request,secret,run)).status,401);assert.equal((await handleWorker(request,secret,run,claim)).status,200);assert.equal((await handleWorker(request,secret,run,claim)).status,409);assert.equal(calls,1);
 assert.equal((await handleWorker(request,secret,run,async()=>{throw Error('PRIVATE');})).status,503);
 });

test('customer email templates render approved events, truthful money, safe links and conditional promotion',async()=>{
 const {orderMessage,customerEmailSettings}=await loadTs('../src/lib/order-integrations/messages.ts',{'../mail/layout':await loadTs('../src/lib/mail/layout.ts',{}),'../batches/pricing':batchPricingModule,'../site-settings':await loadTs('../src/lib/site-settings.ts',{}),'../orders/availability':{ORDER_AVAILABILITY_NOTICE,ORDER_CAPACITY_REFUND_NOTICE},'./policy':{publicOrigin},'./links':{openLink},'../collections/policy':{productImage,COLLECTION_POLICY_TEXT}});
 const id=randomUUID(),batch=randomUUID(),token='b'.repeat(64),hash=createHash('sha256').update(token).digest('hex');
 const p={customer_email_v2:true,batch_id:batch,order_code:'SAMA-0123456789ABCDEF',name:'<script>Owner</script>',email:'owner@example.test',quantity:2,deposit_cents:11900,total_cents:21800,product_subtotal_cents:23800,discount_cents:2000,delivery_cents:0,balance_cents:9900,outstanding_cents:9900,received_cents:9900,product:'Studio-Air',image_url:'/dryer.webp',method:'delivery',balance_hash:hash,link_envelope:sealLink(token,id,secret),email_settings:customerEmailSettings({PAYNOW_PAYEE_NAME:'SamaSama',PAYNOW_UEN:'202600001A',PAYNOW_QR_IMAGE:'/paynow.png',COLLECTION_LOCATION:'Warehouse test location',COLLECTION_HOURS:'By agreed appointment'})};
 const render=(event,change={})=>orderMessage(event,{...p,...change},id,'https://example.com',secret);
 for(const event of ['order_received','deposit_received','balance_requested','balance_paid','ready']){
  const mail=render(event);assert.match(mail.html,/Tested first\. Bought together\./);assert.ok(!mail.html.includes('<script>'));assert.ok(mail.html.includes('&lt;script&gt;'));assert.match(mail.html,/<table/);assert.match(mail.html,/dryer.webp/);assert.match(mail.text,/hello@samasama.sg/);assert.ok(!mail.text.includes('[Payment'));assert.ok(!mail.text.includes('Share this batch'));
 }
 assert.ok(render('order_received').text.includes(ORDER_CAPACITY_REFUND_NOTICE));
 const pricing={target_capacity:15,minimum_verified_units:4,tier_1_price:119,tier_2_price:109,tier_2_start:5,tier_3_price:99,tier_3_start:11};
 for(const customer_email_v2 of [true,false]){
  for(const event of ['order_received','deposit_received']){
   const draft={customer_email_v2,batch_pricing:pricing,total_cents:null,balance_cents:null};
   const mail=render(event,draft);
   for(const format of [mail.text,mail.html]){
    assert.ok(format.includes('Tier 2 · 5–10 verified units'));
    assert.ok(format.includes('S$99.00 each after discount (usually S$109.00) · S$198.00 product total · S$79.00 remaining after deposit'));
    assert.ok(format.includes('exclude any delivery charge'));
   }
   const confirmed=render(event,{customer_email_v2,batch_pricing:pricing});
   assert.match(confirmed.text,/Confirmed order total: S\$218.00/);
   assert.doesNotMatch(confirmed.text,/Estimated product pricing/);
   const noCode=render(event,{...draft,discount_cents:0});
   assert.match(noCode.text,/S\$109.00 each · S\$218.00 product total · S\$99.00 remaining/);
   const low=render(event,{...draft,batch_pricing:{...pricing,tier_3_price:49.99}});
   assert.match(low.text,/Below the S\$50 reward minimum/);
   assert.doesNotMatch(low.text,/S\$39.99 each/);
  }
 }
 const plain=render('deposit_received');assert.match(plain.text,/View batch progress/);assert.ok(!plain.text.includes('Share this batch'));
 const promotional=render('deposit_received',{can_share:true});assert.match(promotional.text,/Share this batch/);assert.ok(!promotional.text.includes('/balance/'));
 const balance=render('balance_requested');assert.match(balance.text,/S\$238.00/);assert.match(balance.text,/−S\$20.00/);assert.match(balance.text,/Remaining balance: S\$99.00/);assert.match(balance.html,/href="https:\/\/example.com\/balance\//);
 const paid=render('balance_paid');assert.match(paid.text,/Balance payment verified: S\$99.00/);assert.match(paid.text,/Remaining balance: S\$0.00/);assert.match(paid.text,/not necessarily been dispatched/);
 const collection=render('ready',{method:'collection',outstanding_cents:0,collection_url:'https://example.com/collection/owner.token'});assert.match(collection.text,/Balance payable at collection: S\$0.00/);assert.match(collection.text,/Authorise a collector/);assert.match(collection.text,/original photo ID/);assert.ok(!collection.text.includes('storage costs'));assert.ok(!collection.text.includes('Book my collection'));
 const booked=render('ready',{method:'collection',email_settings:{...p.email_settings,bookingInstructions:'Book before travelling.',bookingUrl:'/appointments'}});assert.match(booked.text,/Book my collection/);
 for(const change of [{email_settings:{}},{email_settings:{payee:'[Payee]',identifier:'202600001A'}},{email_settings:{payee:'Test',identifier:'202600001A',qr:'//evil.test/qr.png'}}])assert.throws(()=>render('order_received',change),/PAYMENT_SETUP_REQUIRED/);
 assert.throws(()=>render('ready',{method:'collection',email_settings:{}}),/COLLECTION_SETUP_REQUIRED/);
 assert.throws(()=>render('ready',{method:'collection',email_settings:{...p.email_settings,bookingUrl:'https://evil.test/appointments'}}),/INVALID_PUBLIC_EMAIL_LINK/);
 assert.throws(()=>render('ready',{method:'collection',collection_policy:true}),/FEE_NOTICE_REVIEW_REQUIRED/);
 assert.throws(()=>render('balance_requested',{method:'collection'}),/DELIVERY_ONLY_EMAIL/);
 assert.throws(()=>render('balance_requested',{total_cents:19800}),/PAYMENT_BREAKDOWN_MISMATCH/);
 assert.throws(()=>render('balance_paid',{received_cents:10000}),/PAYMENT_RECEIPT_MISMATCH/);
 assert.throws(()=>render('deposit_received',{image_url:'javascript:alert(1)'}),/PRODUCT_IMAGE_REQUIRED/);
});

test('customer-email worker uses bounded contexts and guarded sends; setup/RPC failures and uncertain POSTs remain safe',async()=>{
 const previous={...process.env};Object.assign(process.env,{ORDER_RUNTIME_V2:'true',ORDER_CUSTOMER_EMAILS_V2:'true',MANUAL_BALANCE_INSTALLED:'true',CAMPAIGN_DISCOUNTS_INSTALLED:'true',ORDER_EMAIL_ENABLED:'true',ORDER_EMAIL_LINK_KEY:secret,NEXT_PUBLIC_SITE_URL:'https://example.com',FULFILMENT_V2_ENABLED:'false'});
 try{
 for(const scenario of ['allowed','changed','context_failure','missing_context','setup_missing','timeout']){
  let sends=0,contexts=0,markers=0;const jobs=Array.from({length:2},()=>({id:randomUUID(),order_id:randomUUID(),kind:'email',event:'deposit_received',payload:{email:'owner@example.com'},lease_token:randomUUID(),attempts:1,preparation_failures:0,status:'processing'}));
  const order=j=>({id:j.order_id,batch_id:randomUUID(),customer_email:'owner@example.com',customer_name:'Owner',quantity:1,fulfilment_method:'collection',payment_status:'VERIFIED',deposit_verified_at:new Date().toISOString(),integration_revision:7});
  const db={async rpc(name,args){
   if(name==='claim_order_jobs_v2')return{data:jobs.map(j=>({...j}))};
   if(name==='order_customer_email_contexts'){contexts++;assert.equal(args.p_claims.length,2);return scenario==='context_failure'?{error:{message:'PRIVATE'}}:{data:jobs.map(j=>({job_id:j.id,order:order(j),product:'Everyday Air',email_details:scenario==='missing_context'?undefined:{can_share:true,consent_id:randomUUID(),consent_at:new Date().toISOString()}}))};}
   if(name==='begin_order_customer_email_send'){markers++;assert.equal(args.p_revision,7);assert.equal(args.p_promotional,true);assert.ok(args.p_contact);return{data:scenario==='changed'?'changed':'allowed'};}
   if(name==='record_order_worker_metrics')return{};throw Error('Unexpected RPC '+name);
  },from(table){let patch;const filters=[];const q={select(){return q;},update(v){patch=v;return q;},eq(k,v){filters.push([k,v]);return q;},async single(){assert.equal(table,'orders');return{data:order(jobs[0])};},async maybeSingle(){return apply();},then(resolve,reject){return Promise.resolve(apply()).then(resolve,reject);}};
   function apply(){const j=jobs.find(j=>j.id===filters.find(([k])=>k==='id')?.[1]);assert.ok(j);Object.assign(j,patch);return{data:{id:j.id}};}return q;}};
  const {processOrderJobs}=await loadTs('../src/lib/order-integrations/worker.ts',{'../batches/pricing':batchPricingModule,
   '@/lib/operations/telemetry':{workerMetrics,observeQuery},'@/lib/collections/access':{collectionToken},'@/lib/orders/db':{orderDb:()=>db},'@/lib/mail/config':{mailSendingConfig:()=>({})},
   '@/lib/mail/zoho-transport':{prepareZohoMail:async()=>async()=>{sends++;if(scenario==='timeout')throw Error('PRIVATE provider timeout');return'123';}},
   './policy':{emailStillRelevant,publicOrigin},'./messages':{customerEmailSettings:()=>({}),orderMessage:(event,p)=>{assert.equal(p.customer_email_v2,true);assert.equal(p.name,'Owner');assert.equal(p.can_share,true);if(scenario==='setup_missing')throw Error('PAYMENT_SETUP_REQUIRED');return{to:p.email,text:'Test'};}},'./crm':{validateCrm:()=>{},prepareCrm:()=>{},crmRecord:()=>{}}
  });
  await processOrderJobs('email');assert.equal(contexts,1);
  if(scenario==='allowed'){assert.equal(sends,2);assert.equal(markers,2);assert.ok(jobs.every(j=>j.status==='sent'));}
  else if(scenario==='timeout'){assert.equal(sends,2);assert.ok(jobs.every(j=>j.status==='review'&&j.error_code==='PROVIDER_OUTCOME_UNCERTAIN'));}
  else{assert.equal(sends,0);if(scenario==='changed')assert.equal(markers,2);else assert.equal(markers,0);}
  if(scenario==='setup_missing')assert.ok(jobs.every(j=>j.status==='failed'&&j.error_code==='PAYMENT_SETUP_REQUIRED'));
  if(scenario==='missing_context')assert.ok(jobs.every(j=>j.status==='failed'&&j.error_code==='EMAIL_CONTEXT_REQUIRED'));
  if(scenario==='context_failure')assert.ok(jobs.every(j=>j.status==='queued'&&j.error_code==='PREPARATION_FAILED'));
 }
 }finally{for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous);}
});
