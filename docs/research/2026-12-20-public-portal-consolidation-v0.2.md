# Public Portal Consolidation v0.2 — Verification Record

**Report date:** 20 December 2026, America/Los_Angeles  
**Browser matrix:** 2026-12-21 01:37 UTC (20 December, 17:37 Pacific)
**Final code verification:** 2026-12-21 UTC
**Status:** isolated review branch; not merged, deployed, or published

## Summary

This presentation-only pass consolidates the existing Archon site without
changing model behavior, historical research evidence, or the offline model
download flow. The work began from the verified live source commit
`86a2403c46092923e526bc86679ea5ba92257749` on
`feature/public-portal-consolidation-v0.1`. GitHub `main` and PR #8 were not
modified.

The home page retained its exact H1, “A language model you can inspect.” It now
places the latest research status and primary actions first, followed by the
research-introduction section, learning links, and local demo. The Learn, Math,
Evidence, Research, Support, Labs, and Legal material remains available on its
existing routes. The Legal route now uses the same responsive navigation and
public-site search as the other routes. Existing deep-link aliases remain.

Follow-up theme checks found that a first visit with JavaScript disabled could
mix the light reader surface with dark-only portal and search tokens. The shared
portal now resolves its palette from the system light preference when no saved
theme exists, and public Search uses the same shared tokens. The 390 × 844
no-JavaScript light-mode check measured 8.56:1 contrast for the wordmark and
7.80:1 for the Search label. These are targeted color-pair checks, not an
exhaustive contrast audit.

## Problem and hypothesis

The portal mixed orientation, research history, learning material, calculators,
and sponsorship content in one long page. The hypothesis was that moving
existing material into established routes and applying shared responsive
navigation would reduce the home page’s document height while keeping evidence,
tools, and disclosures reachable with JavaScript enabled or disabled.

This was a presentation hypothesis. It made no claim about model quality,
scientific progress, battery life, energy efficiency, or commercial readiness.

## Measured home-page height

The measurement is `document.documentElement.scrollHeight`, in CSS pixels, at
the specified Chromium viewport width. The percentage is:

`(baseline height − current height) ÷ baseline height × 100`

At 390 CSS pixels, the worked calculation is:

`(28,681 − 4,385) ÷ 28,681 × 100 = 84.7%`

At 1,280 CSS pixels:

`(16,792 − 2,869) ÷ 16,792 × 100 = 82.9%`

| Viewport width | Baseline height | Current height | Reduction |
| ---: | ---: | ---: | ---: |
| 320 CSS px | 35,970 CSS px | 5,262 CSS px | 85.4% |
| 375 CSS px | 29,833 CSS px | 4,543 CSS px | 84.8% |
| 390 CSS px | 28,681 CSS px | 4,385 CSS px | 84.7% |
| 430 CSS px | null | 4,175 CSS px | null |
| 768 CSS px | null | 3,310 CSS px | null |
| 1,280 CSS px | 16,792 CSS px | 2,869 CSS px | 82.9% |

The 430px and 768px baseline heights remain null; they were not measured. Baseline
home screenshots at 320, 375, 390, 430, 768, and 1,280px are retained under
`docs/research/artifacts/2026-12-20-public-portal-consolidation/`. Final home
screenshots at those six widths and Day/Red Relief themes, plus a 390px Legal
view, are in
`docs/research/artifacts/2026-12-21-public-portal-consolidation-v0.2/`.

## Browser and accessibility results

The full headless Chromium layout matrix was captured at application build
`88883d74c513-clean` and checked the eight public routes (`/`, `/evidence/`,
`/labs/`, `/learn/`, `/math/`, `/research/`, `/support/`, `/legal/`). The final
code build `0b0a7391d807-clean` received focused no-JavaScript Day-mode and
route follow-up; subsequent changes corrected theme/search tokens and an
Evidence link target, not page layout.

