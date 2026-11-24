# Customer order emails — 17 November 2026

Prepared locally. No production SQL, settings, schedules, sends or deployment performed. These changes implement the five supplied core drafts and preserve the existing delivery-readiness and collector-security emails. They do not activate the remaining proposed weekly/reminder/refund/outcome events.

## Events and sending ownership

| Event | Existing durable producer | New content |
|---|---|---|
| order_received | Order insert, transactionally queued | Product image/name/quantity, batch identifier, deposit, configured PayNow instructions/reference, actual-verification/capacity caveat and approved original-method refund assurance |
| deposit_received | First deposit verification, after funds matched | Verified deposit and next steps; neutral public batch-progress link for everyone; conditional sharing invitation |
| balance_requested | Existing admin delivery preview/explicit queue action | Delivery-only payment breakdown, approved charge, unchanged deposit, encrypted private payment link and support |
| balance_paid | First bank-verified delivery balance | Actual balance receipt from payment audit, current zero outstanding, delivery next step; never a dispatch notice |
| ready (collection) | Admin readiness operation | Configured location/hours, current balance including zero, original photo ID/order code, optional booking and existing private collector-authorisation link |
| ready (delivery) | Existing admin readiness operation | Delivery-arrangement message only, not dispatch |

Manual self-collection payment is still verified at the desk; no delivery balance request/receipt is sent to self-collection. Existing collectors, cancellation/payment/handover guards, encrypted links, relevance checks, exclusive send marker, lease, shared provider budgets and ambiguous-send review are retained. No second sending system or extra cron.

## Sharing and cost

Everyone's deposit receipt links to the public batch progress page. The promotional invitation requires a matching current contact, affirmative timestamped email consent, no local unsubscribe, an open/unexpired/unapproved batch, spare capacity and an available lower tier. Missing consent is false. The existing public batch page already includes a share/copy control.

The new context RPC wraps the existing max-ten context lookup; indexed contacts/email, batch/capacity keys and a LIMIT 1 partial-index payment audit lookup enrich each job. It replaces the existing context RPC in this mode, not a separate per-recipient scan or email. Pre-send guard does short indexed rechecks only for promotional receipts, then delegates to the original send guard. If consent/batch eligibility changed it requeues the receipt to rebuild without promotion; it never drops required transactional mail. No lock spans provider network calls.

A consent withdrawal after the send transaction commits cannot retract an in-flight accepted email. CRM-only opt-outs must be reconciled into the authoritative local preference; the site cannot infer a remote CRM change without receiving it. Confirm the existing admin unsubscribe/reconciliation process before marketing launch. No new bidirectional CRM opt-out consumer is claimed by this release.

Amounts come from current guarded order records: gross product amount = approved quoted unit price × quantity; total = gross − discount + agreed delivery; original balance = total − deposit. For paid receipts, the actual audited balance receipt must match the balance settled and the displayed remaining amount is zero. Unknown delivery charges/quotes or missing audit evidence block the message rather than becoming zero or reusing a stale request. No bank transaction references enter the mail context.

## Delivery commercial decision — 17 November

Singapore-only doorstep delivery via a vendor still to be selected. Marcus approved shipment-based pricing informed by size/parcel requirements and actual vendor quotations, replacing per-unit charging. Existing emails use the agreed whole-order delivery amount; do not multiply it by quantity. Confirm the charge with the customer before the manual balance request. No fixed rates or automatic rating engine have been approved. Scheduling remains preferred dates followed by admin/vendor confirmation, not a guaranteed slot or an implemented date-picker. Unattended delivery is approved only with explicit customer permission, not by default or silence. Confirm the courier supports it, capture minimal order-linked permission and provide any agreed placement instructions only to the assigned courier. Permission capture is still to be implemented; courier delivery evidence is required, and no blanket liability waiver is implied. Included retries follow the future contract; SamaSama handles unresolved customer support and any separately agreed additional charge. Courier confirmation is required before recording delivered.

## Settings / required inputs

New server-only switch: `ORDER_CUSTOMER_EMAILS_V2=true` **only after** SQL and configuration/acceptance. Default off preserves the old renderer. Requires existing `ORDER_RUNTIME_V2=true`, `MANUAL_BALANCE_INSTALLED=true`, and `CAMPAIGN_DISCOUNTS_INSTALLED=true`. These requirements do not activate discounts or storage fees.

- Existing `PAYNOW_PAYEE_NAME`, `PAYNOW_UEN`: required for order instructions and delivery payment request. QR is optional when valid payee/identifier instructions are available.
- Existing `PAYNOW_QR_IMAGE`: optional first-party image path; must match approved bank-issued QR. No arbitrary external QR URL.
- New `COLLECTION_LOCATION`, `COLLECTION_HOURS`: required for collection-ready mail.
- New optional `COLLECTION_BOOKING_INSTRUCTIONS`, `COLLECTION_BOOKING_URL`: include only after real booking availability is confirmed. URL restricted to this site's `/appointments` route. No invented booking requirement.
- Existing `NEXT_PUBLIC_SITE_URL`: canonical HTTPS origin. Existing mail credentials, worker secret and link key stay server-side and unchanged.
- Product must have a valid public image. Public batch label uses product name + actual batch UUID because the current batch schema has no separate customer-facing batch name.

