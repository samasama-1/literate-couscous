import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';

test('expired export cleanup bounds rows and headers without delaying new exports or changing live pages',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
   CREATE TABLE products(id uuid PRIMARY KEY,name text);
   CREATE TABLE batches(id uuid PRIMARY KEY,product_id uuid,deposit_amount numeric,status text,closes_at timestamptz);
   CREATE TABLE orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_code varchar(12),batch_id uuid,quantity integer,payment_status text,payment_reference text,customer_name text,customer_phone text,customer_email text,created_at timestamptz DEFAULT now());`);
  for(const f of ['order_fulfilment.sql','operations_export.sql'])await db.exec(await readFile(new URL('../database/sql/'+f,import.meta.url),'utf8'));
  const expired=randomUUID(),live=randomUUID();
  await db.query("INSERT INTO operations_export_snapshots(id,expires_at,schema_version,orders_count,activity_count)VALUES($1,now()-interval '2 hours',3,10007,0),($2,now()+interval '2 hours',3,1,0)",[expired,live]);
  await db.query("INSERT INTO operations_export_rows SELECT $1,'orders',n,jsonb_build_array(n)FROM generate_series(1,10007)n",[expired]);
  await db.query("INSERT INTO operations_export_rows VALUES($1,'orders',1,'[\"LIVE\"]')",[live]);
  await db.exec("INSERT INTO operations_export_snapshots(id,expires_at)SELECT gen_random_uuid(),now()-interval '1 hour'FROM generate_series(1,30)");
  const followup=await readFile(new URL('../database/sql/operations_export_bounded_cleanup.sql',import.meta.url),'utf8');
  // Installing/reinstalling the follow-up must not perform cleanup.
  await db.exec(followup);await db.exec(followup);
  const rows=async()=>(await db.query('SELECT count(*)::int n FROM operations_export_rows WHERE snapshot_id=$1',[expired])).rows[0].n;
  assert.equal(await rows(),10007);
  await assert.rejects(db.query('SELECT start_operations_export($1)',[expired]),/EXPORT_EXPIRED/);
  assert.equal(await rows(),10007);
  // More than twelve EXPIRED headers cannot block a fresh export; they remain for maintenance.
  const fresh=randomUUID();const manifest=(await db.query('SELECT start_operations_export($1)s',[fresh])).rows[0].s;assert.equal(manifest.orders,0);assert.equal(await rows(),10007);
  await assert.rejects(db.query('SELECT start_operations_export($1)',[randomUUID()]),/EXPORT_COOLDOWN/);
  assert.deepEqual((await db.query('SELECT start_operations_export($1)s',[fresh])).rows[0].s,manifest);
  for(let pass=0;pass<3;pass++){
   const before=await rows();const result=(await db.query('SELECT cleanup_operations_exports()n')).rows[0].n;
   assert.ok(result<=20);assert.equal(before-await rows(),Math.min(before,5000));
   const exists=(await db.query('SELECT EXISTS(SELECT 1 FROM operations_export_snapshots WHERE id=$1)e',[expired])).rows[0].e;
   assert.equal(exists,pass<2); // A nonempty header is never deleted via an unbounded cascade.
   assert.deepEqual((await db.query("SELECT page_operations_export($1,'orders')p",[live])).rows[0].p.rows,[['LIVE']]);
  }
  assert.equal((await db.query('SELECT count(*)::int n FROM operations_export_snapshots WHERE expires_at<=now()')).rows[0].n,0);
  for(const role of ['anon','authenticated','service_role'])assert.equal((await db.query("SELECT has_function_privilege($1,'cleanup_operations_exports()','EXECUTE')ok",[role])).rows[0].ok,false);
  const f=(await db.query("SELECT pg_get_userbyid(proowner)owner,proconfig FROM pg_proc WHERE proname='cleanup_operations_exports'")).rows[0];
  assert.equal(f.owner,'postgres');assert.ok(f.proconfig.includes('search_path=pg_catalog, pg_temp'));
  // Hosted Cron is unavailable in PGlite: emulate only its catalogue/schedule API.
  await db.exec(`CREATE SCHEMA cron;
   CREATE TABLE cron.job(jobid bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,jobname text UNIQUE,schedule text,command text,active boolean DEFAULT true,username text DEFAULT current_user);
   CREATE FUNCTION cron.schedule(n text,s text,c text)RETURNS bigint LANGUAGE sql AS $$INSERT INTO cron.job(jobname,schedule,command)VALUES(n,s,c)RETURNING jobid$$;
   CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL)RETURNS void LANGUAGE sql AS $$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active)WHERE jobid=$1$$;`);
  const scheduleSql=async name=>(await readFile(new URL('../database/sql/'+name,import.meta.url),'utf8')).replace(/ ?OR NOT EXISTS\(SELECT 1 FROM (?:pg_catalog\.)?pg_extension WHERE extname='pg_cron'\)/g,'').replace(/IF NOT EXISTS\(SELECT 1 FROM pg_catalog.pg_extension WHERE extname='pg_cron'\) THEN[\s\S]*?END IF;/,'');
  const install=await scheduleSql('operations_export_schedule.sql');await db.exec(install);await db.exec(install);
  assert.equal((await db.query('SELECT active FROM cron.job')).rows[0].active,false);
  await db.exec("UPDATE cron.job SET active=true,schedule='*/15 * * * *'");await db.exec(install);
  assert.equal((await db.query('SELECT schedule FROM cron.job')).rows[0].schedule,'*/15 * * * *');
  const activation=await scheduleSql('operations_maintenance_activate.sql');
  await assert.rejects(db.exec(activation),/Maintenance functions differ/);await db.exec('ROLLBACK');
  for(const [file,name]of [['order_operations_runtime.sql','cleanup_order_runtime'],['collection_named_authorisation.sql','cleanup_named_collectors']]){
   const source=await readFile(new URL('../database/sql/'+file,import.meta.url),'utf8');
   const body=source.match(new RegExp('CREATE OR REPLACE FUNCTION public\\.'+name+'\\([\\s\\S]*?\\$\\$;'))[0];
   await db.exec(body);await db.exec(`REVOKE ALL ON FUNCTION public.${name}(integer)FROM PUBLIC,anon,authenticated,service_role`);
  }
  await assert.rejects(db.exec(activation),/Required owned maintenance schedule missing/);await db.exec('ROLLBACK');
  for(const name of ['order_runtime_cleanup_schedule.sql','collection_named_cleanup_schedule.sql']){const sql=await scheduleSql(name);await db.exec(sql);await db.exec(sql);}
  const before=(await db.query('SELECT jobname,active FROM cron.job ORDER BY jobname')).rows;assert.equal(before.length,3);assert.equal(before.filter(j=>j.active).length,1);
  await db.exec(activation);const after=(await db.query('SELECT schedule,active,command FROM cron.job')).rows;assert.ok(after.every(j=>j.active));assert.equal(after.filter(j=>j.schedule==='* * * * *').length,1);assert.ok(after.every(j=>j.command.includes("statement_timeout='10s'")));
  await db.exec("GRANT EXECUTE ON FUNCTION public.cleanup_operations_exports()TO anon");await assert.rejects(db.exec(activation),/Maintenance functions differ/);await db.exec('ROLLBACK');
 }finally{await db.close();}
});
