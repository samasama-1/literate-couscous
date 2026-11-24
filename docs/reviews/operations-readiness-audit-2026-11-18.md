# SamaSama operations readiness audit

18 November 2026 · Asia/Singapore · local source review only

## Outcome and scope

Operational ownership is settled. Runtime safeguards exist locally, but unattended operation is not yet evidenced as launch-ready: alerting, recovery, retention alignment and actual scheduler/provider capacity need work. No production database, Vercel/Supabase settings, Google Sheet, provider accounts or inboxes were inspected or changed. Previous user-reported successful tests remain useful reports, not verification of the current release. The separately published Sites walkthrough is a simulation and does not establish deployment of the real app.

Confirmed by Marcus: CEO individual dashboard access works; daily duties assigned internally; alerts to hello@samasama.sg; bank verification/exceptions/refunds by Marcus and CEO; delivery coordinated by Marcus; provider upgrades planned this week. Recovery access was acknowledged, not tested. Do not ask for already-settled duties again.

## Findings

### O1 — High: no dedicated operations alert pipeline found

Files: `src/lib/operations/telemetry.ts`, `src/app/admin/operations/page.tsx`, `src/app/admin/campaigns/mail/page.tsx`, `src/app/api/internal/order-integrations/route.ts`.

Existing code emits redacted worker/request metrics and displays order queue counts, oldest jobs, last-hour metrics and provider budgets. Campaign report shows its worker heartbeat/next candidate and a capped recent sample. No dedicated threshold evaluation, durable incident state, alert outbox, deduplication/cooldown, acknowledgement/recovery notification or confirmed sending to hello@samasama.sg was found. Inline UI role=alert is not an operational email alert. A selected destination does not configure delivery. Metrics cover selected actions/workers, not all website requests.

Before unattended launch: implement or configure an independently running monitor for missed worker ticks, stuck due work, uncertain/failed jobs and stale exports. Use fixed labels/counts/times with authenticated admin links, no recipients, payment/collection URLs or raw errors. Proposed initial thresholds, not activated: last completed tick >15 min for a five-minute schedule or >5 min for a one-minute schedule; due order/security jobs >15 min; new uncertain sends immediately; failed export immediately and no successful capture >30 h. Routine-mail age needs an approved expectation because provider quotas may legitimately defer it. Suppress alerts for intentionally paused lanes; alert once per incident, periodic escalation, then resolution. Report unavailable metrics as unknown, not healthy.

Do not depend exclusively on the same worker/Zoho sender being monitored; a broken route or Zoho outage could prevent its own alert. hello@samasama.sg is itself a Zoho inbox, so an independent notification/visibility path remains important. No secret or customer data should be exposed by monitoring.

### O2 — High: deployed scheduler/capacity not verified, local defaults may under-drain launch traffic

Files: `database/sql/order_worker_schedule.sql`, `database/sql/order_worker_schedule_activate.sql`, `database/sql/order_worker_schedule_v2.sql`, `database/sql/order_operations_runtime.sql`, `src/lib/order-integrations/worker.ts`.

V1 definitions use two five-minute jobs; the separate V2 file creates different one-minute jobs paused. Do not activate both. Signatures are channel-bound, expire and require atomic invocation consumption; Vault secret stays out of pg_net headers. V2 private send budgets start disabled on first install; local email defaults are 40/hour and minimum gap 60 seconds. They are defaults, not observed live configuration. The user previously saved Vault and reported schedules working, but current cron activation/last runs/provider budgets are not independently verified.

With a 60-second send gap and a short worker invocation, a five-minute tick normally permits only one immediate send (about 12/hour), even though ten jobs are claimed. One-minute ticks can still be constrained by the 40/hour default. This is a planning illustration, not a measured capacity guarantee. At 50 new orders/hour, acknowledgements alone can exceed that default; deposit receipts and other lifecycle emails add demand. Campaign mail shares the budget, while urgent/security lanes retain priority. Claims per run are not guaranteed deliveries.

Before public launch: obtain actual provider plans/allowed sending rates after upgrade; confirm route timeout support, deployed version/flags, exactly one active schedule per channel, signed requests returning success and fresh worker completion. Choose realistic delivery-time expectations and provider budgets; do not simply raise quotas to empty a queue. Preserve security/urgent reservations. No new schedule or capacity increase approved by this audit.

### O3 — High: spreadsheet retention conflicts with latest-success-only policy

Files: `integrations/google-sheets/Code.gs:runDailyExport`, `docs/google-sheets-operations-backup.md`.

