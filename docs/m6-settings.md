# M6 — Classification and choir calendar settings

> **Local implementation, November 21:** [Choir roles, Mass reading and lossless PDFs](roles-reader-pdf-update.md) describes the current checkout and staged rollout. These changes are not part of the live `91a8c56` release.

> Reviewed November 20, 2026. [Current project status](current-status.md) records the live release. Dated verification notes below describe their original test sessions.


M6 delivers Admin classification management and choir-scoped calendar settings. Physical-phone/coordinator acceptance, recommendations, Arabic translation, Practice, a full diocesan Ordo and a broad date-range editor remain separate work.

## Use the new screens

1. Sign in as an application Admin and open **Settings** in the navigation. Choir Planner status alone does not grant global classification administration.
2. Select Genres, Seasons, Mass sections, Languages or Tags. Search/filter, add a name/description or edit an existing category. The local translation feature adds optional English/Arabic display labels; blank labels fall back to the original name or an unchanged built-in translation. The original name/ID remains visible in Admin editing, and slugs/IDs stay stable when renaming. See [translation](interface-translation.md) for local verification and release gates.
3. Clear search and use **All** to reorder the entire category type. Up/down controls work with touch and keyboard; choose **Save order** to commit atomically or discard the draft.
4. Deactivate/reactivate with confirmation and reference counts. Deactivation preserves saved links and hides the category from new choices. Delete is available only when no hymn, Mass, selection or calendar override refers to the category. Private/pending hymn references are included in Admin impact checks without disclosing hymn contents.
5. Open **Choirs → your choir → Choir calendar**. Members see read-only settings. This choir's Planners and platform Admins can choose Maronite/manual defaults, an IANA timezone, and exact-date season overrides.
6. Preview a date using saved settings. Override wins, then manual mode, then the existing Maronite provider/local fallback. Existing saved programs keep their dates and seasons.
7. If someone saves concurrently, reload the settings and reapply your intended edit. Inputs remain available on a failed save. Saving waits for refreshed data before closing its dialog, so keyboard focus returns to an enabled control. Save or clear a date-override draft before changing defaults or removing another override; unrelated saves cannot silently clear it. Navigation, reload and sign-out guard unsaved edits.

Inactive saved hymn/category labels remain visible. Explicitly rerunning classification seeds preserves edited existing rows, but can recreate deleted seed defaults: prefer deactivation for unwanted defaults. Reordering or relabelling does not modify finalized hymn usage.

## Local upgrade

The additive migration `choirs.0002_calendarsettings_calendaroverride` creates two calendar tables. It does not rewrite accounts, passwords, Masses, selections or storage keys. Missing settings read as Maronite/Asia/Beirut; no bulk data seeding is needed. Choir configuration is created on first successful settings write.

On November 1, the local database was backed up with `pg_dump`, the archive listing checked, and the migration applied. Fingerprints of existing rows across accounts/profiles, choirs/memberships, hymns/PDF references, placement associations, Masses and selections were unchanged. The private archive remains under ignored `.local/backups`; do not commit or upload it.

For another local installation, stop writes, back up PostgreSQL and PDFs, then run:

```powershell
.\dev.cmd db-start
.\.venv\Scripts\python.exe -B backend\manage.py migrate
```

Restart the backend/frontend and open the screens above. No email, S3, billing, compute-plan or automatic-deployment settings need to change for M6.

## Release gates

Before hosted migration, make a fresh hosted database backup using the existing interactive helper:

```powershell
.\.venv\Scripts\python.exe -B scripts\backup-hosted.py
```

The helper uses a hidden memory-only password and exports the application schema without changing it. Keep original PDFs and the separate bucket backup. Never paste passwords/URLs, save secrets in source or include archives in Git.

Review the diff and secret/artifact scan, commit/push reviewed source, wait for GitHub checks (including Docker/container serving) to pass, then manually deploy that exact commit to the existing service. Preserve the compute plan and automatic-deployment setting. The November 20 read-only service check confirmed automatic deployment remains off and its HTTP health-check path is empty. Verify `/health/ready/` after release. Changing the service configuration requires separate authorization. Startup applies the additive migration. After readiness passes, confirm Admin-only Settings, member read-only calendar access, Planner writes, choir isolation, and existing programs/PDF access on the public URL.

Application rollback does not reverse migrations. Keep the additive tables when rolling application code back; do not undo migrations containing useful calendar settings without a separately reviewed backup/restore plan.

## Validation record

The full backend suite passed **419 tests**, and frontend unit validation passed **117 tests**. Schema validation, migration consistency, Django checks, type checking, lint/format, the production build and actual production-serving smoke checks passed. Focused concurrency tests confirm simultaneous first calendar saves and category edits produce one successful write and one stale-version conflict. The full email-enabled browser suite passed **120 scenarios**; its eight expected mode-specific skips were exercised separately with email features disabled and **all eight passed**. That verifies **128 browser scenarios across desktop, 390px, 360px and 430px**, including all eight new M6 settings scenarios. The disposable databases were removed. No real account emails were sent. The pending-source scan found no credentials, database archives, logs or generated evidence in the release source set.

**Release update, November 20.** M6 code and migrations are included in live commit `91a8c56`. Release CI passed. Future deployments still require a fresh backup. No new authenticated hosted calendar edit was performed during this documentation review. Simulated phone viewports do not complete physical-phone acceptance.
