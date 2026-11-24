'use server';
import 'server-only';
import {verifyAdminAccess} from '@/lib/adminAuth';
import {orderDb} from '@/lib/orders/db';
import {revalidatePath} from 'next/cache';
export async function acknowledgeOperationsAlert(form:FormData){
 const admin=await verifyAdminAccess();
 const code=String(form.get('code')||'');
 if(process.env.OPERATIONS_ALERTS_INSTALLED!=='true'||! /^[a-z_]{1,50}$/.test(code))throw Error('Unable to acknowledge incident.');
 const {error}=await orderDb().rpc('acknowledge_operations_alert',{p_code:code,p_actor:admin.email});
 if(error)throw Error('Unable to acknowledge incident.');
 revalidatePath('/admin/operations');
}
