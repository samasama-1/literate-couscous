# SamaSama public-launch checklist

## Interest-registration readiness check — 15 December 2026

The saved shortlist preview now shows the active offer and consent wording. The homepage still redirects to Coming Soon; no campaign is active and no unexpired batch is open. The production monitor reported no active incidents, and the latest successful backup was at 00:24 Singapore time. Order email and CRM runtime gates are enabled. The Orders CRM authorization/field diagnostic passed; this does not prove a new campaign lead will sync.

Local verification: 159 tests, TypeScript, lint and `git diff --check` passed; npm audit reported zero known vulnerabilities. This is not a substitute for a controlled production registration and email/CRM test. With approval, campaign confirmation retries were enabled and the current production deployment rebuilt on 15 December. The scheduled campaign worker reported a zero-error, zero-send run at 18:15 Singapore time; campaign monitoring was enabled and a manual health evaluation returned enabled with no alert due. This does not verify an actual retry or inbox delivery. Two older unsent campaign confirmations remain for separate review; do not blindly resend them. Confirm the current provider plans and campaign sending capacity, review the draft's product descriptions, and test a real registration, duplicate and unsubscribe flow before opening registration.

## Interest-registration preparation — 15 December 2026

On 15 December, with Marcus’s approval, “Final Test” was moved to Draft and both open test batches were closed. All four campaigns are Draft and all three test batches are closed. The affected campaign and checkout URLs return 404; the homepage redirects to Coming Soon.

Production has two issued campaign codes, one associated with an email that has a verified order. The reviewed migration `database/sql/campaign_first_order_award.sql` was applied with approval on 15 December. It prevents issuing a new first-order reward or attaching an ineligible existing code to a new confirmation. Both issued codes remain. Function ownership, search paths and service-only EXECUTE were verified. Local tests cover paid customers, repeat emails and eligible new customers; a controlled production registration and checkout remains outstanding.

A new private “SamaSama first shortlist” live-mode draft was created on 15 December with the four approved starting prices. Public slug first-shortlist remains Draft. Its short descriptions and name were selected for review, and the offer preview fix has been deployed and checked. The earlier four-product test draft retains old prices and remains a test. On 15 December the existing monitor reported no active incidents and the latest backup had succeeded. The earlier held alert was reconciled with approval and the recovery notice was accepted. Zoho CRM was upgraded and the three previously failed test jobs were synced. Confirm campaign confirmation retries, provider capacity and the live campaign content before opening registration.

## Earlier release view — 3 December 2026

This section is the current action list; dated preparation/history below is retained as evidence, not a claim that every old checkbox is still outstanding.

### Ready locally, not deployed

Approved public visual system is integrated into the real shared layout, campaign, information, policy and support pages. Approved per-unit delivery fees, WhatsApp contact, supplied QR and PayNow recipient are wired into product details, checkout, order emails, admin final quotes and private balance instructions. Deposit and balance screens now reuse the actual payment panel shown in the review preview. Admins still confirm final quotes and verify actual credited funds; no automatic handover/payment confirmation was introduced. No SQL migration is required for these presentation/payment-instruction changes.

### Before opening interest registration

| Action | Build work | Marcus / CEO input or approval |
| --- | --- | --- |
| Release the verified Next.js security update | Patched locally from 16.4.0 to 16.4.6. Refreshed the affected ESLint dependencies. The full npm audit returned zero findings. A clean install, the default Turbopack production build, lint and all 153 offline tests passed. Seven local production-route checks covered the homepage gate, public pages, anonymous admin access, the private design preview and the original PayNow QR. | Review and deploy the dependency manifest and lockfile to Vercel with the coming-soon setting retained. Confirm the deployed build uses 16.4.6. |
| Review public copy during private testing | Local copy now distinguishes free interest registration, verified deposits, balance at collection and delivery balance requests. Removed both newsletter forms. Homepage tiers use configured verified-unit bands. The identified internal batch is excluded from listings, sitemap, details and checkout. | Review the homepage, FAQ and collection/refund terms using previews. All campaigns are intended to be private during testing. Use Draft and the admin “Preview saved page” link. Choose a campaign and approve its public URL only at launch. |
| Keep paid buying closed until ready | Verify real checkout routes cannot accept public paid-order traffic before the buying release | Approve interest-first opening; do not assume homepage Coming Soon is access control for other URLs |
| Review launch throughput | Order email and CRM workers run every five minutes. The current order-email worker can claim about twelve jobs per hour. | Confirm provider upgrades and size throughput against the expected peak before launch. |
| Prove registration and recovery | Test registration, confirmation with personal code, CRM/admin record, duplicate submissions and unsubscribe with a controlled address. The restricted Google backup now reports its publication result to Supabase. | Approve the test address and review the actual email and reply destination. |

**Production operations, 3 December.** Both order runtime gates and the five-minute admin monitor were enabled after checking the queues. The alert destination is hello@samasama.sg. The daily Google backup succeeded at 00:24 Singapore time. A fresh run at 16:35 published five orders and sixteen activity rows, and the Supabase health record matched the published snapshot. At 16:40 both scheduled order workers returned HTTP 200 with empty queues. The monitor cleared the previous missing-backup incident, and Zoho accepted the recovery alert. All three campaigns stay in Draft. The campaign retry worker is outside this rollout. Two older unattempted campaign confirmation records remain for separate review.

### Additional requirements before accepting paid orders

- **Marcus/CEO:** supply final collection address, opening/appointment hours and booking procedure; approve final product specifications, electrical/safety readiness, attachments, warranty/support and batch fulfilment estimates. Existing approved pricing/deposits/thresholds do not need to be supplied again.
- **Marcus:** select the delivery vendor and available scheduling windows; confirm the vendor's failed-delivery/redelivery terms and evidence of completion. Approved per-unit fees and the explicit-permission rule for unattended delivery are already recorded.
- **Build + admins:** align any existing Vercel `PAYNOW_UEN`, `PAYNOW_PAYEE_NAME` and `PAYNOW_QR_IMAGE` overrides with the approved instructions; confirm the bank-resolved recipient and bill references. Do not change Mail/CRM secrets for this step.
- **Build + admins:** complete the controlled order → verified deposit → final quote → delivery balance or on-site balance → verified payment → identity/authorised collector → single handover/delivery journey. Check duplicate clicks, stale/replaced links, concurrent staff actions, refunds and CRM/backup reconciliation.
- **Build + management:** approve the revised storage-fee/deadline/cancellation copy and implement/test usable notices, bounces/holds/reminders before allowing fee accrual. Keep charging disabled if this work is deferred; do not promise unimplemented automatic reminder behavior.
- **Build + admins:** finish approved bounded runtime/collector cleanup and resolved-job retention handling, historic Sheet/revision access review, private-link log redaction and outage/restore checks. Backups help reconciliation and do not authorise offline goods release.
- **Joint final release:** review the final diff, approve deployment/configuration and controlled checks, then explicitly approve removing the coming-soon homepage redirect. CEO admin access and assigned daily duties are already confirmed.


