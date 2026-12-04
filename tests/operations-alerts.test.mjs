import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {makeHandler,alertMessage} from '../supabase/functions/operations-alerts/handler.mjs';
const secret='a'.repeat(64),id=randomUUID(),issued=String(Math.floor(Date.now()/1000));
const request=(changes={})=>new Request('https://project.supabase.co/functions/v1/operations-alerts',{method:'POST',headers:{'x-monitor-id':id,'x-monitor-issued':issued,'x-monitor-signature':createHmac('sha256',secret).update(`operations-monitor:${id}:${issued}`).digest('hex'),...changes.headers},body:changes.body??'{}'});
const item={code:'backup_stale',state:'open',revision:1};
test('monitor authentication, replay, payloads and database failure fail closed without provider calls',async()=>{
 let calls=0,sends=0;const rpc=async()=>{calls++;return{data:false};};const h=makeHandler({secret,enabled:true,rpc,prepareMail:async()=>{sends++;}});
 assert.equal((await h(new Request('https://x/operations-alerts'))).status,405);
 for(const req of [request({headers:{'x-monitor-signature':'b'.repeat(64)}}),request({headers:{'x-monitor-issued':'1000000000'}}),request({headers:{'x-monitor-id':'bad'}})])assert.equal((await h(req)).status,401);
 assert.equal(calls,0);for(const payload of ['{"x":1}','1','true','[]'])assert.equal((await h(request({body:payload}))).status,400);assert.equal(calls,0);
 assert.equal((await h(request({body:' '.repeat(600)}))).status,400);assert.equal(calls,0);
 assert.equal((await h(request())).status,401);assert.equal(sends,0);
 const failed=makeHandler({secret,enabled:true,rpc:async()=>({error:{message:'PRIVATE'}}),prepareMail:async()=>{sends++;}});
 const r=await failed(request());assert.equal(r.status,503);assert.ok(!(await r.text()).includes('PRIVATE'));assert.equal(sends,0);
});
test('grouped alerts obey send marker, no-blind-retry and fixed recipient/content rules',async()=>{
 for(const scenario of ['sent','deferred','preparation','timeout','disabled','held']){
  const calls=[];let sends=0;const lease=randomUUID(),job=randomUUID();
  const h=makeHandler({secret,enabled:scenario!=='disabled',rpc:async(name,args)=>{calls.push([name,args]);if(name==='claim_operations_monitor')return{data:true};if(name==='evaluate_operations_alerts')return{data:scenario==='held'?{held:true}:{id:job,lease,items:[item]}};if(name==='begin_operations_alert')return{data:scenario==='deferred'?'deferred':'allowed'};return{};},prepareMail:async()=>{if(scenario==='preparation')throw Error('PRIVATE');return async mail=>{sends++;assert.equal(mail.to,'hello@samasama.sg');if(scenario==='timeout')throw Error('PRIVATE');return '123';};}});
  const response=await h(request());
  if(scenario==='sent'){assert.equal(response.status,200);assert.equal(sends,1);assert.equal(calls.at(-1)[1].p_outcome,'sent');}
  if(scenario==='deferred'||scenario==='disabled')assert.equal(sends,0);
  if(scenario==='held'){assert.equal(response.status,503);assert.equal(sends,0);}
  if(scenario==='preparation')assert.equal(calls.at(-1)[1].p_outcome,'not_sent');
  if(scenario==='timeout'){assert.equal(sends,1);assert.equal(calls.at(-1)[1].p_outcome,'review');}
 }
 const msg=alertMessage([item,{code:'jobs_failed',state:'recovered',revision:2}]);assert.match(msg.text,/RECOVERED/);assert.ok(!msg.html.includes('/balance/'));
 assert.throws(()=>alertMessage([{code:'<script>',state:'open',revision:1}]));
});
test('backup reporting authenticates separately and accepts only minimal status',async()=>{
 const calls=[];const h=makeHandler({secret,exportSecret:secret,rpc:async(...args)=>{calls.push(args);return{};},prepareMail:()=>{throw Error('must not send');}});
 const req=(key,p)=>new Request('https://project.supabase.co/functions/v1/operations-alerts/backup-status',{method:'POST',headers:{'X-Export-Secret':key},body:JSON.stringify(p)});
 const p={outcome:'success',attempt_at:new Date().toISOString(),snapshot_id:randomUUID()};
 assert.equal((await h(req('b'.repeat(64),p))).status,401);assert.equal(calls.length,0);
 assert.equal((await h(req(secret,{...p,customer_email:'PRIVATE'}))).status,400);assert.equal(calls.length,0);
 assert.equal((await h(req(secret,p))).status,200);assert.equal(calls[0][0],'record_operations_backup');
});
async function fixture(){const db=new PGlite();try{await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE TABLE order_runtime_meta(singleton boolean PRIMARY KEY,counts_ready boolean);INSERT INTO order_runtime_meta VALUES(true,true);
 CREATE TABLE order_runtime_limits(kind text PRIMARY KEY,enabled boolean);INSERT INTO order_runtime_limits VALUES('email',true),('crm',true);
 CREATE TABLE order_worker_metrics(kind text,minute timestamptz,PRIMARY KEY(kind,minute));
 CREATE TABLE order_integration_jobs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),kind text,lane text,status text,available_at timestamptz);
 CREATE TABLE order_queue_counts(status text,jobs integer);
 CREATE TABLE campaign_confirmation_run(singleton boolean PRIMARY KEY,ran_at timestamptz);
 CREATE TABLE email_deliveries(created_at timestamptz DEFAULT now(),id uuid,template_key text,metadata jsonb,safe_retry_count integer,retry_due_at timestamptz,status text,attempted_at timestamptz);
 CREATE TABLE operations_export_snapshots(id uuid PRIMARY KEY,captured_at timestamptz,expires_at timestamptz,schema_version integer,orders_count integer,activity_count integer);
 CREATE FUNCTION consume_runtime_capacity(text,integer,timestamptz)RETURNS boolean LANGUAGE sql AS $$ SELECT enabled FROM public.order_runtime_limits WHERE kind=$1 $$;`);
 const sql=await readFile(new URL('../database/sql/operations_alerts.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);return db;}catch(e){await db.close();throw e;}}
test('incident transitions, hourly cooldown, recovery, leases, budget and backup proof work with private ACLs',async()=>{
 const db=await fixture();try{
 assert.equal((await db.query('SELECT evaluate_operations_alerts()r')).rows[0].r.enabled,false);
 await db.exec("UPDATE operations_alert_controls SET enabled=true,email_expected=true,crm_expected=true,started_at=now()-interval '1 hour';INSERT INTO order_queue_counts VALUES('failed',1),('review',1);");
 const evaluate=async()=>(await db.query('SELECT evaluate_operations_alerts()r')).rows[0].r;
 await db.exec('UPDATE order_runtime_meta SET counts_ready=false');await assert.rejects(evaluate(),/MONITORING_STATE_UNAVAILABLE/);await db.exec('UPDATE order_runtime_meta SET counts_ready=true');
 const first=await evaluate();assert.ok(first.id);assert.ok(first.items.some(i=>i.code==='backup_unknown'));assert.ok(first.items.some(i=>i.code==='email_worker_stale'));
 assert.equal((await evaluate()).held,true);
 const begin=async j=>(await db.query('SELECT begin_operations_alert($1,$2)r',[j.id,j.lease])).rows[0].r;
 assert.equal(await begin(first),'allowed');assert.equal(await begin(first),'stale');
 await db.query("SELECT finish_operations_alert($1,$2,'sent','123')",[first.id,first.lease]);assert.equal((await evaluate()).due,false);
 await db.query("SELECT acknowledge_operations_alert('backup_unknown','admin@example.test')");
 assert.ok((await db.query("SELECT acknowledged_at FROM operations_alert_incidents WHERE code='backup_unknown'")).rows[0].acknowledged_at);
 await assert.rejects(db.query("SELECT acknowledge_operations_alert('backup_unknown','invalid')"),/INVALID_ACTOR/);
 await db.exec("UPDATE operations_alert_incidents SET notified_at=now()-interval '61 minutes'");const reminder=await evaluate();assert.ok(reminder.id);
 await db.query("SELECT finish_operations_alert($1,$2,'not_sent')",[reminder.id,reminder.lease]);await db.query("UPDATE operations_alert_deliveries SET available_at=now()WHERE id=$1",[reminder.id]);
 const retry=await evaluate();await db.exec("UPDATE order_runtime_limits SET enabled=false WHERE kind='email'");assert.equal(await begin(retry),'deferred');
 assert.equal((await db.query('SELECT attempts FROM operations_alert_deliveries WHERE id=$1',[retry.id])).rows[0].attempts,1);
 await db.exec("UPDATE order_runtime_limits SET enabled=true WHERE kind='email';UPDATE operations_alert_deliveries SET available_at=now()WHERE status='queued'");
 const retry2=await evaluate();assert.equal(await begin(retry2),'allowed');await db.query("SELECT finish_operations_alert($1,$2,'review',NULL)",[retry2.id,retry2.lease]);assert.equal((await evaluate()).held,true);
 // Resolve the synthetic review for the remainder of the fixture only; no production recovery action is implied.
 await db.exec("UPDATE operations_alert_deliveries SET status='sent'WHERE status='review';UPDATE order_queue_counts SET jobs=0;INSERT INTO order_worker_metrics VALUES('email',now()),('crm',now());");
 const snap=randomUUID();await db.query("INSERT INTO operations_export_snapshots VALUES($1,now(),now()+interval '2 hours',3,0,0)",[snap]);
 await db.query("SELECT record_operations_backup(now(),'success',$1)",[snap]);const recovered=await evaluate();assert.ok(recovered.items.some(i=>i.state==='recovered'));
 await assert.rejects(db.query("SELECT record_operations_backup(now(),'success',$1)",[randomUUID()]),/INVALID_BACKUP_REPORT/);
 const old=(await db.query('SELECT attempt_at FROM operations_backup_health')).rows[0].attempt_at;await db.query("SELECT record_operations_backup($1,'failed',NULL)",[old]);assert.equal((await db.query('SELECT outcome FROM operations_backup_health')).rows[0].outcome,'success');
 const methods=['evaluate_operations_alerts()','begin_operations_alert(uuid,uuid)','finish_operations_alert(uuid,uuid,text,text)','record_operations_backup(timestamp with time zone,text,uuid)','claim_operations_monitor(uuid,bigint)','acknowledge_operations_alert(text,text)','operations_alert_report()'];for(const method of methods){const r=(await db.query("SELECT has_function_privilege('anon',$1,'EXECUTE')a,has_function_privilege('authenticated',$1,'EXECUTE')b,has_function_privilege('service_role',$1,'EXECUTE')s",[method])).rows[0];assert.deepEqual(r,{a:false,b:false,s:true});}
 const security=(await db.query("SELECT proconfig,pg_get_userbyid(proowner)owner FROM pg_proc WHERE proname='evaluate_operations_alerts'")).rows[0];assert.equal(security.owner,'postgres');assert.ok(security.proconfig.includes('search_path=pg_catalog, pg_temp'));
 const tables=(await db.query("SELECT relrowsecurity FROM pg_class WHERE relname LIKE 'operations_alert_%'AND relkind='r'")).rows;assert.ok(tables.length>=3);assert.ok(tables.every(t=>t.relrowsecurity));
 const nonce=randomUUID(),time=Math.floor(Date.now()/1000);await db.query('INSERT INTO operations_monitor_dispatch VALUES(true,$1,$2,NULL)',[nonce,time]);assert.equal((await db.query('SELECT claim_operations_monitor($1,$2)r',[nonce,time])).rows[0].r,true);assert.equal((await db.query('SELECT claim_operations_monitor($1,$2)r',[nonce,time])).rows[0].r,false);
 // Exhaust only known-unsent preparation failures; never retry a provider POST.
 await db.query("SELECT finish_operations_alert($1,$2,'not_sent')",[recovered.id,recovered.lease]);
 for(let i=1;i<5;i++){await db.exec("UPDATE operations_alert_deliveries SET available_at=now()WHERE status='queued'");const j=await evaluate();assert.ok(j.id);await db.query("SELECT finish_operations_alert($1,$2,'not_sent')",[j.id,j.lease]);}
 assert.equal((await evaluate()).held,true);assert.equal((await db.query("SELECT attempts FROM operations_alert_deliveries WHERE status='failed'")).rows[0].attempts,5);
 }finally{await db.close();}
});

test('signed dispatcher runs its real SQL body, deduplicates invocations and never queues the Vault secret',async()=>{
 const db=await fixture();try{
  await db.exec(`CREATE SCHEMA vault;CREATE SCHEMA net;CREATE SCHEMA extensions;
   CREATE TABLE vault.decrypted_secrets(name text PRIMARY KEY,decrypted_secret text);
   INSERT INTO vault.decrypted_secrets VALUES('operations_alert_secret',repeat('a',64));
   CREATE FUNCTION extensions.hmac(data bytea,key bytea,type text)RETURNS bytea LANGUAGE sql AS $$SELECT decode(repeat('b',64),'hex')$$;
   CREATE TABLE net.test_requests(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,url text,headers jsonb,body jsonb);
   CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)RETURNS bigint LANGUAGE sql AS $$INSERT INTO net.test_requests(url,headers,body)VALUES($1,$2,$3)RETURNING id$$;`);
  const source=await readFile(new URL('../database/sql/operations_alert_schedule.sql',import.meta.url),'utf8');
  const fn=source.match(/CREATE OR REPLACE FUNCTION public\.dispatch_operations_monitor\(\)[\s\S]*?REVOKE ALL ON FUNCTION public\.dispatch_operations_monitor\(\) FROM PUBLIC,anon,authenticated,service_role;/)[0];
  await db.exec(fn);assert.equal((await db.query('SELECT dispatch_operations_monitor()id')).rows[0].id,null);
  await db.exec("UPDATE operations_alert_controls SET enabled=true,monitor_url='https://project.supabase.co/functions/v1/operations-alerts'");
  assert.equal((await db.query('SELECT dispatch_operations_monitor()id')).rows[0].id,1);
  assert.equal((await db.query('SELECT dispatch_operations_monitor()id')).rows[0].id,null);
  const requests=(await db.query('SELECT * FROM net.test_requests')).rows;assert.equal(requests.length,1);assert.ok(!JSON.stringify(requests).includes('a'.repeat(64)));assert.equal(requests[0].headers['x-monitor-signature'].length,64);
  await db.exec('UPDATE operations_monitor_dispatch SET issued=issued-360');assert.equal((await db.query('SELECT dispatch_operations_monitor()id')).rows[0].id,2);
  for(const role of ['anon','authenticated','service_role'])assert.equal((await db.query("SELECT has_function_privilege($1,'dispatch_operations_monitor()','EXECUTE')ok",[role])).rows[0].ok,false);
 }finally{await db.close();}
});

test('authenticated mail-preparation diagnostics expose only fixed stages and allowlisted codes',async()=>{
 for(const code of ['MAIL_CONFIGURATION','MAIL_REFRESH_FAILED','PRIVATE_CUSTOMER_SECRET']){
  const handler=makeHandler({secret,enabled:true,rpc:async name=>name==='claim_operations_monitor'?{data:true}:name==='evaluate_operations_alerts'?{data:{id:randomUUID(),lease:randomUUID(),items:[item]}}:{},prepareMail:async()=>{throw Object.assign(Error('PRIVATE_PROVIDER_BODY'),{code});}});
  const r=await handler(request());const b=await r.json();assert.equal(r.status,503);assert.equal(b.stage,'mail_preparation');assert.equal(b.code,code==='PRIVATE_CUSTOMER_SECRET'?'CHECK_REQUIRED':code);assert.ok(!JSON.stringify(b).includes('PRIVATE'));
 }
});

test('credential checks require a distinct signed one-use nonce and never claim jobs or send email',async()=>{
 const endpoint='https://project.supabase.co/functions/v1/operations-alerts/credentials-check';
 const signed=(channel='operations-credentials',body='{}')=>new Request(endpoint,{method:'POST',headers:{'x-monitor-id':id,'x-monitor-issued':issued,'x-monitor-signature':createHmac('sha256',secret).update(`${channel}:${id}:${issued}`).digest('hex')},body});
 let prepared=0,sent=0;const calls=[];
 const h=makeHandler({secret,enabled:false,rpc:async name=>{calls.push(name);return{data:true};},prepareMail:async()=>{prepared++;return async()=>{sent++;};}});
 assert.equal((await h(signed('operations-monitor'))).status,401);assert.equal(prepared,0);assert.equal(calls.length,0);
 assert.equal((await h(signed('operations-credentials','{"extra":true}'))).status,400);assert.equal(calls.length,0);
 const ok=await h(signed());assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{credentials_valid:true});assert.equal(prepared,1);assert.equal(sent,0);assert.deepEqual(calls,['claim_operations_monitor']);
 const replay=makeHandler({secret,rpc:async()=>({data:false}),prepareMail:async()=>{throw Error('must not prepare');}});assert.equal((await replay(signed())).status,401);
 const invalid=makeHandler({secret,rpc:async()=>({data:true}),prepareMail:async()=>{throw Object.assign(Error('PRIVATE_BODY'),{code:'MAIL_REFRESH_INVALID_TOKEN'});}});
 const r=await invalid(signed());assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'Monitoring unavailable',stage:'mail_preparation',code:'MAIL_REFRESH_INVALID_TOKEN'});
});
