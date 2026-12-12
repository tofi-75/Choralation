# Feature: English/Arabic Interface Translation

Status: **Implemented locally for review — November 29, 2026.**
The owner subsequently requested starting this feature. English/Arabic catalogues,
preferences, optional category labels and RTL reader navigation are implemented;
the local automated checks below passed. Owner review of Arabic wording and physical-phone
acceptance remain release gates. Changes are uncommitted and undeployed. This is
independent of the still-deferred [Hymn Search Improvements](hymn-search-improvements.md).

## Confirmed product decisions

- Translate the complete **English/Arabic interface**; French UI is outside this
  release. Authored hymn titles/lyrics/notes and PDF contents remain as saved.
- Follow the device/browser language on first visit. Explicit choices and the
  signed-in account preference take precedence.
- Use **formal Arabic with Maronite/church terminology**. Prepare draft wording
  and a glossary for the owner's review before release.
- Use Gregorian Mass dates and **Western digits `123`**, including Arabic display.
- Let Admins supply optional **English and Arabic display names** for categories.
  A missing localized label falls back to the original saved name.
- **Mirror horizontal reader navigation in Arabic**, including button placement,
  arrows, horizontal swipes and Left/Right arrow keys. Preserve logical hymn/page
  order, page numbers, vertical page turns and long downward exit gestures.
- A preference saved in another tab/device is adopted on **reload/sign-in**;
  an already-open tab keeps its language stable during editing/performance.

## Language selection and state

Offer language choice on public sign-in/account screens and under
**Settings → Account → Language**. English/Arabic UI choice is separate from
a hymn's authored language or the Library's language filter.

Technical default: support Follow device, English and Arabic preference modes.
Existing accounts start with Follow device, preserving device detection until an
explicit account choice is saved. Resolve supported browser languages to Arabic
or English, with English when neither is supported. Honor an explicit anonymous
device choice before browser detection while signed out. After sign-in, use that
account's preference; an account set to Follow device uses browser detection.
Follow device clears a previous explicit override for that context.

Public HTML language links carry the anonymous choice into sign-in using an
essential preference cookie; this does not save a different account's preference.
Keep anonymous device choice and per-account choice distinct, so signing out or
switching accounts does not accidentally save one person's preference on another
account. Cache only non-secret locale preferences; handle unavailable storage.
Use a same-origin language cookie/request negotiation for public Django pages.

Load the required catalogue before applying a switch in the current tab. Update
document language/direction in place, preserving route, search, draft values,
autosave queue, keyboard focus, selected hymn and PDF/lyric passage. Do not remount
the planner or reset reader state. Keep usable language controls on authentication
and failure screens.

Apply a deliberate local change immediately after catalogue loading; persist the
account choice with the API. If persistence is offline/rejected or editing is
paused, retain the selected UI language in that tab, identify the unsaved preference
and offer retry. Do not show it as successfully saved or silently switch it back.
An unsuccessful catalogue load retains the current usable UI with retry.

Do not auto-apply language changes received from account background refetches,
other-tab storage events or another device during an existing session. Reload or
fresh sign-in applies the saved choice. A deliberate change in the current tab
is applied without requiring sign-out.

## Coverage and classification display names

Translate navigation, headings, fields/placeholders, buttons, filters, counts,
empty/loading states, dialogs, notifications, validation and accessible text.
Cover public/auth, Account, Choirmaster requests, choir membership/roles,
classifications/calendar, hymn submissions, Library, My hymns, Mass planning/history,
Focus, PDF controls and Admin Backups & deployments.

Include public About/Privacy/Terms and app-owned account-email templates where
those existing flows are enabled. Translation does not enable disabled account
emails or change legal meaning without review. Operational logs, snapshot IDs,
GitHub workflow output, URLs and technical identifiers keep stable formats.

Add optional bounded `name_en` and `name_ar` fields to the five classification
types. Admins edit them through the existing classification Settings flow. Keep
canonical `name`, IDs, slugs, uniqueness rules and relationships intact.

