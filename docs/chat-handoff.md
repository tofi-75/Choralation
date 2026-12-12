# Project handoff

Updated November 29, 2026. **Automatic backup, deployment and failure-email delivery acceptance passed; R1–R19 are complete.**
The verified November 28 setup baseline at [Choralation](https://choralation.onrender.com) is
commit `311b3af022c3252d2315fadbb9d3b725624e1b84`, Render deployment `dep-dc5dsumi0phs73ddarfg` (runtime configuration; initial safeguard release was dep-dc58n66c6qcc7385eaag). PR #3 and checker follow-up PR #4 are merged. All ten
main CI jobs passed in [run 46123468400](https://github.com/tofi-75/Choralation/actions/runs/46123468400).
Hosted [permission acceptance 46123493041](https://github.com/tofi-75/Choralation/actions/runs/46123493041)
passed every phase and cleanup. Source access was verified with exact RLS scope;
the Data API-off setting is owner-confirmed and its known schema-cache response
is reported as unavailable, not an HTTP denial proof.

Fresh predeployment snapshot **20261128T074822Z-d45b325a79cd4c1e** succeeded in
[backup 46122772359](https://github.com/tofi-75/Choralation/actions/runs/46122772359),
covering the database and 14 objects. Its isolated
[restore 46123026184](https://github.com/tofi-75/Choralation/actions/runs/46123026184)
passed database integrity, all object hashes and archived application's PDF
access checks in 32.6 seconds. Production was not a restoration target.

Post-release checks passed readiness/version, frontend/assets, simple-account
configuration and anonymous API protection. Read-only hashes verified all 280
pre-existing business records across 22 tables, allowing only the planned
Choirmaster Planner-to-Leader membership upgrade. Existing PDF references are
unchanged; the three required migrations are applied and PDF encoding remains
identity. No existing PDF was converted. The operations singleton is idle.

**R1–R19 are complete.** The owner applied the controller/gate
grants; all three restricted logins and exact operations-table permissions passed
read-only checks, with no unintended business-table grants. Migrated snapshot
**20261128T134500Z-1d858848b79751b9** succeeded in
[backup 46151034260](https://github.com/tofi-75/Choralation/actions/runs/46151034260).
Its [restore 46151343476](https://github.com/tofi-75/Choralation/actions/runs/46151343476)
passed for all 14 objects in 38.3 seconds, and the successful result was verified
in the live operations table. State is idle with read_only=false.

R13 is complete: the owner saved the private gate URL and existing deployment
token directly in Render, enabled runtime operations and set /health/ready/ as
the HTTP health-check path. Configuration deployment dep-dc5dsumi0phs73ddarfg is
verified on 311b3af; readiness reported operations_enabled=true.
Use [live readiness](https://choralation.onrender.com/health/ready/) for the current revision. Frontend/assets,
simple-account flags and anonymous API protection passed. Startup migrations
remain enabled and compressed writes remain disabled. GitHub automation is
enabled and native Render Auto-Deploy remains off. R14 passed: protected run
46152701089 and owner manual sign-in/Mass/PDF/Admin/editing acceptance succeeded.
R15 completed snapshot 20261128T144918Z-bafef9c196721ad9 in backup 46156488373;
restore 46156872499 passed for all 15 objects in 40.7 seconds, and its successful
result was verified in the live operations table. R16 enabled GitHub automation
on November 28 after these gates. Its first dispatch timed out without creating
a workflow run; reconciliation found no matching run before one retry. The first
coordinated [backup and retention run 46157464795](https://github.com/tofi-75/Choralation/actions/runs/46157464795)
passed for snapshot **20261128T150021Z-8b309beb4e491fb7**, covering the database
and 15 objects in 48.7 seconds, with 8,685,004 retained storage bytes and no budget
warning. Real maintenance was observed: writes were blocked for 49.3 seconds,
existing PDFs remained readable, and editing resumed automatically.

R18 passed on November 28: [PR #5](https://github.com/tofi-75/Choralation/pull/5)
merged after all ten PR checks passed in run 46160641938. All ten main-push checks
then passed in run 46161530908 for `492f53d036c372610d4c49bc7bebe4106a16792a`.
The automatically triggered [release run 46162353319](https://github.com/tofi-75/Choralation/actions/runs/46162353319)
created predeployment snapshot **20261128T155542Z-af04e98292143602** of the previous live
`311b3af` database and all 15 objects in 58.8 seconds before requesting
Render deployment `dep-dc5fjg15efls73fbpcd0` for that exact newer SHA. The deployment
became live at 17:58 Asia/Beirut; readiness, protected runtime/schema/gate/PDF checks,
frontend/assets, account configuration and anonymous protection passed. Retention
passed. Writes were blocked for 154.8 seconds, PDFs remained readable and
editing resumed automatically. GitHub automation remains enabled and native Render
Auto-Deploy remains off. R19 completed on November 29: the owner confirmed a
failure email received that morning at 09:40 Asia/Beirut, concerning a failure
already handled, and reported no new failures. This is manual delivery confirmation;
no mailbox access or deliberate failure test was used. This update records the
owner's report, not a fresh November 29 runtime or workflow audit.

The Admin panel's earlier `No verified backup recorded` message was caused by
an empty `last_backup` summary. Setup snapshots made with `bootstrap-backup`
are verified in Storage but do not populate that field; their successful restore
is recorded separately in `last_restore`. R17's normal coordinated backup now
populates `last_backup` with the actual snapshot metadata. Refresh the panel to
see it; no synthetic summary or manual database change was used.

The attended no-edit window ended after R17 passed; editing can resume. Future
coordinated operations pause application writes automatically. Do not repeat the
completed grants. Direct database or Storage changes still require coordination
because they bypass the application write barrier.

## Continuation details

- November 30: owner requested local services. PostgreSQL is running on loopback
  55432; the working development database applied accounts/0006, common/0001 and
  hymns/0009 successfully. Backend/frontend run hidden at 127.0.0.1:8000/5173;
  readiness, Vite page, proxy and anonymous API protection passed. Process/log
  metadata is ignored at `.cache/dev-services/current.json`. No firewall, Git or
  hosted-service changes. Earlier notes about stopped test services describe
  November 29 verification, before this launch.

- Latest request: **start the translation feature**. It supersedes the earlier deferral for translation only. [English/Arabic Interface Translation](interface-translation.md) is implemented locally, with 618 backend, 157 frontend and 12 distinct browser cases passed; Arabic owner review and physical-phone acceptance remain pending. [Hymn Search Improvements](hymn-search-improvements.md) stays deferred: all-word matching, exact phrases ranked higher, real examples still needed. Preserve the polyphony backlog, earlier local UI report and unrelated untracked `output/`. No commit, push or deployment is authorized for these changes. See the translation feature for implementation and current checks.
- Gmail is not needed for operations. A November 28 connection check failed before any inbox search; no emails were read. Do not use Gmail for operations checks. The owner manually confirmed failure-alert delivery at R19 on November 29.
- R19 is complete from the owner's November 29 confirmation of a failure email received at 09:40 Asia/Beirut concerning an already handled failure. No new failures were reported. No need to induce another failure or request mailbox access. This is not a fresh hosted-status audit.
- Remote main and the last verified live release are 492f53d036c372610d4c49bc7bebe4106a16792a. The owner authorized documentation PR #5 and merge after green CI; its automatic release passed. On November 29 the owner authorized a local-only commit of the final R18/R19 verification notes, explicitly without pushing. Do not push that commit or deploy it without new consent.
- Render: service srv-db78nlbbc2fs73e83qi0, owner-confirmed Toufic's workspace tea-cvbfi652ng1s73ed31g0, Frankfurt Free Docker. Reuse that explicit workspace ID. Use the Render MCP; do not blindly sync the Blueprint or enable native auto-deploy.
- Supabase production lhwtctrekcllnpselhsb, private sheet-music bucket; backup rkusfrltpycgkeodtxca, private choralation-backups bucket, Frankfurt. Both Data APIs are owner-confirmed off. Restricted DB role logins were verified; the backup reader has current/future table and sequence SELECT grants.
- Existing infrastructure Auth accounts, policies and all GitHub environment settings are complete. Credentials stay in production-operations, backup-restore and backup-retention. No Storage passwords/API keys or Render Actions key are available locally. Never request secrets in chat.
- Ignored private files: .local/operations/database-urls/{BACKUP_DATABASE_URL,GITHUB_OPERATIONS_DATABASE_URL,RENDER_OPERATIONS_DATABASE_URL}.txt; .local/operations/backup-age-identity.txt; .local/operations/deployment-check/DEPLOY_CHECK_TOKEN.txt. Never print their values. Recovery copies are owner-confirmed outside this PC/GitHub.
- Ignored .cache/github_operations_publish.py uses the existing Git credential privately for API checks; .cache/r10_rollout.py records one-shot dispatches and rejects ambiguous retries. Safe .cache/r10-*.json records retain release/backup/verification IDs. Do not rerun its old-live backup mode after this release; a migrated backup must capture the new live SHA.
- First R10 run 46122087347 failed only at the extra table-API probe; all Storage phases and cleanup passed. PR #4 adds explicit Data API-off confirmation and narrow 503/PGRST002 handling with honest unavailable reporting. Final R10 rerun 46123493041 passed all six phases. No provider policies were weakened.
- Django/PostgreSQL API and React/Vite frontend share one origin. Sessions/CSRF, password login, regular-user signup, Choir Leader/Planner/Member scope and Choirmaster approval are deployed. See current-status.md and accounts-and-choirs.md rather than old dated API-role notes.
- Drafts autosave and reopen editing; Save Mass finalizes. Saved rows open Focus; hold offers Go to hymn. Creation from a Mass retains placement/return state. PDFs fit to width on phones; explicit zoom persists. Reader state, pagination and long-swipe exit behavior are documented in roles-reader-pdf-update.md and phone-testing.md.
- Test-started local PostgreSQL was stopped. No local app services were launched for this release. Use dev.cmd for local services and the phone checklist for LAN testing. Preserve the owner's refusal of firewall changes and preference for manual browser instructions rather than opened tabs.
- Physical iPhone/Android, coordinator and accessibility acceptance remain pending. Docker is unavailable locally; all required Linux/container and browser CI jobs passed on the release. Lossless conversion remains a separate opt-in operation.

Use the [manual operations walkthrough](automatic-operations-walkthrough.md) for completed R1–R19 evidence and the [technical runbook](automatic-operations.md) for recovery. The original specification/imported chat and dated reports are historical records. Never expose credentials, private PDFs or plaintext backups in Git or responses.
