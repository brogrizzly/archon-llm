# 30 December 2026 — Public bibliography portal update

## Problem and testable hypothesis

The public Research/Evidence route had research status and questions but no
grouped bibliography. Updated public citations were difficult to discover, and
the separate Archon project names needed clear attribution.

**Hypothesis:** one grouped, accessible bibliography on the existing Evidence
route, linked from Research questions and Math, will expose the public source
trail without adding routes or implying that citations prove Archon performance,
implementation, training provenance, compliance, or legal clearance.

## Scope and source

Fetched the exact `docs/works-cited.md` from
`brogrizzly/archon-llm` commit
`d337ceeb4d377c6fdacea752ab625a9c89c0c3b5`. The local source file was unchanged
at its stated base, and the imported bytes match the pinned Git blob and
SHA-256. The new portal catalog contains 47 public citations in 10 topical
groups plus three pinned first-party status records. The list includes Euclid's
Book I definitions, postulates, common notions and Propositions 47/48; Book VII
definitions; mathematical, computing, control, learning, optimization, byte
model, calibration, reproducibility, measured-energy, standards, hash and
accessibility references.

The section appears once at `/evidence/#bibliography`. Existing
`/research/#research-questions`, the home Research questions link, and Math
link to the same anchor. Search-index entries include the new heading and
anchor. The Evidence route's existing content, bookmarks and destinations stay
in place. Native `<details>`/`<summary>` groups work without JavaScript and are
keyboard operable.

The seven existing interface locales localize the short section labels and
language notice. Citation titles and detailed reading metadata stay in their
published language; the reading guide is explicitly identified as English.
The section links only to selected public citations and public dated project
records, not to private 4LO/G4LO implementation sources.

The naming note distinguishes Saad-Falcon et al.'s independent Archon from
Morgan Software Company's separate Archon/Anchor research methodology. Micro
and Nano remain provisional names. It makes no affiliation, derivation,
training-data, novelty, trademark-clearance or legal-rights claim.

## Inputs, output and numerical method

- **Input shape:** citation records with author, title, publication, date, URL
  and optional scope note; source metadata is kept in the curated JSON file.
- **Output:** one grouped Evidence section, cross-links, locale labels, and
  search-index records. Counts are citations, groups, routes and locale states;
  they are not model scores.
- **Equation and worked numerical example:** not applicable. This is a
  bibliography and navigation change; it computes no model, correctness,
  efficiency or physical-resource metric.
- **Independent reference:** the exact pinned public `works-cited.md` source.
  The portal selection is a curation, not an independent literature review.

## Expected and observed checks

Expected one canonical bibliography, 47 public citations, three pinned project
records, seven localized UI sets, valid cross-links and a usable static
fallback. Observed:

- Bibliography contract passed: 47 curated citations, three pinned records,
  seven localized UI sets, source pin and static cross-links.
- Browser check passed two Research & testing navigation paths at 390px and
  1280px, all seven interactive locales, and six no-JavaScript deep links across
  Evidence, Research and Math. It found 50 citation elements, four questions,
  accessible navigation, and no uncontained overflow in the new question or
  bibliography sections. No model, weight, or inference request occurred.
- The mobile page still contains the pre-existing R3 score table in its
  horizontal scroll region. This check does not claim that every element on the
  full historical Evidence page has zero document-level scroll width.
- The website-only workflow passed site typecheck, the 22 configured website
  regression scripts, and the portal build. Those scripts do not report one
  aggregate assertion count. The static-route renderer was run twice and
  produced stable output.
- Screenshots and browser checks covered 390px and 1280px viewports. This is
  headless browser evidence, not physical-phone, Safari, VoiceOver, or legal
  review.

## Research-status boundaries

The pinned R3 record still says **strict 0/16**. Its separate
separator-inclusive training-format diagnostic reached **16/16**; that is not
the strict acceptance result and does not prove generalization or abstention.
R4 remains proposed and unexecuted. The 29 AMCA and 30 governance checks are
model-free software tests, not model results or authorization. All accuracy,
generalization, abstention, device-energy and comparative-efficiency claims
remain unmeasured by this bibliography update.

No training, inference, model load, holdout access, dependency install, root
workflow, database mutation, GitHub push, deployment or publication occurred.
The local preview and public production site are separate; publication remains
a separate human action.

## Provenance and files

- Website code commit: `b54b46b0d0e876ae28ec97aca2d13489cfe08ebf`
- Clean preview build identity: `b54b46b0d0e8-clean`
- Build metadata time: `2026-12-31T02:42:19.277Z` UTC
  (`30 Dec 2026` Pacific)
- Preview routes: `/evidence/#bibliography`, `/research/#research-questions`,
  `/math/`
- Upstream bibliography: commit
  `d337ceeb4d377c6fdacea752ab625a9c89c0c3b5`, blob
  `206f62c1864d0c005d527120e1e1313e18aa232d`, 24,285 bytes,
  SHA-256 `6345bf5e9df85c4af749c98c63d6e27174610d84a956e7fcc89d89a9dc98d685`
- Curated citation data: 22,494 bytes,
  SHA-256 `7b889a95d3c29865a902eea87da6b395d50a270dcdbd9297717ebb01b86a1cd0`
- Bibliography component: 4,802 bytes,
  SHA-256 `a146a124f8f89721cb6f54308b1616e4464cb8ac9c218799fc05103645233c2d`
- Static Evidence page: 223,396 bytes,
  SHA-256 `ddc01b70c5f78970b740c0a0af36417c65bb2ff8939f44186e24c21274052e78`
- Built search index: 522,008 bytes,
  SHA-256 `cdf0f3838833bdab59c8ca4318f38e3e97d49184368787d4d121504a5341704c`
- Build metadata: 768 bytes,
  SHA-256 `e234c04cb170334667958e5fd78bbdb038aef5c61a67189649b2b7e99211475d`

The external
[`SHA-256 manifest`](artifacts/2026-12-30-public-bibliography/sha256-manifest.json)
lists the source, curated data, changed portal files, built files and this
record. It intentionally omits its own hash.