- 48 route/viewport views across widths 320, 375, 390, 430, 768, and 1,280 CSS
  pixels; no horizontal overflow, duplicate IDs, empty headings, missing
  internal hash targets, unlabeled numeric/range inputs, or standalone header
  controls smaller than 44×44 CSS pixels.
- Eight 844×390 landscape views; no horizontal overflow.
- Sixteen no-JavaScript views (all eight routes at 390 and 1,280px); all retained
  readable content without horizontal overflow.
- The mobile menu opened with focus moved into the drawer. Escape closed it and
  restored focus to the opener.
- A direct Evidence deep link mounted and remained visible below the sticky
  header. The final run measured its target top at 52 CSS pixels.
- On Legal, the shared public-search control opened and returned seven
  same-origin Evidence/Labs results for `395/528`. Source inspection shows the
  browser fetches the public index and performs matching client-side; this was
  not a full host/network-retention audit.
- After the app shell controlled the test tab, an offline reload of Legal
  rendered the page and the same search returned seven results. The offline
  check used a fresh Chromium profile; it did not load model weights or run
  inference.
- System preference resolved to Low-glare in the test profile. Computed colors
  were Day `rgb(242, 240, 232)` / foreground `rgb(36, 42, 39)`, Low-glare
  `rgb(11, 14, 17)` / foreground `rgb(241, 240, 232)`, and Red Relief
  `rgb(33, 23, 25)` / foreground `rgb(243, 233, 227)`.
- The source contrast assertions measure at least 7:1 for selected body and
  link color pairs across Day, Low-glare, and Red Relief. This is a targeted
  palette check, not an exhaustive pixel-level audit of every route and state.
- A separate no-JavaScript 390 × 844 run with system light preference left
  `data-theme` unset and rendered the header and body at `rgb(242, 240, 232)`.
  The wordmark was `rgb(0, 75, 89)` (8.56:1); the Search panel was
  `rgb(250, 248, 241)` with `rgb(66, 84, 43)` label text (7.80:1). The
  corresponding screenshot is `after-home-390-day-nojs.png`. Without
  JavaScript, static navigation links remain available but wrap across rows;
  the compact hamburger drawer requires the browser script.
- The root build reported the main JavaScript chunk at 759.07 kB raw /
  221.57 kB gzip and warned that the chunk exceeds 500 kB. Its generated local
  search index contains 1,340 records and is 427,205 bytes. The managed preview
  build reported 758.64 kB / 221.50 kB and a 415,145-byte index. The offline
  exercise package built from the final public JSON was 1,569,761 bytes
  (29 files; ZIP integrity passed), SHA-256
  `da877c0502aaaf147175b5abb91124ce3fa4b673ffb3db4b6b1bc1008b7273f0`. A
  before/after network-transfer comparison and render-performance measurement
  were not captured; bundle sizes do not measure actual device transfer cost.
- The referenced SVG favicon returned HTTP 200, as did the Apple touch icon and
  web manifest. A direct `/favicon.ico` request returned 404; the page links to
  `favicon.svg`, so this is an unreferenced browser fallback rather than the
  declared icon failing.
- Browser matrix did not run a screen reader, VoiceOver, or a physical iPhone.
  The 123-assertion source regression covers preference preservation and
  accessible controls; it is not a substitute for assistive-technology testing.

The existing no-JavaScript static shell and browser-local search remain in place.
The Legal page search label now matches the six routes actually indexed: Home,
Learn, Evidence, Labs, Math, and Support. Research and Legal content itself
remains available through the navigation and browser Find.

## Exact verification commands and results

