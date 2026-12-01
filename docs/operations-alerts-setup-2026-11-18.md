# Operations alerts — setup and safe activation

18 November 2026 · prepared locally only. No SQL, schedules, Edge deployment, Apps Script changes, settings, customer/admin messages or provider-account actions were applied remotely.

## Implemented rules

All messages go only to hello@samasama.sg, grouped in one summary per monitor pass. New open incidents notify once; while unresolved they remind after one hour; cleared incidents previously notified generate a recovery notice. At most ten fixed incident categories; no customer identifiers, private links, headers, raw query/provider errors or credentials in alerts. Admins review `/admin/operations`, acknowledge ownership there and resolve the underlying condition. Acknowledgement does not mark a problem fixed or stop hourly reminders.

| Incident | Rule |
|---|---|
| Email/CRM worker stale | No completed worker metric for >15 minutes (five-minute schedule) or >5 minutes (one-minute schedule), for an expected channel with an enabled runtime budget. Initial missing heartbeat uses configured started_at for grace. |
| Important emails delayed | An order security/lifecycle email has been due for >15 minutes, even if a worker was deliberately paused. Future scheduled work does not count. |
| Jobs failed | Failed order/CRM queue count, or a campaign acknowledgement exhausted its six safe claims and is not sent/skipped. |
| Send uncertain | Order/CRM queue in review, or unsent campaign outcome unknown for >10 minutes. Never alert ordinary in-flight pre-POST preparation as an uncertain failure. |
| Campaign heartbeat/due work | When campaign consumer is explicitly expected: same heartbeat thresholds, or safely-retriable acknowledgement overdue >15 minutes. |
| Backup unknown / stale / failed | No successful publication report; successful snapshot capture >30 hours old; or latest Google attempt reported failed. Snapshot creation alone is not success. |
| Recovery | Previously notified condition clears on a later evaluation. |

Missing/unreadable monitoring state returns generic HTTP 503 and an unknown state in the dashboard. It **cannot reliably email when Supabase itself is unavailable**. This implementation does not ingest all hosting HTTP logs; worker/request failures beyond these signals need independent provider monitoring. These limits are explicit, not a claim of complete outage detection.

## Independence, budgets and cost

Supabase Cron invokes a separate operations-alerts Edge Function every five minutes; it does not need the Next.js worker route to be running. Channel-bound HMAC signatures last five minutes and require an atomic one-use invocation record. Raw Vault/monitor secrets never enter pg_net headers. Auth happens before any DB/provider request. Only the dedicated function has JWT checking disabled; its own authentication remains mandatory.

Zoho token refresh and message transport are reused from the existing dependency-free Singapore mail transport. Credentials must separately be configured in Edge Function secrets; the function does not read Vercel env. The message claims the same private email budget at lifecycle priority, preserving the security reservation. Budget exhaustion or a disabled email budget defers notification; it does not weaken limits to get an alert out. One grouped message maximum per invocation, only if incidents are due. No added customer-facing DB work.

Normal five-minute schedule = 288 invocations/day (~8,640 in 30 days), fixed rule/incident lookups per tick, latest metric per kind and indexed LIMIT 1 overdue checks. Queue counts use existing counters; no full order/event scans. Unchanged incidents produce no new outbox row until a reminder is due. Budget for up to about 13 small row updates per normal tick (dispatch/claim, evaluation timestamp and ten existing incident timestamps), roughly 3,744/day, plus incident transitions and send bookkeeping. This is a source-based upper planning estimate for normal ticks, not measured provider billing; monitor-only state is small and fixed-category. Missing runtime counter readiness fails closed as monitoring unavailable. Background cleanup removes at most 100 sent alert records older than 30 days/pass; failed/review notices are retained. Alert delivery is serialized, with known-unsent retry and exclusive pre-POST state. Uncertain notification outcomes stop subsequent sends pending operator reconciliation; do not blindly replay them.

