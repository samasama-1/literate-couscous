import {orderTierEstimates,tierEstimateNote,type BatchPricing} from '../batches/pricing';
import {paymentInstructions,paynowReference,SUPPORT_WHATSAPP,SUPPORT_WHATSAPP_URL} from '../site-settings';
import {publicOrigin} from './policy';
import {productImage,COLLECTION_POLICY_TEXT} from '../collections/policy';
import {openLink} from './links';
import {ORDER_CAPACITY_REFUND_NOTICE} from '../orders/availability';
import type {MailMessage} from '../mail/zoho-transport';
import {emailButton,emailFrame,escapeHtml as escape} from '../mail/layout';
function money(v:unknown) {if(!Number.isSafeInteger(v)||Number(v)<0)throw Error('INVALID_AMOUNT');return `S$${(Number(v)/100).toFixed(2)}`;}
function confirmationPricing(event:string,p:Record<string,unknown>):[string,string][] {
 if(event!=='order_received'&&event!=='deposit_received')return [];
 const rows:[string,string][]=[];
 if(Number(p.discount_cents)>0)rows.push([event==='order_received'?'Campaign discount reserved':'Campaign discount redeemed',money(p.discount_cents)]);
 if(p.total_cents!=null&&p.balance_cents!=null){
  rows.push(['Confirmed order total',money(p.total_cents)],['Remaining balance',money(p.balance_settled?0:p.balance_cents)]);
  return rows;
 }
 const tiers=orderTierEstimates(p.batch_pricing as BatchPricing|undefined,Number(p.quantity),Number(p.discount_cents??0),Number(p.deposit_cents));
 if(tiers.length){
  rows.push(['Estimated product pricing',tierEstimateNote]);
  for(const tier of tiers)rows.push([tier.label,tier.detail]);
 }
 return rows;
}
type OrderEmail = {
 to:string; subject:string; heading?:string; preview:string; name:string; product:string; image:string|null;
 paragraphs:string[]; rows:[string,string][]; pricing?:[string,string][]; notes?:string[];
 links:{label:string;url:string}[]; batchLink?:string;
};
function renderOrderEmail(m:OrderEmail):MailMessage {
 const para=(text:string)=>`<p style="margin:0 0 18px;font-size:16px;line-height:1.65">${escape(text)}</p>`;
 const panel=(rows:[string,string][])=>rows.length?`<table width="100%" cellspacing="0" cellpadding="10" style="margin:0 0 22px;background:#F5F2EB;border:1px solid #C0CBB1;border-radius:10px;font-size:15px;line-height:1.5">${rows.map(([label,value])=>`<tr><th scope="row" align="left" valign="top" style="width:36%;color:#4A533C">${escape(label)}</th><td style="overflow-wrap:anywhere">${escape(value)}</td></tr>`).join('')}</table>`:'';
 const greeting=`Hi ${m.name},`;
 const support='Questions? Reply to this email and we’ll help you with your order.';
 const hero=m.image?`<tr><td align="center" bgcolor="#F5F2EB" style="padding:8px"><img src="${escape(m.image)}" alt="${escape(m.product)}" width="160" style="display:block;width:160px;max-width:100%;height:auto;border:0"></td></tr>`:'';
 const links=m.links.map(l=>emailButton(l.label,l.url)).join('');
 const batch=m.batchLink?`<p><a style="color:#4A533C" href="${escape(m.batchLink)}">View product and batch details</a></p>`:'';
 const content=para(greeting)+m.paragraphs.map(para).join('')+panel(m.rows)+links+panel(m.pricing??[])+(m.notes??[]).map(para).join('')+batch+para(support)+`<p style="line-height:1.6"><a href="mailto:hello@samasama.sg" style="color:#4A533C">hello@samasama.sg</a> · <a href="${SUPPORT_WHATSAPP_URL}" style="color:#4A533C">WhatsApp ${SUPPORT_WHATSAPP}</a></p>`+para('The SamaSama team');
 const text=[greeting,...m.paragraphs,...m.rows.map(([k,v])=>`${k}: ${v}`),...m.links.map(l=>`${l.label}: ${l.url}`),...(m.pricing??[]).map(([k,v])=>`${k}: ${v}`),...(m.notes??[]),...(m.batchLink?[`Product and batch details: ${m.batchLink}`]:[]),support,`hello@samasama.sg · WhatsApp ${SUPPORT_WHATSAPP}: ${SUPPORT_WHATSAPP_URL}`,'The SamaSama team'].join('\n\n');
 return {to:m.to,subject:m.subject,text,html:emailFrame(m.heading??m.subject,m.preview,content,hero)};
}

