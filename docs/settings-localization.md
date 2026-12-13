# Settings and liturgical naming

Implemented locally on `codex/settings-arabic-liturgical-names`, December 13, 2026.

Settings opens to grouped Personal and Admin destinations. Account security is
separate from language/default-choir preferences. Existing account, choir, request
and operations links remain usable. Categories retain confirmation/reference and
revision protection, with Edit/More rows and a separate unfiltered Reorder mode.

Arabic uses Lebanese month names, Gregorian dates and Arabic-Indic digits. Display
formatting never changes ISO transport values, calendar days or timestamp zones.
Native date popups remain browser/OS controlled; selected dates have a localized
description. The shell mirrors through root direction and logical properties.
Directional text icons are isolated before mirroring to avoid a second bidi flip.

Choir creation/editing asks for a required Latin name and optional Arabic name.
The existing `name` remains canonical; `name_ar` is additive and defaults to empty.
Arabic falls back to `name`, and both fields remain independently available in
responses and referenced choir previews. Directory search accepts either name.
Roles, public-directory visibility and membership permissions are unchanged.

## Mass names and dated sources

Automatic names are snapshots of the selected date's verified Maronite observance
in English and Arabic. The occasion is the title; its date is displayed separately.
Custom names remain verbatim. An automatic name is recalculated when a draft's
date changes or the user switches a custom title back to Automatic. Opening a Mass
or updating the catalogue does not rewrite it. Manual calendars and uncovered dates
use generic localized Mass/Sunday Mass names. Saving never requires the feed.

The versioned catalogue contains 131 dated Sundays and principal celebrations,
covering November 2, 2025 through November 6, 2027. Dates and Arabic observances
were checked against the Beirut Archdiocese's published tables:

- [2025–26 calendar](https://maronitearchdiocesebeirut.org/wp-content/uploads/2026/01/Calendrier-Liturgique-2025-2026-Version-2.pdf)
- [2026–27 calendar](https://maronitearchdiocesebeirut.org/wp-content/uploads/2026/10/Calendrier-Liturgique-Version-2026-2027.pdf)

Each record retains its source; Sunday records include the page. English labels
are stored alongside the Arabic names, rather than relying on a Roman-rite feed or
machine translation. Numbered Sundays follow these dated tables, not the broad
season calculator. The 2027 Assumption/Sunday entry retains both recorded occasions.
This is not a complete Ordo, weekday calendar, or vigil/feast-transfer engine;
uncovered dates stay selectable and custom titles handle local celebrations.
Extend the catalogue in a new version with source review and date fixtures as
subsequent annual calendars are published; do not mutate its v1 migration input.

## Compatibility and migration

Choir labels and Mass title mode/Arabic label/source fields have database defaults
so an older application can still insert rows during a rolling upgrade. `title`
remains the English automatic name or the original custom text. Responses expose
both automatic labels without making query caches depend on another tab's locale.

The data migration recognizes only the exact historical `Sunday Mass — Month DD,
YYYY` generator output matching that Mass's own date. It updates those names and
advances their revisions. Custom, ambiguous and mismatched names are untouched.
Dates, program/selection identities, finalization and permissions are preserved.
Migration reversal does not attempt to reconstruct renamed historical titles;
release rollback retains the additive columns and the predeploy database backup.

The existing self-hosted Noto Sans Syriac Western face remains the default Serto
font for Syriac glyphs, including inputs and lyric measurement. The SIL license
remains bundled. Uploaded PDFs retain their embedded typography.

## Local verification

The backend suite passed 623 tests, with one expected operations acceptance skip
reserved for its separate crypto/container CI job. All 185 frontend unit tests
passed. Django checks, migration consistency, OpenAPI validation, TypeScript,
ESLint, Ruff and formatting checks passed (Prettier used automatic line endings
for the Windows checkout). The reader guard retained all 203 original assertions.

All eight required browser mode/viewport reports passed the coverage gate: 220
required results across desktop and 360/390/430 px phone profiles. Additional
focused checks exercised the final English and Arabic Settings pages, category
Details/Reorder controls and password submission protection. Screenshots were
also inspected at 768 and 1024 px for both interface languages. The English
category toolbar received a wrapping action group with clear control spacing.

Database migrations and browser fixtures were exercised in disposable local test
databases. The development database was not migrated, and these checks did not
push changes or deploy a release.