Good: a script lock, immutable paginated snapshot, time/row limits, restricted-sharing checks and one atomic publish of both tabs/status. Bad: success deletes an older '(previous)' pair, renames the current pair to hidden '(previous)', then publishes new tabs. The workbook therefore keeps the current plus one hidden previous dataset, not just the latest successful copy. Hidden tabs are not an access boundary; revision history is separate. Trigger installation uses approximately 00:30 Singapore time, owned by its creator. It does not prove the trigger ran recently or alerts reach the operations inbox.

Before calling retention complete: prepare/test latest-success-only publication preserving the last good dataset until validated atomic replacement, including ambiguous API responses. Propose any existing-tab/revision/access cleanup separately; do not delete production data during this review. Verify Export Status capture time, trigger owner and executions, authorised staff access, per-file app authorization and Restricted sharing. Native Google failure emails may go to the trigger owner; selecting hello@samasama.sg in the app does not reroute them.

### O4 — Medium, fix before launch volume: expired export deletion is unbounded

Files: `database/sql/operations_export.sql:cleanup_operations_exports,start_operations_export`, `database/sql/operations_export_schedule.sql`.

The expiry index, two-hour retrieval limit, five-minute cooldown, twelve-active-snapshot bound, max-50,000 rows per dataset, advisory lock and 15-minute cleanup schedule exist. However cleanup deletes every expired snapshot in one statement and cascading rows, and start_operations_export does the same before every new export. The active bound does not bound the row deletion left after outages. The cleanup/export share a lock, so large maintenance can delay the backup. Installation of operations_export_schedule.sql schedules active work, unlike the paused runtime/collector cleanup files.

Prepare a compatible separately reviewed migration: delete export rows in indexed bounded batches with short timeouts/SKIP LOCKED, then remove empty expired snapshot headers in a bounded batch. Avoid the unbounded cascade in export startup; leave retrieval expiry and cooldown intact. Prefer scheduled maintenance to export-request cleanup; if a safety maintenance action is retained in the request it must have a strict bound. Preserve schema profile/mapping, RLS, auth, pagination and snapshot immutability. No remote SQL applied.

### O5 — High for warehouse operation: exported 'ready_for_handover' is not authoritative clearance

Files: `database/sql/operations_export.sql:start_operations_export`, `integrations/google-sheets/Code.gs:EXPORT_TABS`, `src/components/admin/CollectionHandoverPanel.tsx`, `database/sql/collection_named_authorisation.sql`.

The exported Handover clearance calculation covers payment/readiness but does not establish live identity, current delegated authority, duplicate handover or current storage/other holds. A daily copy can be stale. Do not release stock on this label, even during an outage. The existing live dashboard has stronger controls.

Before warehouse use: align the label/versioned SQL/Edge/Apps Script contract to a non-authorising operational indicator, or clearly remove the misleading clearance claim. If a minimal storage indicator is added, it is still a snapshot, not offline release authority. During outages pause payment verification and handover, keep goods, record order-code/time/staff/request in a restricted incident log, then reconcile on recovery. Do not bypass live safety checks to continue collections.

### O6 — Medium: retention functions exist, active cleanup and terminal job policy remain unverified

Files: `database/sql/order_operations_runtime.sql:cleanup_order_runtime`, `database/sql/order_runtime_cleanup_schedule.sql`, `database/sql/collection_named_authorisation.sql:cleanup_named_collectors`, `database/sql/collection_named_cleanup_schedule.sql`, `src/lib/order-integrations/worker.ts`.

Runtime cleanup is bounded (up to 500 default per category), with short lock timeout and SKIP LOCKED; collector cleanup is similarly bounded, indexed and respects retention holds. Both schedule installers create PAUSED jobs. Campaign rate-key cleanup runs only when its retry worker is enabled/ticking. No activation can be inferred from files existing. The local collector trigger sets cleanup_after to 14 days after the later of readiness and fulfilment/refund handling; active unfulfilled/unrefunded collectors are not assigned this terminal deadline. Verify the installed version and retention holds before enabling cleanup.

Sent/skipped order jobs clear payloads. Failed/review jobs retain details for investigation; no approved grace period for resolved/cancelled terminal payload cleanup is implemented. Retain unresolved uncertainty and financial/audit/idempotency evidence. Before retention completion: verify actual cleanup schedules/executions, approve a grace period after terminal resolution and implement bounded personal-payload cleanup without deleting required audit records. Do not delete jobs wholesale.

### O7 — High for operational recovery: no verified database restore or uncertain-send recovery runbook

Files: `docs/order-email-crm-setup.md`, `docs/google-sheets-operations-backup.md`, `src/lib/order-integrations/worker.ts`, `src/lib/order-integrations/policy.ts`.

