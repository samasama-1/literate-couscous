import {emailButton,emailFrame,escapeHtml} from '../mail/layout';
type Offer={code:string;expiresAt:string};

// Customer-approved one-step acknowledgement. No owner-review token or second opt-in.
export function campaignAcknowledgement(input:{name:string;price:string;coupon?:Offer;origin:string;unsubscribeUrl:string}){
 const {name,price,coupon,origin,unsubscribeUrl}=input;
 const expiry=coupon?new Date(coupon.expiresAt).toLocaleString('en-SG',{timeZone:'Asia/Singapore'}):null;
 const preview='Thanks for helping shape what SamaSama brings in next.';
 const blocks:{text:string;strong?:boolean;href?:string}[]=[
  {text:'Hi,'},
  {text:'Thanks for helping us choose what to bring in next.',strong:true},
  {text:`You’ve registered your interest in ${name}, with an estimated launch price of ${price}.`},
  {text:'Your input helps guide our sourcing decisions. Before we open a batch, we review suppliers, check product claims and samples, and work through the fulfilment details.'},
  {text:'There’s nothing to pay, and you haven’t placed an order.',strong:true},
  {text:'When orders open, we’ll share the confirmed product details, batch pricing and estimated fulfilment timeline.'},
 ];
 if(coupon)blocks.push(
  {text:'A thank-you for being here early',strong:true},
  {text:'Your personal first-order code:'},
  {text:coupon.code,strong:true},
  {text:'Get S$10 off each eligible unit in your first order, for up to 10 units. Use it on any eligible SamaSama product.'},
  {text:`Use the same email address you registered with. Valid until ${expiry}, Singapore time.`},
  {text:'Your deposit stays unchanged; the discount reduces your final balance.'},
  // Keep the agreed eligibility clear without changing the approved reward policy.
  {text:'Eligible products must cost at least S$50 per unit before discount.'},
  {text:'Terms and conditions apply',href:`${origin}/campaign-offer-terms`},
 );
 blocks.push(
  {text:'See how SamaSama works',href:`${origin}/how-it-works`},
  {text:`Questions about ${name} or the process?`},
  {text:'Reply to this email—we’re happy to help.'},
  {text:'Thanks for being part of the journey,\nThe SamaSama team'},
  {text:'You can unsubscribe from email marketing anytime. Unsubscribing does not invalidate an already-issued code or extend its original expiry. Existing unsubscribe preferences are preserved.'},
  {text:'Manage marketing preferences',href:unsubscribeUrl},
 );
 return {
  subject:coupon?'Your pick is in—here’s your S$10 thank-you':'Your pick is in—thanks for helping shape SamaSama',
  text:blocks.map(b=>b.href?`${b.text}: ${b.href}`:b.text).join('\n\n'),
  html:renderCampaignEmail(blocks,preview,origin,coupon),
 };
}

type Block={text:string;strong?:boolean;href?:string};
function renderCampaignEmail(blocks:Block[],preview:string,origin:string,coupon?:Offer){
 const paragraph=(b:Block)=>`<p style="margin:0 0 20px;font-size:16px;line-height:1.7;color:#2E3326">${b.href?`<a href="${escapeHtml(b.href)}" style="color:#4A533C;text-decoration:underline">${escapeHtml(b.text)}</a>`:b.strong?`<strong>${escapeHtml(b.text)}</strong>`:escapeHtml(b.text).replace(/\n/g,'<br>')}</p>`;
 const intro=blocks.slice(0,6).map(paragraph).join('');
 const reward=coupon?blocks.slice(6,14):[];
 const rest=blocks.slice(coupon?14:6);
 const footer=rest.slice(1).map(paragraph).join('');
 const code=coupon?escapeHtml(coupon.code).replace(/(.{8})/g,'$1<wbr>'):'';
 const couponHtml=coupon?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 28px;border:1px solid #C0CBB1;border-radius:12px;background:#F5F2EB"><tr><td style="padding:24px"><p style="margin:0 0 8px;font-size:12px;letter-spacing:1.5px;color:#616954;text-transform:uppercase">A thank-you for being here early</p><h2 style="margin:0 0 16px;font-size:28px;line-height:1.25;color:#4A533C">S$10 off each eligible unit</h2><p style="margin:0 0 10px;font-size:14px;color:#616954">Your personal first-order code</p><p style="margin:0 0 20px;padding:14px 12px;background:#FFFFFF;border:1px dashed #A0AA91;border-radius:6px;font-family:monospace;font-size:18px;font-weight:bold;line-height:1.6;letter-spacing:1px;color:#2E3326;overflow-wrap:anywhere;word-break:break-all">${code}</p>${reward.slice(3).map(paragraph).join('')}</td></tr></table>`:'';
 const hero=`<tr><td><img src="${escapeHtml(origin)}/email/campaign-thank-you.jpg" width="600" height="200" alt="" role="presentation" style="display:block;width:100%;max-width:600px;height:auto;background:#F5F2EB;border:0"></td></tr>`;
 return emailFrame('Your pick is in.',preview,intro+couponHtml+emailButton('See how SamaSama works',`${origin}/how-it-works`)+footer,hero);
}
