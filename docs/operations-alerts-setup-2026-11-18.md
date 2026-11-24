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
