# Customer-supplied order email drafts — 17 November 2026

Status: supplied copy retained verbatim; five core templates subsequently implemented locally behind a default-off flag, with the approved neutral progress / consent-gated sharing split. See [rollout](order-customer-emails-rollout-2026-11-17.md). Not activated in the live renderer; no sending, jobs, SQL, settings or deployment changes. Payment and collection operational placeholders must never reach customers.

## Review and implementation gates

- Draft 1: retain the approved capacity assurance alongside the unverified-payment wording: “If capacity is unavailable after you pay, our team will reach out to let you know, and your deposit will be refunded via your original payment method.” Refund execution remains an admin responsibility, not automatic.
- Draft 2: omit the optional promotional sharing section from the default transactional receipt. Any inclusion requires effective marketing consent, no opt-out and a currently open public batch with a lower tier available. Do not expose a private order link as the sharing URL. New coupon signup consent does not imply every order customer opted in.
- Drafts 6 and 7: final product total means the authoritative whole-order gross product subtotal before discount. Do not map an already-discounted stored final total directly to this field and deduct the discount twice. Balance receipt must use an actual verified-receipt value; do not reuse a stale requested balance. Send the requested balance only to delivery orders through the existing explicit admin action. Use agreed delivery charges; zero is valid, unknown is not zero.
- Draft 8: require configured location/hours/instructions before publication; show the booking button only when booking is supported and applicable. Never invent an appointment workflow. Handover still requires current authorization, actual payment verification and duplicate-release protection. Keep storage charging disabled and omit fee notices until separately ready.
- All drafts: use public product names, approved dynamic product imagery, escaped values, private-link redaction and existing authenticated/idempotent queue safeguards. No new schedule or automatic delivery blast is authorized. Placeholder drafts remain documentation, never an enabled sending fallback.
- Manual payment setup is intentionally deferred: bank-issued QR, registered PayNow identifier/payee and verification process remain launch inputs. Collection location/hours, booking availability and accepted collector instructions still need final operational review.

## Supplied copy (unchanged)

1. Order received / deposit instructions
Subject: Your SamaSama order is received—deposit details inside
Preview text: One more step: place your deposit so we can verify your participation.
Hi [Customer name],
Thanks for joining [Batch name]. We’ve received your order for [Product name].
[Product image]
Your order	
Product	[Product name]
Quantity	[Quantity]
Batch	[Batch name]
Order code	[Order code]
Deposit to pay	[Deposit amount]


Next, place your deposit via PayNow.
Scan the QR code below or pay using these details:
[Payment QR]
Payee: [PayNow payee]
PayNow identifier: [PayNow identifier]
Payment reference: [Order code]
Check that the payee name matches before completing your transfer.
Your payment and allocation aren’t confirmed yet. Once we’ve checked that the funds have reached our account, we’ll send a separate deposit confirmation. Only verified deposits count towards batch progress.
Your deposit forms part of your final payment—it isn’t an extra charge.
Already transferred? Please wait for verification before paying again. If you need help, email hello@samasama.sg with your order code.
Thank you,
The SamaSama team
2. Deposit verified
Subject: You’re in—your deposit for [Product name] is verified
Preview text: Your participation now counts towards the batch.
Hi [Customer name],
We’ve verified your deposit. Thanks for being part of this batch.
Your confirmation	
Product	[Product name]
Quantity	[Quantity]
Batch	[Batch name]
Order code	[Order code]
Deposit verified	[Deposit amount]


Your place in the batch is secured, subject to the batch proceeding. Your verified participation now counts towards its progress.
What happens next?
We’ll confirm whether the batch is proceeding and share the approved final price, your remaining balance and the estimated fulfilment timeline.
This email confirms your deposit; it doesn’t mean procurement or shipping has started.
Any applicable discount reduces your final balance. Your deposit amount stays unchanged and will be credited towards your final total.
Questions? Email hello@samasama.sg with your order code.
Thanks for buying together,
The SamaSama team
Optional section—include only while the batch is open and a lower tier remains available:
Help the batch reach its next price tier.
Know someone who might like [Product name]? Share the public batch page. More verified participation could help unlock a lower final price for everyone.
[Share this batch]

