# Archon portal production-polish audit — 18 December 2026

**Status:** workspace preview verified; not pushed or deployed  
**Workspace HEAD:** `72ae97d6e68ec15b76fe114e27f6f911655e1a66`  
**Working tree:** dirty; existing edits were preserved  
**Build identity:** `72ae97d6e68e-dirty`; generated timestamp and input hashes are in `/build-info.json` and `artifact-manifest.json`

## Problem and hypothesis

The production snapshot and workspace preview differed in portal presentation. Several links depended on anchors that were missing after React hydration or were available only after a user ran a lab fixture. Nested routes also inherited a relative search stylesheet URL. Search, deep links, offline behavior, route metadata, and the live third-party request boundary needed verification before any publication.

**Hypothesis:** correcting the existing anchors and asset paths, while reusing the static route shell and service worker, will preserve Home, Evidence, Labs, Math, and the Research route; keep no-JavaScript reading available; and make public-site search and documented hashes work locally without sending search terms to a service.

The comparison uses the current public production snapshot as “before” and the workspace preview as “after.” These are different builds, so the differences below are descriptive and do not isolate the causal effect of these edits.

## Work performed

- Audited five routes: `/`, `/evidence/`, `/labs/`, `/math/`, and `/research/`.
- Fixed the root stylesheet URL for Vite base-path builds and retained the static route fallbacks.
- Opened a target when the target itself is a `<details>` element, not only when one of its ancestors is. Existing direct-hash behavior also expands the iPhone setup details before focusing the summary.
- Kept `#route-reading` working in the static no-JavaScript pages and mapped the hydrated skip link to the React main region. Retained aliases for dated research rounds and historical Backpropagation stage links.
- Corrected the Evidence INT4 link to its Evidence target and pointed pre-run Backpropagation stage links to the stable Device Lab section. Stage computations remain explicitly user-triggered.
- Corrected the search-index build log to report the serialized file size rather than only compact entry JSON size.
- Gave the no-JavaScript Research route its own document title, matching the distinct SPA title and keeping the route-specific description and canonical URL.
- Added this checkpoint and a dated Evidence JSON manifest. No test suite, model, weight, historical JSON artifact, route path, package, or dependency was changed.

Changed paths in this worktree include:

- `artifacts/archon-site/index.html`
- `artifacts/archon-site/public/evidence/index.html`
- `artifacts/archon-site/public/research/index.html`
- `artifacts/archon-site/public/math/index.html`
- `artifacts/archon-site/public/site-search.js`
- `artifacts/archon-site/public/site-shell.js`
- `artifacts/archon-site/scripts/generate-site-search-index.mjs`
- `artifacts/archon-site/scripts/landing-page-template.html`
- `artifacts/archon-site/scripts/render-learn-journey-static.mjs`
- `artifacts/archon-site/scripts/render-static-route-copy.mjs`
- `artifacts/archon-site/scripts/write-offline-manifest.mjs`
- `artifacts/archon-site/src/App.tsx`
- `artifacts/archon-site/src/content/release-route-copy.json`
- `artifacts/archon-site/public/evidence/data/2026-12-18-portal-polish-manifest.json`
- `docs/research/2026-12-18-portal-production-polish.md`

## Measurement method and worked example

Headless Chromium 159 used a fresh browser profile, cache disabled, and service-worker bypass for route payload measurements. Viewports were 390 × 844 and 1,440 × 900 CSS pixels. Scroll height came from `document.documentElement.scrollHeight`; horizontal overflow was `scrollWidth > innerWidth`.

For each route, same-origin transfer bytes were the Navigation Timing `transferSize` plus each same-origin Resource Timing `transferSize`. Script bytes were the transfer sizes of same-origin JavaScript resources. Browser transfer sizes include the measured browser response overhead; the comparison is not a compressed bundle-size claim. The Math guide has inline JavaScript and therefore zero network JavaScript bytes in this measurement.

Worked example, Home at 390 × 844:

- Scroll-height change: `17,069 px − 16,992 px = 77 px`.
- Same-origin transfer change: `970,332 B − 949,531 B = 20,801 B`.
- Same-origin script change: `686,435 B − 669,252 B = 17,183 B`.

### Measured comparison

| Route | Scroll height, 390 px (production → workspace) | Scroll height, 1,440 px (production → workspace) | Transfer bytes at 390 px (production → workspace) | Script bytes at 390 px (production → workspace) |
| --- | ---: | ---: | ---: | ---: |
| Home | 16,992 → 17,069 px | 11,327 → 11,404 px | 949,531 → 970,332 B | 669,252 → 686,435 B |
| Evidence | 52,837 → 53,756 px | 28,343 → 28,975 px | 1,053,224 → 1,084,475 B | 750,257 → 769,425 B |
| Labs | 43,654 → 43,731 px | 22,808 → 22,885 px | 1,325,234 → 1,353,252 B | 1,086,119 → 1,105,277 B |
| Math | 33,136 → 33,229 px | 22,180 → 22,282 px | 89,374 → 99,336 B | 0 → 0 B |

All four workspace routes fit a 390 px viewport without horizontal overflow. At 1,440 px, Chromium reported a 1,425 px document scroll width because the viewport includes a scrollbar; this was not horizontal overflow.

At 1,440 × 900, same-origin transfer bytes were Home 949,022 → 969,823; Evidence 1,053,224 → 1,084,475; Labs 1,325,234 → 1,353,252; Math 89,374 → 99,336. Same-origin JavaScript bytes matched the 390 px values in the table for all routes.

## Browser and link evidence

- Five routes rendered one `h1` each, unique IDs, and one active page link in the main navigation. Mobile navigation links measured at least 44 px high.
- A DOM audit found 373 links across the five routes. It checked 179 same-origin hash links against rendered route targets and found zero unresolved targets after the compatibility aliases.
- Direct deep links resolved for `#public-demo`, `#december-13-validation`, `#round-01`, `#dated-checkpoint-index`, and legacy Backpropagation stage IDs. The React page focuses the resolved alias when the original conditional stage is not mounted.
- Clicking Labs’ “iPhone setup” link expanded the enclosing details and focused its summary. Browser back/forward retained the expected location and reopened the section. Because this section is close to the document end, scroll position is bounded by the page’s maximum scroll; the target still received focus.
- With JavaScript disabled, Home, Evidence, Labs, and Math retained their static text and route links; the search form remained hidden and the visible note directed readers to browser Find.
- Search indexed 1,133 public entries. The root JSON file is 345,155 bytes (the `/__mockup` build’s prefixed index is 355,352 bytes). A query made one same-origin request to `site-search-index.json`, returned eight results, and did not send the query off-device.
- In the offline browser check, the service worker activated, its cache contained the search index, `/evidence/` loaded with the network offline, and a local search returned eight results. Model-weight files remain excluded from automatic caching.
- The final offline assertion read the expected schema and 1,133 index entries, then returned eight results while offline. Its ad-hoc Chromium wrapper exited nonzero during temporary-profile cleanup (`ENOTEMPTY`) after printing the successful assertions; this is a harness cleanup failure, not a page assertion. A separate no-JavaScript browser check expanded the native `<details>` summary and verified the measured text.
- A corrected semantic query found exactly one Aa Access control on each of the four routes. Its ad-hoc Chromium wrapper also reported temporary-profile cleanup failure after printing those counts.
- The root manifest, favicon, Apple touch icon, search CSS/JS/index, service worker, and dated audit JSON returned HTTP 200 in the workspace preview. In the `/__mockup` build, `start_url` and `scope` resolved to `/__mockup/`; icon, CSS, and application assets resolved under that base path.
- Static output has a route-specific title, description, and canonical URL on all five routes, using the verified production origin `https://archon-llm.replit.app`. The Research route has its own “Archon research roadmap” title in both static and React-rendered states.
- The live production network capture observed requests to `fonts.googleapis.com`, `fonts.gstatic.com`, `i.replit.com`, and `replit-cdn.com`. These strings do not occur in the application source searched for this audit. The workspace preview made no third-party requests. The live requests appear outside the application code’s control, but this audit does not claim that all production requests are first-party.