export function orderMessage(event:string,p:Record<string,unknown>,orderId:string,origin:string,key:string):MailMessage {
 if(event==='order_received'||p.customer_email_v2===true)return customerOrderMessage(event,p,orderId,origin,key);
 const code=String(p.order_code||'');if(!/^SAMA-[A-F0-9]{16}$/.test(code))throw Error('INVALID_ORDER_CODE');
 const batch=String(p.batch_id||'');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(batch))throw Error('INVALID_BATCH');
 const base=publicOrigin(origin);let title:string,body:string;
 const links:OrderEmail['links']=[];
 if(event==='deposit_received'){title='Your deposit is verified';body=`We have verified your deposit of ${money(p.deposit_cents)}. We will contact you when the next step is ready.`;}
 else if(event==='balance_requested'){title='Your remaining balance is ready';const token=openLink(String(p.link_envelope||''),orderId,String(p.balance_hash||''),key);body=`${p.total_cents!=null?`Final order total: ${money(p.total_cents)}. Verified deposit: ${money(p.deposit_cents)}. `:''}Remaining balance: ${money(p.balance_cents)}. Keep your payment link private. A newer link replaces this one.`;links.push({label:'View balance payment instructions',url:`${base}/balance/${token}`});}
 else if(event==='balance_paid'){title='Your remaining payment is verified';body=`We have verified your remaining payment of ${money(p.balance_cents)}. Please wait for your collection or delivery instructions.`;}
 else if(event==='collection_access'){title='Your private collector authorisation form';body='Use the private form below to authorise, replace or revoke a collector. The link expires after 24 hours and can be used once. Enter their full name as shown on their original photo ID. Contact hello@samasama.sg for another link if needed.';}
 else if(event==='collector_changed'){title='Your collector authorisation has changed';body=p.change==='revoked'?'The third-party collection authorisation for this order has been revoked.':`Authorised collector: ${String(p.collector_name||'See your collection record')}. They must bring the order code and their original photo ID. Staff verify the person and name against the current authorisation.`;body+=' If you did not make this change, contact hello@samasama.sg immediately. No pickup code is required.';}
 else if(event==='ready'){title=p.method==='delivery'?'Your order is ready for delivery':'Your order is ready for collection';body=p.method==='delivery'?'Your order is ready for delivery. Reply to arrange the delivery details.':'Your order is ready for collection. Reply to confirm the collection location and time before travelling. Bring your order code.';}
 else throw Error('INVALID_EMAIL_EVENT');
 if(Number(p.discount_cents)>0&&event!=='deposit_received'){body+=`\nCampaign reward: ${money(p.discount_cents)} (S$10 × ${p.quantity} unit(s)). ${p.total_cents!=null?'The final total and remaining balance already include this discount.':'Reserved toward the final quote; the product must cost at least S$50 per unit before discount. The deposit is unchanged.'}`;if(p.product_subtotal_cents!=null)body+=` Product subtotal before discount: ${money(p.product_subtotal_cents)}. Agreed delivery charge: ${money(p.delivery_cents||0)}.`;}
 if(event==='ready'&&p.method==='collection'&&Number(p.balance_cents)>0)body+=`\nRemaining product balance: ${money(p.balance_cents)}, payable at collection. Our team must verify receipt before releasing the goods.`;
 if((event==='ready'||event==='collection_access')&&p.method!=='delivery'){
  if(p.collection_policy===true)body+=`\n${COLLECTION_POLICY_TEXT}`;
  if(typeof p.collection_url==='string'&&p.collection_url.startsWith(`${base}/collection/`)){
   links.push({label:'Private collector authorisation form',url:p.collection_url});
   body+='\nKeep this single-use owner link private; it expires after 24 hours. Your collector needs only the order code and their original photo ID. No pickup code is required.';
  }
 }
 if(!Number.isInteger(p.quantity)||Number(p.quantity)<1)throw Error('INVALID_QUANTITY');
 const product=String(p.product||'Your selected product');
 return renderOrderEmail({to:String(p.email||''),subject:`${title} · ${code}`,heading:title,preview:title,name:String(p.name||'there'),product,image:productImage(p.image_url,base),
  paragraphs:body.split('\n'),rows:[['Product',product],['Quantity',String(p.quantity)],['Order code',code],['Batch ID',batch]],pricing:confirmationPricing(event,p),links,batchLink:`${base}/group-buys/${batch}`});
}


