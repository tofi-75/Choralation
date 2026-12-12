# Performance reading and UI review

Reviewed November 20, 2026. See [Current project status](current-status.md) for release and CI evidence.

## Shipped behavior

- Home: the New hymns heading and action group align vertically. Mass-list navigation stays on one row; compact labels/padding fit narrow screens, with horizontal overflow as a last-resort fallback for extreme zoom.
- Saved Mass: centered placement labels and full-row hymn links with language, key, tempo and voices. Focus mode opens the first selected hymn in configured placement/program order, skipping empty sections and retaining repeat selections and performance notes. The session snapshots that saved sequence; background edits apply when focus mode is opened again.
- All Focus header titles use the same responsive font rule and truncate on one line with a direction-aware ellipsis. Focus mode opens with focus on the dialog. Tap the centered title or its chevron to choose a hymn. Swipe left or right, use the footer chevrons, or press Left or Right to move between hymns. Escape and the close icon exit Focus and restore focus to its launch button. Focus requests the screen wake lock automatically, releases it on exit, and can reacquire it when the tab becomes visible again.
- Reloading the same Mass history entry restores Focus at the first hymn through tab session storage. Exiting clears the restoration. Native fullscreen requires another user interaction after reload. Reading positions persist within the mounted Focus session.
- Short vertical swipes turn PDF pages in Focus and fullscreen, or lyric pages in Focus. On an oversized PDF, pan to the edge and make a fresh swipe. A long downward swipe from the top of any page closes the active reader. PDF fullscreen returns to its preview and retains the page.
- Focus measures lyric pages at the selected text size and available reading height, including lyrics used after a PDF fails. The compact zoom buttons follow the lyric direction. Up, Down, Page Up and Page Down turn lyric pages. Rotation and font changes reflow the current passage, and returning to a hymn in the same Focus session restores its reading position.
- Hymn detail: title/language plus key, tempo and voice count, then PDF and lyrics, followed by concise classification and metadata. Usage and scheduled/last-used date now live at the top of metadata. Edit uses the pen icon with an accessible name.
- Hymn form: burgundy asterisks mark Title, Language, Suitable placements and Suitable seasons. Lyrics, Default key and Tempo are beside sheet music. Latin Characters Name appears for Arabic/Syriac, a title containing non-Latin letters, or an existing Latin name; it is an optional manually supplied transliteration, searchable through the existing `q` filter alongside native titles. Other reference fields stay collapsed.

## Data and deployment

Migration `hymns/0004_performance_materials.py` adds nullable `latin_title` (255), `lyrics` (text) and `tempo` (50). Tempo is descriptive text, e.g. `Andante · 80 BPM`; no guessed tempo is derived from duration. No existing content is rewritten. Existing API permissions, private PDF endpoints, 10 MB upload limit and Mass revisions are preserved. The migration is included in the deployed release. New installations apply it through the existing migration/startup process.

PDF.js is pinned at 6.4.299. It is loaded on demand. Worker, fonts, CMaps and decoders ship on the application origin under `/assets/`; no PDF content goes to a third-party viewer. Generated font/decoder files are ignored by Git and copied during predev/prebuild/pretest:e2e. One PDF page canvas is rendered at a time, with bounded resolution, cancellation and document cleanup. PDF failures show a retry/download option and fall back to available lyrics/title. External sheet-music URLs remain explicit links.

Screen awake uses the browser's [Screen Wake Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API). HTTPS (or a browser-trusted local origin), browser support and system permission are required; the OS can revoke a lock. Physical-device testing on the hosted HTTPS URL remains M5 acceptance. Focus mode does not write selections, change finalization or increment usage.

## December 8, 2026 requested UI refinements — planned

Status: implemented locally December 9; see the [implementation record](small-ui-improvements.md) for verification and release status. This specification records the owner's phone feedback and a review of the
current reader, hymn detail/editor, library, choir routes and styles. These changes
have been implemented; physical-phone verification remains pending. The requests
below supplement the wider UI work and device acceptance gates later in this file.
Specific layouts and interaction distances are recommendations for the next UI pass.

### 1. Separate page turns from exit gestures

The current reader distinguishes downward page turns and exit by distance alone:
pages turn at 55 px, while exit needs 38% of the reader height, clamped to
140–300 px. This makes exit strenuous and leaves an ambiguous gesture on the
reading surface.

Recommended behavior:

- Keep vertical swipes within lyrics/PDF content for previous/next page. A downward
  swipe in the content must never exit, regardless of its length or current page.