## Verification commands and results

| Command | Result |
| --- | --- |
| `pnpm run typecheck` | Passed. |
| `PORT=22435 BASE_PATH=/__mockup pnpm --filter @workspace/archon-site run build` | Passed; manifest and asset paths were inspected under `/__mockup`. |
| `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` | Passed; generated 1,133 search entries and the offline reader shell. Vite emitted its existing large-chunk warning. |
| `pnpm run test` | Failed at `artifacts/archon-site/scripts/test-math-reference.mjs`; it expects `S=(x,y,t,d,a,e)` while the current Math copy is `S = (x, y, t, d, a, e)`. Anchor Core passed 21/21 and Archon Inference passed 130/130 before the site failure. The chained Python tests were not reached. |
| `cd artifacts/archon-site && node scripts/test-project-explainer-copy.mjs` | Failed because its expected homepage subtitle is older than the requested current copy. |
| `cd artifacts/archon-site && node scripts/test-learn-journey.mjs` | Passed: 7 locales, 5 stages each, and one static no-JavaScript check. |
| `cd artifacts/archon-site && node scripts/test-chat-ledger.mjs` | Passed. |
| `cd artifacts/archon-site && node scripts/test-day27-mobile-bridge.mjs` | Passed: 68 assertions. |
| `cd artifacts/archon-site && node scripts/test-benchmark-export.mjs` | Passed: 17 checks. |
| `cd artifacts/archon-site && node scripts/test-device-study-record.mjs` | Passed. |
| `cd artifacts/archon-site && node scripts/test-ragged-cpu-benchmark.mjs` | Passed: formulas, bounds, three reductions, deterministic input, and parity checks. |
| `cd artifacts/archon-site && node scripts/test-amdahl-law.mjs` | Passed. |
| `cd artifacts/archon-site && node scripts/test-release-static.mjs` | Failed because it requires dated evidence before the learning journey, contrary to the requested Home order. |
| `cd artifacts/archon-site && node scripts/test-release-routing.mjs` | Failed because it requires current evidence above launch navigation, contrary to the requested Home order. |
| `cd artifacts/archon-site && node scripts/test-pwa-preview.mjs` | Failed at its earlier “historical evidence before guided journey” assertion and did not reach its later checks. The separate offline-browser check above passed. |
| `./.pythonlibs/bin/python -m archon.validate_candidate` | Passed parameter accounting: 2,013,399,040 parameters; status remains candidate-not-approved. No model was trained. |
| `node --check` on the changed JavaScript files; `git diff --check` | Passed. |

The individual site checks total seven passes and five failures, counting the three canonical-site failures and the two separate release-routing/PWA checks. Failures are reported rather than hidden or repaired by changing tests. `python3 -m unittest discover -s archon/tests -v` was not run: the suite includes explicit synthetic calls to `train()` and would perform training work, which was outside this request.

## Preserved evidence and limits

Two mirrored historical-artifact manifests list 18 entries for 9 distinct paths; all 18 entries matched their byte lengths and SHA-256 values, and the manifest copies are identical. This includes the frozen 11-seed result, Seed 55 comparison, Dec 16 traces, canary, ablation registry, and show-your-work record. The build reported the same pinned BPE bundle hashes: F32 `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69`; INT8-stored `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd`.

No training, held-out access, physical-device measurement, push, or deployment occurred. The service-worker test file still fails its stale order assertion, even though a separate offline test passed. Physical iPhone/VoiceOver validation remains pending. The production snapshot remains unchanged.

The public JSON record is `artifacts/archon-site/public/evidence/data/2026-12-18-portal-polish-manifest.json` (SHA-256 `07ee9e99ca9ef1f4e7b5b0695246393f3518ae6832b1789197e453f24de66fc8`). The generated `artifact-manifest.json` independently lists its size and digest and omits its own hash.
