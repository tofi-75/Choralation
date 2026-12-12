# Search and translation — separate features

Updated November 29, 2026. This index replaces the earlier combined discussion
proposal. The two independent feature documents below record the owner's latest
decisions. **Search remains deferred. Translation is implemented locally for review**
following the owner's subsequent request to start it. No translation release has occurred.

## Hymn Search Improvements

See [Hymn Search Improvements](hymn-search-improvements.md).

- All-word matching, with exact phrases ranked higher; this supersedes the earlier
  exact-phrase-only choice.
- Metadata/first lines and alternate names; no complete lyrics or PDF text.
- Automatic Arabic/Syriac transliteration and Arabizi, prioritizing church variants.
- Possible matches only when there are no direct results.
- Hymn Library, Mass picker and My hymns; season-first preference in the picker.
- Warn about existing matches while allowing deliberate creation of a new version.

Before later implementation, collect 5–10 real hymn titles and expected/unwanted
Arabic/Syriac/Latin/Arabizi searches to validate transliteration rules.

## English/Arabic Interface Translation

See [Interface Translation](interface-translation.md).

- English/Arabic UI; follow the device initially, with explicit account/device choice.
- Formal church Arabic drafted for the owner's review; Gregorian dates and Western digits.
- Optional English/Arabic category display labels, retaining original names and identities.
- Mirror horizontal reader navigation in Arabic; preserve logical order and vertical gestures.
- Other open tabs adopt a saved preference on reload/sign-in.
- Preserve authored hymn content, unsaved drafts and reading positions.

Both remain separate items in the [backlog](backlog.md). Translation dependencies,
additive migrations, catalogues and reader changes are local; Arabic owner review,
physical-device acceptance and authorized release remain pending. Search has not
been implemented. Commit, push and deployment require separate authorization.
