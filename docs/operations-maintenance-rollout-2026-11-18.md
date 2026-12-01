# Operations maintenance — changes prepared for review

18 November 2026 · Singapore time. Initially prepared locally; the bounded export SQL was subsequently applied with explicit owner approval, as recorded below. Google changes, other schedule activation and alert deployment remain pending. Existing staged work is preserved; this work is not automatically staged or committed.

## Database evidence already obtained

Earlier read-only inspection of SamaSama project `slsbdpfocmotilvdbmwk` confirmed current customer-email, campaign-offer and operations-alert function bodies match the preceding reviewed local revision. Their checked ownership/search_path/EXECUTE privileges and private alert-table RLS match expectations. Alert monitoring is disabled, URL unset, all channel expectations false, cron paused. Email/CRM five-minute schedules and export-expiry 15-minute cleanup are active. Runtime/collector cleanup functions exist but their schedules do not. This evidence does not establish provider configuration, deployed flags, last successful cron/HTTP results or inbox delivery. At that initial inspection, the maintenance revision had not been applied. See the later approved application record below.

## Implemented

### Bounded export cleanup

`database/sql/operations_export_bounded_cleanup.sql` is the follow-up for the existing warehouse_v3 installation. The base `operations_export.sql` also contains the fix for future fresh installations; do not rerun old base SQL after the follow-up.

- Preserve the no-argument cleanup signature/integer return contract used by the existing cron. The integer counts removed snapshot headers, not rows; zero can mean a partial row batch was cleaned.
- Lock at most 20 expired headers using the expiry index and SKIP LOCKED; delete at most 5,000 child rows total per call using the existing `(snapshot_id,kind,ordinal)` primary key. Remove a header only after its child set is empty. Its FK cascade never performs the bulk work.
- Use a separate nonblocking maintenance advisory lock, short lock timeout and externally scheduled ten-second statement timeout. No lock spans network calls.
- Remove all cleanup from `start_operations_export`. Existing expired IDs fail `EXPORT_EXPIRED`. Expired headers awaiting cleanup do not consume the twelve-active-snapshot allowance. Active counting uses indexed expiry filtering and a LIMIT of twelve.
- Preserve original warehouse_v3 fields, authentication, cached counts, stable pagination, cooldown, dataset bounds, idempotent unexpired retries, owner/search_path/EXECUTE protections and two-hour retrieval expiry.

Expiry prevents retrieval; it is not a promise that every byte is deleted at exactly two hours. A maximum-sized 100,000-row snapshot takes at least 20 full maintenance batches. At one-minute cadence that is roughly 20 successful ticks after expiry in the absence of other work; outages, locks, timeouts and backlogs extend it. Confirm observed duration/backlog after rollout rather than promising a fixed deletion SLA.

### Latest-success-only Google workbook

`integrations/google-sheets/Code.gs` stages and validates both datasets before one atomic publish. That request deletes the superseded current pair and recognized hidden `(previous)` pair, renames both new tabs, and updates success/status markers. A failure before commit preserves the previous published pair. No extra historical copy is retained on successful publication. The Script Lock, sharing/profile/header validation, RAW values, export-secret handling, schema version, projection, row/runtime bounds and opt-in alert reporting remain intact.

If Google's publication response is lost, read back both exact new tab IDs/titles plus the snapshot marker. A confirmed commit is success without replaying publication/deletion. Failure to establish that proof remains failed/unconfirmed; reread names before disposable staging cleanup, never delete live tabs as recovery. A genuinely unavailable Google API may prevent reconciliation until operators can inspect it.

This revision requires explicit approval before installation in the production Apps Script, because its next successful run removes old exported tabs. No deletion is performed locally. Native Google revision history, other files/downloads and legal holds are not erased by this implementation.

The existing `Handover clearance` column/`ready_for_handover` value remains in the v3 contract for compatibility. It is only a recorded payment/readiness observation. The published status now explicitly says never verify funds or release goods from this copy. During outages pause handover; keep goods, log minimal requests privately and reconcile after the live dashboard returns. A future coordinated contract revision can replace this misleading legacy label; no storage-clearance authority has been added.

### Cleanup scheduling and guards

The three schedule installers require the corresponding cleanup function and create missing jobs paused. They preserve existing job state/cadence, so rerunning the export installer does not silently change its active 15-minute job.

`operations_maintenance_postcheck.sql` is read-only and compares reviewed body fingerprints, ownership, SECURITY DEFINER/search_path and RPC privileges. No secrets or customer data are returned. Fingerprints are revision identifiers, not authentication mechanisms.

`operations_maintenance_activate.sql` is a separately approved activation, not an installation/preflight file. It checks reviewed function bodies/owners/search_path and denies unsafe public cleanup EXECUTE, requires all three jobs owned by postgres, then atomically configures/enables:

| Job | Cadence | Per-run bound |
|---|---|---|
| Export expiry | Every minute | 5,000 expired rows, 20 empty headers |
| Runtime retention | Every 15 minutes | 500 rows per category |
| Named collector retention | Every 15 minutes | 500 eligible collector records |

Runtime retention removes expired rate keys older than one day, metrics older than 30 days and send buckets older than two days; no orders, payment records, audit trail or unresolved jobs. Collector cleanup respects retention holds and the current terminal cleanup deadline: at least 14 days after the later ready/fulfilled timestamp, with refund handling covered by the existing trigger. Active unfulfilled/unrefunded collectors do not get that terminal deadline. Do not activate if the installed retention implementation differs; the fingerprint guard will stop the bundled activation.

## Rollout — owner approval required before each production-changing phase

1. Review this diff and local test evidence. Keep paid launch/alert flags and other customer workflows unchanged. Confirm the earlier prepared function source/dashboard changes are deployed compatibly when activating alerts separately.
2. Approve pausing the existing `operations-export-expiry-cleanup` cron before the function replacement. Pause it through Cron; wait for an existing run to finish. Do not stop the Google daily export or order workers merely to install maintenance.
3. Apply only `operations_export_bounded_cleanup.sql` as postgres to the existing database. It replaces functions; it does not call cleanup or change any schedule. This is the new migration still needed, unlike the already-installed alert/email SQL.
4. Install/review `operations_export_schedule.sql`, `order_runtime_cleanup_schedule.sql` and `collection_named_cleanup_schedule.sql`. Existing export job remains in its paused state; missing jobs are created paused. Run the read-only postcheck; all four reviewed body matches must be true, owner postgres, SECURITY DEFINER true, safe search_path, no anon/auth EXECUTE, no service cleanup EXECUTE. Do not rerun older base runtime/collector migrations just to clear a mismatch; investigate it.
5. After retention/deletion approval, apply `operations_maintenance_activate.sql`. This enables actual deletion; it must not be included in an unattended migration batch. Confirm exactly three named maintenance jobs with the intended cadence, recent successful results and bounded duration. Do not expose cron commands/headers/raw error messages in screenshots.
6. Separately approve latest-only Sheet replacement/deletion, copy updated Code.gs into the existing Apps Script and keep existing private properties/trigger. No new OAuth scopes, Vercel variables or export Edge deployment required for these fixes. When ready, authorize one export and check both data tabs, success/capture timestamp, absence of hidden previous/staging copies and unchanged Restricted sharing. Do not reinstall the daily trigger unnecessarily.
7. Confirm progress on cleanup and normal new exports; investigate timeouts or retention backlog. Test repeated exports using normal cooldown, without resetting safety controls or manufacturing customer events. Alert setup follows `operations-alerts-setup-2026-11-18.md`; its secrets/deployment/monitor flags are still separate pending actions.

## Pause and recovery

Pause the three named maintenance crons to stop future scheduled deletions. An already-running transaction can complete; pause is not restoration. Keep the bounded functions installed; do not roll back to unbounded startup cleanup. If Apps Script fails, remove/pause its trigger and preserve the existing published tabs; inspect the marker and tab IDs before retry. If a replacement already succeeded, the old tabs were deliberately deleted. Do not create an additional personal-data copy merely for rollback; use the separately approved recovery/retention process. Nothing here weakens live payment, identity, collector authorization or duplicate-handover checks.

## Privacy remediation requiring owner action

Review named users/groups, trigger owner, MFA/recovery and access to the existing workbook. Hidden tabs are not access controls. Obtain approval before removing old tabs, copied workbooks or downloaded files. Restrict access while investigating; do not broaden sharing to troubleshoot.

Tab deletion does not purge native Google version history. Confirm the organization's Google retention/legal-hold rules and supported administrator controls. If necessary and approved, create a new restricted workbook with a single fresh validated snapshot, redirect the script, verify the next backup, then retire the old workbook under the approved retention process. Review downloads/copies and staff access separately. No historical purge or production sharing change is automated by this release.

Failed/review email jobs remain retained until an approved guarded resolution/cancellation process exists. This change does not delete those jobs or invent a post-resolution grace period. Independent outage monitoring, full database restore testing, provider upgrades/budgets, actual email/CRM success and explicit opening approval remain launch gates.

## Performance and verification limits

The proposed one-minute export maintenance adds 1,440 bounded SQL cron executions/day, **zero Edge/Vercel invocations and zero emails**. The two 15-minute cleanup jobs add 192 SQL executions/day combined. Most export-cleanup ticks will find nothing after daily export data is removed. Bounds limit work per transaction; they do not establish measured CPU/IO costs or guarantee a provider bill. Theoretical row-removal ceilings are not production throughput guarantees.

