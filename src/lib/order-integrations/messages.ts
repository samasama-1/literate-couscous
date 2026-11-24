import {publicOrigin} from './policy';
import {productImage,COLLECTION_POLICY_TEXT} from '../collections/policy';
import {openLink} from './links';
import {ORDER_AVAILABILITY_NOTICE,ORDER_CAPACITY_REFUND_NOTICE} from '../orders/availability';
import type {MailMessage} from '../mail/zoho-transport';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function money(v:unknown) {if(!Number.isSafeInteger(v)||Number(v)<0)throw Error('INVALID_AMOUNT');return `S$${(Number(v)/100).toFixed(2)}`;}
export function orderMessage(event:string,p:Record<string,unknown>,orderId:string,origin:string,key:string):MailMessage {
 if(p.customer_email_v2===true)return customerOrderMessage(event,p,orderId,origin,key);
 const code=String(p.order_code||'');if(!/^SAMA-[A-F0-9]{16}$/.test(code))throw Error('INVALID_ORDER_CODE');
 const batch=String(p.batch_id||'');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(batch))throw Error('INVALID_BATCH');
 const base=publicOrigin(origin);let title:string,body:string;
 if(event==='order_received'){title='We received your order';body=`Your order has been recorded. Payment has not yet been verified. ${ORDER_AVAILABILITY_NOTICE} Deposit due: ${money(p.deposit_cents)}. Follow the payment instructions on your order page; contact us if you need help. ${ORDER_CAPACITY_REFUND_NOTICE}`;}
 else if(event==='deposit_received'){title='Your deposit is verified';body=`We have verified your deposit of ${money(p.deposit_cents)}. We will contact you when the next step is ready.`;}
 else if(event==='balance_requested'){title='Your remaining balance is ready';const token=openLink(String(p.link_envelope||''),orderId,String(p.balance_hash||''),key);body=`${p.total_cents!=null?`Final order total: ${money(p.total_cents)}. Verified deposit: ${money(p.deposit_cents)}. `:''}Remaining balance: ${money(p.balance_cents)}. View your private payment instructions: ${base}/balance/${token}\nKeep this link private. A newer payment link replaces this one.`;}
 else if(event==='balance_paid'){title='Your remaining payment is verified';body=`We have verified your remaining payment of ${money(p.balance_cents)}. Please wait for your collection or delivery instructions.`;}
 else if(event==='collection_access'){title='Your private collector authorisation form';body='Use the private form below to authorise, replace or revoke a collector. The link expires after 24 hours and can be used once. Enter their full name as shown on their original photo ID. Contact hello@samasama.sg for another link if needed.';}
 else if(event==='collector_changed'){title='Your collector authorisation has changed';body=p.change==='revoked'?'The third-party collection authorisation for this order has been revoked.':`Authorised collector: ${String(p.collector_name||'See your collection record')}. They must bring the order code and their original photo ID. Staff verify the person and name against the current authorisation.`;body+=' If you did not make this change, contact hello@samasama.sg immediately. No pickup code is required.';}
 else if(event==='ready'){title=p.method==='delivery'?'Your order is ready for delivery':'Your order is ready for collection';body=p.method==='delivery'?'Your order is ready for delivery. Reply to arrange the delivery details.':'Your order is ready for collection. Reply to confirm the collection location and time before travelling. Bring your order code.';}
 else throw Error('INVALID_EMAIL_EVENT');
 if(Number(p.discount_cents)>0){body+=`\nCampaign reward: ${money(p.discount_cents)} (S$10 × ${p.quantity} unit(s)). ${p.total_cents!=null?'The final total and remaining balance already include this discount.':'Reserved toward the final quote; the product must cost at least S$50 per unit before discount. The deposit is unchanged.'}`;if(p.product_subtotal_cents!=null)body+=` Product subtotal before discount: ${money(p.product_subtotal_cents)}. Agreed delivery charge: ${money(p.delivery_cents||0)}.`;}
 if(event==='ready'&&p.method==='collection'&&Number(p.balance_cents)>0)body+=`\nRemaining product balance: ${money(p.balance_cents)}, payable at collection. Our team must verify receipt before releasing the goods.`;
 if((event==='ready'||event==='collection_access')&&p.method!=='delivery'){
  if(p.collection_policy===true)body+=`\n${COLLECTION_POLICY_TEXT}`;
  if(typeof p.collection_url==='string'&&p.collection_url.startsWith(`${base}/collection/`))body+=`\nPrivate collector authorisation form: ${p.collection_url}\nKeep this single-use owner link private; it expires after 24 hours. Your collector needs only the order code and their original photo ID. No pickup code is required.`;
 }
 if(!Number.isInteger(p.quantity)||Number(p.quantity)<1)throw Error('INVALID_QUANTITY');
 const lines=[`Hi ${String(p.name||'there')},`,'',body,'',`Order code: ${code}`,`Product: ${String(p.product||'Your selected product')}`,`Quantity: ${p.quantity}`,`Batch ID: ${batch}`,`Product and batch details: ${base}/group-buys/${batch}`,'','Questions? Reply to this email or contact hello@samasama.sg.','— SamaSama'];
 const image=productImage(p.image_url,base);
 const imageHtml=image?`<p><img src="${escape(image)}" alt="${escape(String(p.product||'Your product'))}" width="320" style="max-width:100%;height:auto"/></p>`:'';
 return {to:String(p.email||''),subject:`${title} · ${code}`,text:lines.join('\n'),html:imageHtml+lines.map(l=>`<p>${escape(l)}</p>`).join('')+'<p><a href="mailto:hello@samasama.sg">Contact SamaSama support</a></p>'};
}


