import {makeHandler} from './handler.mjs';
import {prepareZohoMail} from '../../../src/lib/mail/zoho-transport.ts';
const env=(name:string)=>Deno.env.get(name)||'';
Deno.serve(makeHandler({
 secret:env('OPERATIONS_ALERT_SECRET'),exportSecret:env('OPERATIONS_EXPORT_SECRET'),enabled:env('OPERATIONS_ALERTS_ENABLED')==='true',
 rpc:async(name:string,args:Record<string,unknown>)=>{
  const url=env('SUPABASE_URL'),key=env('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)return{error:true};
  try{const r=await fetch(`${url}/rest/v1/rpc/${name}`,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(args)});return r.ok?{data:await r.json(),error:false}:{error:true};}catch{return{error:true};}
 },
 prepareMail:()=>prepareZohoMail({clientId:env('ZOHO_MAIL_CLIENT_ID'),clientSecret:env('ZOHO_MAIL_CLIENT_SECRET'),refreshToken:env('ZOHO_MAIL_REFRESH_TOKEN'),accountId:env('ZOHO_MAIL_ACCOUNT_ID'),accountsUrl:'https://accounts.zoho.sg',apiUrl:'https://mail.zoho.sg',from:'hello@samasama.sg'}),
}));