- Add a small, visible drag handle in the reader header. Only a gesture starting
  on that handle can dismiss. Start with a 44 px touch area and approximately
  72 px downward travel; tune the distance on a real phone. Keep the handle below
  the system safe area and separate from the hymn selector and close button.
- Give the handle a short drag preview and a clear release-to-close state. Releasing
  below the threshold returns it to rest. Respect reduced-motion preferences.
- Retain the visible close button and Escape. Provide a thumb-accessible **Close**
  action beside the bottom hymn controls so exit is practical without a gesture.
- Keep horizontal content swipes for previous/next hymn, preserving current navigation order and allowing future RTL support. Make the footer say **Previous hymn / Next hymn**
  distinctly from lyric/PDF page controls.
- A gesture has one owner and one result. Preserve native PDF pan/zoom, pinch zoom,
  text selection and control taps. Panning to a page edge must not also turn a page;
  it still takes a fresh gesture. A cancelled drag must not activate a link/button.

Acceptance: exercise short and long content swipes in both directions, page bounds,
header dragging/cancellation, diagonal and multi-touch gestures, zoomed PDF panning,
keyboard navigation and bottom Close. Apply the same rules to Mass Focus and PDF
fullscreen. Exit restores the originating view, focus and reading position.

### 2. Make lyrics practical during a rehearsal or Mass

The existing reader already has font-size controls, measured pages, page buttons
and reading-position retention within a mounted session. Improve their visibility
and usefulness rather than duplicating them.

- When a hymn has both materials, show an explicit **Sheet music | Lyrics** switch.
  Currently a working PDF takes precedence and prevents choosing lyrics in Focus.
  Keep independent positions when switching; a PDF failure still offers lyrics.
- Keep **Pages** as the performance default and offer **Scroll** for continuous
  reading/rehearsal. Scroll mode uses native scrolling; it does not interpret content
  swipes as page turns. Retain the passage when changing mode, size or orientation.
- Use a compact, stable toolbar for **A− / A+**, reading mode and **Jump to…**.
  Retain the size setting when moving between hymns in the reading session.
- Paginate at stanza/line boundaries where possible. Split an oversized stanza only
  when needed, preserving words and combining marks. Avoid a page with only a
  stranded final line where a reasonable earlier break is available.
- Make the page indicator tappable to open a page/stanza list with short previews.
  Blank-line-separated blocks can be called **Stanza 1**, **Stanza 2**, etc.; use
  authored verse/chorus labels when present. Do not guess or rewrite chorus labels.
- Keep page navigation near the bottom with explicit **Previous page / Next page**
  accessible names and visible page progress. One-page lyrics need no redundant
  paging buttons. Keep font controls and navigation from covering the text.

Optional later rehearsal idea: tap a stanza to give it a subtle local highlight,
helping a singer recover their place. This should never alter saved lyrics, require
timing data or trigger page navigation. Automatic scrolling and synchronized lyrics
need a separate rehearsal design and are not required for this pass.

Acceptance: short/long lyrics, mixed scripts, long stanzas, slow font loading, PDF
failure, material/mode switching, resizing and rotation retain the same passage.
Verify touch, keyboard, VoiceOver, 200% zoom and English/Arabic interface labels.

### 3. Render Syriac in Serto