Display-name precedence: explicit label for the selected locale; reviewed default
translation for an identified unchanged built-in; otherwise original `name`.
Do not substitute a label from the other locale as a translation. The default
catalogue must not mask an administrator-renamed name. Existing explicit labels
are preserved when canonical text changes unless the Admin changes/clears them.

Missing/blank optional labels fall back safely; clearing one must not delete the
category or affect hymn/Mass links. Two categories may have equal translated
labels without being merged; Admin editing must still identify the original
name/record. Shared category display edits use existing Admin permissions.

Keep original names available to API consumers and add locale-specific
`display_name` for read surfaces. Expose editable `name_en`/`name_ar` through Admin
classification endpoints. All embedded category summaries, filters, warnings,
selection controls and saved-program labels must use the same display rules.
Search original names and explicit display labels where category text is searchable.
Coordinate derived-search refresh with the separate search feature when present.
Keep administrator-defined classification display order intact. When a user
explicitly sorts a table by a classification-name column, sort its resolved display
labels for the current locale with stable tie-breakers; hymn-title sorting still
uses the authored title. Locale changes reset pagination for locale-dependent sorts.

## Arabic layout and reader behavior

Set document `lang` and `dir` and convert directional layout rules to CSS logical
properties. Check drawers, account dropdowns, cards, tables, forms, filters,
notifications, settings and drag controls with long labels and the phone keyboard.

