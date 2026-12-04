// No network before authentication; all provider/database errors are fixed labels.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const mailCodes=['MAIL_CONFIGURATION','MAIL_REFRESH_FAILED','MAIL_SEND_UNCONFIRMED','MAIL_MESSAGE_INVALID','MAIL_REFRESH_INVALID_CLIENT','MAIL_REFRESH_INVALID_CLIENT_SECRET','MAIL_REFRESH_INVALID_TOKEN','MAIL_REFRESH_INVALID_SCOPE','MAIL_REFRESH_ACCESS_DENIED'];
const titles={email_worker_stale:'Email worker stopped',crm_worker_stale:'CRM worker stopped',important_mail_delayed:'Important emails delayed',jobs_failed:'Jobs failed or need setup',send_uncertain:'Provider outcome uncertain',campaign_worker_stale:'Campaign worker stopped',campaign_mail_delayed:'Campaign acknowledgements delayed',backup_unknown:'Backup health unknown',backup_stale:'Backup is stale',backup_failed:'Backup export failed'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function body(request){const reader=request.body?.getReader();let size=0,text='';if(reader)for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>512){await reader.cancel();throw Error('BODY');}text+=new TextDecoder().decode(r.value);}return JSON.parse(text||'{}');}
async function equalSecret(a,b){
 if(!/^[a-f0-9]{64}$/.test(a||'')||!/^[a-f0-9]{64}$/.test(b||''))return false;
 const enc=new TextEncoder(),data=enc.encode('backup-report');
 const key=await crypto.subtle.importKey('raw',enc.encode(a),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const other=await crypto.subtle.importKey('raw',enc.encode(b),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return crypto.subtle.verify('HMAC',key,await crypto.subtle.sign('HMAC',other,data),data);
}
export function alertMessage(items){
 if(!Array.isArray(items)||items.length<1||items.length>10||items.some(i=>!Object.hasOwn(titles,i.code)||!['open','recovered'].includes(i.state)||!Number.isSafeInteger(i.revision)))throw Error('INVALID_ALERT');
 const rows=items.map(i=>`${i.state==='recovered'?'RECOVERED':'ACTION REQUIRED'}: ${titles[i.code]}`);
 const text=['SamaSama operations',...rows,'Review: https://www.samasama.sg/admin/operations','Check the provider outcome before retrying uncertain sends. No customer data is included.'].join('\n');
 return{to:'hello@samasama.sg',subject:items.every(i=>i.state==='recovered')?'SamaSama operations — recovered':'SamaSama operations — action required',text,html:'<h2>SamaSama operations</h2>'+rows.map(r=>'<p>'+r+'</p>').join('')+'<p><a href="https://www.samasama.sg/admin/operations">Review operations health</a></p><p>Check provider records before retrying uncertain sends.</p>'};
}
export function makeHandler({secret,exportSecret,rpc,prepareMail,enabled=false,now=()=>Date.now()}){
 return async request=>{
  if(request.method!=='POST')return reply(405,{error:'POST required'});
  const path=new URL(request.url).pathname;
  if(path.endsWith('/backup-status')){
   if(!await equalSecret(exportSecret,request.headers.get('X-Export-Secret')))return reply(401,{error:'Unauthorized'});
   try{const p=await body(request);if(!p||!['success','failed'].includes(p.outcome)||typeof p.attempt_at!=='string'||!Number.isFinite(Date.parse(p.attempt_at))||(p.snapshot_id!=null&&!uuid.test(p.snapshot_id))||Object.keys(p).some(k=>!['outcome','attempt_at','snapshot_id'].includes(k)))return reply(400,{error:'Invalid report'});
    const r=await rpc('record_operations_backup',{p_attempt:p.attempt_at,p_outcome:p.outcome,p_snapshot:p.snapshot_id??null});return r.error?reply(503,{error:'Report unavailable'}):reply(200,{recorded:true});
   }catch{return reply(400,{error:'Invalid report'});}
  }
  const credentialsCheck=path.endsWith('/operations-alerts/credentials-check');
  if(!path.endsWith('/operations-alerts')&&!credentialsCheck)return reply(404,{error:'Not found'});
  if(!/^[a-f0-9]{64}$/.test(secret||''))return reply(503,{error:'Monitor not configured'});
  const id=request.headers.get('x-monitor-id')||'',issued=request.headers.get('x-monitor-issued')||'',sig=request.headers.get('x-monitor-signature')||'';
  if(!uuid.test(id)||!/^\d{10}$/.test(issued)||! /^[a-f0-9]{64}$/.test(sig)||Number(issued)<now()/1000-300||Number(issued)>now()/1000+30)return reply(401,{error:'Unauthorized'});
  try{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);const bytes=Uint8Array.from(sig.match(/../g),h=>parseInt(h,16));if(!await crypto.subtle.verify('HMAC',k,bytes,new TextEncoder().encode(`${credentialsCheck?'operations-credentials':'operations-monitor'}:${id}:${issued}`)))return reply(401,{error:'Unauthorized'});}catch{return reply(401,{error:'Unauthorized'});}
  try{const p=await body(request);if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length)return reply(400,{error:'Invalid request'});}catch{return reply(400,{error:'Invalid request'});}
  let job,started=false,stage='evaluation';
  try{
   const claim=await rpc('claim_operations_monitor',{p_id:id,p_issued:Number(issued)});if(claim.error)return reply(503,{error:'Monitoring unavailable'});if(claim.data!==true)return reply(401,{error:'Unauthorized'});
   if(credentialsCheck){stage='mail_preparation';await prepareMail();return reply(200,{credentials_valid:true});}
   if(!enabled)return reply(200,{enabled:false});
   const result=await rpc('evaluate_operations_alerts',{});if(result.error)return reply(503,{error:'Monitoring unavailable'});job=result.data;
   if(!job?.id)return reply(job?.held?503:200,{enabled:job?.enabled===true,held:job?.held===true});
   if(!uuid.test(job.id)||!uuid.test(job.lease))throw Error('INVALID_JOB');
   stage='mail_preparation';
   const message=alertMessage(job.items),send=await prepareMail();
   stage='send_guard';
   const marker=await rpc('begin_operations_alert',{p_id:job.id,p_lease:job.lease});if(marker.error)throw Error('MARKER');if(marker.data!=='allowed')return reply(200,{deferred:true});
   stage='provider_send';started=true;const provider=await send(message);
   stage='record_acceptance';
   const finish=await rpc('finish_operations_alert',{p_id:job.id,p_lease:job.lease,p_outcome:'sent',p_provider:provider});if(finish.error)throw Error('FINISH');
   return reply(200,{accepted:true});
  }catch(error){
   if(job?.id&&job?.lease)try{await rpc('finish_operations_alert',{p_id:job.id,p_lease:job.lease,p_outcome:started?'review':'not_sent',p_provider:null});}catch{/* Expired sending leases become review. */}
   const code=mailCodes.includes(error?.code)?error.code:'CHECK_REQUIRED';
   return reply(503,{error:'Monitoring unavailable',stage,code});
  }
 };
}