// Operational settings contain no credentials. Missing setup blocks the affected
// new template before a send marker, never substitutes a customer placeholder.
export function customerEmailSettings(env:Record<string,string|undefined>){
 return {payee:env.PAYNOW_PAYEE_NAME,identifier:env.PAYNOW_UEN,qr:env.PAYNOW_QR_IMAGE,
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
 const product=requiredSetting(p.product,'PRODUCT_REQUIRED'),name=String(p.name||'there');
 const settings=(p.email_settings||{})as Record<string,unknown>;
 const paragraphs:string[]=[],links:{label:string;url:string}[]=[],rows:[string,string][]=[['Product',product],['Quantity',String(p.quantity)],['Batch',`${product} · ${batch}`],['Order code',code]];
 const batchUrl=`${base}/group-buys/${batch}`;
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
  rows.push(['Final product total before discount',money(gross)],['Discount deducted',`−${money(discount)}`],['Agreed delivery charge',money(delivery)],['Deposit credited',`−${money(p.deposit_cents)}`]);
 };
 if(event==='order_received'){
  const pay=payment();subject='Your SamaSama order is received—deposit details inside';preview='Place your deposit so we can verify your participation.';
  rows.push(['Deposit to pay',money(p.deposit_cents)]);
  add(`Thanks for joining this batch. We’ve received your order for ${product}.`,`Next, place your deposit via PayNow. Payee: ${pay.payee}. PayNow identifier: ${pay.identifier}. Payment reference: ${code}. Check that the payee name matches before completing your transfer.`,
   'Your payment and allocation aren’t confirmed yet. Once we’ve checked that the funds have reached our account, we’ll send a separate deposit confirmation. Only verified deposits count towards batch progress.',ORDER_AVAILABILITY_NOTICE,ORDER_CAPACITY_REFUND_NOTICE,
   'Your deposit forms part of your final payment—it isn’t an extra charge. Any applicable discount reduces your final balance; your deposit stays unchanged.',
   'Already transferred? Please wait for verification before paying again.');
  if(p.method==='delivery')add('Delivery is subject to confirmation and additional agreed charges.');
 }else if(event==='deposit_received'){
  subject=`You’re in—your deposit for ${product} is verified`;preview='Your participation now counts towards the batch.';
  rows.push(['Deposit verified',money(p.deposit_cents)]);
  add('We’ve verified your deposit. Thanks for being part of this batch.','Your place in the batch is secured, subject to the batch proceeding. Your verified participation now counts towards its progress.',
   'We’ll confirm whether the batch is proceeding and share the approved final price, your remaining balance and the estimated fulfilment timeline.',
   'This email confirms your deposit; it doesn’t mean procurement or shipping has started.','Any applicable discount reduces your final balance. Your deposit stays unchanged and will be credited towards your final total.',
   'Your batch’s pricing: the final product price depends on verified participation and the applicable pricing tiers.');
  publicLink('View batch progress',batchUrl);
  if(p.can_share===true){add(`Buying together could bring the price down. Know someone who’d like ${product}? Share the public batch page. More verified orders could unlock a lower final price for everyone in the batch.`);publicLink('Share this batch',batchUrl);}
 }else if(event==='balance_requested'){
  if(p.method!=='delivery')throw Error('DELIVERY_ONLY_EMAIL');payment();breakdown();
  subject=`Your remaining balance for ${product}`;preview='Your final payment breakdown and secure payment link.';
  rows.push(['Remaining balance',money(p.balance_cents)]);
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
 if(!image)throw Error('PRODUCT_IMAGE_REQUIRED');
 const support=`Questions? Reply to this email or contact hello@samasama.sg with ${code}.`;
 const text=[`Hi ${name},`,'',...rows.map(([k,v])=>`${k}: ${v}`),'',...paragraphs,'',...links.map(l=>`${l.label}: ${l.url}`),support,'Thank you,','The SamaSama team'].join('\n\n');
 const para=(value:string)=>`<p style="margin:0 0 18px;line-height:1.65">${escape(value)}</p>`;
 const html=`<div style="background:#FAF8F5;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#2E3326"><div style="display:none;max-height:0;overflow:hidden">${escape(preview)}</div><table role="presentation" width="600" style="width:100%;max-width:600px;margin:auto;background:#fff;border:1px solid #E2DCD0;border-radius:12px" cellpadding="24"><tr><td><p style="font-size:27px;font-weight:bold;color:#4A533C">SamaSama</p><h1 style="font-size:25px;line-height:1.3">${escape(subject)}</h1>${para(`Hi ${name},`)}<img src="${escape(image)}" alt="${escape(product)}" width="320" style="max-width:100%;height:auto"/><table width="100%" cellpadding="9" style="margin:20px 0;border-collapse:collapse">${rows.map(([k,v])=>`<tr><th scope="row" align="left" style="border-bottom:1px solid #E2DCD0;font-weight:normal">${escape(k)}</th><td style="border-bottom:1px solid #E2DCD0">${escape(v)}</td></tr>`).join('')}</table>${paragraphs.map(para).join('')}${qr?`<p><img src="${escape(qr)}" alt="PayNow payment QR" width="220" style="max-width:100%;height:auto"/></p>`:''}${links.map(l=>`<p><a href="${escape(l.url)}" style="display:inline-block;background:#4A533C;color:white;padding:13px 18px;border-radius:6px;text-decoration:none">${escape(l.label)}</a></p>`).join('')}${para(support)}${para('Thank you,')}<strong>The SamaSama team</strong></td></tr></table></div>`;
 return{to:String(p.email||''),subject,text,html};
}
