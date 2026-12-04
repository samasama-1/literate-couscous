# Payment, delivery and support setup — 2 December 2026

## Owner-approved details

- Hairdryers: S$15.00 per unit. Applies to Everyday Air and Studio-Air.
- Air fryers: S$20.00 per unit. Applies to Single Stack Steamer/Airfryer and Double Stack Steamer/Airfryer.
- Self-collection: no delivery fee. Delivery still requires availability/booking confirmation and is charged separately from the deposit through the reviewed final balance.
- WhatsApp: +65 9695 1883; https://wa.me/6596951883. No private order/payment/collector tokens are appended to this link.
- PayNow recipient: ONG & T. T. Trading PTE LTD.
- PayNow UEN including suffix: 201605951MSMS.
- QR: exact supplied image saved at public/payments/paynow.png (served as /payments/paynow.png).

## Local implementation

`src/lib/site-settings.ts` holds approved public defaults and the explicit product-to-fee mapping. Unknown product names produce no automatic quote, never an assumed free-delivery charge. Quantities are bounded to one through ten units. Checkout shows per-unit and quantity-based delivery costs but still submits only the existing order details; deposit calculation, server-side verification, availability and final quote guards are unchanged.

The admin final-quote form suggests the standard whole-order charge only when no saved charge exists. An explicit saved zero/waiver or other amount is retained for review. Admins still confirm the final quote through the existing authenticated, revision-checked SQL RPC. No new client-supplied delivery amount is accepted by public checkout. New/unrecognised products require the admin to enter a charge. Stored final quotes are not recalculated or overwritten by changing the standard mapping.

Payment pages and customer order email settings share the approved default UEN, recipient and first-party QR path. Existing PAYNOW_* environment overrides remain authoritative; blank or invalid explicit settings continue to fail the existing configuration checks. No sending/provider/runtime gate was enabled. Collection payment and goods-release checks remain separate, with actual credited funds still required.

The order-received email and checkout success show the 21-character order code as the deposit bill reference. Delivery balance email/page use the existing -BAL suffix, exactly 25 characters. `paynowReference` validates the complete SAMA- plus 16 uppercase hexadecimal characters and refuses malformed references; it never truncates an identifying code.

WhatsApp support is included in the public footer, order checkout, private balance page and order emails. Collection/delivery policy presentation now includes the approved standard fee notice. The previously identified conflicting collection deadlines/other legal copy remain a separate prelaunch task; adding this fee notice does not resolve those conflicts.

## QR verification

Decoded locally using macOS Vision, without uploading the image. Confirmed PayNow scheme, proxy equal to 201605951MSMS, SGD currency (702), Singapore (SG), valid EMV CRC and editable amount. No amount or additional-data/reference template is encoded. Embedded merchant label is shortened to ONG & T. T. TRADING PTE; the website displays the full owner-confirmed recipient name. Source and copied asset SHA-256 values match; no pixel edits/regeneration were performed.

Customers must enter the amount and displayed bill reference in their banking app. Before launch, verify the bank's resolved recipient matches the intended account by scanning the QR; no test payment is required for that recipient check. Local decoding is not an independent bank-account ownership verification.

## Deployment preparation — not applied

No SQL migration is required. No Vercel/Supabase settings were changed, code deployed, payment made, real order submitted or email sent.

Review these existing Vercel Production config values (they are public instructions, not credentials):

| Key | Approved value |
| --- | --- |
| PAYNOW_UEN | 201605951MSMS |
| PAYNOW_PAYEE_NAME | ONG & T. T. Trading PTE LTD |
| PAYNOW_QR_IMAGE | /payments/paynow.png |

If these variables are absent, the approved code defaults apply after deployment. If present, align them to the approved values so an older override does not replace the new instructions. No new WhatsApp or delivery-fee environment variable is required. Mail OAuth/CRM secrets and Supabase Vault are unrelated to these public instructions and must not be changed for this task. The asset must be deployed to the same origin as the website/email images before any newly configured payment email is sent.

## Preview

http://127.0.0.1:3117/design-review/operations is a development-only calculator/payment/contact preview, using example order references and no submit/send action. Also available in the design review gallery under Payment & delivery. Both are unavailable outside development. Do not transfer against the example references.

## Verification completed

152 local tests passed with outbound network blocked, including new rate/quantity/reference/default/quote-preservation coverage. ESLint, TypeScript, diff checks and the Webpack production build passed. Browser calculator checks confirmed two air fryers = S$40, two hairdryers = S$30, self-collection = S$0 delivery. The local payment panel displays the supplied QR and approved payee/UEN/reference examples. No banking app was opened, payment executed, order submitted or customer email sent during these checks.

## Integration completion — 2 December 2026

Actual deposit-success and private balance pages now use the shared `PaymentInstructions` component also rendered by the preview. It displays the exact due amount, unchanged QR, recipient/UEN and validated reference in one consistent panel, with a credited-funds verification notice. Product detail pages now expose the rate and WhatsApp contact before checkout. Long order codes wrap safely on smaller screens. All existing submission, payment/availability checks, final-quote revision guards and private-page headers remain in place.

153 local network-isolated tests, lint, TypeScript, diff checks and the Webpack production build passed. The current release action list is at the top of `website-launch-checklist.md`. Refreshed read-only live status still shows runtime gates/automatic monitoring disabled and no backup-health report. No deployment, migration, environment change, customer send or commit/push was made.