// Operational settings contain no credentials. Missing setup blocks the affected
// new template before a send marker, never substitutes a customer placeholder.
export function customerEmailSettings(env:Record<string,string|undefined>){
 const payment=paymentInstructions(env);
 return {payee:payment.payee,identifier:payment.uen,qr:payment.qr,
  location:env.COLLECTION_LOCATION,hours:env.COLLECTION_HOURS,bookingInstructions:env.COLLECTION_BOOKING_INSTRUCTIONS,
  bookingUrl:env.COLLECTION_BOOKING_URL};
}
function requiredSetting(value:unknown,code:string){
 if(typeof value!=='string'||!value.trim()||value.length>2000||/\[[^\]]*\]|placeholder|\bTODO\b|TBC|example\.(com|test)/i.test(value))throw Error(code);
 return value.trim();
}
function customerOrderMessage(event:string,p:Record<string,unknown>,orderId:string,origin:string,key:string):MailMessage{
 if(!['order_received','deposit_received','balance_requested','balance_paid','ready'].includes(event))return orderMessage(event,{...p,customer_email_v2:false},orderId,origin,key);
 const base=publicOrigin(origin),code=String(p.order_code||''),batch=String(p.batch_id||'');
 if(!/^SAMA-[A-F0-9]{16}$/.test(code))throw Error('INVALID_ORDER_CODE');
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(batch))throw Error('INVALID_BATCH');
 if(!Number.isSafeInteger(p.quantity)||Number(p.quantity)<1||Number(p.quantity)>10)throw Error('INVALID_QUANTITY');
 const legacyReceipt=event==='order_received'&&p.customer_email_v2!==true;
 const product=legacyReceipt?String(p.product||'Your selected product'):requiredSetting(p.product,'PRODUCT_REQUIRED'),name=String(p.name||'there');
 const settings=(p.email_settings||(legacyReceipt?customerEmailSettings(process.env):{}))as Record<string,unknown>;
 const paragraphs:string[]=[],links:{label:string;url:string}[]=[],rows:[string,string][]=[['Product',product],['Quantity',String(p.quantity)],['Order code',code]];
 const batchUrl=`${base}/group-buys/${batch}`;
 const notes:string[]=[];
 let subject='',preview='';let qr:string|null=null;
 const add=(...values:string[])=>paragraphs.push(...values);
 const publicLink=(label:string,url:string)=>{const parsed=new URL(url,base);if(parsed.origin!==base||parsed.username||parsed.password||parsed.search||parsed.hash||!/^\/(appointments|group-buys\/[a-f0-9-]+)\/?$/.test(parsed.pathname))throw Error('INVALID_PUBLIC_EMAIL_LINK');links.push({label,url:parsed.href});};
 const payment=()=>{const payee=requiredSetting(settings.payee,'PAYMENT_SETUP_REQUIRED'),identifier=requiredSetting(settings.identifier,'PAYMENT_SETUP_REQUIRED');
  if(!/^[A-Za-z0-9]{8,20}$/.test(identifier))throw Error('PAYMENT_SETUP_REQUIRED');
  if(settings.qr){const path=requiredSetting(settings.qr,'PAYMENT_SETUP_REQUIRED');if(!/^\/[a-zA-Z0-9/_ .-]+\.(png|jpg|jpeg|webp)$/.test(path)||path.includes('..')||path.startsWith('//'))throw Error('PAYMENT_SETUP_REQUIRED');qr=new URL(path,base).href;}
  return{payee,identifier};};
 const breakdown=()=>{
  const total=p.total_cents,discount=p.discount_cents,delivery=p.delivery_cents,gross=p.product_subtotal_cents;
  [total,discount,delivery,gross,p.deposit_cents,p.balance_cents].forEach(money);
  if(Number(total)!==Number(gross)-Number(discount)+Number(delivery)||Number(discount)>Number(gross)||Number(total)!==Number(p.deposit_cents)+Number(p.balance_cents))throw Error('PAYMENT_BREAKDOWN_MISMATCH');
  rows.push(['Final product total before discount',money(gross)],['Discount deducted',`−${money(discount)}`],['Agreed delivery charge',money(delivery)],['Confirmed order total',money(total)],['Deposit credited',`−${money(p.deposit_cents)}`]);
 };
 if(event==='order_received'){
  subject='Order received — pending payment verification';preview='Already paid? We’ll email you when your deposit is verified.';
  rows.unshift(['Deposit to pay',money(p.deposit_cents)]);
  add(`We’ve received your order for ${product}. The next step is deposit verification.`,
   'Already transferred? You’re all set for now. We’ll match your payment to your order and email you as soon as we’ve verified your deposit and confirmed your place.');
  if(legacyReceipt&&(!settings.payee||!settings.identifier)){
   add('Still need to pay? Reply to this email for deposit instructions before you transfer.');
  }else{
   const pay=payment();
   add(`Still need to pay? Use PayNow to transfer ${money(p.deposit_cents)}. Enter your order code exactly as shown in the Bill Reference Number field so we can match your payment.`);
   rows.push(['PayNow recipient',pay.payee],['PayNow UEN',pay.identifier]);
   rows[rows.findIndex(([label])=>label==='Order code')]=['Order code / Bill Reference Number',paynowReference(code)];
   if(qr)links.push({label:'Open PayNow QR code',url:qr});
  }
  notes.push('Your deposit goes towards your order total. Any campaign discount reduces the balance you pay later.',ORDER_CAPACITY_REFUND_NOTICE);
  if(p.method==='delivery')notes.push('We’ll confirm your delivery arrangements and any additional charges with you.');
 }else if(event==='deposit_received'){
  subject=`You’re in—your deposit for ${product} is verified`;preview='Your participation now counts towards the batch.';
  rows.push(['Deposit verified',money(p.deposit_cents)]);
  add('We’ve verified your deposit. Thanks for being part of this batch.','Your place in the batch is secured, subject to the batch proceeding. Your verified participation now counts towards its progress.',
   'We’ll keep you updated on the batch and the estimated fulfilment timeline.',
   'This email confirms your deposit; it doesn’t mean procurement or shipping has started.','Any applicable discount reduces your final balance. Your deposit stays unchanged and will be credited towards your final total.',
   'Only verified units count towards batch pricing.');
  publicLink('View batch progress',batchUrl);
  if(p.can_share===true){add(`Buying together could bring the price down. Know someone who’d like ${product}? Share the public batch page. More verified orders could unlock a lower final price for everyone in the batch.`);publicLink('Share this batch',batchUrl);}
 }else if(event==='balance_requested'){
  if(p.method!=='delivery')throw Error('DELIVERY_ONLY_EMAIL');payment();breakdown();
  subject=`Your remaining balance for ${product}`;preview='Your final payment breakdown and secure payment link.';
  rows.push(['Remaining balance',money(p.balance_cents)],['Bill reference',paynowReference(code,true)]);
  const token=openLink(String(p.link_envelope||''),orderId,String(p.balance_hash||''),key);
  links.push({label:'View payment details and pay',url:`${base}/balance/${token}`});
  add(`Your remaining balance for ${product} is ready to pay. Here’s the breakdown, including your discount, verified deposit and agreed delivery charge.`,
   'Your deposit is already included in this calculation. Only pay the remaining balance shown above.',
   'Once we’ve verified your payment, we’ll confirm receipt and the next step for arranging delivery. Delivery arrangements remain subject to confirmation; this isn’t a dispatch notice.',
   'Keep this payment link private—it provides access to your order’s payment details. If the breakdown differs from what you agreed to, contact hello@samasama.sg before paying.');
 }else if(event==='balance_paid'){
  if(p.method!=='delivery')throw Error('DELIVERY_ONLY_EMAIL');breakdown();
  const received=p.received_cents;money(received);if(Number(received)!==Number(p.balance_cents))throw Error('PAYMENT_RECEIPT_MISMATCH');
  subject=`Payment received—thank you, ${name}`;preview='Your balance is verified. Here’s what happens next for delivery.';
  rows.push(['Balance payment verified',money(received)],['Remaining balance',money(0)]);
  add(`We’ve received and verified your remaining payment of ${money(received)}.`,
   'Next, we’ll confirm your delivery arrangements. You’ll receive the agreed date or delivery window, address and recipient instructions once those details are confirmed.',
   'This email confirms payment received. Your order has not necessarily been dispatched.');
 }else if(p.method==='collection'){
  if(p.collection_policy===true)throw Error('FEE_NOTICE_REVIEW_REQUIRED');
  const location=requiredSetting(settings.location,'COLLECTION_SETUP_REQUIRED'),hours=requiredSetting(settings.hours,'COLLECTION_SETUP_REQUIRED');
  subject=`Ready to bring home: your ${product}`;preview='Your collection details, balance and what to bring.';
  rows.push(['Balance payable at collection',money(p.outstanding_cents)]);
  add(`Your ${product} is ready for collection. Here’s everything you need to plan your visit.`,`Location: ${location}. Collection hours: ${hours}.`);
  if(settings.bookingInstructions)add(requiredSetting(settings.bookingInstructions,'COLLECTION_SETUP_REQUIRED'));
  if(settings.bookingUrl)publicLink('Book my collection',requiredSetting(settings.bookingUrl,'COLLECTION_SETUP_REQUIRED'));
  add(`Bring your order code (${code}), your original photo ID and a way to pay any remaining balance.`,
   'Any outstanding balance is payable at collection and must be verified before we hand over your order. If you’ve already paid in full, you won’t be asked to pay again.');
  if(typeof p.collection_url==='string'){
   const url=new URL(p.collection_url);if(url.origin!==base||!/^\/collection\/[A-Za-z0-9._-]+$/.test(url.pathname)||url.search||url.hash||url.username||url.password)throw Error('INVALID_COLLECTION_LINK');
   links.push({label:'Authorise a collector',url:url.href});
   add('Someone collecting for you? Authorise them before their visit using your private form. Your authorised collector needs the order code and their own original photo ID.',
    'Keep the authorisation link private. It is for you to manage who can collect your order, expires after 24 hours and can be used once.');
  }else add('If someone will collect for you, contact hello@samasama.sg to arrange authorisation before their visit.');
 }else{
  // Existing delivery-readiness event remains separate from dispatch confirmation.
  subject='Your order is ready for delivery arrangements';preview='We’ll confirm the delivery details with you.';
  add(`Your ${product} is ready for delivery arrangements. Reply to confirm the details. Delivery is subject to confirmation and any separately agreed charges. This is not a dispatch notice.`);
 }
 const image=productImage(p.image_url,base);
 if(!image&&!legacyReceipt)throw Error('PRODUCT_IMAGE_REQUIRED');
 if(legacyReceipt)rows.push(['Batch ID',batch]);
 return renderOrderEmail({to:String(p.email||''),subject,heading:event==='order_received'?'We’ve received your order.':subject,preview,name,product,image,
  paragraphs,rows,pricing:confirmationPricing(event,p),notes,links,batchLink:legacyReceipt?batchUrl:undefined});
}
