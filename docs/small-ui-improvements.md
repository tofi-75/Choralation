# Small UI improvements

Implemented on `codex/small-ui-improvements`, December 9, 2026. Translation implementation is excluded from this branch. [Original scope](ui-performance-review.md#december-8-2026-requested-ui-refinements--planned).

## Delivered behavior

- Reader content swipes turn pages and cannot dismiss the reader. A dedicated header handle closes on a 72 px downward drag, with a release indicator, pointer cancellation and multitouch protection. Keyboard/tap close, the existing close icon and bottom Close remain available.
- Focus offers Sheet music / Lyrics when both exist. Lyrics provide Pages / Scroll modes, stanza and page jumps, font sizes, stanza/line-aware page breaks and passage retention within a Focus session. PDF positions remain separate. Optional stanza highlighting and timed auto-scroll remain future rehearsal ideas.
- Self-hosted Noto Sans Syriac Western variable font renders Syriac glyphs in Serto across the app, including inputs and lyric measurement. Arabic/Latin glyphs retain their normal fonts. The upstream SIL license ships alongside the original font. Uploaded PDF typography is unchanged.
- Mass-origin hymn navigation retains a validated Mass/selection/scroll context through editing, saving, notice dismissal, cancellation and reload. Editing does not insert another selection or reopen a finalized Mass. Existing Mass access/choir guards handle unavailable or changed-context destinations.
- The app uses a solid iPhone status-bar setting and consistent page/header backgrounds. The reported top fade still needs before/after confirmation on the affected iPhone; browser-owned Safari effects are outside application CSS.
- Library sorting has a visible label and defaults to Recently added. Explicit URL sorting/filtering/back navigation is retained, with the shared API and picker default untouched. Phone cards use a full-width title/metadata grid and compact classification strip. Full title remains the accessible link name; usage counts remain available to assistive technology beside the compact date display.
- Choirs opens with My choirs and highlights the active membership. Open and Switch are separate actions. Requests have their own counted view, with outgoing applications and collapsed older decisions. Detail has Overview, searchable Members, authorized Requests and Leader Settings. Role actions use one disclosure per member; Leave choir is separate. Existing backend authorization, last-Leader protection and destructive-action confirmations are preserved.

## Verification

- Frontend suite: 140 tests passing, including PDF/lyrics switching and long content swipes remaining in Focus.
- Production TypeScript build and ESLint pass. Prettier passes with Windows line endings accounted for.
- All 203 original reader acceptance assertions are preserved; new browser coverage includes hymn edit/save/notice dismissal/reload/cancel with Back to Mass and the explicit Library sort default.
- The final local 360 px phone suite passed all 36 email-mode browser cases plus all four simple-account cases, including private hymn feedback and publication. CI also passed backend, frontend, operations and production-container checks; its simple-account hymn-review journey needed the new Requests navigation step. Full exact-commit CI is being rerun after that test correction.
- Physical iPhone Safari / Android Chrome, VoiceOver rehearsal, and confirmation of the reported iPhone fade remain manual acceptance items. No new backend migration or hosted data conversion is needed.

## Release

Pending CI, merge and the existing paired database/PDF backup-gated production workflow. Record the exact deployed SHA and operation result after verification.