Local tests use disposable PGlite fixtures with outbound network blocked and mocked Google publication/Cron APIs. They cover bounded repeated deletion, expiry denial, active snapshot preservation, cooldown/idempotency and authorization; atomic latest-only replacement, failed writes, old-tab migration, response-loss reconciliation and unchanged opt-in reporting; paused/idempotent installers and guarded activation failure/rollback. Hosted Cron, real concurrent lock scheduling and Google/Zoho production outcomes are not established by mocks. No production cleanup or real export was run.

## Verification result

Full repository suite: **141 passed, zero failed**, outbound network blocked. ESLint, TypeScript and `git diff --check` passed. No Next.js application source changed in this maintenance revision, so the prior production-build result was not repeated or represented as a new Edge deployment check. New and changed tests also validate that unsafe function privileges prevent activation and that a missing schedule rolls back earlier activation changes. No real hosted-Cron or Google production test was performed.

## Approved SQL application — 18 November 2026

Marcus explicitly requested application of the SQL update. Applied only `operations_export_bounded_cleanup.sql` to project `slsbdpfocmotilvdbmwk` as postgres, inside its transaction with additional expected-source/schedule checks and nonblocking export/maintenance locks. Before application, live start/cleanup/page source matched the preceding reviewed baseline. No in-progress cleanup was reported in the recent schedule history.

The existing export-expiry job (ID 1) was briefly paused, the function replacement committed, and read-only postchecks confirmed the two target body fingerprints, postgres ownership, SECURITY DEFINER, safe search_path and expected EXECUTE restrictions. Existing runtime/collector cleanup bodies also match the reviewed source. The existing export job was restored to **active every 15 minutes**, with its command unchanged. The proposed one-minute cadence was NOT activated. Final metadata verification confirmed the unchanged pagination function and RLS on all three export tables.

No cleanup/start/page RPC was executed as a live test, no snapshot was created, and no direct customer-data change or manual historical deletion was performed. The restored existing schedule will use the new bounded cleanup on future ticks; actual subsequent deletion duration/success has not yet been verified. No Google Sheet/script, other cleanup jobs, alert flags, worker schedules, secrets, Edge deployments, customer emails, Git commits or pushes were changed.

Remaining: separately approve Google latest-only replacement, installation/activation of missing runtime/collector cleanup schedules and any export cadence change; configure/deploy/activate alerts; verify actual exports, cleanup results/backlog and independent recovery. Do not rerun the already-applied follow-up merely because earlier preparation sections use future tense.

Applied source SHA-256: `f01a5ae913f616b034c2890b4004bf59eb673e8e14ffce8f3ff35f32c55dc15d`. The executed wrapper added only deployment preconditions/advisory locks to that source.

## Approved Google Apps Script update — 24 November 2026

Marcus supplied the signed-in project URL and authorized the previously prepared update: [SamaSama Back Up Integration](https://script.google.com/home/projects/1gsx4HdbgYfm1UTxbtA_wlOIki3hQqkYmG1T53gtbCMuSdFt5UZe9FgpA/edit). Read Code.gs through the editor and compared it locally: it matched the preceding original warehouse_v3 script, with no custom changes to preserve. The manifest matched the local existing scopes/services/timezone.

Replaced **only Code.gs**, saved via the editor's Save control, reloaded the project and read back the entire source. It exactly matched the reviewed local revision. No Deploy/Run action, script-property inspection/change, scope/service change, sharing change or trigger installation was performed. Diagnostic.gs and appsscript.json were not edited. The opt-in backup-health helper is included but no reporting property or alert activation was changed.

The Triggers page before and after showed **one** Head/time-based `runDailyExport` trigger, last run **24 November 2026, 12:23:55 AM**, reported error rate 0%. No new export was run during this update. That successful timestamp belongs to the OLD script and is not acceptance evidence for the new latest-only publication. The next scheduled execution will use the saved Head source; verify both live data tabs, last success/capture timestamp, absence of recognized previous/staging tabs and unchanged Restricted sharing after that run. Actual latest-only publication/response-loss handling remains locally tested, not yet exercised live. Native revision history/downloaded copies remain separate remediation work.

Saved source SHA-256: `3bb3e19c39a143d22b2423a65f990f5c8f9ad3462b4de73f1f098d0ae2723fa0`. Proof screenshot saved locally: `samasama-backup-script-saved-2026-11-24.png` in the thread visualization directory. No Git commit/push performed. Remaining operations: verify next export, configure/deploy alerts, review/install/activate missing maintenance schedules separately, confirm cleanup outcomes/capacity and recovery.