Isolate authored names, Syriac/Arabic/Latin text, filenames, URLs, keys and tempo.
Use `dir="auto"`/`bdi` in markup and directional isolates for plain-text options.
Do not reverse strings, lyrics or PDF canvases. Reference:
[W3C mixed-direction text](https://www.w3.org/International/articles/inline-bidi-markup/).

Horizontal navigation is determined by the **interface locale**, not by the hymn's
language. Each action still changes the logical index by exactly one:

| Action | English UI | Arabic UI |
| --- | --- | --- |
| Next button | Right, right-pointing arrow | Left, left-pointing arrow |
| Previous button | Left, left-pointing arrow | Right, right-pointing arrow |
| Next horizontal gesture | Swipe left | Swipe right |
| Next keyboard action | ArrowRight | ArrowLeft |
| Previous horizontal gesture/key | Opposite of Next | Opposite of Next |

Apply this to hymn navigation in Focus and horizontal PDF page navigation where
the current reader supports it. Ordinary app pagination uses the same semantic
previous/next convention. Preserve context: an embedded Focus horizontal hymn
gesture changes hymn; PDF fullscreen changes PDF page; nested fullscreen never
also changes the underlying hymn.

Vertical swipe up remains next page and down remains previous page. Up/Down and
Page Up/Page Down, first/last-page bounds, zoom-first panning, pinch cancellation,
one-action-per-gesture and long downward exit behavior stay consistent. Retain
current PDF page, zoom/fit and lyric text position through locale/layout reflow.
Native text-input/select arrow behavior must not be intercepted by reader shortcuts.

Use locale-aware date/count/duration formatters with Gregorian display and Western
digits in both UI languages. Preserve choir timezone for Mass dates and date-only
semantics; timestamps remain instants. Avoid shifting a Mass date by parsing it as
local midnight in another timezone. API dates/numbers retain machine formats;
musical notation, keys and technical IDs are not converted. Native date-picker
appearance remains browser-controlled. Reference:
[Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat).

## Implementation and interfaces

Add `ui_language` to `AccountProfile` and `GET/PATCH /auth/me/`, with validated
Follow device/English/Arabic modes. Extend preference updates to retain omitted
fields such as default choir and reject unsupported/unknown input. Preserve existing
permissions, CSRF/session rules and role enums; language preference changes are
not an account-access upgrade.

Use typed React translation keys and feature catalogues with `i18next`/
`react-i18next`, verifying and pinning compatible versions at implementation time.
Load a common catalogue for initial loading/failure screens. Use whole messages,
named substitutions and complete Arabic plural forms rather than concatenating
English fragments. English is the runtime fallback; CI detects missing supported
keys, malformed substitutions and plural forms. References:
[React integration](https://www.i18next.com/react/getting-started),
[plural forms](https://www.i18next.com/translation-function/plurals).

Send the current tab's resolved UI language in `Accept-Language`. Translate
server messages at their source using Django catalogues, keeping `{detail, code,
errors}`, field paths, role/status values and date/decimal payloads stable. Classify
CSRF errors before localizing text; machine behavior must not depend on the current
English-prefix check. Unknown server/network failures use safe localized fallback
messages. Reference: [Django 5.2 translation](https://docs.djangoproject.com/en/5.2/topics/i18n/translation/).

Keep React/Django terminology aligned through the reviewed glossary. Locale-dependent
query data needs locale-aware keys and stale-response protection without losing
private editor state or caching private records across accounts. Retain no-store
behavior; public caching, if used, varies by language. Treat failed preference
persistence separately from failed catalogue loading or a failed business action.

## Acceptance and deferred rollout

- Complete English/Arabic key/plural/substitution coverage, all displayed roles,
  field/server/network/maintenance errors, accessible labels and fallback cases.
- First visit with Arabic/English/unsupported/multiple browser preferences,
  remembered anonymous choices, existing/new accounts, sign-in/logout/account
  switching, unavailable storage and failed preference saves.
- Deliberate local switching retains drafts/search/reader state; another tab or
  device's saved change waits until reload/sign-in. No accidental preference
  overwrite or surprise direction change during a performance.
- Original Arabic and English custom category names, optional labels, blank/cleared
  labels, unchanged/renamed defaults, equal display labels, inactive categories,
  validation and existing role restrictions. Saved hymn/Mass references stay intact.
- RTL/LTR long labels, mixed Arabic/Syriac/Latin text, numbers, filenames and dates,
  including timezone boundaries and browser-native date inputs.
- Mirrored buttons/arrows/horizontal swipes/keys in each reader context; unchanged
  vertical turns and exits, page bounds, nested fullscreen, zoom/pan, rotation,
  focus restoration and lyric reflow at the same passage.
- Desktop and narrow/landscape phone widths, keyboard, 200% zoom, screen readers,
  physical iPhone Safari/Android Chrome and owner review of Arabic wording.

The owner reviews the [draft Arabic glossary](translation-glossary.md), catalogue
and public policy/email wording before release. Physical-device and accessibility
acceptance remain separate from automated Chromium checks.

Use additive preference/category migrations with safe defaults and verify existing
accounts, categories, permissions and content are preserved. Rehearse rollback
compatibility and backup restoration. Publish only with the applicable authorization,
using exact-commit CI and the established verified database/PDF backup gate.

## Local implementation and maintenance

- `AccountProfile.ui_language` uses `auto|en|ar`. `GET/PATCH /auth/me/` returns it.
  Preference PATCH retains omitted fields and rejects empty/unknown/unsupported input.
- Additive migrations are `accounts/0006_accountprofile_ui_language` and
  `hymns/0009_category_display_labels`. The five classification types gain nullable
  `name_en`/`name_ar`. Reads retain canonical `name` and add resolved `display_name`.
- [React locale state](../frontend/src/i18n/core.ts) owns the active tab's locale.
  It updates `lang`/`dir` without route keys or editor remounts. Read-only hymn-list
  cache keys include locale; private editor/session keys keep their existing identity.
  Language selection remains usable during an editing pause; a rejected account save
  retains the local choice and provides retry.
- [Arabic UI catalogue](../frontend/src/i18n/ar.json) contains draft interface copy.
  [English plural overrides](../frontend/src/i18n/en.json) preserve English grammar.
  Authored titles, choir names, lyrics, notes, voice names and PDFs are not translated.
- [Django catalogue](../backend/locale/ar/LC_MESSAGES/django.po) localizes app validation,
  public information and existing account-email templates. Recipient preferences govern
  enabled account emails; Follow device uses the request language. Disabled email
  features remain disabled. API headers determine locale independently of another tab's cookie.
- A compiled `django.mo` is checked in for portable Windows/container operation.
  After editing the PO, run `python -m backend.common.compile_translations` from the
  project root. `--check` verifies it without writing. Tests reject stale compiled text,
  missing app messages, empty entries and mismatched substitutions. The portable
  compiler supports the app's singular PO entries; use standard GNU gettext tooling
  if adding Django plural entries. Django's supplied framework plural catalogues remain intact.
- Frontend locale tests check language precedence, account/tab stability, blocked storage,
  complete Arabic plural forms/substitutions, draft/focus preservation, original labels
  and Western-digit Gregorian dates. Backend tests cover preference/permission contracts,
  category fallbacks/sorting, localized CSRF, emails and preservation across migrations.
  `interface-translation.spec.ts` adds real HTTP/desktop/phone-width browser flows.

## Verification — November 29, 2026

- Full backend suite: **618 passed**, one separate crypto/container operations
  integration test skipped by its existing opt-in gate. Final focused translation
  checks also pass, including public-template coverage and migration preservation.
- Frontend: **157 tests passed**, plus lint, formatting, TypeScript/production build.
  Catalogues contain complete Arabic plural forms and matching substitutions.
- Six translation browser cases passed with zero retries across desktop and a
  360px phone profile: real PDF/Focus navigation and original content, public Arabic
  HTML without JavaScript, Admin bilingual-label edit/clear, preference retry and
  another tab remaining stable until reload.
- Six existing English browser cases passed on the same application changes:
  draft creation/picker/finalization, saved Focus/nested PDF navigation and lyric
  pagination/passage memory/fallback/reload, on both widths. The new Admin test's
  independent session was corrected before its successful focused rerun.
- All 203 original reader assertions are preserved. The seven browser-coverage
  reporter tests, documentation/source verifier and Git whitespace checks pass.
- Temporary test servers and task-owned databases were cleaned up. The working
  development database was not changed; no hosted data, settings or release changed.

To test this checkout, start PostgreSQL with `.\dev.cmd db-start` and apply
`.\dev.cmd migrate` before launching the backend/frontend with the usual
`.\dev.cmd backend` and `.\dev.cmd frontend` commands in separate terminals.
Open Settings → Account → Language, or use the public sign-in language control.
The November 29 implementation checks migrated only disposable databases. On
November 30, the owner requested local services: the working development database
was migrated successfully and backend/frontend started at `127.0.0.1:8000`/`5173`.
Local readiness, the frontend proxy and anonymous API protection passed. This was
local testing; no hosted migration or deployment occurred.

Owner Arabic/public-policy review, physical iPhone/Android and full screen-reader/
200% zoom acceptance remain pending. These local checks do not claim full release CI
or physical-device acceptance. Keep changes local until separately authorized.

### November 30 typography and terminology review

Page titles now inherit the app's sans-serif font at weight 650, including auth
and public information pages. The previous Georgia override used a visibly
different Arabic fallback. Existing responsive title sizes remain unchanged.
The owner confirmed **Responsorial → حساية** and **Agnus Dei → رفعة**; React,
server category defaults and gettext use those terms without changing canonical
names, IDs or saved hymn references.

The live Arabic dashboard/library headings and placement filters were checked.
The 18 locale tests, 12 backend translation tests, production build, catalogue
compile verification and whitespace checks passed. Local services remain running;
no commit, push or deployment was performed.

### November 30 dropdown spacing and Arabic wording review

Single-choice dropdowns now reserve text space and inset their chevron by 0.85rem
on the inline end (right in English, left in Arabic), across choir selection,
settings, forms and filters. The underlying native select, keyboard behavior and
phone picker remain in use. Multi-select/listbox controls retain native styling;
forced-colors mode restores the native arrow. No saved selection changes.

Arabic common actions, contextual return links, filters and role explanations were
reviewed against Google/Microsoft Arabic interfaces. Musical labels now consistently
use المقام الموسيقي and سرعة الإيقاع. Maronite terminology was checked against
Bkerki and Antelias Diocese material; Lent is زمن الصوم الكبير. The owner's
حساية and رفعة choices remain intact. The
[glossary](translation-glossary.md) records sources, editorial decisions and the
distinction between official terminology and this app's simplified taxonomy.
React and matching Django/default category labels are kept aligned; authored
music, canonical names, identifiers, permissions and stored relationships do not change.

Verification: the live Arabic choir/status dropdowns were inspected at the normal
browser width and at 360px; arrows are inset 13.6px with 41.6px reserved for text,
and both controls remain within the viewport. The temporary viewport override was
reset. The 18 frontend locale tests, focused backend translation checks, production
build, catalogue compilation and Git whitespace checks passed. The local backend
was restarted to pick up server wording. Physical phone/forced-colors acceptance
remains pending. No commit, push or deployment was performed.

### December 1 owner terminology corrections

The owner selected **الإيقاع** for Tempo, **المقام** for Key, **مدير عام** for
Choirmaster, **مدير الجوقة** for Choir Leader, **مساعد** for Planner and **نهائي**
for Finalized. Related instructions, requests, status text and server messages
use those terms consistently. Admin remains مسؤول التطبيق, and role permissions
are unchanged. Approved hymn/membership wording is distinct from Mass finalization.

The eight Arabic season names are now **الميلاد، الدنح، الصوم الكبير، أسبوع الآلام،
القيامة، العنصرة، الصليب، العادي**, without زمن in their names. Generic liturgical
season fields retain الزمن الطقسي. These display corrections supersede the previous
November 30 drafts and preserve canonical identifiers and saved relationships.

The 18 frontend locale tests, focused backend translation tests, schema/migration
checks, compiled catalogue check and formatting/whitespace checks passed. Local
database/backend/frontend services were relaunched for review after finding they
were stopped. No commit, push or deployment was performed.

### December 12 review correction and local verification

Cancelled identity requests now pass an abort signal to the transport and guard
both successful and unauthenticated locale updates. A delayed response from a
previous account cannot change the current account's language or direction, or
restore its language after sign-out. Four regression cases cover account switching,
late authentication failure, sign-out and active-session expiry.

Local verification passed: 161 frontend tests, 618 backend tests with the existing
operations integration skip, frontend/backend lint and formatting, TypeScript and
production build, catalogue compilation, migration consistency, API schema validation,
203 preserved reader assertions and seven browser-coverage reporter tests.
Backend tests used CI account-feature settings and a disposable local PostgreSQL
test database; the local development database was not migrated or modified.
Windows formatting was checked with automatic line-ending detection. Browser E2E
and physical-device acceptance were not rerun. The owner authorized a local commit;
push and deployment remain outside this request.

### December 12 rebase and release preparation

The owner subsequently authorized rebasing `main` onto `origin/main`, resolving
conflicts, then pushing and deploying after successful checks. This supersedes
the earlier local-only restriction for this release.

Conflict resolution preserves the newer reader gestures and lyric controls,
Back to Mass context, compact Library cards, Choirs tabs and the installed-iPhone
rendering isolation. Their retained controls now use the interface catalogue.
The simple-account browser matrix includes the translation scenarios. The shared
date default is isolated from browser-only API/locale initialization so browser
test collection remains independent of the DOM. Compact usage labels and reviewer
feedback spacing retain the expected English and Arabic presentation.

The deployment uses the existing exact-commit GitHub CI and coordinated
database/PDF backup workflow. Native Render deployment is not triggered separately.

Local release checks passed: 179 frontend tests, 618 backend tests with the existing
operations integration skip, TypeScript/production build, lint/format, catalogue,
migration/schema checks and preserved reader assertions. All eight browser reports
passed their coverage gate: 212 required results across desktop/390px/360px/430px
and email/simple-account modes, with only documented skips and no retries. The
private-hymn approval flow was rerun successfully on all four widths after restoring
the space between its translated feedback label and authored feedback.