Email to a Zoho inbox cannot notify through a full Zoho outage. Before declaring alerts launch-ready, configure an independent external health check/secondary visibility path for the monitor function/cron, plus backup freshness. Do not store raw monitor signatures or use an anonymous endpoint exposing customer data. An external probe must use an approved safe health contract; this signed POST endpoint is not an anonymous uptime page. No external monitoring vendor or alternate destination has been selected/configured.

## Files

- `database/sql/operations_alerts.sql`: private RLS tables, safe SECURITY DEFINER service-only evaluation/claim/send/result/report/ack functions; bounded/indexed operations.
- `database/sql/operations_alert_schedule.sql`: postgres-only Vault dispatcher and PAUSED cron installer. No activation.
- `supabase/functions/operations-alerts/index.ts`, `handler.mjs`: authenticated monitor and separately authenticated minimal backup result reporting.
- `integrations/google-sheets/Code.gs`: optional `OPERATIONS_ALERT_REPORTING` hook after atomic publication or failure; reporting failure cannot roll back/delete/retry a published backup. Default off. Existing export authentication, pagination and snapshot protections unchanged.
- `src/components/admin/OperationsAlerts.tsx`, `src/app/actions/operations-alerts.ts`, operations page: admin-only status and acknowledgement. No credential/private payload display. Existing admin allowlist determines who may acknowledge.

The latest-only Sheet retention and unbounded expiry fixes remain separate open audit items; this feature does not silently delete historical sheets or change export clearance mappings.

## Settings (never paste values into chat)

Supabase Edge secrets:
- New `OPERATIONS_ALERT_SECRET`: dedicated random lowercase 64-hex value; NOT ORDER_WORKER_SECRET, export key or link encryption key.
- New `OPERATIONS_ALERTS_ENABLED`: default absent/false until approved activation.
- Existing export secret value in `OPERATIONS_EXPORT_SECRET`, used only by `/operations-alerts/backup-status` for reporting, not monitor invocation.
- Existing `ZOHO_MAIL_CLIENT_ID`, `ZOHO_MAIL_CLIENT_SECRET`, `ZOHO_MAIL_REFRESH_TOKEN`, `ZOHO_MAIL_ACCOUNT_ID` for the confirmed hello@samasama.sg account. No extra OAuth scopes. Supabase URL/service role are Edge server environment only.

Supabase Vault: new `operations_alert_secret`, matching Edge's dedicated monitor secret. SQL controls initially disabled with all worker expectations false. Configure canonical `https://<project>.supabase.co/functions/v1/operations-alerts`, correct active cadence, expected email/CRM channels and campaign consumer **from actual deployed flags**, then set started_at at activation. Do not silently unpause order workers or provider budgets.

Vercel: new `OPERATIONS_ALERTS_INSTALLED=true` only after SQL and compatible dashboard source installed. It shows status; it does not activate sends.

Google Apps Script Script Properties: new `OPERATIONS_ALERT_REPORTING=true` only after the report endpoint/SQL is available; otherwise leave absent/false. Hook uses the existing validated export URL's same project and same export credential, without giving it order/payment mutations. It reports only outcome, UTC attempt timestamp and snapshot UUID. DB validates a successful snapshot exists, is profile v3/not expired and has populated row counts; actual Google publication remains a trusted caller attestation. Failed reporting is generic and doesn't replace the last successful workbook. An ambiguous Google publish may report failure and needs reconciliation. Reports older than 30 minutes/future >30 seconds are rejected; same-attempt failure cannot overwrite a successful report.

## Activation order — owner approval still required

