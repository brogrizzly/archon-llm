# 17 December 2026 — Archon Portal Presentation Consolidation

## Scope and original problem

The four public routes led with different content and had inconsistent header
placement. The homepage put dated historical evidence ahead of the guided
research journey, December 4 could read like the current status, and the Math
guide's title gutter did not align with its shared header. This was a
presentation-only pass: no model, benchmark, dataset, weights, equation,
training state, research result, or benchmark behavior was changed.

## Falsifiable hypothesis

Reordering the existing material and aligning the page gutters would make the
latest checkpoint easier to find without losing historical evidence or route
behavior. This hypothesis passes only if all four routes preserve their
existing navigation destinations, show the correct active link, keep dated
evidence in reverse chronology, and remain usable at desktop and 390-pixel
widths with and without JavaScript.

## Equations, assumptions, and worked example

No mathematical or model equation changed. Equations and model assumptions are
therefore not applicable to this presentation change. Existing displayed
equations and their evidence remain unchanged.

Worked layout check: at a 1,440-pixel browser viewport, the Math guide's main
content begins within 2 px of the shared header brand. At 390 px, both begin at
x=23 px. Both layouts had zero horizontal overflow.

## Input and output

- Input: the existing `/`, `/evidence/`, `/labs/`, and `/math/` routes, their
  current content and anchors, and browser viewport widths of 1,440 px and
  390 px.
- Output: the same routes and interactive behavior, with current research and
  the guided journey moved earlier, an active-state shared header, and
  compatible dated-evidence links.
- Units: viewport and element positions are CSS pixels. No physical-device
  measurement was made.

## Reference and changed source paths

Reference implementation: the existing React homepage, static no-JavaScript
homepage template, and standalone static Evidence, Labs, and Math pages.

Changed sources:

- `artifacts/archon-site/src/App.tsx`
- `artifacts/archon-site/src/index.css`
- `artifacts/archon-site/src/components/accessibility-settings.tsx`
- `artifacts/archon-site/src/content/anchor-math-cards.json`
- `artifacts/archon-site/src/content/learn-journey-copy.json`
- `artifacts/archon-site/src/content/release-route-copy.json`
- `artifacts/archon-site/scripts/landing-page-template.html`
- `artifacts/archon-site/public/evidence/index.html`
- `artifacts/archon-site/public/labs/index.html`
- `artifacts/archon-site/public/math/index.html`

No test file, package manifest, lockfile, model, benchmark fixture, dated
research JSON, or weight file was edited.

Agent memory updated for the reusable responsive-gutter check:
`.agents/memory/MEMORY.md` and `.agents/memory/math-guide-layout.md`.

## Expected and measured results

- Home retains the exact H1, subhead, and tagline. Its order is now “Why Be
  Excited About Archon?”, the Discover journey, “Two tests, two different
  jobs.”, and Support the Project. The no-JavaScript version shows the same
  order and the latest-status and historical-evidence anchors.
- The shared header shows Home, Research & testing, Device lab, and Math guide;
  exactly one route is current, and Aa Access remains outside the four-link
  navigation. The rendered DOM check confirmed this on all four routes at
  1,440 px and 390 px.
- Math has 13 jump links in body order; all 13 targets exist. Its H1 and main
  content align with the header group within 2 px on desktop and exactly on
  mobile.
- The Labs `#iphone-install-guide` link and direct hash both opened the
  enclosing details element, focused the summary, and avoided horizontal
  overflow at 390 px. This was a headless-browser check, not an iPhone test.
- Keyboard Tab focused a visible-outline skip link on all four routes. The
  route links and Aa Access targets measured at least 44 px high at desktop and
  390 px; the no-JavaScript homepage measured 44 px for all five header targets.
  An initial check found 40 px route links on mobile Home, Evidence, and Labs;
  the header rules were raised to 44 px and the final checks passed.
  Emulated `prefers-reduced-motion: reduce` was recognized on each route. The
  primary action color pair, #0B0E11 on #B8C76F, measured 10.54:1 contrast:
  relative luminances were 0.0042569421 and 0.5218489213, so
  `(0.5218489213 + 0.05) / (0.0042569421 + 0.05) = 10.5396`. WCAG 2.x sRGB
  luminance uses linearized channels and weights 0.2126, 0.7152, and 0.0722.
- Rendered route checks found one H1 per route, no empty headings, no duplicate
  IDs, and no horizontal overflow at either tested width. The no-JavaScript
  homepage retained the journey, tests, support section, current status, and
  historical evidence.

