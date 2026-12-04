'use client';
import {useState} from 'react';
import PaymentInstructions from '@/components/PaymentInstructions';
import {demoProducts} from '@/lib/campaigns/demo';
import {APPROVED_PAYMENT,SUPPORT_WHATSAPP,SUPPORT_WHATSAPP_URL,standardDeliveryCents,paynowReference} from '@/lib/site-settings';
import PublicPageIntro from '@/components/PublicPageIntro';
const products=['Everyday Air','Studio-Air','Single Stack Steamer/Airfryer','Double Stack Steamer/Airfryer'];
export default function OperationsSetupPreview(){
 const [product,setProduct]=useState(products[0]),[quantity,setQuantity]=useState(1),[method,setMethod]=useState('delivery');
 const amount=method==='delivery'?standardDeliveryCents(product,quantity):0;
 const exampleDeposit=Math.round((demoProducts.find(p=>p.public_name===product)?.estimated_price_cents||0)/2)*quantity;
 const money=(n:number)=>`S$${(n/100).toFixed(2)}`;
 return <><PublicPageIntro eyebrow="Setup review · No payment required" title="The details, before we open."><p>Delivery fees, payment instructions and a direct line to SamaSama.</p></PublicPageIntro>
 <div className="container-site section" style={{maxWidth:900}}>
 <p className="campaign-note" role="status" style={{padding:16,border:'1px solid var(--color-border)',borderRadius:12,marginBottom:24}}>Preview only. The order code below is an example. Do not make a payment from this preview.</p>
 <section className="card" style={{padding:'clamp(20px,4vw,40px)',marginBottom:24}}>
 <span className="public-eyebrow">01 · Delivery</span><h2 style={{marginBottom:20}}>A clear fee for each unit.</h2>
 <p style={{marginBottom:24}}>Hairdryers: <strong>S$15.00 per unit</strong> · Air fryers: <strong>S$20.00 per unit</strong>. Self-collection has no delivery fee.</p>
 <div style={{display:'grid',gap:16}}><label>Product<select value={product} onChange={e=>setProduct(e.target.value)} style={{display:'block',padding:12,width:'100%'}}>{products.map(p=><option key={p}>{p}</option>)}</select></label>
 <label>Quantity<select value={quantity} onChange={e=>setQuantity(Number(e.target.value))} style={{display:'block',padding:12,width:'100%'}}>{Array.from({length:10},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
 <label>Fulfilment<select value={method} onChange={e=>setMethod(e.target.value)} style={{display:'block',padding:12,width:'100%'}}><option value="delivery">Delivery — subject to confirmation</option><option value="collection">Self-collection</option></select></label></div>
 <div className="public-support-card" style={{marginTop:24,textAlign:'left'}}><strong style={{fontSize:24}}>Delivery: {money(amount||0)}</strong><p>{quantity} unit(s). Delivery is separate from the deposit and included in the final balance after confirmation. This calculator does not create a quote or order.</p></div>
 </section>
 <section className="card" style={{padding:'clamp(20px,4vw,40px)',marginBottom:24}}><span className="public-eyebrow">02 · PayNow</span><h2 style={{marginBottom:16}}>PayNow payment instructions.</h2><p style={{marginBottom:24}}>Enter the exact amount shown on your actual order. Payment is confirmed only after our team checks the credited funds.</p>
 <p>Example deposit for {quantity} × {product}, using the preview’s first-tier price and 50% deposit. No order has been created.</p>
 <PaymentInstructions payment={{...APPROVED_PAYMENT,configured:true}} amountCents={exampleDeposit} reference={paynowReference('SAMA-0123456789ABCDEF')} />
 <dl style={{marginTop:24}}><div><dt>Example balance reference · 25 characters</dt><dd style={{fontWeight:600,overflowWrap:'anywhere'}}>{paynowReference('SAMA-0123456789ABCDEF',true)}</dd></div></dl>
 <p style={{marginTop:24}}>Use the reference displayed on your actual payment page. The QR does not prefill an amount or reference.</p></section>
 <section className="public-support-card"><span className="public-eyebrow">03 · Here to help</span><h2>A question about your order?</h2><p>Send us your order code so we can find the right record. Keep private payment and authorisation links to yourself.</p><a className="btn btn-primary" href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp {SUPPORT_WHATSAPP}</a><p style={{marginTop:16}}>Or email <a href="mailto:hello@samasama.sg">hello@samasama.sg</a></p></section>
 </div></>;
}
