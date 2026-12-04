import {makeHandler} from './handler.mjs';
import {makeAlertRpc} from './rpc.mjs';
import {prepareZohoMail} from '../../../src/lib/mail/zoho-transport.ts';
const env=(name:string)=>Deno.env.get(name)||'';
Deno.serve(makeHandler({
 secret:env('OPERATIONS_ALERT_SECRET'),exportSecret:env('OPERATIONS_EXPORT_SECRET'),enabled:env('OPERATIONS_ALERTS_ENABLED')==='true',
 rpc:makeAlertRpc({url:env('SUPABASE_URL'),key:env('SUPABASE_SERVICE_ROLE_KEY')}),
 prepareMail:()=>prepareZohoMail({clientId:env('ZOHO_MAIL_CLIENT_ID'),clientSecret:env('ZOHO_MAIL_CLIENT_SECRET'),refreshToken:env('ZOHO_MAIL_REFRESH_TOKEN'),accountId:env('ZOHO_MAIL_ACCOUNT_ID'),accountsUrl:'https://accounts.zoho.sg',apiUrl:'https://mail.zoho.sg',from:'hello@samasama.sg'}),
}));