## Commands and test results

- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- Read-only rendered-DOM checks used an inline `node --input-type=module`
  Chromium CDP harness against the configured site preview: four routes at
  1,440 px and 390 px, one 390 px no-JavaScript homepage, and Labs direct-hash
  plus link-click checks. The temporary harness was not added to the project.
- Keyboard and layout checks used the same inline CDP approach: first-Tab
  skip-link focus, focus outline, route-link target heights, and emulated
  reduced-motion preference across all four routes at both widths.
- `pnpm --filter @workspace/archon-site run build && pnpm --filter @workspace/archon-site run package:offline && pnpm --filter @workspace/archon-site run serve`
  — build passed; Vite transformed 1,786 modules. The offline package
  contained 22 files and passed ZIP integrity. Physical iPhone installation was
  not tested.
- `pnpm --filter @workspace/archon-site run test` — failed at the first
  assertion in `scripts/test-math-reference.mjs`. The existing test requires
  compact `S=(x,y,t,d,a,e)`, while the requested page uses
  `S = (x, y, t, d, a, e)`. The test stopped there.
- Individual site scripts: 7 passed and 3 failed. Passing scripts were
  `test-learn-journey.mjs` (7 locales, 5 stages each, 1 no-JavaScript
  rendering check), `test-chat-ledger.mjs`, `test-day27-mobile-bridge.mjs`
  (68 assertions), `test-benchmark-export.mjs` (17 checks),
  `test-device-study-record.mjs`, `test-ragged-cpu-benchmark.mjs`, and
  `test-amdahl-law.mjs`.
- The other 3 scripts failed on old expectations: `test-project-explainer-copy.mjs`
  expects the previous homepage subhead; `test-math-reference.mjs` expects the
  compact notation; and `test-release-static.mjs` expects dated evidence before
  the guided journey.
- `pnpm --filter @workspace/archon-site run test:release-routing` failed
  because its assertion expects Aa Access inside the navigation. The requested
  layout places Access outside the four route links.
- `pnpm --filter @workspace/archon-site run test:pwa` failed because its
  assertion expects historical evidence before the guided journey. The
  read-only browser check confirmed the requested order instead.
- `git diff --check` passed. No test suites were edited to suppress these
  expectation conflicts.
- Final task-completion validation also ran `pnpm run test` and
  `PORT=8081 BASE_PATH=/__mockup pnpm run build`. Both exited 1 because the root
  test chain stops at the same stale Math assertion; the root build therefore
  did not reach its build phase. An earlier root test invocation reported 134
  passing Python unit tests, but that does not make the final root command pass.
  The site-specific build/package workflow above did complete successfully.
- The root tests include synthetic training-pipeline fixtures, but they are
  unit tests, not a training run. No training experiment, held-out access, or
  locked queue was started.

## Evidence preservation and limitations

All 22 files in the pre-edit protected SHA-256 inventory still verify. This
includes the frozen 11-seed evidence, archived Seed 55 artifacts, research
JSON, model bundles, and approved infographics. December 4 remains explicitly
historical; later checkpoints remain ahead of it. Existing claims and
limitations—including the 17 December test-count caveats, pending physical
iPhone validation, and untrained/locked labels—were retained.

Build warnings: the local PyTorch export step reported that NumPy was
unavailable, and Vite reported a JavaScript chunk over 500 kB. The website build
and offline ZIP integrity check nevertheless completed. Browser console logs
contained no new errors. No screen reader session or physical-device check was
performed, and reduced motion was emulated rather than verified on a device.
Only the required primary-action color pair received a contrast calculation;
there was no full-page contrast audit. The checks establish page structure and
local presentation behavior only; they do not establish model accuracy, unique
test coverage, commercial readiness, physical-device behavior, or production
publication.

## Commit, build identity, and artifacts

- Branch: `main`
- Source commit: `3925792b17783c23a9d5140e0e078e1f043b416a`
- Worktree: dirty; changes remain uncommitted.
- Build identity: `3925792b1778-dirty`
- Build time from `build-info.json`: `2026-12-17T21:08:24.229Z`
- Input checkpoint SHA-256:
  `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`
- External artifact hashes: see
  `docs/research/artifacts/2026-12-17-portal-presentation-manifest.sha256`.
  That manifest includes this record and the built route files; it omits its
  own hash.

No commit, push, or deployment was made.
