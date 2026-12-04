// Owner-approved public operational details. No credentials belong in this file.
export const SUPPORT_WHATSAPP = '+65 9695 1883';
export const SUPPORT_WHATSAPP_URL = 'https://wa.me/6596951883';
export const APPROVED_PAYMENT = {uen: '201605951MSMS', payee: 'ONG & T. T. Trading PTE LTD', qr: '/payments/paynow.png'} as const;

export function paymentInstructions(env: Record<string, string | undefined>) {
  return {
    uen: env.PAYNOW_UEN?.trim() ?? APPROVED_PAYMENT.uen,
    payee: env.PAYNOW_PAYEE_NAME?.trim() ?? APPROVED_PAYMENT.payee,
    qr: env.PAYNOW_QR_IMAGE?.trim() ?? APPROVED_PAYMENT.qr,
  };
}
export function paynowReference(code: string, balance = false) {
  if (!/^SAMA-[A-F0-9]{16}$/.test(code)) throw Error('INVALID_PAYMENT_REFERENCE');
  const reference = code + (balance ? '-BAL' : '');
  if (reference.length > 25) throw Error('PAYMENT_REFERENCE_TOO_LONG');
  return reference;
}
// Explicit approved product names: unknown products require a manual quote.
export function deliveryRateCents(productName: string): number | null {
  const name = productName.trim().toLowerCase().replace(/[–—-]/g, ' ').replace(/\s+/g, ' ');
  if (['studio air', 'everyday air'].includes(name)) return 1500;
  if (['single stack steamer/airfryer', 'double stack steamer/airfryer'].includes(name)) return 2000;
  return null;
}
export function standardDeliveryCents(productName: string, quantity: number): number | null {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10) throw Error('INVALID_QUANTITY');
  const rate = deliveryRateCents(productName);
  return rate === null ? null : rate * quantity;
}
