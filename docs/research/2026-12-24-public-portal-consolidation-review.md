# Archon Public Portal Consolidation — 24 December 2026

**Status:** Local review checkpoint; not pushed, merged, published, or deployed
**Scope:** Shared public-site presentation, route accessibility, static fallbacks, and regression evidence only
**Verified implementation commit:** `1306faaa83af2e393a245389867f479d6e1b3126`
**Preview build at verification:** `1306faaa83af-clean`, built `2026-12-24T17:34:51.146Z`

## Starting state and preserved history

- Public repository identity: `https://github.com/brogrizzly/archon-llm`.
- Configured `origin`: `https://github.replit.internal/brogrizzly/archon-llm.git` (the workspace GitHub proxy).
- Initial review branch: `review/efficiency-lab-v0.1`, clean at
  `a59b1b7681e7b84a2861d61e8f05832b337a5189`.
- A local safety ref, `checkpoint/2026-12-24-pre-portal-consolidation`,
  preserves that exact starting commit. Work continued on the existing review
  branch; no branch switch, reset, stash, or remote write occurred.
- Read-only `git ls-remote origin refs/heads/main` returned
  `d31daab32827157c02d93eac2abb0e23e35c2edd`. This consolidation added one
  code commit to the local branch; the remote `main` and existing PR branches
  were not changed.
- The previously observed live baseline was
  `afae5c20377df7fb146df09a7254396450d41071`, identity
  `afae5c20377d-clean`, built `2026-12-24T16:23:47.974Z`. It was an older
  deployment, not the workspace preview used for the after checks.

The December 19–24 research records, diagnostic fixtures, frozen model bundles,
current Efficiency Lab record, existing legal disclosures, model behavior, and
offline design remain intact. The December 24 Efficiency Lab manifest remains
the historical record for its earlier build and run; this review does not
rewrite its measurements or source snapshot.

## Issue disposition

| Route or area | Before review | Result |
| --- | --- | --- |
| `/math/` header | At 1280 CSS px, the navigation needed 613 px in a 594.8 px box, clipping 18.2 px. | Shared desktop header now fits one row. Browser checks found no route/viewport overflow. |
| `/math/` document order | The footer appeared before the calculator/tools content in the main document. | Calculators remain in the main landmark; the footer follows `</main>`. Project documents and source links now have a main-content section and jump link. |
| `/support/` | H1 was 17 px and the main support card had zero padding; its heading touched the card edge. | Shared page-title styling and a bounded padded card are applied. Browser checks require a card heading of at least 24 px and at least 16 px top/left padding; the 390 px capture shows comfortable spacing without clipping. |
| `/learn/` first visit | Already began at Beginner, lesson 1 of 5, with one glossary control and the glossary closed. | Existing default is preserved. Browser checks also verified a saved Technical choice, open glossary, reload, and direct glossary link. |
| Shared branding and navigation | Static and React routes had inconsistent mark, title, and link styling; Math and Legal were the clearest drift. | The seven main routes use the bordered square A, “Archon.” casing, Morgan Bigfoot mark, shared route order, Search, and Aa Access. Legal is labeled “Legal” in headers and footers. |
| `/labs/` notebook | The disclosure bar spanned 1280 px while its reading column was 1120 px. | The bar is centered to the content column. It remains collapsed initially; static/no-JS content remains available. |
| `/evidence/`, `/support/` notices | English readers saw translation-scope notices. | English notices are hidden. Japanese notices remain available and were checked for mobile overflow. |
| `/evidence/` skip link | The route could expose duplicate main-content skip links after shell enhancement. | Exactly one meaningful skip link remains; Labs also has exactly one working keyboard skip-link target. |
| Homepage actions and status | The home route already had exactly two primary actions and no orphan Math CTA. | That arrangement is preserved. The Battery status formula is a collapsed disclosure, and both actions remain visible in the initial 390 × 844 viewport. |
| Math energy link and source material | Energy links existed, but Project documents and sources were detached in the footer. | Energy deep links still open their target. Source material is retained in the Math main landmark, with a new jump entry. |