Unset/placeholder payment or collection settings, image absence, money mismatch and missing context are visible redacted admin failures before a send marker; no literal placeholders go out. Correct configuration/data, review then retry through the existing queue process. Failed jobs are not deleted. Uncertain provider outcomes remain review-only. No automatic retry of uncertain sends.

## Manual deployment order — not executed

1. Keep paid ordering and public traffic closed; obtain approval for SQL/code/settings and test sends. Payment details are deliberately pending.
2. After existing runtime, campaign/contact, discount, manual-balance, verified-capacity and batch-pricing SQL, apply the entire `database/sql/order_customer_emails.sql` as postgres. It adds/replaces only two service-only functions, no tables, schedules or jobs. Repeatable. Keep earlier campaign-marketing follow-up last relative to its own base migrations; this file does not replace those functions.
3. Deploy compatible source with the new switch absent/false. Verify function metadata below. Configure the operational settings privately. Keep storage charging off.
4. Once ready, enable the switch and redeploy; confirm existing email worker schedule/secret and approved private provider budgets. No new schedule needed. Do not enable simply to clear historical queues; review stale jobs first.
5. Use controlled records/inboxes to check each trigger below. Existing messages previously marked sent remain sent; do not bulk reset them. Reverting only the content flag uses the legacy renderer; do not downgrade the installed runtime/security controls.

Read-only permission check:

```sql
SELECT p.oid::regprocedure AS signature,
 pg_get_userbyid(p.proowner) AS owner, p.prosecdef AS security_definer,
 p.proconfig,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN
 ('order_customer_email_contexts','begin_order_customer_email_send');
```

Expect two postgres-owned SECURITY DEFINER functions, safe `search_path=pg_catalog, pg_temp`, anon/authenticated false and service true.

## Controlled acceptance (not performed remotely)

- Order: exactly one acknowledgement; correct actual QR/payee/reference, image, quantity, deposit and refund assurance. Replay doesn't duplicate a send.
- Deposit: bank verification → one receipt + CRM update. Check no-consent and unsubscribed customers get neutral progress only; consenting customer gets sharing only while eligible. Test unsubscribe/closure between preparation and send; receipt rebuilds plain. No private customer URL in sharing.
- Delivery: preview and explicit admin queue → correct gross/discount/deposit/charge/balance/private link. Verify actual bank funds → receipt shows actual amount and zero outstanding. Changed quote/token invalidates stale work. No request sent merely by routine scheduling.
- Collection: readiness → configured instructions/current balance, optional real booking and owner-only collector link; original ID plus current authorization/order code and verified funds still required before one handover.
- Missing settings or malformed amounts/images → no customer POST, redacted admin error. Provider timeout after POST → review, never blind replay.
- Mobile/desktop, images blocked, long product/name values, zero delivery/balance, discounts and replaced/expired links. Confirm support replies reach hello@samasama.sg.

## Still required before public launch

Payment account/payee/identifier/QR and actual bank verification; real collection location/hours and booking decision; delivery coverage/quotation process; product electrical/safety evidence and warranty/support/cancellation terms before buying opens; final saved campaign/batch content and manual closure; campaign coupon/email/CRM inbox acceptance; CEO/admin access, alert ownership, worker and backup freshness, retention/recovery/redaction checks and provider upgrades/budgets. Storage fees remain disabled pending notification/reminder/hold safeguards. Weekly updates, reminders, batch outcome, refund and completion emails remain separate drafts/work; do not advertise them as automatic.

## Verification evidence

133 full-suite tests passed. TypeScript, ESLint and production webpack build passed. After the final timestamped-consent guard adjustment, the 24 targeted campaign/email tests passed again. Tests cover repeated SQL installation, service-only ACLs, bounded/lease-bound contexts, consent withdrawal before send, plain-receipt rebuild, exclusive markers, renderer escaping, payment arithmetic/actual receipts, conditional sharing, zero balance, optional booking, missing setup, RPC failure and uncertain provider POSTs. Tests/build blocked external network access; SQL was run only in disposable local PGlite fixtures. Actual production concurrency, real inbox appearance/delivery, configured bank QR and CRM acceptance remain unverified.

Known-unsent setup failures have no one-click resend control. An operator must review them and use a separately reviewed recovery procedure; do not reset markers/leases or uncertain outcomes. Finish configuration before enabling this mode to avoid creating preventable failed jobs.