1. Finish actual provider plans/budgets and review diff/security. Keep new monitor send flag and DB controls off.
2. Apply operations_alerts.sql after current runtime/campaign/export schema, as postgres; verify private table RLS, postgres ownership, safe search_path and no anon/auth EXECUTE. Service role has RPC access only, no direct table access. Apply schedule installer separately after Cron/pg_net/Vault; verify `samasama-operations-monitor` is **paused**.
3. Configure secrets privately, deploy only the new Edge Function, deploy dashboard source/installed flag. Deployment alone does not apply SQL or enable cron. Do not change existing worker/export auth settings.
4. Update Apps Script with the optional reporting hook and property. After an authorised real export, check actual Sheet success timestamp and dashboard backup-health receipt. Before that, backup unknown is correct.
5. Configure expectations/cadence/canonical URL to match production; confirm shared mail budget, choose independent fallback and validate ownership/recovery. Then enable Edge flag, DB controls and only the monitor cron through separately approved actions.
6. Authorised test in controlled conditions: stale tick/overdue job, failed/uncertain case, report failure/staleness, once/hour dedup, recovery and acknowledgement. Check real hello inbox plus dashboard. Confirm no private data or duplicate POSTs. Do not fabricate live financial/customer events just to trigger an alert.

Pause: disable the monitor cron, DB enabled control and Edge flag. An already-started request may finish. This does not pause customer/order workers or remove incident data. Preserve unknown sends. Re-enabling must reconcile preparing/sending/review/failed notices and update expected settings; do not reset idempotency markers to force a test.

## Recovery limitations

No general force-resend or incident-delete control is added. Known-unsent alert preparation errors retry up to five failures (budget deferrals do not use that allowance); old sending leases become review. Reconcile provider records before a separately reviewed recovery of held notices. Independent fallback, whole-site failed-request telemetry, terminal failed-job retention, database restore test, latest-only Sheet publication and bounded export expiry remain pending. Marking an incident acknowledged is not authority to release unpaid goods or override collection checks.

## Local validation — 18 November

- Full repository suite: **138 passed, zero failed**, with outbound fetch/socket access blocked.
- ESLint, TypeScript, production Next.js webpack build and `git diff --check` passed.
- New tests exercise bad/missing/expired signatures, replay rejection, malformed/oversized payloads, RPC failure, fixed/redacted grouped messages, pre-send budget/lease guards, known-unsent retry exhaustion, uncertain-send hold, acknowledgement, hourly dedup/recovery, backup attestation and private RPC/RLS metadata. SQL applies twice against an isolated PGlite fixture. Apps Script mock tests verify reporting is opt-in, follows successful atomic publication, contains no customer payload and cannot invalidate the published workbook.
- SQL tests use a local schema fixture and stub capacity provider; they do not prove production schema compatibility or real concurrent PostgreSQL lock scheduling. Existing runtime tests cover the shared capacity implementation separately. No real Cron/pg_net dispatch, Deno Edge deployment/build, Zoho token/send, Google write or live recovery test was run. Those remain explicit rollout acceptance checks.
- No commit, push, deployment, remote SQL, settings change, customer/admin email or production data modification performed. Existing unrelated working-tree changes were preserved.

## Approved Edge deployment — 24 November 2026

Marcus explicitly approved deployment, reporting that secrets had been configured previously. Deployed **only operations-alerts**, version 1, to project `slsbdpfocmotilvdbmwk` using server-side bundling (`--use-api`). Supabase reports the function deployment ACTIVE and function-specific `verify_jwt=false`; the mandatory application HMAC/export-secret authentication remains in place. ACTIVE here means deployed, not that monitoring/sending is enabled. The bundled assets were index.ts, handler.mjs and the existing pure Zoho transport. No other Edge function was deployed or pruned.

Read-only checks before deployment confirmed DB monitoring disabled, URL unset, all three channel expectations false, the five-minute operations-monitor cron paused, and no Vault secret named `operations_alert_secret`. Supabase secret-name metadata confirmed `OPERATIONS_EXPORT_SECRET` exists, but **OPERATIONS_ALERT_SECRET, ZOHO_MAIL_CLIENT_ID, ZOHO_MAIL_CLIENT_SECRET, ZOHO_MAIL_REFRESH_TOKEN and ZOHO_MAIL_ACCOUNT_ID are absent from Edge secrets**. OPERATIONS_ALERTS_ENABLED is absent, so the Edge send flag defaults false. No credential values were retrieved or printed. Existing Vercel values are not automatically available to this Edge function.