## Implemented changes

- Unified shared portal tokens, desktop navigation spacing, compact mobile header
  breakpoint, brand mark, page-title type scale, build-identity alignment, and
  static fallback styling.
- Centered the Labs notebook disclosure; balanced the homepage caveat list at
  wider widths and kept it single-column on mobile.
- Added English/non-English conditional notices for Evidence and Support while
  retaining the seven-language source copy.
- Corrected the Legal footer label and Math static header/footer route labels.
- Moved Math source/document notes into the main landmark, retained the existing
  links and anchors, and made the calculator disclosure open for no-JavaScript
  reading and direct hash targets.
- Kept the root static fallback’s accessibility controls and A-mark invariants.
- Updated regression expectations for the explicitly requested Legal label,
  hidden English notices, seven shared links, and the retained Math documents
  section. Assertions were updated to the new contract, not removed.
- No dependencies, model features, model code, weights, training data, or
  research results were added or changed.

## Verification

### Root suites and build

| Command | Result |
| --- | --- |
| `pnpm run test` | Passed: 130 Anchor-core tests; all 16 Archon-site test scripts; candidate validator reported `candidate-not-approved` as expected; Python unittest discovery ran 201 tests, all passed. |
| `pnpm run typecheck` | Passed: workspace libraries and API, Archon site, mockup sandbox, and scripts TypeScript checks. |
| `PORT=8081 BASE_PATH=/__mockup pnpm run build` | Passed. Root build reran tests and typecheck, then completed workspace package builds. |
| `git diff --check` | Passed. |

Build warnings that remain: PyTorch reports NumPy is unavailable in this Python
environment; no install was attempted. Vite reports the existing main JavaScript
chunk exceeds 500 kB, and the static build logs its existing non-module script
and runtime CSS resolution warnings. None prevented the build.

### Browser accessibility and responsive checks

Command:

```text
ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:theme-browser
```

Passed on the built preview:

- 2,100 sampled visible text/background pairs across Day, Dark / Low-glare, Red
  relief, and higher-contrast combinations. Minimum sampled ratio: **6.95:1**.
- Expanded Evidence-link minimum: **9.19:1 in Day**, **10.26:1 in Low-glare**,
  including stored-theme reload.
- 72 route/viewport overflow checks; 96 empty-heading checks; 48 no-JavaScript
  theme-route states.
- 16 mobile Aa/footer hit-area checks; 33 checkbox/radio label target checks.
- 8 direct deep-link/disclosure checks; 8 mobile-menu keyboard cycles; 2 Labs
  skip-link activations; theme persistence and Japanese notice checks.
- The homepage’s two primary actions were verified inside both the 390 × 844
  and desktop initial viewports.

The viewport suite included 320, 375, 390, 430, 640, 768, 844 × 390 landscape,
1280 × 900, and 1280 × 937 CSS-pixel states where applicable.

### PWA, routes, local model, and offline run

Command:

```text
ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:pwa
```

Passed on Chrome `159.0.8154.58` and preview build `1306faaa83af`:

- All seven routes passed at 390 and 1440 CSS px with JavaScript on and off:
  **28 route/viewport states**.
- The 844 × 390 landscape audit found no horizontal overflow.
- The local demo generated a 29-character output after an explicit user action.
  It remained browser-local; this is a smoke test, not a quality result.
- Offline relaunch used 55 cached app assets. The service worker did not cache
  model weights. Previously saved, reverified bundles remained available to the
  offline browser profile.
- A fresh offline tab completed local homepage inference; no inference network
  requests were observed. The legal route was controlled by the service worker.
- The corrupted saved-model case was rejected, and a valid comparison recovered.
- User cancellation and hidden-page interruption both retained the full 15-pair
  denominator and did not resume automatically.
