import Image from 'next/image';
import styles from './payment-instructions.module.css';

type Payment = {uen?: string; payee?: string; qr?: string; configured: boolean};
export default function PaymentInstructions({payment, amountCents, reference}: {payment: Payment; amountCents: number; reference: string}) {
  if (!payment.configured || !payment.uen?.trim() || !payment.payee?.trim()) return <p>Payment instructions are being prepared. Please wait before transferring.</p>;
  if (!Number.isSafeInteger(amountCents) || amountCents < 0 || !/^SAMA-[A-F0-9]{16}(?:-BAL)?$/.test(reference) || reference.length > 25) throw Error('INVALID_PAYMENT_INSTRUCTIONS');
  if (amountCents === 0) return <p>No payment is due from these instructions.</p>;
  return <section className={styles.panel} aria-label="PayNow payment instructions">
    <span className={styles.eyebrow}>PayNow · Check before transferring</span>
    <h3>Check the recipient. Add your reference.</h3>
    <p className={styles.amount}>Amount to pay <strong>S${(amountCents / 100).toFixed(2)}</strong></p>
    {payment.qr && <Image unoptimized src={payment.qr} width={300} height={300} alt="PayNow payment QR" className={styles.qr} />}
    <dl className={styles.details}>
      <div><dt>Payee name</dt><dd>{payment.payee}</dd></div>
      <div><dt>PayNow UEN</dt><dd>{payment.uen}</dd></div>
      <div><dt>Bill reference · {reference.length} / 25 characters</dt><dd className={styles.reference}>{reference}</dd></div>
    </dl>
    <p>Enter the exact amount and bill reference shown above in your bank app. Confirm the payee name before completing the transfer.</p>
    <p className={styles.notice}>A scan or screenshot is not payment confirmation. Our team verifies the credited funds before confirming payment or releasing an order.</p>
  </section>;
}