Four local alert tests passed with outbound network blocked. After deployment, credential-free probes returned the exact fixed expected responses: GET root 405/POST required, unsigned POST root 503/Monitor not configured, unsigned POST backup-status 401/Unauthorized. These confirm the deployed module boots and the unconfigured/unauthorized paths fail closed. No valid monitor signature/export credential was sent, no DB RPC or email was invoked by the probes, and no cron was activated. These checks do not prove authenticated sending or backup reporting.

Endpoint: `https://slsbdpfocmotilvdbmwk.supabase.co/functions/v1/operations-alerts`. Next steps: privately configure the five missing Edge secrets and matching dedicated Vault secret; configure monitor URL/channel expectations/cadence and approved shared budget; obtain explicit activation/test-send approval, then verify inbox/dedup/recovery and external fallback. No SQL changes, dashboard deployment, Vercel settings, Google properties, provider upgrades, worker/cleanup schedule changes or Git commit/push performed in this deployment step.

Source hashes: index.ts `f575d01edffe8fe6efb2999bc7385ad8d3192ce2cc9c4baede2e9873e5698567`; handler.mjs `e6231b5476c6808a6b76268fca00317cfda2543d64d396a4e6e183ff6e464eb2`.

## Secret-presence verification and Vault name correction — 24 November 2026

After Marcus completed setup, secret-name metadata confirms all six required Edge entries now exist: OPERATIONS_ALERT_SECRET, OPERATIONS_EXPORT_SECRET and the four ZOHO_MAIL_* credentials. OPERATIONS_ALERTS_ENABLED remains absent, hence defaults false. No values were retrieved or printed; presence does not prove credential validity or matching Edge/Vault values.

The Vault entry was initially named `opertaions_alert_secret`. Corrected only its name to `operations_alert_secret` using `vault.update_secret` with new_name only; no replacement secret value or permission expansion. The initial attempt to lock the Vault row directly was denied and rolled back; the supported update function succeeded. Readback shows the correctly named entry.

Monitoring controls remain disabled, URL/expectations unset and the five-minute monitor cron paused. No signed dispatch, email, alert evaluation, credential-value read, Vercel change or activation was performed. Next requires controlled authentication/provider verification, actual worker-cadence/budget configuration, external fallback and separately approved send/activation. Earlier missing-secret findings are superseded by this presence check.

## One-time test preflight — 24 November 2026

Marcus approved a one-time hello@samasama.sg alert test with the monitor cron left paused. Read-only preflight found the shared email runtime budget disabled (existing limit 40/hour, urgent reserve 10, security reserve 5, minimum gap 60 seconds, current hourly usage zero). Runtime counts are ready; the alert outbox is empty; backup publication health is unknown. Aggregate email counts showed only four sent and four skipped lifecycle jobs, no pending/processing customer jobs, no campaign acknowledgement due, and the existing five-minute customer email cron active. No customer payloads were read.

Completed a credential-free-at-the-model authentication proof: Supabase generated a short-lived HMAC internally from Vault and queued a POST with an intentionally invalid setup payload. HTTP 400 with the exact Invalid request response confirmed the Edge accepted the signature and rejected the payload before claim/evaluation/provider operations. Thus Edge/Vault alert secrets match. The raw secret/signature/headers were not printed. No delivery job or test email was created; Zoho authentication/sending has NOT yet been verified.

The actual email test is not complete: the shared mail gate is off. No gate, control, URL, expectation, Edge enable flag or cron was changed. Before completing the test, obtain confirmation for the additionally discovered shared-gate change: temporarily pause the active customer email cron, recheck no active/pending/due customer mail, enable the existing budget without increasing limits/reserves, enable the monitor for one manual signed dispatch, then restore its prior disabled state, restore the shared budget to disabled, and restore the customer cron's prior active state. Keep the operations-monitor cron paused throughout. Record provider acceptance separately from human inbox receipt and never retry an uncertain POST blindly. If any precondition changes, stop and restore rather than enabling routine customer delivery.

