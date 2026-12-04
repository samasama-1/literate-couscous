import {deliveryRateCents} from '@/lib/site-settings';

export default function DeliveryRates() {
  const money=(n:number|null)=>`S$${((n||0)/100).toFixed(2)}`;
  return <aside aria-label="Standard delivery fees" style={{padding:24,marginBottom:32,background:'var(--color-surface)',border:'1px solid var(--color-border)',borderRadius:12}}>
    <h2 style={{marginTop:0}}>Standard delivery fees</h2>
    <p>Hairdryers: <strong>{money(deliveryRateCents('Everyday Air'))} per unit</strong>. Air fryers: <strong>{money(deliveryRateCents('Single Stack Steamer/Airfryer'))} per unit</strong>. The charge is multiplied by the number of units in your order.</p>
    <p>Delivery remains subject to availability and confirmation. We confirm the final delivery charge before requesting your remaining balance. Delivery is separate from the deposit. Self-collection has no delivery fee.</p>
  </aside>;
}
