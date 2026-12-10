# Small UI improvements

Implemented on `codex/small-ui-improvements`, December 9, 2026. Translation implementation is excluded from this branch. [Original scope](ui-performance-review.md#december-8-2026-requested-ui-refinements--planned).

## Delivered behavior

- Reader content supports pull-down dismissal again: 96 px at the beginning of lyrics/PDF, or 64 px on the broad header from any page. Later-page downward swipes go to the previous page. Scrolling owns a gesture if content could scroll upward when it began, even after reaching the top. Pinch/selection, diagonal and cancelled gestures do not dismiss. The bottom Close button is removed and the arrow/count/arrow hymn navigation is centered. The top close icon and keyboard dismissal remain available.
- Focus offers Sheet music / Lyrics when both exist. Lyrics provide Pages / Scroll modes, stanza and page jumps, font sizes, stanza/line-aware page breaks and passage retention within a Focus session. PDF positions remain separate. Optional stanza highlighting and timed auto-scroll remain future rehearsal ideas.
- Self-hosted Noto Sans Syriac Western variable font renders Syriac glyphs in Serto across the app, including inputs and lyric measurement. Arabic/Latin glyphs retain their normal fonts. The upstream SIL license ships alongside the original font. Uploaded PDF typography is unchanged.
- Mass-origin hymn navigation retains a validated Mass/selection/scroll context through editing, saving, notice dismissal, cancellation and reload. Editing does not insert another selection or reopen a finalized Mass. Existing Mass access/choir guards handle unavailable or changed-context destinations.
- The December 10 follow-up replaces the failed invisible strip with painted header surfaces gated by both iPhone identity and Home Screen mode. Tabs, PCs, Android and all iPads are excluded. Protected pages use the existing header with safe-area padding exactly once; Focus and expanded PDF have their own solid top surfaces. Window scrolling and saved scroll restoration remain intact. System blur still requires confirmation in the affected installed iPhone app.
- Library sorting has a visible label and defaults to Recently added. Explicit URL sorting/filtering/back navigation is retained, with the shared API and picker default untouched. Phone cards use a full-width title/metadata grid and compact classification strip. Full title remains the accessible link name; usage counts remain available to assistive technology beside the compact date display.
- Choirs opens with My choirs and highlights the active membership. Open and Switch are separate actions. Requests have their own counted view, with outgoing applications and collapsed older decisions. Detail has Overview, searchable Members, authorized Requests and Leader Settings. Role actions use one disclosure per member; Leave choir is separate. Existing backend authorization, last-Leader protection and destructive-action confirmations are preserved.

## Verification

- Frontend suite: 144 tests passing, including 100 px content dismissal, later-page ownership, native scroll reaching the top, cancellation, diagonal and multitouch protection.
- Production TypeScript build and ESLint pass. Prettier passes with Windows line endings accounted for.
- All 203 original reader acceptance assertions are preserved; new browser coverage includes hymn edit/save/notice dismissal/reload/cancel with Back to Mass and the explicit Library sort default.
- The final local 360 px phone suite passed all 36 email-mode browser cases plus all four simple-account cases, including private hymn feedback and publication. CI also passed backend, frontend, operations and production-container checks; its simple-account hymn-review journey needed the new Requests navigation step. Full exact-commit CI is being rerun after that test correction.
- Physical iPhone Safari / Android Chrome, VoiceOver rehearsal, and confirmation of the reported iPhone fade remain manual acceptance items. No new backend migration or hosted data conversion is needed.

## Release

The original improvements shipped at main commit `266942408074f38279bbda5f7f1bd46d3a5f93ba`. The swipe/status-bar follow-up is pending exact-commit CI and the existing paired database/PDF backup-gated production workflow.

## December 9 follow-up research

Apple [expects vertical swipe dismissal](https://developer.apple.com/design/human-interface-guidelines/sheets) alongside a grabber. The web implementation uses native scroll ownership at touch start and first-page boundaries to distinguish dismissal from reading. A later-page pull always goes back a page; the header offers a short exit from anywhere. Distance alone does not decide between scrolling and exiting.

[MDN touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action) explains that browser panning cancels Pointer Events and touch-action cannot change halfway through a gesture. The shared Touch Events handler prevents native handling only for an eligible custom gesture; native scrolling is never converted into an exit halfway through a drag.

WebKit [describes fixed-element color extension](https://bugs.webkit.org/show_bug.cgi?id=301756#c2) and [deprecates translucent Home Screen status bars](https://bugs.webkit.org/show_bug.cgi?id=317153#c2). [Device experiments and linked WebKit source](https://github.com/rexdotsh/ios-pwa-top-blur) show that a strip based only on safe-area height can collapse to zero and fail sampling. The real fixed 12 px full-width surface addresses that case without an extra visible header. This is an iOS compatibility workaround, not a public status-bar API; desktop emulation cannot verify system compositing.

## December 10: iPhone Home Screen only

The previous clipped-to-empty-text strip failed on the affected phone. Its presence in deployed CSS was not evidence of a removed OS blur. This version uses an early external script to require an explicit iPhone user agent plus navigator.standalone or standalone display mode. It does not infer a phone from screen width, touch capability or WebKit alone. iPad desktop-mode user agents remain excluded.

All overrides live in a separate stylesheet and every selector requires html[data-iphone-home-screen]. App pages retain document scrolling and use a full-width opaque sticky header, with the safe-area inset moved from the root to that header once. Focus owns its safe-area padding. Only installed iPhones render the added full-width expanded-PDF header; other devices retain the original reader DOM. The visible PDF grabber has its own space instead of sitting over the score.

Verification: eleven startup-script cases cover iPhone tabs and installed mode, Android, tablets, PC/Mac installed windows, iPad mobile/desktop modes and mode changes. Browser checks compare layouts with this stylesheet enabled and disabled across twelve excluded environments, including identical PDF screenshot bytes for iPhone Safari, PC and installed iPad. The installed-iPhone emulation uses actual CSS safe-area overrides (59 px portrait; landscape side insets) to verify no double inset in pages, Focus and PDF, plus rotation and dismissal. These tests verify scoping and geometry, not native iOS system compositing. The two cases are added to the required four-profile CI contract.

Physical acceptance remains: check the affected Home Screen app in light/dark appearance, while scrolling, rotating and opening/closing Focus/PDF. If the OS keeps an old install-time translucent configuration, distinguish that with a separate fresh-install diagnostic before recommending changes to the user's existing installation.