Updated 1 December 2026 · Asia/Singapore · working launch register

**Launch remains on hold.** This checklist records local work, owner decisions and verification still needed. It does not authorize deployment, remote SQL, customer emails, production settings or deletion. Unchecked means outstanding **or not yet verified**; it does not mean every item is absent from production. Older setup guides describe earlier versions and must not override the current security gates.

Owners: **Build** = implementation/testing; **Marcus** = content, commercial/provider decisions and approval; **Admins** = day-to-day operational checks; **Joint** = controlled acceptance and release.

## Mail Client ID aligned; client secret still rejected — 1 December

Verified Edge Client ID now matches the website's after Marcus updated it. Auth-only result is now MAIL_REFRESH_INVALID_CLIENT_SECRET. Copy the Singapore secret from that SAME application (Client ID ending 04V5677O) into Supabase Mail secret; retain corrected ID/token for now. No email sent or monitor activation. This supersedes the unresolved Client ID mismatch below; full authentication/inbox tests remain pending.

## Website/Edge Mail Client IDs differ — 1 December

Verified via the protected website OAuth redirect and current Supabase metadata that their configured Client IDs do not match exactly. Website's ID ends 04V5677O. Owner must align Supabase Mail client ID + Singapore-specific secret with that existing website application; retain the website-issued refresh token initially. No consent approved, tokens generated or emails sent during comparison. Corrected earlier fingerprint-reading error: secret/token values did change; earlier unchanged-value claims were not reliable. [Verified comparison and erratum](operations-alerts-setup-2026-11-18.md#verified-websiteedge-client-id-mismatch-and-metadata-erratum--1-december-2026). Monitoring/sending remain off.

## Singapore secret advances authentication; Mail token still rejected — 1 December

After Marcus supplied the Singapore-specific client secret, the auth-only result changed from INVALID_CLIENT_SECRET to MAIL_REFRESH_INVALID_TOKEN. Full Mail authentication and inbox sending remain unverified. Next: fresh Singapore Mail authorization for the same application/mailbox and private Supabase token/account-ID update. Monitoring/sending stay disabled; no email sent or alert-job retry performed.

## Alert authentication failure pinpointed — 1 December

Deployed a separately signed, one-use authentication-only diagnostic that cannot send mail or claim an alert. Zoho returned invalid_client_secret, surfaced as the fixed MAIL_REFRESH_INVALID_CLIENT_SECRET code. Owner must re-enter Supabase ZOHO_MAIL_CLIENT_SECRET from the existing Mail application's current secret, preserving Vercel/CRM settings and not regenerating the working client secret. Other credentials are not yet validated by this rejection. Monitoring/sending remain disabled, monitor cron paused and the same alert remains unsent at two preparation failures. No email sent. 145 local tests/lint/TypeScript/diff checks passed. [Diagnosis record](operations-alerts-setup-2026-11-18.md#authentication-only-diagnosis--1-december-2026).

## One-time alert test blocked at Zoho refresh — 24 November