6. Delivery balance payment request
Subject: Your remaining balance for [Product name]
Preview text: Here’s your final payment breakdown and secure payment link.
Hi [Customer name],
Your remaining balance for [Product name] is ready to pay. Here’s the breakdown, including your discount, verified deposit and agreed delivery charge.
[Product image]
Order: [Order code]
Batch: [Batch name]
Product: [Product name]
Quantity: [Quantity]
Payment breakdown	Amount
Final product total before discount	[Final product total]
Discount deducted	[Discount]
Agreed delivery charge	[Delivery charge]
Deposit already credited	[Deposit amount]
Remaining balance	[Balance due]


[View payment details and pay]
[Private payment link]
Your deposit is already included in this calculation. You only need to pay the remaining balance shown above.
Once we’ve verified your payment, we’ll confirm receipt and the next step for arranging delivery. Delivery arrangements remain subject to confirmation; this isn’t a dispatch notice.
Please keep this payment link private—it provides access to your order’s payment details.
If anything in the breakdown looks different from what you agreed to, contact hello@samasama.sg before paying. Include [Order code] so we can help.
Thank you,
The SamaSama team
Preparation note: use [Final product total] consistently as the approved whole-order product total before the separately displayed [Discount]. Display deductions clearly and calculate [Balance due] from authoritative order records.
7. Delivery balance verified
Subject: Payment received—thank you, [Customer name]
Preview text: Your balance is verified. Here’s what happens next for delivery.
Hi [Customer name],
We’ve received and verified your remaining payment of [Amount received].
Your payment summary is below:
Order: [Order code]
Product: [Product name]
Quantity: [Quantity]
Batch: [Batch name]
Payment summary	Amount
Final product total before discount	[Final product total]
Discount deducted	[Discount]
Agreed delivery charge	[Delivery charge]
Deposit credited	[Deposit amount]
Balance payment verified	[Amount received]
Remaining balance	[Balance due]


Next, we’ll confirm your delivery arrangements.
You’ll receive the agreed date or delivery window, address and recipient instructions once those details are confirmed.
This email confirms payment received. Your order has not necessarily been dispatched.
Questions or a change to discuss? Email hello@samasama.sg with [Order code].
Thank you,
The SamaSama team
Preparation note: [Amount received] is an additional placeholder for the actual verified balance receipt. [Balance due] must show the current outstanding amount, not the amount requested in the previous email.
8. Ready for self-collection
Subject: Ready to bring home: your [Product name]
Preview text: Your collection details, balance and what to bring.
Hi [Customer name],
Your [Product name] is ready for collection.
Here’s everything you need to plan your visit.
Your order	
Product	[Product name]
Quantity	[Quantity]
Batch	[Batch name]
Order code	[Order code]
Balance payable at collection	[Balance due]


Where and when
Location: [Collection location]
Collection hours: [Collection hours]
[Booking instructions]
[Book my collection]
[Booking link]
What to bring
- Your order code: [Order code].
- Your original photo ID for identity verification.
- A way to pay your remaining balance, if any.
Any outstanding balance is payable at collection and must be verified before we hand over your order. If you’ve already paid in full, you won’t be asked to pay again.
Someone collecting for you?
Please authorise them before their visit using your private form:
[Authorise a collector]
[Authorized collector link]
Your authorised collector will need the order code and their own original photo ID. Keep the authorisation link private—it’s for you to manage who can collect your order.
Need help arranging collection? Email hello@samasama.sg with your order code.
We look forward to handing it over,
The SamaSama team
Preparation note: [Booking instructions] is an additional operational field. Include the booking button only when booking is available or required. Show the current balance, including zero where settled. No storage-fee wording is included.