The checkout has no explicit Syriac font asset or font-face rule, so rendering
currently depends on the device fallback. Use a self-hosted Serto font, with
**Noto Sans Syriac Western** as the proposed family. The upstream release identifies
Western as Serṭā; the generic Noto Sans Syriac family is Estrangela and would not
meet this request. See the [upstream Syriac font releases](https://github.com/notofonts/syriac/releases).

Apply the Serto face to Syriac glyphs across titles, lyric display and measurement,
editing fields, library/picker results and Mass readers. Use glyph-scoped font
coverage/fallback so mixed Arabic/Latin text keeps its appropriate typography,
regardless of the interface language or the hymn's language classification. Bundle
the licensed webfont and its license with the app, and measure lyrics again after
it loads. Confirm joining, vowel marks, punctuation, line height and bold text on
iPhone and Android using real hymn excerpts.

Acceptance: Serto is consistent after reload on a phone without any installed
Syriac font; no missing glyphs, clipped marks or broken page boundaries. Uploaded
PDFs retain their own embedded fonts; changing their typography requires editing
the original score rather than applying a web font to its canvas.

### 4. Preserve Back to Mass through hymn editing

Confirmed source paths: hymn detail reads `returnToMassId`, but its Edit link does
not forward it. The edit form only reads Mass context for new hymns, and successful
editing returns with only `saved: true`. Dismissing the saved notice also clears
all route state. Each of these can lose the return destination.

Carry a validated Mass return context through **Go to hymn → Edit → Save/Cancel →
hymn detail**. Preserve it when dismissing notices and across repeated edits and
reloads of the same navigation entry. Keep **Back to Mass** visible on detail and
available while editing, with the usual unsaved-change confirmation. Save should
show the updated hymn with **Back to Mass** still present; it should not force an
immediate return before the singer can review the edit.

Return to the originating Mass and, where available, its selection/section and
scroll position. Retain the choir context and safely handle a deleted/inaccessible
Mass or a choir switch. Keep this edit-return context distinct from the existing
new-hymn insertion flow: editing must not add another program selection or reopen
a finalized Mass. A classification change can show the existing suitability warning.

Acceptance: saved and draft Masses; save, cancel and discard; notice dismissal;
repeated edit/save; reload/browser history; changed access; and standalone hymn
editing. Confirm updated data, unchanged program membership/status, and working
Back to Mass after every successful edit round trip.

### 5. Remove the iPhone top fade

Owner-reported defect; the cause is not yet reproduced. Source inspection found no
explicit gradient, mask or backdrop blur responsible for the fade. Reproduce on
the affected physical iPhone, recording iOS/browser, normal versus installed app,
route, scroll position, orientation and whether Focus is open.

Remove any app-owned fade/overlay and keep the top content/header background solid
and consistent through the safe area. Preserve notch clearance and touch access.
Check browser chrome separately: an operating-system/browser-owned effect cannot
be assumed removable with application CSS. Do not remove safe-area spacing as a
guess. Completion requires before/after verification on the affected device, with
expanded/collapsed Safari bars and portrait/landscape, including normal pages and
readers. Record any browser-owned remainder explicitly.

### 6. Clear sorting and compact full-width hymn cards

Show a visible **Sort by** label and **Recently added** as the default selection.
The existing `newest_added` ordering already sorts by creation time and ID descending;
label it clearly so it cannot be confused with **Recently used** or last edited.
Keep **Title A–Z**, **Recently used** and the other supported choices with readable
labels. Choir-dependent usage options remain unavailable without a selected choir.

Make an unqualified Hymn Library visit request `newest_added`, while respecting an
explicit sort in its URL and preserving it through filtering, pagination, detail
visits and Back. Prefer applying this default at the Library boundary because the
shared backend selector also serves other workflows. Keep picker ordering and the
separately deferred search ranking unchanged. Update the older alphabetical-default
planning text when this behavior is implemented.

Recommended phone card: a full-width compact row with roughly two-thirds for the
title and one-third for metadata, then one short classification strip. Ratios are
flexible, with 10–12 px inner padding; do not squeeze metadata into tiny type.

```text
Hymn title, up to two lines       Syriac · PDF
                                 Last used: 22 Nov
Entrance · Ordinary Time · +2                 ›
```

The example date/content is illustrative. Language and material availability belong
beside the name; put the choir-scoped last-used/scheduled/never-used state underneath
that metadata. The bottom strip prioritizes placement and season, with a **+N**
summary for extra classifications. Full metadata remains on hymn detail. Use the
available width instead of stacking a heading above each classification group.
An inactive badge must remain visible when inactive results are included. Avoid
empty placeholders for unavailable metadata and avoid inventing a usage date when
no choir is selected.

Make the row's main area one accessible link with a clear focus state; do not nest
links/buttons. At extreme zoom or narrow widths allow metadata to wrap below the
title. Isolate each title/metadata run for mixed-script text and mirror layout with
the interface direction. Preserve the desktop comparison table and its sort state.

Acceptance: more ordinary cards fit the same viewport than before, while 320/360/
390 px layouts, long Arabic/Syriac names, inactive labels, long metadata and 200%
zoom have no overlap or horizontal overflow. Verify default order, stable ties,
explicit Title sorting, filter/page reset and browser Back.

### 7. Revamp Choirs around membership and clear tasks

Current friction in `ChoirPages.tsx`: join and hymn review queues precede the
user's choir list; choir cards have two equal-weight actions; applications occupy
space even when empty; choir detail stacks reviews, settings, codes, requests and
members; each member row exposes several role/removal actions at once.

Recommended overview:

```text
Choirs                                Join choir
My choirs                      Requests (3)

[Active choir]
Choir name                        Leader
Short description                 18 members
Open choir                         Active

Other choir                       Planner
Open choir                      Switch to choir
```

- Put **My choirs** first and make the active choir unmistakable with a text badge
  and restrained accent. Use one column on phones and a compact grid on desktop.
  Put name, short description, role and permitted member count together.
- Use **Open choir** as the main action and **Switch to choir** as the secondary
  action. Opening a detail page should not silently change the active choir. Mark
  the current choir **Active**; show its Calendar/Mass-plan links with explicit
  choir context and retain the existing membership checks before switching.
- Keep **Join choir** visible. Show **Create choir** only when permitted; put the
  Choirmaster access explanation/request in an appropriate empty state or quieter
  secondary area instead of competing with everyday choir actions.
- Collect incoming join requests and hymn submissions in a **Requests** view with
  separate labelled groups, counts and choir names. Scope decisions to the correct
  choir. Leaders see joins and authorized hymn reviews; Planners see only authorized
  hymn reviews. Admin visibility follows current backend permissions. Show the
  user's outgoing applications separately as **My join requests**, with pending
  requests first and older decisions collapsed.
- Give people with no membership a short welcome, **Join with code** and **Browse
  public choirs**. Keep the private-code form and public directory on the Join
  screen, with clear request-pending/joined/success states.

Recommended choir detail layout:

| Area | Contents and behavior |
| --- | --- |
| Header | Back to My choirs, name, role, privacy, allowed member count, active/switch control |
| Overview | Description and clearly scoped Mass plans / Choir calendar shortcuts |
| Members | Searchable compact list: name, role badge and a single labelled action menu |
| Requests | Separate join and hymn-review sections, only for authorized roles, with pending counts |
| Settings | Leader-only name/description, directory visibility, member-count privacy and join-code controls |

Use labelled tabs or an equivalent persistent section navigation. On phones keep
it usable without clipped labels; a two-row arrangement is preferable to hiding
actions. On desktop let overview information and secondary controls use separate
columns while the member list uses the available width. Preserve the current
burgundy/cream visual language, with consistent spacing and restrained badges.

Put **Change role** and **Remove member** in each member's action menu, retaining
confirmation and last-Leader protection. Place **Leave choir** in a clearly labelled
membership area, away from role changes. Keep join-code copying convenient for
Leaders; make regeneration secondary and confirm that the old code stops working.
Avoid showing codes or sensitive member counts outside the existing permissions.
Permission-sensitive actions and data remain backend-enforced.

Acceptance: review Leader, Planner, Member, Admin, multiple-choir and no-choir
journeys; open versus switch; join/public/code lookup/cancel; request decisions;
hymn review return; copy/regenerate code; search/change role/remove/leave and
last-Leader protection. Include loading, empty, denied and failed-request states,
pending-count refresh, keyboard menus/tabs, screen readers and English/Arabic.

### Suggested delivery sequence

1. Fix hymn edit return context and add its focused regression coverage.
2. Add the Serto font and diagnose/fix the iPhone fade.
3. Separate exit/page gestures and improve lyric material/navigation controls;
   rehearse on physical iPhone and Android before settling drag thresholds.
4. Change the visible sort/default and compact Library cards.
5. Build the Choirs overview/detail/request layout and verify the role matrix.

For implementation, use focused behavioral tests for navigation, gesture ownership,
sorting and permissions, plus responsive/browser checks for changed layouts. Record
physical-device findings separately from emulation. This planning update changes no
application behavior and records no new test or deployment results.

## Wider UI work and acceptance

| Priority | Improvement | Completion evidence |
| --- | --- | --- |
| 1 | Performance rehearsal on physical iOS Safari and Android Chrome; long and multi-page PDFs, screen lock/re-entry, orientation, slow/interrupted downloads | Record actual devices and results; no lost navigation or unreadable material. Preserve the M5 gate. |
| 2 | Establish shared color, spacing, typography and control tokens; consolidate duplicated CSS into focused component styles | Visual snapshots at 320/390/539/844/1280 px, keyboard and zoom checks; consistent loading/empty/error states. |
| 3 | Reader rehearsal with lyric zoom, the title picker, PDF fit and zoom, and remembered reading position | Rehearsal feedback, keyboard/touch parity and bounded PDF memory; no usage writes. |
| 4 | Accessibility audit: contrast, visible focus, reading order, live messages, 200% zoom and screen readers | Resolve audit findings and record VoiceOver/NVDA journeys for core tasks. |
| 5 | [English/Arabic Interface Translation](interface-translation.md) (implemented locally for review) | Device/account language, draft formal church Arabic, Gregorian dates/Western digits, bilingual category labels and RTL. Mirrored horizontal controls/gestures/keys retain logical order and vertical behavior. Other tabs adopt changes on reload/sign-in. Owner Arabic review and physical-device acceptance remain release gates; see the feature's current verification record. |
| 6 | Measure larger libraries and long programs before tuning caching, request volume or rendering | Representative measurements and explicit budgets; compare before/after. Offline storage requires a separately reviewed access/sign-out policy. |

Recommendations and Practice remain future work. The Arabic feature is planned, not partially exposed in the UI.

## Historical verification — October 20

- Backend: **237 tests passed**, using a separate local test database; new checks cover Unicode/Latin-name search, lyrics preservation, blank normalization and field limits.
- Frontend: **72 tests passed**. The four performance tests were also rerun after the session-snapshot refinement, covering material priority/failure, touch/keyboard bounds, background selection removal, wake-lock refusal/reacquisition/release/late grant and focus restoration.
- Browser: **16/16 focused scenarios passed (3.1 minutes)** across desktop and 360/390/430 px phone profiles. They cover the new form/search, authenticated PDF canvas, PDF failure fallback, swipe/keyboard PDF→lyrics→title navigation, wake-lock ownership, alignment at 320/478/539/844 px, and stale finalization preserving unsaved work. Earlier library/Viewer/Admin/weekly-workflow scenarios plus the stable focused rerun cover **28 distinct scenarios** across these three spec files; there was not one completely green initial 28-test run.
- Initial browser failures included development Strict Mode's two wake-lock requests (the assertion now checks every acquired lock was released), a layout measurement racing async home data (rectangles now read together after loading), and one stale-editor test during active edits. All affected scenarios passed in the stable focused rerun. A duplicated React sibling key was corrected during review.
- Migration consistency, Django system check, OpenAPI validation, backend lint/format, frontend type/lint/format checks and production build passed. The existing main-bundle size advisory remains; the PDF renderer/worker are separate lazy assets.
- Production static smoke: actual built PDF worker, CMap, font and WASM decoder return 200 with non-HTML content types through Django; missing decoder returns 404.
- Reviewed desktop/mobile screenshots in the project-local Playwright results. Logs: ignored `.cache/performance-browser.log` and `.cache/performance-browser-final.log`. Browser fixtures/accounts were cleaned up; local services remain available. This describes the original local test session; these features were subsequently committed and deployed.

The release is live as recorded in [Current project status](current-status.md). Physical-phone and OS screen-awake acceptance remain pending; browser emulation and a mocked wake-lock counter do not close those gates.

## PDF fullscreen follow-up

Click/tap the PDF preview (or its Fullscreen control) in hymn detail or Mass focus mode to expand it. A modal reader requests native browser fullscreen in the original click gesture and fills the viewport if the browser declines or lacks that API. The same loaded document and page are retained; only one page canvas is mounted. Exit returns to the same hymn/page and restores keyboard focus. PDF page arrows/gestures remain isolated from the underlying Mass navigation while expanded; exiting the PDF leaves Mass focus mode active. Downloads remain explicit.

The implementation follows [Fullscreen API activation and lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen) and [React's synchronous browser-integration pattern](https://react.dev/reference/react-dom/flushSync). The two-page fixture is fictional and contains no real sheet music. Schema and backend permissions are unchanged.

Fullscreen follow-up verification: **4/4 real-browser scenarios passed** on desktop and 360/390/430 px profiles (1.4 minutes), covering native fullscreen from both locations, the denied-API viewport fallback, two-page preservation, nested Escape, return focus and continued hymn navigation. Type checking, lint, formatting and production build passed. Final ignored log: `.cache/pdf-fullscreen-render-browser.log`. Fullscreen canvas mounting is observed explicitly after each portal transition; verification waits for drawing to finish and checks the fictional PDF's rendered pixels. Desktop/mobile screenshots were inspected after correcting an initially blank redraw. Physical-device fullscreen behavior remains in the M5 gate.

## Review fix: unavailable Ordinary Time

Legacy neutral hymns convert only when Ordinary Time is active or already linked to that hymn. If conversion is unavailable, the editor retains the existing neutral flag and original season links, allows unrelated edits without demanding another season, and explains the retained any-season suitability. It does not inject a new inactive relationship. New hymns still require season selection. Regression coverage checks inactive, missing, active and retained-inactive Ordinary Time; all 11 hymn-form tests passed.