Signed Edge/Vault authentication passed. Fixed and applied a dispatcher SQL ambiguity and deployed redacted authenticated error-stage diagnostics (143 local tests/lint/diff checks passed). The genuine backup_unknown test then failed before provider send: MAIL_REFRESH_FAILED during mail_preparation. No email sent/accepted; email-budget usage zero. Retained the same known-unsent job (two preparation failures) and respected its retry cooldown. Customer email cron restored active/five-minute; shared sending and monitoring disabled; monitor cron paused; Edge flag false. Owner must verify the three Supabase Mail client/token values belong to the same dedicated Zoho Mail app before another controlled test. [Evidence/restoration record](operations-alerts-setup-2026-11-18.md#isolated-test-result-and-restored-settings--24-november-2026). Inbox delivery and alert activation remain incomplete.

## Alert secrets present; activation still pending — 24 November

Required Edge secret names are now all present after Marcus's setup. Corrected a Vault-name typo (`opertaions_alert_secret` → `operations_alert_secret`) using Vault's supported name-only update, preserving its value. No secret values read; matching values/Zoho credential validity are not yet proven. Edge enable flag absent/false, DB monitoring disabled, URL/expectations unset and cron paused. No emails sent or monitoring activated. Continue with controlled verification and separately approved configuration/send/activation.

## Operations-alert Edge function deployed — 24 November

Marcus authorized deployment. operations-alerts version 1 is deployed; its module boots and credential-free rejection probes passed. DB monitoring remains disabled, URL/expectations unset, cron paused and Edge enable flag absent/false. Supabase metadata shows the export secret exists, but the dedicated alert secret and four Zoho Mail Edge secrets are missing; matching `operations_alert_secret` is also absent from Vault. No secret values read, no sends or activation. [Deployment evidence and required private setup](operations-alerts-setup-2026-11-18.md#approved-edge-deployment--24-november-2026). Actual authenticated alert/backup reporting, inbox/recovery and independent fallback remain pending.

## Latest-success-only Google script saved — 24 November

Marcus authorized the update and supplied the signed-in Apps Script project. Code.gs is now saved remotely and verified after reload to exactly match the tested local latest-only/response-loss-safe revision. Manifest/scopes/services, Script Properties, sharing, diagnostics and the existing single time-based Head `runDailyExport` trigger were not changed. No export was manually run; today's 12:23:55 AM success predates this update. Verify the next scheduled export's data/status and removal of recognized previous/staging tabs before marking live acceptance complete. [Application record](operations-maintenance-rollout-2026-11-18.md#approved-google-apps-script-update--24-november-2026). Alert activation, missing cleanup schedule activation and wider launch/recovery gates remain pending.

## Bounded export SQL applied with approval — 18 November

Marcus authorized applying `operations_export_bounded_cleanup.sql`; it is now installed on the linked SamaSama project. Live body fingerprints, ownership, search_path/EXECUTE and unchanged pagination/export-table RLS passed read-only verification. Existing export-expiry cron was briefly paused then restored **active every 15 minutes** with its command unchanged. No one-minute cadence, additional cleanup schedule, Google change, alert activation or customer-data test was executed. [Application record and remaining rollout](operations-maintenance-rollout-2026-11-18.md#approved-sql-application--18-november-2026). Actual next scheduled cleanup success/backlog and normal export outcomes remain to be verified.

## Backup/maintenance fixes prepared locally — 18 November

[Rollout and remaining gates](operations-maintenance-rollout-2026-11-18.md). Export startup no longer deletes expired snapshots; scheduled deletion is bounded to 5,000 rows/20 empty headers per invocation and uses its own maintenance lock. Latest-success-only Sheets publication replaces the prior dataset atomically, removes recognized hidden previous pairs only on success, and reconciles lost publish responses by exact IDs/marker without replay. Schedule installers preserve existing jobs and create missing jobs paused. A separate version/permission-guarded activation file is prepared, not executed. Live handover remains mandatory; the export's historical clearance wording does not authorize offline release. 141 local tests, lint, TypeScript and diff checks passed. No production data, settings, schedules or Sheet changed.

Read-only database inspection earlier today confirmed the current alert/email/marketing functions are installed, alert monitoring is disabled/unconfigured, the alert cron is paused, existing email/CRM crons run every five minutes and export cleanup is active every 15 minutes; runtime/collector cleanup schedules are absent. These status checks did not establish recent successful execution, provider limits, deployed flags or inbox outcomes.

Outstanding: review/apply the new maintenance follow-up, approve latest-only workbook replacement, install missing paused schedules and separately approve activation; configure/deploy/activate alerts and choose external fallback; verify worker capacity, cleanup execution/backlog and restore/recovery. Historical Google revisions/copies and terminal job retention still need remediation/approved resolution handling.

## Operational alerts prepared locally — 18 November

[Setup, activation gates and limitations](operations-alerts-setup-2026-11-18.md). A separate Supabase monitor, private incident/delivery RPCs, grouped hello@samasama.sg alerts, dashboard acknowledgement and opt-in Google publication reporting are now prepared locally. Rules cover stale workers, overdue important emails, failed/uncertain jobs and stale/failed/unknown backups, with hourly unresolved reminders and recovery notices. Authentication, one-use signed requests, shared mail budget, send markers and bounded notification retention are preserved. Installation/expectation flags default off and the new schedule is created paused. Nothing has been activated, deployed or applied remotely.

Still required: approve/install SQL and Edge settings, configure expectations to actual worker cadence, update/enable Google reporting, choose an independent fallback monitor and validate actual inbox/recovery behavior. Shared Zoho/DB outages can prevent these emails. The earlier latest-only Sheets retention, bounded export cleanup, recovery and other launch gaps remain open.

## Local operations audit completed — 18 November

[Findings and implementation order](reviews/operations-readiness-audit-2026-11-18.md). 36 local runtime/scheduler/integration/export/collector tests passed with external network blocked. No production inspection/changes or emails. Existing authenticated bounded workers and health reports are confirmed in source. Open issues at audit time (local alert preparation now recorded above): no dedicated alert pipeline; V1/V2 schedule and configured sending capacity unverified; hidden previous Sheet copies conflict with latest-only policy; unbounded export expiry cascade/startup cleanup; exported handover label is not live release authority; active cleanup, resolved-job retention and recovery procedure remain unverified/incomplete. CEO access/duties remain confirmed; provider upgrades and independent recovery verification remain pending. Metadata-only `operations_readiness_preflight.sql` is prepared for a later owner-run check; it is not a migration or an activation script.

## Operational ownership confirmed — 18 November

Marcus confirms the CEO has individual admin access and it works; daily duties have been assigned internally. Do not request names of the primary/backup again merely because they are not recorded here. Alert destination: **hello@samasama.sg**. Actual alert delivery/configuration remains to be activated/verified, not completed by selecting an address.

Bank verification, exceptions and refunds: **Marcus and CEO**. Delivery coordination: **Marcus**. This records operational authority; it does not claim the current application enforces per-person financial roles. Verify technical access against these responsibilities before paid launch; do not assume all future admins inherit financial authority.

Provider upgrades planned for this week, not yet completed. Confirm actual Vercel/Supabase/Zoho plans and budgets afterward. Recovery arrangement acknowledged, but independent access to provider accounts, backup availability and a recovery exercise remain unverified. No production settings, alerts, permissions or provider plans changed by this update.

## Journey review and cargo-update drafts — 17 November

Marcus requested an end-to-end CEO walkthrough with customer/admin/email views before controlled live tests. An isolated interactive preview now covers promotional registration, coupon, order/deposit, batch approval, proposed packing/shipped/received milestones, collection/delegate/desk payment/handover and delivery charge/balance/date/permission/proof, with stop cases. Core emails are rendered from local templates; milestone/scheduling/completion examples are explicitly drafts, not implemented send flows. [Cargo update copy](cargo-update-email-drafts-2026-11-17.md) and [review/acceptance agenda](launch-journey-review-2026-11-17.md). No remote tests, sends or production writes performed. Product readiness details and down-to-earth review videos will be provided later by Marcus; electrical/safety/warranty evidence remains a before-purchase gate.

## Delivery arrangements agreed — 17 November

Marcus approved Singapore-only third-party doorstep delivery, with vendor selection pending. Pricing changes from the initially proposed fee per product/unit to **shipment-based pricing**, using product size/parcel requirements and vendor quotations. Combine items where practical; do not automatically multiply a fee by order quantity. Actual rates, parcel limits and any access/coverage exceptions remain unconfirmed. Customer selects delivery at checkout; admin confirms the charge and obtains agreement before issuing the delivery balance request. No rate, fee formula or automatic quotation is activated by this decision.

Admin offers delivery dates, customer indicates a preference, then admin confirms with the vendor. Proposed date selection/confirmation flow is not yet implemented. Verify full payment before dispatch; courier confirmation supports the admin's delivered status. SamaSama remains the support contact. Included reattempts depend on the selected contract; obtain agreement before customer-caused additional-cost rebooking, and do not automatically charge for courier/SamaSama errors. An unsuccessful attempt must not mark the order delivered. Marcus subsequently approved unattended doorstep placement **only with explicit customer permission**. Do not infer permission from selecting delivery or a missing response. The courier must support the requested arrangement; retain minimal order-linked permission evidence and courier proof of delivery. The permission-capture flow and vendor proof format still need implementation/confirmation; no blanket liability waiver is approved. No vendor, exact fee, delivery-window guarantee or production changes were selected.

## Core order-email implementation — 17 November

Five supplied drafts are now implemented locally behind `ORDER_CUSTOMER_EMAILS_V2`, using existing durable events and schedules. [Rollout/settings/acceptance](order-customer-emails-rollout-2026-11-17.md). Deposit receipts include neutral batch progress for everyone and consent-gated sharing, rechecked at send time. Missing operational settings/data block the affected new template with a visible not-sent error. New service-only SQL context/send wrappers are prepared; no remote action or activation. Payment and collection setup, rendered/inbox acceptance and existing wider launch gates remain outstanding. Other proposed email events remain unimplemented/drafts unless separately documented.

## Core order-email drafts received — 17 November

Marcus supplied purchase/deposit instructions, deposit verification, delivery balance request/receipt and collection-ready copy. [Drafts and implementation gates](order-email-copy-drafts-2026-11-17.md) retain the text without enabling it. Remaining: capacity-refund assurance, consent-gated optional promotional content, authoritative gross/net/receipt mappings, payment and collection operational details, rendered previews, approval and inbox acceptance. No sender/queue/settings changes made.

## Interest-stage product copy decisions — 17 November

Public manufacturer/model names stay hidden; Everyday Air's internal selection is VGO 1. Campaign closes manually. Colours follow photos; Everyday Air includes a duckbill attachment, Studio-Air the full attachment set (itemisation pending). Electrical configuration and warranty/support details are intentionally omitted at interest stage but remain required before paid orders open. Batch details and estimated fulfilment timing will be shared when orders open. Local demo/template and email copy reflect this scope; saved production campaign content is not rewritten. Product evidence gaps remain tracked in the source register, including the air-fryer mapping discrepancy.

## Promotional subscription revision — 17 November

Marcus subsequently approved making email marketing consent a condition of **new** promotional code issuance. This supersedes optional-marketing/coupon-independent wording below for the new offer only. Local implementation and rollout: [campaign marketing offer](campaign-marketing-offer-2026-11-17.md). Required unchecked email-only consent, versioned evidence and SQL issuance gates are prepared. Existing unsubscribe protection, issued code validity and non-promotional purchase access remain. Apply the follow-up SQL **after** campaign safety; no remote change or activation has been performed. Controlled inbox/CRM acceptance remains pending.

## Current position and next actions — 16 November

Commit/SQL preparation — 17 November: the [release handoff](campaign-registration-release-2026-11-17.md) now contains the exact preflight → new campaign migration → postcheck sequence, settings/deployment order and stop/recovery procedure. 128 local tests, TypeScript, lint, production webpack build and diff checks passed. Preparation/commit approval does not authorize a push, remote SQL or deployment; public opening and real inbox/CRM acceptance remain pending.

Campaign-page review — 17 November: the no-write `/campaign-preview` now shows approved starting prices (Everyday Air S$109; Studio-Air S$119; Double Stack S$229; Single Stack S$219), the offer summary/terms link and one-step interest CTA. This updates the local demo and future test-campaign template only; saved live campaigns are not rewritten. Browser preview submission with marketing unchecked returned success without saving/sending; lint, TypeScript and diff checks passed. Final supplier/model/photo/specification approval, saved live-campaign configuration, compatible SQL/settings, actual inbox/CRM/retry acceptance and opening approval remain outstanding. Earlier 127-test/build results apply to the preceding email/terms revision, not a fresh full-suite run for these display changes.

17 November email/content update: Marcus approved the clearer discount wording and the ten-minute cooldown. A formatted E02 email, decorative illustration and dedicated `/campaign-offer-terms` page are prepared locally and linked. Final visual/content acceptance and controlled inbox checks are outstanding. Review actual campaign page/product/success text after these are accepted, as requested; no deployment or test send has been authorized.

- [x] Four-product pricing, exact tiers, deposits, verified-unit minimums and hard limits agreed; capacity/pricing implementation prepared and locally validated.
- [x] Marcus reports completing the preceding SQL/Vercel rollout. This records his completion report, **not independent verification of production SQL, flags or actual batch configuration**. Do not repeat those migrations merely because older sections describe their preparation.
- [x] Campaign flow simplified locally per Marcus’s 17 November instruction: register once → acknowledgement/eligible code email. No reconfirmation page or additional marketing confirmation step. Earlier owner-review drafts and preview states are superseded. Revised local verification: 127 tests and production webpack build passed; the previous 130-test result covered the superseded flow.
- [x] Marcus supplied E02 wording and requested it be used with no reconfirmation. Dynamic product, price and original expiry replace sample values; the missing-name greeting falls back to “Hi,”. An eligible code requires no marketing consent.
- [ ] Separately approve and coordinate the new campaign migration/application/settings cutover after shared-mailbox runtime compatibility, provider capacity and log/tracking checks. Both new campaign flags remain default-off in code; no activation is implied by this document.

| Priority | Practical next action | Owner |
|---|---|---|
| 1 | Check the implemented customer-supplied acknowledgement, dynamic fields and actual campaign-specific success text; finalize published offer terms. No owner-confirmation action remains. | Marcus |
| 2 | Prepare the compatible campaign cutover; verify current SQL/runtime/provider settings, private-link redaction, historical queues/consent and automatic worker outcomes using controlled records/inboxes after approval. | Build + Admins; Marcus authorizes changes/sends |
| 3 | Finalize purchase, deposit, delivery-balance and collection-ready emails; supply real collection hours/location, delivery instructions and cancellation/warranty rules. Validate product evidence, closing dates and actual launch-batch configuration. | Marcus + Build |
| 4 | Complete campaign/coupon and paid-order acceptance: real bank verification, final pricing, excess-payment/refund handling, owner/delegate collection, delivery and competing staff handovers. | Joint |
| 5 | CEO access and daily responsibility confirmed; verify actual alerts, queue recovery, scheduled workers, latest successful Sheet backup, cleanup/retention and recovery procedures. Confirm launch hosting/sending capacity. | Admins + Build; Marcus approves provider changes |
| 6 | Reconcile public copy/policies, remove demo content, complete mobile/privacy checks and approve public opening explicitly. Keep Coming Soon until these gates pass. | Joint |

Storage charging remains **off** until usable-notice/bounce, reminder and hold/resumption controls are ready. It may be deferred only with accurate public wording and a safe admin process. Weekly progress emails and exact overdue-reminder content/timings remain unapproved drafts; weekly refers to progress updates, not overdue collection notices. A rich email editor, advanced analytics and extra CRM product fields can follow launch if not promised to customers.

## Dashboard implementation — 3 November 2026

[Implementation and verification](dashboard-implementation-2026-11-03.md): collection payments and guarded handover are now together in the desk; delivery requests remain explicit manual batches; Storage Safety provides actual fee-hold state and bounded notification-hold review. 103 local tests and the production build passed. Rehearse the latest safety SQL, browser/staff acceptance and coordinated rollout before deployment; existing release gates below remain open.

## 28 October safety revisions

See [payment-rollout-hardening-2026-10-28.md](payment-rollout-hardening-2026-10-28.md). The payment switch now preserves old behavior when off; collection cannot use the older payment-verification action in manual mode. A separate reviewed SQL safety hold freezes future storage accrual, preserves old debt and records notification issues; it has no billing-resumption path.

- [ ] Apply/rehearse the safety hold after the collection migrations, check fixed cutoff/permissions, then set its installation flag in the approved environment. Keep fee-policy activation off.
- [ ] Approve usable-notice/bounce handling, hold resolution, resumption accounting and pre-deadline reminder wording/timing before implementing a future fee-charging release. No reminder schedule has been added.
- [ ] Inspect the current complete diff before any new commit; historical staging notes are not evidence of the current deployed revision.

## Manual payment flow update — 27 October 2026

Local implementation: [manual-balance-rollout.md](manual-balance-rollout.md). Self-collection pays the remaining balance at the desk, verified against actual credited bank funds before ID-checked handover. Only delivery orders receive balance requests, explicitly previewed/queued by an admin in Delivery balance emails. No new automatic sending schedule or reminder is added. Existing order/deposit/readiness/security notifications remain separate.

- [ ] Review/approve the manual-balance migration and coordinated rollout; do not enable its flag against an old schema.
- [ ] Complete collection payment → authorization/storage → single handover acceptance, and delivery preview → manual queue → verified payment → delivery acceptance.
- [ ] Finalize delivery-only balance email wording and the collection-ready pay-at-collection notice; test an approved inbox and existing prepaid orders.

## Campaign reward — 10 November 2026

[Discount setup and rules](campaign-discounts-setup.md): personal code for any product on the first order, S$10 per unit (up to the existing ten-unit checkout), final product price at least S$50, original six-calendar-month validity, no retroactive awards and admin-approved reinstatement. Deposit unchanged; actual discounted funds govern refunds. Existing one-product/batch checkout only.

- [ ] Review/install the new discount SQL and compatible server setting; issuance defaults off. Do not change previous fee-off controls.
- [ ] Approve the campaign offer and confirmation-email copy, then explicitly enable new issuance in Campaign discounts.
- [ ] Verify controlled registration email → same-email code use → verified deposit → per-unit final quote → collection or manual delivery balance email. Check expiry, duplicate attempts, cancellation and discounted refund reconciliation.
- [ ] Resolve the existing known-unsent campaign confirmation retry/ownership work and provider capacity before public registration; this feature adds no new mail drain or reminder schedule.

## Readiness scope — week of 16 November 2026

Marcus intends to use this week to finalise all customer-facing website copy. Visitors will likely encounter interest registration first, but **both interest and paid-order copy and their backend processes must be ready**. Interest-first traffic is not approval to defer paid-order readiness or publish unsupported promises. Review and track both journeys in parallel; production changes and test sends still require the appropriate approval.

Working sequence and copy-to-backend acceptance matrix: [launch copy and workflow readiness](launch-copy-readiness-2026-11-16.md). No promised completion date, public opening or new automatic-email schedule is established by this planning target.

### Verified-only capacity — 16 November implementation

SQL/Vercel handoff and practical next steps: [verified-capacity-rollout-2026-11-16.md](verified-capacity-rollout-2026-11-16.md). The detail-page payment CTA now respects full capacity and no longer promises reservation on payment; saved-order and acknowledgement copy include the approved original-payment-method refund assurance. Refund/contact handling remains admin-owned.

Marcus approved pending requests without reservations/expiry: capacity and tier participation count only after admin deposit verification. [Implementation and installation reference](verified-batch-capacity.md): private per-batch counter, atomic hard-cap guard, public aggregate view, pending-aware batch editing and accurate checkout/acknowledgement copy. Marcus subsequently reported completing the rollout. Actual database/application versions and launch-batch settings still need acceptance evidence; the earlier local-only status is superseded by that report. Admins must reconcile/refund actual received funds when availability is exhausted, rather than forcing an over-cap confirmation. Local verification at that step: **115 tests passed**, plus TypeScript, lint and production build; independent PostgreSQL-session contention remains unverified.

## Exact product tiers and proceed approval — rollout reported complete

[Implementation and SQL/Vercel reference](batch-pricing-rollout-2026-11-16.md): exact per-batch tier starts and a separate minimum replace percentage-derived presentation. Approved four-product presets are available on new batches. Proceed approval checks current verified units, records a private admin audit and gates new/changed final quotes for configured batches. It does not automatically close batches, lock prices, place supplier orders or send mail. Unconfigured batches block new requests; existing order terms/workflows remain intact. Thresholds/minimum lock once orders exist. Marcus reported the preceding rollout completed; verify installed versions and the actual empty/new launch-batch settings rather than assuming presets configure existing records. Never infer or silently rewrite ordered historical batches.

## Campaign registration safety — single-step revision, 17 November

[Current flow and cutover steps](campaign-registration-review-2026-11-16.md). Marcus superseded the proposed owner-review flow: one registration sends the acknowledgement and eligible personal coupon directly. New contacts retain optional phone/Telegram and the initial unchecked marketing choice as single opt-in evidence, not verified inbox ownership. Existing contacts/picks/unsubscribe remain unchanged by public repeats. Bounded known-unsent retries, shared sender pacing, redacted health reporting and scheduled rate-limit cleanup remain prepared locally behind default-off flags. No owner-request table, confirmation route or private review token is created. Provider/runtime compatibility, offer terms, historical queues/consent and controlled send/browser acceptance remain release checks. No remote SQL, deployment, provider setting or customer send has been performed by this revision.

## Contact and refund copy — 16 November 2026

Marcus confirmed the customer-facing name **SamaSama**, support via **hello@samasama.sg** only, no published business address for now, and a **10-business-day** refund turnaround. Local copy now removes contact/address placeholders and WhatsApp support/update promises, routes privacy enquiries to the support inbox, and aligns failed-batch refund wording with the Terms. Approved customer cancellations count from approval; failed batches count from confirmation that the batch will not proceed. No cancellation eligibility, collection fee rules, accepted policy-version identifiers, financial processing or automatic refund behaviour changed.

Remaining: confirm registered legal entity details separately before paid launch, resolve cancellation-eligibility wording and the other launch promises, approve full email copy, and publish after review. These contact decisions do not resolve the wider launch gates.

## Confirmed decisions

- Commercial policy approved for now: seven free days, then S$10 per order per commenced seven-day period, uncapped; discretionary adjustments are audited. After the two additional weeks, cancellation/resale is a **manual review**, not automatic forfeiture or disposal. Preserve accepted policy versions when later changing terms.
- Weekly **progress updates** only. Collection reminders follow the order's collection dates/deadlines. Exact email copy and reminder offsets are deferred for later owner review; draft preparation can proceed.
- Immediate purchase/payment/security emails are separate from weekly progress updates. Receiving an order is not verification of payment or email ownership.
- Collector details remain while collection is outstanding, then for 14 days after collection/cancellation, with deletion eligibility no earlier than 14 days after readiness. Minimal required financial/audit evidence is separate.
- Failed email jobs remain until resolved or cancelled by admins; terminal personal-data cleanup timing still needs a decision.
- Keep only the **latest successful emergency spreadsheet backup**. Failed or ambiguous exports must preserve the last successful copy. Provider database backups/PITR, spreadsheet revision history and temporary export snapshots are separate.
- Admins handle failed messages, payment discrepancies, collection exceptions and alerts.
- Expected demand is approximately no more than 50 new orders/hour, not a guaranteed traffic cap. Vercel/Supabase currently Free, planned next-tier upgrades for launch; Zoho Mail described as Standard. Sending-provider capacity remains unresolved.

## 1. Email drafts and final content — Marcus + Build

Draft register: [customer-email-drafts.md](customer-email-drafts.md). These are draft briefs/subject starters, not deployed templates or scheduled sends. Marcus will dictate the final emails and contents later.

- [ ] **E01 Purchase/order confirmation:** review the existing order-received template. Show product/image, batch, quantity, order code, deposit instructions and support. Explicitly state payment is unverified until matched to the bank.
- [ ] **E02 Campaign interest confirmation:** review the existing sender/template. Confirm selected product/estimated price, no purchase or payment, and accurate update-preference wording. Distinguish submission acknowledgement from email-ownership verification.
- [ ] **E03–E05 Payment emails:** approve deposit receipt, delivery-only balance request and delivery-only balance receipt. Include correct amounts, product image/details, support and a valid private payment link only where necessary.
- [ ] **E06 Readiness emails:** prepare separate collection and delivery variants. Supply actual collection location/hours, appointment instructions and delivery-confirmation/charge wording before publication. Never invent operational details.
- [ ] **E07 Weekly progress updates:** prepare a reusable draft. Four updates in the 30-day capacity model; stop/merge when obsolete and respect the approved communication preferences. Do not claim progress that has not occurred.
- [ ] **E08 Overdue/deadline reminders:** draft payment and collection variants. Collection timing must follow the current order's collection dates, not a blanket weekly schedule. Choose exact offsets and rescheduling/fee interactions later, with warnings before applicable fee/review deadlines.
- [ ] **E09–E10 Security emails:** draft owner verification and collector authorization/change/revocation notices, with no unnecessary customer information or reusable secrets exposed to collectors.
- [ ] **E11 Exception emails:** decide which cancellation/refund, failed-delivery, appointment-change and completed-handover acknowledgements are required for launch. Keep customer notification of a financial decision distinct from evidence of an actual refund.
- [ ] Marcus approves subjects, full text/HTML, terminology, support address, reply handling, privacy and any promotional language. Keep all unapproved new messages draft-only.
- [ ] Decide whether code-edited templates are sufficient for launch or an editable template interface is necessary. **A Zoho template editor/workflow handoff is not implemented by merely creating CRM records.** One system owns each email to avoid duplicate sends.
- [ ] Preview all approved drafts on mobile/desktop and with images disabled, long names/product names and missing optional fields. Use synthetic records, not real customer data.

Done when: approved versioned content exists for every launch event, required fields are validated, and no placeholder instruction or unapproved draft can reach customers.

## 2. Email sending, ownership and automation — Build; Joint acceptance

### Existing implementations: verify, do not assume missing

Order queue, five immediate order-email events, Zoho Mail authorization, dedicated Zoho Orders mapping and signed worker scheduling exist. Marcus previously reported successful email/CRM tests. The daily Google Sheets trigger was also reported installed. These facts do not prove every current production transition or revised implementation works automatically.

- [ ] Verify one new order triggers exactly one order acknowledgement **without terminal commands**, then each verified payment/readiness transition produces the correct email and CRM update.
- [ ] Verify one campaign lead receives exactly one acknowledgement, the admin delivery status is accurate, and CRM reflects the intended product/interest/consent. Confirm no-consent registration does not subscribe someone to marketing.
- [ ] Verify single-step registration: the initial optional marketing checkbox is recorded only for newly created contacts; repeats cannot overwrite existing contact/pick or reverse unsubscribe. Support handles changes. Do not label these records as verified inbox ownership. Order/payment/collector verification remains separate and unchanged.
- [ ] Review and activate the locally prepared bounded consumer for new-flow known-unsent interest confirmations, sharing V2 pacing and the existing email schedule. Historical queued/uncertain messages need separate admin review; do not bulk-reset their state.
- [ ] Complete producers/templates for weekly updates, owner OTPs, authorization notices and reminders. Runtime priority classification alone does not implement these events; unsupported events currently fail safely.
- [ ] Use immutable event IDs/deduplication and current-state eligibility before sending. Stop obsolete jobs after payment, refund, collection, cancellation, rescheduling or replaced links as appropriate. Never blindly replay an uncertain provider POST.
- [ ] Verify existing scheduled worker ticks and inspect HTTP/outbox outcomes, not only Cron's enqueue-success status. Reconcile old failed/review jobs before enabling any revised schedule.
- [ ] Confirm Zoho's actual automated-send allowance and usage policy, or approve a transactional sender. Weekly updates reduce volume but do not guarantee timely confirmations/OTPs at 50 new orders/hour. Do not raise limits based solely on the Mail subscription name.
- [ ] Add authenticated, deduplicated bounce/non-delivery evidence handling and a manual reconciliation path. Suspend affected notification-dependent fees; provider acceptance alone is insufficient proof of delivery.
- [ ] Verify hello@samasama.sg sender identity, replies and domain-authentication results in an owned test inbox, including failed/blocked-image cases. Earlier manual send/receive success is useful but does not cover every automated template.

Done when: approved events complete automatically within the agreed timing, failures are visible and recoverable, and retries do not duplicate messages or weaken identity/consent checks.

Named-collector follow-up: [replacement rollout and local test scope](named-collector-rollout.md). The previous pickup-code model has been removed locally. Deployment and controlled acceptance remain pending.

## 3. Collection, storage and payment security — Build; Admins procedures

Mandatory before enabling the affected new features; see [the security review](collection-hardening-review-2026-10-26.md). Keep incomplete capabilities explicitly disabled while preserving existing payment/handover protection.

- [ ] Validate the replacement name + original-photo-ID flow using controlled records. Pickup-code generation, storage and verification are removed; check one-use 24-hour owner links, rate limits, revocation and ID-required release instead.
- [ ] Validate the locally implemented one-use, 24-hour email-delivered owner form and fresh-link reissue for collector changes. Preserve safe revocation/recovery even if issuance is disabled.
- [ ] Invalidate authorizations on owner/email, fulfilment-method, readiness, refund/cancellation and other relevant state changes; test replace/revoke versus redemption.
- [ ] Ensure old/alternative fulfilment RPC paths cannot bypass storage, authorization or payment checks. Verify the complete SECURITY DEFINER chain, ownership, safe search paths, schema privileges and service-only access.
- [ ] Resolve stopped-clock accounting, fee-boundary timing after locks, credits/refunds following adjustments and notification/bounce holds. Do not silently erase a paid credit or resume a terminal clock.
- [ ] Independently suspend fee accrual and delegated collection without disabling payment or single-handover checks. Test controls during in-flight requests and rollback.
- [ ] Define the staff bank-verification procedure for deposit, balance and storage fees. **Actual funds must be matched before release**, including payment made at the warehouse. A screenshot, customer assertion or CRM status is insufficient.
- [ ] Define combined/partial/overpayments, erroneous verification, cancellation/resale decisions and actual refunds as controlled admin exceptions. Do not invent unsupported payment allocations or automatic financial actions.
- [ ] Supply final pickup location, hours and appointment handling; decide precise collection-reminder offsets and how changed dates affect reminders. Rescheduling alone must not silently waive/reset fees.
- [ ] Train admins on owner/delegate identity checks, quantity, all-items handover and duplicate-release blocking. A typed name alone is not an owner identity check.

Done when: the security review's mandatory cases have fail-closed regression tests and separate-session staging evidence; staff can complete or safely hold each exception.

## 4. Retention, privacy and emergency backup — Build + Admins

- [ ] Implement indexed, bounded collector cleanup using the confirmed later-of-two-dates rule, active-order protection and approved legal/dispute holds. Revoke credentials promptly on use/revocation/expiry without deleting financial evidence.
- [ ] Implement/administer explicit resolution or cancellation of failed email jobs. Decide a terminal payload-cleanup grace period; preserve minimal delivery/idempotency/audit records. Do not delete unresolved uncertainty or active payment access material.
- [x] **Apps Script latest-success retention implementation:** updated the live Code.gs on 24 November with atomic latest-success-only publication and ambiguous-response reconciliation. Next successful execution/workbook verification and historical-copy remediation remain open below.
- [ ] Review already-existing hidden previous tabs, abandoned staging tabs, workbook sharing and spreadsheet revision history. Present any required production cleanup for explicit approval; the latest-only policy is not permission to silently delete historical production data.
- [ ] Keep workbook access restricted to approved operational users; confirm authorized admins can find and open it. Verify daily trigger success, capture time and stale-backup warning.
- [x] Bounded export expiry migration applied on 18 November; existing fifteen-minute cleanup remains active. Two-hour retrieval expiry, authentication, cooldown, pagination and RLS preserved. Execution/backlog and recovery verification remain separate checks.
- [ ] Remove misleading warehouse release-clearance labels or prepare a coordinated export version with minimal storage-clearance information. Update SQL/Edge/Apps Script mappings and tests together; do not add credentials, pickup codes, collector contact or bank references to Sheets.
- [ ] Document outage procedure: Sheets helps locate/reconcile records; it does not authorize release when live payment/storage/authorization/duplicate-handover checks are unavailable.
- [ ] Verify private-link and payload redaction in actual hosting/CDN/observability/mail integrations using synthetic staging canaries. Application no-referrer headers alone do not prove infrastructure logs are safe.
- [ ] Confirm the previously exposed Zoho client secret was rotated, if not already done, and check secrets remain server-side/untracked. Verify rotation completion without displaying secret values.
- [ ] Verify recoverable Supabase backups cover orders, payments, policy acceptance, authorizations and audit tables. The latest-only spreadsheet cannot reconstruct deleted/corrupted historical records.

Done when: retention is bounded and approved, the last successful emergency copy survives failures, live checks remain authoritative, and recovery/redaction evidence is recorded.

## 5. Admin access, monitoring and capacity — Build + Admins + Marcus

- [x] Marcus confirms CEO individual admin access works (18 November).
- [ ] Separately verify sign-out, non-admin denial, account recovery and financial permissions match Marcus/CEO-only operational authority; no independent technical verification is implied by the access confirmation.
- [ ] Confirm secure admin authentication/session controls and permissions for financial adjustments and releases. Avoid shared credentials; consider stronger authentication for sensitive actions.
- [ ] Enable reviewed Operations health only after its SQL/runtime prerequisites and tests pass. Report backlog, oldest due job, failures/review, latency and missing worker heartbeats; include campaign-confirmation work too.
- [x] Marcus confirms daily operational responsibilities are assigned internally (18 November). Alert inbox agreed: hello@samasama.sg.
- [x] Controlled protected alert delivered to hello@samasama.sg and inbox receipt confirmed on 1 December.
- [x] Deploy the empty-response fix, activate the order worker gates and enable five-minute admin monitoring and backup reporting (3 December).
- [ ] Verify admin acknowledgement and the escalation procedure during a controlled exercise.
- [ ] Test bounded pagination/search, queue claims, shared provider limits, cleanup and contention at 100/500/1,000/2,000 synthetic orders. Local timing samples are not a production load guarantee.
- [ ] Confirm Vercel/Supabase launch upgrades, spend alerts, database/connection/egress headroom, provider budgets and the proposed transactional-mail channel. No paid resource is created by this checklist.
- [ ] Plan compatible worker cutover: pause old schedules, drain/reconcile in-flight work, migrate/deploy the compatible revision, validate, then activate reviewed limits/schedules. V1 direct send markers are incompatible with the V2 guards; simply toggling the app flag is not a complete rollback.

Done when: authorized staff can operate safely, failures reach a responsible person, and capacity/recovery are measured rather than inferred from the subscription tier.

## 6. Public site and complete journey acceptance — Joint

- [ ] Finalize real product/batch content, prices, stock/capacity, images and campaign copy; remove demo material. Verify generated batch links work for open batches and closed batches reject new submissions.
- [ ] Verify actual PayNow UEN/payee/QR and support contact in the deployed environment without exposing credentials. Confirm delivery wording says subject to confirmation and additional agreed charges.
- [ ] Review published privacy, collection/delivery, payment/refund and commercial terms against the implemented behavior. Preserve earlier acceptance versions; do not backfill acceptance for old orders.
- [ ] Test the current promotional subscription offer: required explicit consent for the reward, unchecked/duplicate/already-unsubscribed cases, acknowledgement/original eligible coupon, unsubscribe and provider failure. No reconfirmation is required. Verify already-issued codes retain their original validity after unsubscribe; ordinary non-offer registrations must follow their configured consent policy.
- [ ] Test order → acknowledgement → verified deposit → final quote/readiness → either collection desk balance verification and owner/delegate handover, or admin-queued delivery balance email/private link → verified funds → delivery. Verify CRM update and backup; self-collection must not receive the delivery-only balance request.
- [ ] Test zero balance, unpaid/refunded/legacy orders, expired/replaced links, changed collector/date, blocked/late notice, waived/storage-paid orders and two staff attempting the same handover. Partial collection remains unsupported unless separately implemented.
- [ ] Check mobile/desktop layout, keyboard/error states, search, images, support/reply links and private-page caching. Verify retrying a failed form does not duplicate the order or notification.
- [ ] Review page titles/social previews, canonical URLs, indexing/sitemap behavior and analytics/consent before traffic is directed to the site. Tracking must not collect private management/payment URLs.
- [ ] Reconcile old and new setup documents so stale “manual balance email” or “reminders enabled” instructions cannot mislead staff.

Done when: a controlled acceptance record shows the intended customer/admin journey and exceptions, with approved inbox tests and no real customer data used in test fixtures.

## 7. Final release — explicit approval required

- [ ] Present final code/SQL diff, resolved security findings, final email approvals, test results, configuration/permission evidence and remaining limitations.
- [ ] Verify a recoverable backup and documented cutover/rollback procedure; preserve current queue and financial records.
- [ ] Obtain separate approval before remote migrations, paid-resource/settings changes, deployment, controlled production sends or historical-data deletion.
- [ ] After approval, perform the planned release and controlled checks. Verify automatic email/CRM workers and the next backup succeed.
- [ ] Reopen the public homepage intentionally (`COMING_SOON_MODE=false` in the intended environment and a compatible deployment); test canonical HTTPS and protected admin access. Do not remove Coming Soon before release gates pass.
- [ ] Admins monitor the initial live window: paid/unpaid reconciliation, queue age, email failures, backup freshness, customer support and any held collections.

## Work that may follow launch if explicitly deferred/disabled

- Advanced role separation, a customer account area, a rich template editor and marketing segmentation/broadcast UI.
- Product/batch fields in the constrained Zoho Orders module if the dashboard/email remains sufficient.
- Automated bank reconciliation, payment gateway, partial/combined payment allocation, split handovers and carrier tracking.
- Advanced analytics/attribution or visual polish beyond the accepted public/admin journey.

A feature may be deferred only when the published promise, UI and operational process do not imply it works. Security, payment verification, required transactional messages and required pre-fee notices are not optional polish.

## Evidence and source documents

- [Named-collector replacement](named-collector-rollout.md)
- [Email draft register](customer-email-drafts.md)
- [Collection hardening review](collection-hardening-review-2026-10-26.md)
- [Performance/cost review and confirmed owner decisions](operations-performance-cost-review-2026-10-26.md)
- [Collection rollout draft](collection-delivery-rollout.md)
- [Existing order email/CRM setup](order-email-crm-setup.md)
- [Existing worker scheduling](order-worker-scheduling.md)
- [Zoho Mail setup](zoho-mail-setup.md)
- [Google Sheets backup setup](google-sheets-operations-backup.md)
- [Earlier order security review](order-security-review-2026-10-13.md)

Checklist assembled from local source/reviews and conversation confirmations. No production environment, account, inbox, sheet or live database was inspected while creating it. Do not mark an item complete solely because an old guide lists installation instructions or local tests pass.


### Operations alert smoke test — 1 December 2026
- Supabase Mail token refresh passed. One explicitly approved alert to hello@samasama.sg was accepted and recorded sent with a provider ID (20:32 Singapore); owner inbox confirmation pending. Do not resend.
- Temporary test gates restored: monitoring off/cron paused, shared email budget off, original customer-email cron active.
- Before recurring monitoring: fix/test the Edge RPC adapter's handling of successful empty responses; the finish RPC committed but produced a false record_acceptance 503. Backup-health reporting and regular monitoring activation remain separate tasks.


### Post-receipt process review — 1 December 2026
- Owner confirmed the alert arrived. Empty-success RPC fix prepared locally for alert completion and backup health acknowledgments; 148 offline tests and lint/type/diff checks pass. Separate Edge deployment approval required; no SQL needed for this fix.
- Before enabling operations: review disabled email/CRM runtime gates, enable intended monitoring expectations/schedule, verify the latest successful Google backup and reporting hook, resolve the two legacy campaign jobs and review sending capacity (current order-email path about 12/hour at five-minute scheduling). Full findings: `reviews/operations-process-review-2026-12-01.md`.

### Public visual review — 1 December 2026
- Local-only design gallery prepared at http://127.0.0.1:3117/design-review with fourteen public pages and desktop/mobile views. Shared palette, introduction layout, policy typography, campaign cards and support-page presentation updated locally. Coming-soon blocker retained; no deploy or SQL required yet.
- Review findings before opening: inconsistent collection/storage/cancellation and payment copy; fixed FAQ timeline/refund wording; newsletter placeholders; visible test batch; booking readiness; placeholder homepage tier markers. Details: `reviews/public-visual-review-2026-12-01.md`.
- Confirmed alert inbox receipt and prior operations work remain separate from this visual pass; do not bundle rollout/activation without review.

- Before removing coming-soon: read-only production-dependency audit flags installed Next.js 16.4.0 as critically affected. Prepare a patched-version upgrade and retest separately; no dependencies changed during visual work.

### Delivery, WhatsApp and PayNow details — 2 December 2026
- Owner approved hairdryer delivery S$15/unit and airfryer delivery S$20/unit, WhatsApp +65 9695 1883, PayNow recipient ONG & T. T. Trading PTE LTD / UEN 201605951MSMS. Local integration/preview prepared; no production changes or SQL needed.
- QR preserved exactly, locally decoded and matched to approved UEN; no fixed amount/reference. Deposit reference is 21 characters; balance reference including -BAL is 25. Verify the bank-resolved recipient before launch and align any existing PAYNOW_* Vercel overrides. Details: `order-payment-delivery-setup-2026-12-02.md`.
- Still retain manual bank verification, delivery confirmation, all worker/launch gates and unresolved policy-copy review. This setup is not permission to send customer mail or reopen the site.