## Dispatcher correction and safe preparation diagnostics — 24 November 2026

Marcus approved temporary pause of customer email scheduling and enabling the existing shared budget only for the isolated one-time test, restoring both afterward. A dispatch attempt failed before enqueue because PL/pgSQL variable `issued` conflicted with the same-named column in its dedup check (SQLSTATE 42702). Applied `operations_alert_dispatch_fix.sql`: qualify `d.singleton`/`d.issued` only; safe source-version guard, postgres ownership and no public/service EXECUTE retained. No schedule was activated by that fix. A rollback-only stage probe identified the fault without committing queued HTTP work. A new PGlite test invokes the real dispatcher body with mocked transport, including dedup/disabled behavior/ACL and no raw secret in queued headers.

The next signed dispatch reached Edge and evaluated the genuine backup_unknown incident, but returned HTTP 503 before its send marker. The alert remained known-unsent/queued with one preparation failure and started_at NULL; no provider acceptance. Shared budget, monitor controls and original customer cron were restored; Edge flag reset false and monitor cron remained paused. No customer work was pending during the isolated window.

Deployed an operations-alerts diagnostic revision that exposes only fixed authenticated failure stages and allowlisted MailError codes (never provider bodies, tokens, SQL errors or customer data). Authentication, one-use dispatch, budgets, cooldowns, leases, send markers and uncertain-send hold remain unchanged. Added tests for allowlisting/redaction. **143 repository tests and lint/diff checks passed**, external network blocked for tests. Live retry is restricted to the existing provably unsent job after its natural five-minute available_at; no cooldown/attempt reset or blind retry is authorized. Final provider outcome/restored-state evidence follows separately.

Diagnostic handler source SHA-256: `08370a969dee2f09cd1abc0782e99b005c2d377f03f84158142fd808a846172a`. This supersedes the original deployed handler hash above.

## Isolated test result and restored settings — 24 November 2026

Completed the approved configuration isolation and diagnostic attempts, but **no alert email was sent**. After the dispatcher correction, request 19652 failed during preparation, safely queued the same known-unsent alert and set its five-minute retry delay. Deployed fixed, allowlisted authenticated diagnostics and respected that delay before reusing the same delivery (no attempt/cooldown reset, no new duplicate job). Request 19655 returned HTTP 503 with `stage=mail_preparation`, `code=MAIL_REFRESH_FAILED`. This code identifies failure to obtain a usable Zoho access token, not a successful provider POST; it can cover invalid/mismatched client/token configuration or a refresh transport/provider failure. No raw Zoho error/token was returned or logged.

Final metadata confirms: delivery queued with two preparation failures, started_at NULL, no provider acceptance, shared email usage zero. Customer email cron restored active every five minutes; shared email budget restored disabled; monitor controls disabled, prior URL/started_at restored; monitor cron still paused; Edge OPERATIONS_ALERTS_ENABLED explicitly false. Other worker/campaign/cleanup settings, Vercel credentials, Google data and customer order records were not changed. The known-unsent row is retained for guarded recovery, with no automatic retries while monitoring is off. No further retry until credentials/provider failure are addressed.

Owner action: verify Supabase ZOHO_MAIL_CLIENT_ID and ZOHO_MAIL_CLIENT_SECRET against the existing dedicated Mail application, and obtain/re-save a ZOHO_MAIL_REFRESH_TOKEN issued for that SAME client and Singapore Mail account using the existing admin Mail authorization flow. Do not use CRM credentials, regenerate the working client secret, expose values in chat/logs, or change working Vercel credentials merely to troubleshoot this separate Edge configuration. A successful website authorization does not validate a different client secret/token saved in Supabase. After correction, perform another explicitly controlled check; provider acceptance and inbox receipt remain unverified launch gates.

Local validation for the dispatcher fix plus diagnostics: **143 tests passed, lint and diff checks passed**. No Git commit/push performed.