| Command | Result |
| --- | --- |
| `pnpm --filter @workspace/archon-site run test` (via root build) | Passed. Theme/accessibility 123 assertions; AMC proposal 34; Day 27 bridge 68; benchmark JSON 17. Quantum Needle, runtime overhead, math, learning, route copy, chat ledger, device study, ragged CPU, Amdahl, and static release checks passed. |
| `PORT=8081 BASE_PATH=/__mockup pnpm run build` | Passed: root tests, typecheck, and workspace builds. Counted test executions: Anchor core 21 passed; inference 130 passed; Python unit tests 201 passed; 352 total across these three suites, no failures or skips. Candidate validation also passed and is a validation check, not a test count. |
| `pnpm --filter @workspace/archon-site run test:release-routing` | Passed after the final preview build: route reload, cache manifest, build info, manifest MIME, model bytes and hashes, and missing-model checks. |
| `pnpm --filter @workspace/archon-site run test:pwa` | Failed before completing its checks on preview identity `0ba6f7e664bf-dirty`: timed out waiting for the pre-consolidation `[data-testid="journey-stage-navigation"]` homepage selector. The current home uses the five-step Learn links; the test driver still expects the former homepage navigation. This was not counted as a passing suite. |
| `git diff --check` | Passed. |
| `(cd artifacts/archon-site/public/evidence/data && sha256sum -c 2026-12-20-public-portal-consolidation-v0.2.sha256)` | Passed for the dated JSON record. |

The application-code build and full root verification passed on
`0b0a7391d807fc5ef41a2fc770cb8c9ee50afb4f`, identity
`0b0a7391d807-clean`. The root build also passed on
`0ba6f7e664bf077d1bc235ca438fc443c98dddc0`, identity
`0ba6f7e664bf-clean`, after the earlier public-record update. The latest
evidence-only metadata corrections were checked with JSON parsing, SHA-256
verification, and release-routing tests; the managed preview rebuilt them at
`0ba6f7e664bf-dirty`. The PWA preview suite remains a blocker for a green
full-browser suite until its stale route expectations are reconciled.

The root build also emitted a PyTorch warning because NumPy is not installed.
The tests passed; no dependency was installed. This is unrelated to the portal
changes but is retained here rather than silently omitted.

## Source and build identity

Key implementation paths:

- `artifacts/archon-site/src/App.tsx` — React home and Evidence content.
- `artifacts/archon-site/public/site-portal.css` and
  `artifacts/archon-site/public/site-theme.css` — shared responsive and theme
  presentation.
- `artifacts/archon-site/public/site-shell.js` and
  `artifacts/archon-site/public/site-search.css` / `.js` — static-route shell
  and search.
- `artifacts/archon-site/public/legal/index.html` — static Legal route and
  shared navigation/search.
- `artifacts/archon-site/scripts/generate-site-search-index.mjs` and
  `artifacts/archon-site/scripts/write-offline-manifest.mjs` — public search and
  offline-shell generation.
- `artifacts/archon-site/scripts/test-theme-accessibility.mjs` and
  `artifacts/archon-site/scripts/test-release-static.mjs` — regression checks.

The final application-code verification build was
`0b0a7391d807fc5ef41a2fc770cb8c9ee50afb4f`, build identity
`0b0a7391d807-clean`. The subsequent public-record/report changes were followed
by a passing root build at
`0ba6f7e664bf077d1bc235ca438fc443c98dddc0`. This report and its latest hash
updates are evidence-only; the final clean preview identity is available from
the workspace `build-info.json` after the report commit.

## Evidence and limits

The structured record and its JSON SHA-256 sidecar are served under
`artifacts/archon-site/public/evidence/data/`. The external artifact manifest
`docs/research/artifacts/2026-12-21-public-portal-consolidation-v0.2.sha256`
lists the report, JSON, rendered browser audit, and retained screenshots; it
does not hash itself. Historical model artifacts and their recorded hashes were
not edited by this presentation pass.

No training, optimizer updates, model inference evaluation, held-out access,
weight changes, merge, deployment, or publish occurred. Browser layout
measurements do not establish physical-device performance. Battery percentage
is not energy, and energy, thermal behavior, physical iPhone Safari, and
VoiceOver remain unmeasured.