- The offline Efficiency Lab run attempted all 15 fixed pairs per variant:

  | Metric | F32 | INT8-stored |
  | --- | ---: | ---: |
  | Exact complete answers | 0/15 | 0/15 |
  | Valid integer format | 0/15 | 0/15 |
  | EOS termination | 3/15 | 3/15 |
  | Partial outputs | 12/15 | 12/15 |
  | Errors / cancelled / not run | 0 / 0 / 0 | 0 / 0 / 0 |
  | Generation time, median (range) | 19.40 ms (8.90–29.00 ms) | 27.20 ms (13.00–60.70 ms) |
  | Correct complete answers/second | 0.000 | 0.000 |

- Raw completion text agreement was **15/15 pairs**. Agreement is not
  correctness. Energy and correctness-per-joule remain unknown/null; the run
  does not establish a device speed or efficiency result.
- Physical iPhone installation and testing: **not performed**.

### Screenshots and route report

Fresh-browser first-viewport captures cover all seven routes at 390 × 844,
844 × 844, and 1280 × 900 CSS px. Before and after route reports each show
21 captures, zero recorded browser/network errors, zero horizontal overflow,
and zero empty headings.

- Before: `generated-artifacts/archon-portal-consolidation/2026-12-24/before/`
- After: `generated-artifacts/archon-portal-consolidation/2026-12-24/after/`
- Before route data: `before/route-viewport-baseline.json`
- After route data: `after/route-viewport-after.json`
- Capture helper: `generated-artifacts/archon-portal-consolidation/2026-12-24/capture-route-screenshots.mjs`

The mobile/landscape PWA audit separately exercised 844 × 390. Screenshots are
emulated browser captures, not physical iPhone or Safari evidence.

### Measured page heights

| Route | Before desktop height | After desktop height | After mobile height at 390 px |
| --- | ---: | ---: | ---: |
| Home | 3,267 px | 3,277 px | 4,931 px |
| Learn | 2,132 px | 2,138 px | 2,517 px |
| Math | 4,595 px | 1,817 px | 2,348 px |
| Evidence | 1,994 px | 1,872 px | 3,309 px |
| Labs | 24,966 px | 900 px initial collapsed view | 1,446 px initial collapsed view |
| Support | 2,897 px | 2,916 px | 5,106 px |
| Legal | 1,867 px | 1,975 px | 2,992 px |

Collapsed Labs sections preserve their underlying content and remain reachable.
The Support page is 5,106 px tall on the captured mobile viewport because its
research content remains intact; it did not overflow horizontally or clip the
card title. Desktop routes remain below 5,000 px in the tested initial state.

## Protected artifact hashes

These current file hashes match their existing model and evidence pins; no
protected file was staged or changed:

| Artifact | SHA-256 |
| --- | --- |
| Public source checkpoint | `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593` |
| Tokenizer | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |
| F32 bundle | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| INT8-stored bundle | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Public model manifest | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Frozen 16 December drift diagnostic | `1250efb92fbbf038ec558a760578a5bb69b576db1c825615cda1eaee263e9c05` |
| Existing Efficiency Lab evidence manifest | `9b83a5c326f4333dd2aebc542bff74e0f0dde1559e09f9c1cafd7387ca7e1243` |

## Failures, warnings, and unverified checks

- Early test runs exposed outdated static-shell assertions for the A-mark class,
  English translation notice, six-link navigation, and Math’s 13-section
  inventory. The markup was kept accessible; assertions were updated to require
  the requested brand, hidden English notices, seven links, and the preserved
  Project documents section.
- One PWA attempt transiently timed out on keyboard activation of the Learn
  Launch stage after restoring a reading-level preference. An immediate rerun
  passed without a production-code change; the final PWA run passed the route,
  keyboard, and state checks.
- No new build or test evidence was added to the public production site.
- No physical iPhone, Safari, VoiceOver, battery, energy, or thermal measurement
  was performed.
- The local preview was verified; the published site was not changed or
  re-deployed as part of this review.
