'use server';

import { INTERNAL_TEST_BATCH_ID } from "@/lib/batches/public-content";
import 'server-only';
import {orderTierEstimates,tierPriceFields} from '@/lib/batches/pricing';
import {discountCodeHash} from '@/lib/discounts/codes';
import {observeOperation} from '@/lib/operations/telemetry';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import crypto from 'crypto';
import {COLLECTION_POLICY_VERSION} from '@/lib/collections/policy';
import {orderDb} from '@/lib/orders/db';
import { addressInput } from '@/lib/orders/validation';
import { limitRequest } from '@/lib/campaigns/security';

export async function joinGroupBuy(formData: {
  discountCode?: string;
  policyAccepted?: boolean;
  collectionPolicyVersion?: string;
  batchId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  quantity: number;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  fulfilmentMethod: string;
}) {
 return observeOperation('registration',async()=>{
  if (!formData || typeof formData.customerName!=='string' || typeof formData.customerPhone!=='string' || typeof formData.customerEmail!=='string') return {error: 'Invalid order details.'};
  const v2=process.env.FULFILMENT_V2_ENABLED==='true';
  if(v2&&(formData.policyAccepted!==true||formData.collectionPolicyVersion!==COLLECTION_POLICY_VERSION))return {error:'Please read and accept the collection and delivery policy.'};
  let address;
  try { address=addressInput(formData); await limitRequest('order-registration',15); } catch(e) { return {error:e instanceof Error ? e.message : 'Please try again later.'}; }
  // 1. Validate and normalize inputs
  const name = formData.customerName.trim();
  const phone = formData.customerPhone.trim().toLowerCase();
  const email = formData.customerEmail?.trim().toLowerCase() || null;
  const quantity = Number(formData.quantity);
  const batchId = formData.batchId;

  if (!name || !phone || !email || !batchId || !Number.isInteger(quantity) || quantity < 1 || quantity > 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[a-f0-9-]{36}$/i.test(batchId) || name.length>150 || phone.length>30 || email.length>254) {
    return { error: 'Invalid order details provided. All fields are required.' };
  }

  // Validate phone: strip non-digits and check minimum length
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 8) {
    return { error: 'Phone number must be at least 8 digits.' };
  }

  const {data:batch,error:batchError}=await supabaseAdmin.from('batches').select(`product_id,deposit_amount,status,closes_at,${tierPriceFields}`).eq('id',batchId).neq('id',INTERNAL_TEST_BATCH_ID).single();
  if(batchError || !batch || batch.status!=='OPEN' || Date.parse(batch.closes_at)<=Date.now()) return {error:'This batch is no longer accepting orders.'};
  const depositCents=Math.round(Number(batch.deposit_amount)*100)*quantity;
  if(!Number.isSafeInteger(depositCents) || depositCents<0) return {error:'Batch pricing is unavailable.'};
  const orderCode = `SAMA-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const discounts=process.env.CAMPAIGN_DISCOUNTS_INSTALLED==='true';
  if(discounts&&process.env.MANUAL_BALANCE_INSTALLED!=='true')return {error:'Discount checkout is not fully configured. Contact support.'};
  let discountHash:string|null=null;
  try{if(formData.discountCode?.trim()){if(!discounts)return {error:'Discount checkout is not enabled.'};discountHash=discountCodeHash(formData.discountCode);await limitRequest('discount-redemption',8,600,email||undefined);}}catch{return {error:'Check the discount code, or wait a few minutes before trying again.'};}
  const {data:registered,error:insertError}=await orderDb().rpc(discounts?'register_batch_order_discount':v2?'register_batch_order_v2':'register_batch_order',{...(discounts?{p_hash:discountHash}:{}),p:{
    order_code:orderCode,batch_id:batchId,customer_name:name,customer_phone:phone,customer_email:email,quantity,...address,...(v2?{policy_accepted:true,collection_policy_version:COLLECTION_POLICY_VERSION}:{})
  }});
  if(insertError || !registered){
    if(insertError?.message.includes('BATCH_PRICING_UNCONFIGURED'))return {error:'This batch is being prepared and is not accepting orders yet. Please contact hello@samasama.sg before making payment.'};
    if(insertError?.message.includes('BATCH_CAPACITY_EXCEEDED'))return {error:'There are not enough units available for this quantity. No new order was saved. Please contact hello@samasama.sg before making payment.'};
    if(insertError?.message.includes('DISCOUNT_MINIMUM'))return {error:'Campaign codes apply only to products priced at S$50 or more per unit before discount.'};
    if(insertError?.message.includes('DISCOUNT_'))return {error:'This code is unavailable for this order. Check its expiry and use the email address you registered with, or contact support.'};
    if(insertError?.message.includes('ORDER_EXISTS') || insertError?.code==='23505') return {error:'An order already exists for these details. Use your saved order code or contact support.'};
    if(insertError?.message.includes('BATCH_CLOSED')) return {error:'This batch is no longer accepting orders.'};
    console.error('Order registration failed:',insertError?.code);
    return {error:'Failed to create your order. Please try again.'};
  }

  // Pending requests do not reserve units or expire automatically. Capacity is claimed
  // atomically only when an admin verifies the deposit; late payments need reconciliation.

  // Keep unverified customer identity in the order record only.
  // CRM contact updates require the future email-ownership verification flow.

  return { 
    success: true, 
    orderCode: orderCode,
    quantity,
    tierEstimates: orderTierEstimates(batch,quantity,Number(registered.discount_cents||0),Number(registered.deposit_due_cents)),
    discountCents: Number(registered.discount_cents||0),
    depositCents: Number(registered.deposit_due_cents)
  };
 });
}
