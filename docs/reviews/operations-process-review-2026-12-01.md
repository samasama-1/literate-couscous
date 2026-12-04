# Operations process review — 1 December 2026

Scope: Mail/CRM worker scheduling, operations alerts and Google backup reporting. Read-only production metadata and safe local tests; no additional sends, remote SQL updates, deployment or production settings changes during this review. Marcus confirmed receipt of the single previously approved alert at hello@samasama.sg.

## Findings and actions

| Priority | Finding | Required action |
| --- | --- | --- |
| Before recurring alerts/reporting | Edge RPC transport parsed every successful response as JSON. The void `finish_operations_alert` committed provider acceptance, but an empty response produced a false HTTP 503. `record_operations_backup` has the same void return type and could also be falsely reported as failed. | Local fix prepared in `supabase/functions/operations-alerts/rpc.mjs` and wired through `index.ts`. Accept empty successful responses only for the two known void RPCs; retain explicit result requirements for authorization/send guards. Deploy only with separate approval. Never replay the already-sent test. |
| Before public operation | Email and CRM cron schedules are active every five minutes and worker metrics are recent, but both database runtime gates are disabled. A live schedule is not evidence that queued work can be sent/synced. | Review the deployment flags and remaining launch gates, then separately approve runtime activation. Do not silently enable as part of this review. |
| Before relying on alerts | Monitoring is disabled, its cron is paused and all expected-worker flags are false. | After the response fix, configure expectations for actual enabled workers, approve activation and verify health/recovery behavior. Keep customer sends independently controlled. |
| Before claiming backup coverage | No row exists in `operations_backup_health`. No current short-lived export snapshot exists, but that does not prove a Google backup failure: snapshots expire after two hours and are cleaned. | Verify the latest successful Google workbook/export execution directly; then enable the optional status-reporting hook with approval. Confirm a successful publication produces a health record. The browser connection was unavailable during this review, so current Google execution/workbook status was not independently verified. |
| Before retrying campaign mail | Two legacy campaign confirmations remain queued, unattempted, without the V2 registration marker/outcome required by the current worker. They are not currently eligible. | Review their purpose and approve cancellation or a controlled migration if needed. Do not convert or bulk retry them automatically. No customer details were read. |
| Capacity before launch | V2 order-email claims allow one job per run when the mailbox minimum gap is nonzero. Five-minute scheduling plus the current 60-second gap therefore caps this order-email path at about 12 jobs/hour, even though the nominal shared budget is 40/hour. Campaigns/alerts also share mailbox capacity. | Confirm launch volume against emails per order, provider allowance and hosting plan. Consider separately reviewed one-minute scheduling (at most 40/hour under the current budget), or a deliberate pacing/budget design. Do not remove pacing/security reservations or increase provider volume merely to clear a backlog. |
| Maintenance follow-up | Export expiry cleanup is active every fifteen minutes; separate runtime/collector cleanup schedules are not present in the live cron inventory. | Follow the existing reviewed retention/maintenance rollout, install/activate only approved bounded jobs and verify outcomes. This review did not assess every live retention timestamp or delete any records. |

## Verified safeguards

- The real test alert is `sent` with a saved provider identifier and completion timestamp; owner inbox receipt is confirmed. It was not resent during this review.
- The six inspected operations RPCs are owned by postgres, use SECURITY DEFINER with `search_path=pg_catalog, pg_temp` and deny anon/authenticated execution. The dispatcher also denies service-role execution. The other inspected RPCs allow service-role execution as intended.
- All five inspected operations tables have RLS enabled and deny anon/authenticated SELECT.
- Signed invocation expiry, distinct credential-check signatures, one-use claims, strict payload checks, send markers, known-unsent retries and uncertain-send holds remain unchanged.
- No queued/processing/failed/review order integration jobs appeared in the nonzero queue counters. Recorded totals: four sent and four skipped email jobs, ten sent CRM jobs. The campaign records are a separate queue described above.
- Mail transport uses fixed Singapore endpoints, server-side credentials, one provider POST and no blind replay after an uncertain send. The added adapter does not log response bodies, headers or credentials.
- Bounded export expiry uses a maintenance lock separate from export creation, at most twenty expired snapshot headers and five thousand child rows per invocation. Existing authentication, paging, TTL and idempotency tests remain covered.

## Local correction and regression coverage

The new RPC adapter preserves the existing 15-second timeout, no redirects and server-side service-role authorization. It only permits the five operations required by this Edge handler. Empty successful responses are accepted for `finish_operations_alert` and `record_operations_backup`; non-void RPCs still require valid JSON, and handler comparisons still require exact authorization/send-marker results. Transport/HTTP/parse failures return fixed error flags, without an automatic retry.

New regression tests exercise HTTP 204, HTTP 200 empty and JSON null for void operations; empty guard responses; malformed/failed responses; missing configuration; RPC-name restrictions; one accepted send followed by an empty finish response (no review call or second send); and backup heartbeat acknowledgment without Mail preparation or sending.

Validation: **148 local tests passed**, with outbound fetch/socket access blocked; ESLint, TypeScript and `git diff --check` passed. Tests use fixtures/mocks/PGlite and do not establish live Vercel delivery, every Google trigger outcome or production performance under load. No SQL migration is needed for this adapter fix. An approved deployment of operations-alerts is required for production to use it.
