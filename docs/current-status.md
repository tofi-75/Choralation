# Current project status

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

## Live behavior

- New accounts start as regular users. Simple-account mode enables registration and disables verification and emailed recovery. Existing password login remains available. Global roles are Admin, Choirmaster and User; choir assignments are Leader, Planner and Member.
- Settings contains Account, default choir preference, Admin classification managers, and the Admin-only Choirmaster requests queue. Approval grants choir creation. Choir membership still determines planning access to each choir. Creating a choir makes its creator a Leader; global Choirmasters may be ordinary Members elsewhere.
- Members can create private hymns and submit them to their choir’s planners for publication. Shared hymns and protected PDF access follow publication and membership rules.
- Draft Masses open in edit mode and autosave. Save Mass waits for saved changes and finalizes the program. Finalized programs open read-only. Leader/Planner/Admin Edit confirms reopening as a draft. Usage counts derive only from finalized selections within the selected choir.
- A missing-hymn search can lead from a draft section to hymn creation and back. The new hymn is inserted automatically when suitable, or only after warning confirmation. The current create action appears after the shared-library search confirms no match.
- Navigation shows Home, Hymns, Mass plans, Mass History, and Choirs, with Settings below. The profile menu opens Account settings or signs out. Notices and confirmations use centered dialogs. Notifications close with their backdrop, close icon, or Escape.
- Saved Mass hymn rows open Focus at that selection; hold/right-click opens Go to hymn, with Back to Mass on hymn detail. Language, key, tempo, and voices appear in the saved program. Missing key/tempo use `—`, single voice uses `1`, and unspecified polyphonic voices use `-`.
- Mass Focus uses a compact title/metadata/close header and previous/next hymn footer. All header titles share the same responsive font rule and truncate to one line with a direction-aware ellipsis. Focus entry puts keyboard focus on the dialog, leaving the title selector available by Tab.
- Short vertical swipes turn PDF pages in Focus and PDF fullscreen, or lyric pages in Focus. Oversized PDFs pan until an edge, then a fresh swipe turns the page. A long downward swipe from the top of any page closes the active reader. Lyrics reflow for viewport and font-size changes and retain their passage within the session.
- Reloading the same Mass browser-history entry restores Focus in that tab, starting at the first hymn. An explicit exit clears that restoration. This uses optional session storage. Native fullscreen requires a new interaction after reload. PDF and lyric reading positions are retained within a mounted Focus session.
- The eight default season groups are Advent & Christmas, Epiphany, Lent, Passion, Resurrection, Pentecost, Holy Cross, and Ordinary Time. Ordinary Time also marks any-season suitability. Choir calendar defaults, timezone, and exact-date overrides are available.
- The current seed command declares 39 defaults across the five classifications. Migrations can retain inactive former categories and custom rows, so an existing database can contain more records.


Phone PDFs fit to width in both orientations while preserving explicit zoom. Hymn creation from a Mass prefills the originating placement. Planners cannot delete Masses; Leaders/Admins can. Lossless PDF gzip support is deployed with compressed writes off. See [roles, readers and PDF rollout](roles-reader-pdf-update.md).

## Pending work

- [December 8 UI refinements](ui-performance-review.md#december-8-2026-requested-ui-refinements--planned) are implemented locally: separate reader exit/page gestures, practical lyric controls, Serto typography, Back to Mass after hymn editing, iPhone top fade, visible Recently added sorting/compact Library cards, and a Choirs overview/detail/request redesign. See the [implementation and verification record](small-ui-improvements.md). Release verification is in progress; physical iPhone/Android acceptance remains pending.

The [November 29 focused UI review](ui-review-2026-11-29.md) passed 30 frontend
tests, the production build and eight desktop/phone-width browser cases with zero
retries. No application changes were needed; this does not close physical-device
or complete accessibility acceptance.

- Fix the desktop sidebar and compact hymn-library cards on phones.
- Show the missing-hymn creation action immediately alongside Search all placements.
- [Hymn Search Improvements](hymn-search-improvements.md): deferred, not for development today. All-word matching with higher-ranked phrases; metadata-only search, church transliteration/Arabizi, zero-direct-result suggestions, My hymns coverage and season-first picker ordering are confirmed. Real hymn examples remain needed for validation.
- [English/Arabic Interface Translation](interface-translation.md): implemented locally following the owner's request to start it. Includes device/account language choice, draft formal Arabic catalogues, Western digits/Gregorian dates, bilingual classification labels, mirrored horizontal reader navigation and tab-stable preferences. Local automated checks passed (618 backend, 157 frontend and 12 distinct browser cases across desktop/360px); [Arabic wording review](translation-glossary.md), physical devices and authorized release remain pending. Search remains deferred. No commit, push or deployment is authorized by this task.
- Define polyphony improvements with the owner; existing named-voice support is shipped, and the new scope and acceptance criteria remain to be agreed in the backlog.
- Measure storage and hymn/PDF loading against the target below one second; lossless gzip support is deployed with compressed writes and existing-file conversion still disabled.
- Record physical iPhone Safari and Android Chrome acceptance, coordinator rehearsal, screen-reader review, and Firefox coverage. Emulated viewports do not complete these checks.
- Recommendations, Practice, print/release polish, larger-library performance measurement, and parish hierarchy remain future work. Choir membership and collaborative revision-guarded planning are already implemented.

## Running locally

From this checkout, run `.\dev.cmd db-start`, then run `.\dev.cmd backend` and `.\dev.cmd frontend` in separate terminals. Open [the local app](http://127.0.0.1:5173/). Django uses `127.0.0.1:8000`, PostgreSQL `127.0.0.1:55432`, and the frontend proxies requests to Django. The November 20 session started these services. Django system checks and migration checks passed. A Chrome smoke check verified the sign-in page, proxied readiness, simple-account flags, anonymous API protection, and absence of page errors. The documentation verifier passed 262 local links and source-fixture checks; section anchors and Git whitespace checks passed.

For phone access, use [Phone testing](phone-testing.md). The owner’s instruction to keep Windows firewall settings unchanged remains in effect. The work PC’s earlier phone requests timed out at the network boundary. A successful same-PC request does not establish phone connectivity.

## Documentation authority

Use this page, [README](../README.md), [API contract](api.md), [Accounts and choirs](accounts-and-choirs.md), and [Backlog](backlog.md) for current behavior. The original specification and imported chat archive preserve source material. Dated milestone and incident reports retain their original evidence and are labelled historical. Test counts and old local-service claims in those reports describe the recorded session.

[Conversation handoff](chat-handoff.md) contains the condensed context for continuing work. Commit, push, deployment, provider changes, and hosted data changes require the owner’s authorization for the next release.