Good: bounded preparation retries, lease-safe claims, relevance/revision checks, exclusive pre-POST marker and uncertain POST quarantine. But there is deliberately no force-resend control, and no complete approved operator resolution flow was found. Provider acceptance is not proof of inbox delivery. CRM updates suppress workflows in the existing integration, but still reconcile actual provider records before retrying uncertainty.

Before unattended launch: document known-unsent recovery versus accepted/uncertain outcomes; reconcile provider IDs/Sent/CRM, then use a separately reviewed guarded resolution operation. Never reset send markers or bulk replay jobs. Test database backup/restore with a selected consistent backup, encryption/access control, finance/audit records, sequences/relationships and queue/provider reconciliation BEFORE workers resume. A Sheet is neither a consistent full database backup nor a restore source for private authorisations, accepted policies or complete payment audit. Recovery provider access/backup plan/restore point remain unverified after upgrades; record RPO/RTO as measured outcomes, not promises.

### O8 — Medium: operational authority is not separated into financial roles

Files: `src/lib/adminAuth.ts`, `src/app/actions/order-operations.ts`, `src/app/actions/collections.ts`, `src/app/actions/discounts.ts`.

verifyAdminAccess authenticates a user and checks one ADMIN_EMAILS allowlist. There is no separate CEO/Marcus finance role gate in that helper. This matches the stated authority only if every account granted sensitive actions is one of those two. Before adding other admins, either restrict their sensitive actions using a financial allowlist/role or retain sensitive dashboard access only for Marcus/CEO. Confirm actual deployed allowlist privately; do not paste account secrets. Separate audit tests for denied non-admin and finance-denied staff should accompany role expansion.

### O9 — Medium: infrastructure logging, secret rotation and provider recovery access not evidenced

Application logs inspected use fixed labels/counts, provider bodies are suppressed and private pages have application protections. These do not prove CDN/hosting/observability/mail logs redact query/path tokens or that the Zoho client secret previously shown in a screenshot was rotated. Confirm privately without revealing values. Use synthetic canary links to validate infrastructure retention/redaction after approval. Confirm CEO access and recovery/MFA for Vercel, Supabase, Zoho and Google; do not share credentials or disable MFA to create a fallback.

## Recommended implementation order

1. Prepare independent redacted operations alerts and acknowledgement/escalation reporting for hello@samasama.sg, including cron/worker/backup failure and unknown-state handling. Exact delivery-time thresholds above are proposals to review.
2. Prepare compatible bounded export cleanup, latest-success-only Sheet publication and non-authorising warehouse status together, with failure/ambiguous-publish tests. Historical cleanup stays approval-only.
3. Prepare known-unsent/uncertain-send recovery runbook and guarded terminal-resolution design, then a full database-backup/restore exercise with schedules paused. Approve terminal payload retention.
4. After upgrades, obtain safe screenshots/results for active cron names/schedules/last runs, provider budgets, Operations health, campaign mail heartbeat and Sheet status/sharing. Do not request secrets, customer rows or private URLs.
5. Perform agreed controlled inbox/CRM/order/backup/outage checks before public opening. Keep new email flag off while payment/location inputs are missing; fees remain held. All production SQL, settings, emails, Sheet edits or data deletion still require separate authorization.

## Local validation

36 tests passed, zero failures: order runtime, signed scheduling, integrations, export snapshot/ACL/pagination/concurrency/expiry, diagnostics/minimization and named collection. Command used the external-network blocking import and disposable local fixtures only. Tests establish current local regression behavior, including the retained previous-tab/clearance design; they do NOT establish that these flagged designs meet the latest policies or that remote cron/alerts/backups work. No provider bills, production credentials, customer records or real inboxes were accessed.


## Optional safe evidence to collect later

The prepared `database/sql/operations_readiness_preflight.sql` is metadata-only and read-only. It reports installed extensions, function ownership/search_path/ACLs and private-table RLS, without querying secrets/customer data or running cleanup/worker RPCs. Both V1 and V2 dispatch functions may exist; this does not mean both schedules should be active. A missing optional V2 dispatcher is not by itself a broken active V1 schedule. Review the selected rollout rather than activating everything.

After confirming Cron exists, owner-run read-only schedule evidence can use:

```sql
SELECT jobname,schedule,active
FROM cron.job
WHERE jobname IN ('samasama-order-email','samasama-order-crm',
 'samasama-order-v2-email','samasama-order-v2-crm',
 'samasama-runtime-cleanup','samasama-named-collector-cleanup',
 'operations-export-expiry-cleanup')
ORDER BY jobname;
```

Do not include command text, HTTP headers, Vault content or net response bodies in shared screenshots. This audit did not execute these checks remotely. Metadata alone does not prove recent successful execution, provider allowance or recovery. Obtain current Operations health/campaign worker and Sheet Export Status screens separately after configuration review.
