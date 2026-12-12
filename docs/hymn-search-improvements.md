# Feature: Hymn Search Improvements

Status: **Deferred — requirements recorded November 29, 2026. Do not develop today.**
Implementation, dependencies, migrations and deployment have not started. This is
independent of [Interface Translation](interface-translation.md).

## Confirmed product decisions

- Use **all-word matching**: every typed word must match the same hymn, with gaps
  and a different order allowed. Rank an exact phrase higher. This supersedes the
  earlier exact-phrase-only choice.
- Search metadata and first lines, not complete lyrics or PDF contents.
- Include automatic Arabic/Syriac transliteration and Arabizi, prioritizing common
  Lebanese/Maronite church spellings alongside standard forms.
- Show spelling and less-certain transliteration suggestions **only when the
  current search has no direct matches**. Label them as possible matches.
- Apply the feature to **Hymn Library, Mass picker and My hymns**.
- In the Mass picker, keep season/any-season preference first, then relevance.
- When hymn creation finds an existing direct match, offer that hymn and warn,
  but allow deliberate creation of a different arrangement or language version.

## Matching and display

### All-word semantics

For a title `O Mother of God`, `Mother God`, `God Mother` and `Mother of God`
all match; the complete phrase ranks higher. `Mother Peace` does not match unless
the same hymn has `Peace` in another searchable field. Terms may match across
eligible fields on that hymn, but never across separate records. Every query term
is required; do not silently switch to any-word matching or drop common words.

Search title, `latin_title`, alternate title, first line, composer, source/hymnal,
tag names and the new alternate-name collection. Preserve existing partial-text
matching so typing part of a word can still find a hymn. Rank complete words and
phrases above weaker partial matches. Quotes are ordinary punctuation in this
release, not a new query language. Full lyrics, PDFs/OCR, notes, musical key/tempo,
arranger and hymnal number are outside the agreed initial search fields.

Direct relevance tiers, highest first:

1. Exact authored title, Latin title or reviewed alternate-name match.
2. A title/alternate-name phrase containing the query.
3. Every query term found in title/alternate names, allowing a different order.
4. First-line/reference-field matches and terms spread across eligible metadata.

Prefer original-text exact matches over looser normalized matches within the same
tier. Use deterministic title/ID tie-breakers. A hymn appears once even if several
fields, tags or alternate names match; counts and pagination use unique hymn IDs.

Offer **Best match** by default while a query is present and honor explicit user
sorting. An empty query retains existing screen defaults: library/picker title
order, and My hymns most-recently-edited order. For the picker, season/any-season
preference precedes the selected secondary sort. Placement, language, genre and
other explicit filters remain constraints; search does not silently broaden them.

Keep the authored title primary. Show one compact matching alternate name or a
possible-match explanation where useful. Highlight safely as text; derive spans
from original-character offsets rather than indexing authored strings using
positions in a normalized string.

### Normalization and transliteration

Use one versioned normalization pipeline for indexed data and queries. Preserve
authored fields exactly; derived keys are searchable representations only.

- Normalize Unicode representation, case, whitespace, punctuation and equivalent
  apostrophes/hyphens while preserving token boundaries and complete characters.
- Support Latin accents, Arabic harakat/tatweel and explicitly tested keyboard/
  alef variants. Handle Syriac vocalization separately. Avoid broad consonant
  merging or aggressive stemming that would equate unrelated titles.
- Generate automatic Arabic/Syriac transliteration keys and bounded Arabizi
  alternatives. Common church pronunciation/spelling variants are required, not
  only academic transliteration. Never rewrite a saved Latin title automatically.
- Reviewed Latin titles and aliases are direct-match sources. Less-certain
  automatically derived or fuzzy candidates appear as suggestions only after
  direct matching returns zero eligible hymns. Every query term must still be
  accounted for; similarity must not turn the search into any-word matching.
- Disable fuzzy expansion for very short queries. Normalize punctuation-only or
  mark-only input to an empty search. Bound query size, token count, candidate
  expansion and fuzzy work; return normal validation errors rather than expensive
  unbounded scans. Do not reinterpret unrelated numeric metadata as Arabizi.

Transliteration represents pronunciation across scripts; it does not translate
meaning. Reviewed translated-title aliases can find known names in another
language. Automatically linking equivalent hymns stored in different languages,
semantic/embedding search and automatic hymn-content translation are excluded.

### Alternate names and permissions

Retain existing `latin_title`/`alternate_title` and add ordered alternate names
with text, optional language tag, kind and audit metadata. Kinds distinguish
transliteration, translated title and familiar alternative. Validate nonblank,
bounded values and avoid duplicate index entries. Preserve meaningfully different
authored spellings even when normalization maps them to the same search key.

Use existing hymn-edit permissions. Shared editors manage shared alternate names;
authors manage their private material. Duplicate names across hymns are valid.
Different arrangements/language versions remain separate results with identifying
metadata. This feature neither merges records nor changes publication status.

Library/picker direct results, possible matches, counts and explanations are
restricted to their eligible published collection. My hymns searches the existing
author-owned collection, including the author's private/pending/declined/published
records where currently available. It must not expose another person's private
or pending material. Suggestions may not reveal hidden titles or aliases.

### Missing-hymn workflow

Coordinate the separately requested immediate **Add hymn** action beside
**Search all placements**. Say that the current filtered view has no matches;
do not claim that the hymn is absent from the whole library.

Activating Add hymn checks the eligible shared library with direct-match rules
before leaving the draft. Offer existing matches for selection and a deliberate
**Create a new version anyway** continuation. Possible matches remain labeled and
do not prohibit creation. Do not add a global title uniqueness constraint.

Preserve section, query, filters and saved draft across checks and form navigation.
If lookup/save fails, retain the working state with retry. Keep placement prefill,
return-to-draft behavior, suitability/duplicate warnings and one-time insertion.
Recheck current Mass state and edit permission before insertion; never insert into
a finalized/inaccessible Mass or replay insertion after refresh/history navigation.

## Implementation and interfaces

Use the existing PostgreSQL deployment and hymn endpoints. Add documented
`ordering=relevance` and extend My hymns with `q` and relevance sorting; preserve
current pagination envelopes. Provide optional per-result match information for
display without exposing hidden alternatives. Extend typed client schemas and
OpenAPI together. Empty-query relevance falls back to the screen's browsing order.

Store rebuildable normalized search documents tied to hymns and alternate names,
keeping title material distinguishable from lower-ranked reference text. Update
them transactionally through all supported writes. Tag/category renames, alias
edits/deletes and imports need consistent refresh; publication/access changes
must take effect immediately regardless of derived-document state.

Provide an idempotent batched rebuild/check command integrated with the existing
maintenance guard. Guard concurrent supported edits during backfill and record
the normalization version. Rebuilding must not rewrite authored fields or count
as musical usage. Direct database edits are outside the supported write path and
require a rebuild/check rather than relying on stale derived content.

Benchmark PostgreSQL `pg_trgm` indexes and bounded similarity candidate selection;
use indexable predicates rather than sorting every row by a similarity function.
Check target extension/version/privileges first. Measure index bytes, write cost,
query plans, counts and serialization. Reference:
[PostgreSQL trigram search](https://www.postgresql.org/docs/18/pgtrgm.html).

Keep query text/filter state in the URL, reset page when criteria change, and
discard superseded responses. Preserve current typing debounce. Server searching
is independent of UI language. When optional classification translations ship,
index their relevant tag labels alongside original names and refresh them on edits.

## Acceptance and edge cases

- Positive/negative cases for every supported script, accents/vocalization,
  mixed scripts, punctuation, short/blank input, word reordering and partial words.
- All words required even across fields; exact phrases rank higher; a missing
  word never becomes an unnoticed any-word result.
- Church/standard transliterations, Arabizi ambiguity, false friends, spelling
  mistakes and collisions between different hymns; suggestions only at zero
  direct matches within the chosen filters.
- Explicit sorts, season preference, inactive-state filters, duplicate joins,
  stable pagination/counts and rapid typing/back-navigation response races.
- Visibility tests for every publication state and relevant account/choir role,
  including My hymns ownership and removed access between search and selection.
- Alternate-name edits/deletion, tag renames, publication changes, interrupted
  backfill and concurrent updates; originals stay unchanged and rebuilding repairs
  derived data without duplicating results.
- Existing-match/new-version creation, failed checks, warnings/cancellation,
  finalized drafts and replayed browser history preserve the working Mass.
- Keyboard, RTL/LTR mixed results, long titles and touch targets at desktop and
  phone widths, followed by physical iPhone/Android acceptance.

Proposed performance gates: 5,000 representative hymns; warm p95 API response
within 300ms including count/serialization, and visible first-page results within
one second after debounce on a recorded phone/network profile. Measure cold
service wake separately. Report storage growth and backfill time. These are targets
to verify, not current measurements or a PDF-loading guarantee.

Every approved exact/alias example must retrieve its hymn; target at least 95%
top-five retrieval on the agreed broader positive set and review negative-case
suggestion precision. Counts and permissions are hard correctness gates.

## Deferred delivery and remaining input

Do not start development today. Before implementation, collect 5–10 real hymn
titles with expected Arabic/Syriac/Latin/Arabizi searches and confusing alternatives.
These examples are still outstanding and are needed to validate church-specific
transliteration and ambiguous normalization rules. They are not a reason to undo
the confirmed all-word decision. Technical thresholds and indexing choices must
be validated against this corpus and the benchmark before declaring the feature ready.

Later implementation sequence: example corpus and baseline measurements;
normalization/all-word relevance; alternate names/transliteration/suggestions;
Library/Mass-picker/My-hymns integration; focused correctness, performance and
device verification. Use additive migrations and a rehearsed batched backfill,
retaining an original-field fallback and restore/rebuild procedure.

Commit, push, merge and deployment require the applicable owner authorization.
Any later production release uses the existing verified database/PDF backup gate
and exact-commit CI/deployment checks. Search and translation can release separately.
