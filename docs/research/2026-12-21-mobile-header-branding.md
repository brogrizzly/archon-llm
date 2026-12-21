# Mobile Header Branding — 21 December 2026

**Report date:** 21 December 2026 UTC  
**Status:** verified in the Archon workspace; not pushed, merged, or deployed  
**Implementation source commit:** `55755e02d366fd6c730db6c003b450415b1dc46d`  
**Build identity during final browser verification:** `b3369079eea0-clean`
**Final Evidence-page build identity:** read `/build-info.json` after the final restart; the report does not embed its own commit or hash.

## Problem and hypothesis

The root fallback header showed only the Archon wordmark. It lacked the square A mark. The shared mobile CSS hid the existing Morgan Software Company (MSC) Bigfoot decal, and the React header imported the decal without rendering it.

The hypothesis was that restoring the A mark, Archon wordmark, and existing Bigfoot decal as one compact header group would keep the site recognizable on phone-sized screens without clipping or horizontal overflow. This is a presentation hypothesis, not a research or model-quality claim.

## Reference and implementation

The existing React `Mark()` already rendered the A monogram. The static landing template already used the A-in-a-square pattern, and the repository already contained the MSC Bigfoot decal at `runway-msc-bigfoot-decal-144.webp`. The root, Learn, Support, and Legal static fallbacks did not consistently include both marks. Shared mobile rules hid `.brand-mascot`.

The implementation now:

- keeps the 44 × 44 CSS-pixel A mark and Archon wordmark together;
- renders the existing MSC Bigfoot decal beside the wordmark in the React header;
- keeps the decal visible at 40 × 23 CSS pixels on phone widths and 64 × 36 CSS pixels on the 1280-pixel desktop view;
- restores the same marks in the root, Learn, Support, and Legal no-JavaScript fallbacks;
- keeps the existing Evidence, Device Lab, Math, and Research marks and scales their mobile decals to 40–42 CSS pixels wide; and
- adds source and headless-browser regression checks without adding dependencies.

Changed implementation paths:

- `artifacts/archon-site/src/App.tsx`
- `artifacts/archon-site/index.html`
- `artifacts/archon-site/public/site-shell.js`
- `artifacts/archon-site/public/site-portal.css`
- `artifacts/archon-site/public/learn/index.html`
- `artifacts/archon-site/public/support/index.html`
- `artifacts/archon-site/public/legal/index.html`
- `artifacts/archon-site/package.json`
- `artifacts/archon-site/scripts/test-theme-accessibility.mjs`
- `artifacts/archon-site/scripts/test-mobile-header-branding.mjs`

The dated public Evidence summary is in `artifacts/archon-site/public/evidence/index.html`. The structured record is `artifacts/archon-site/public/evidence/data/2026-12-21-mobile-header-branding.json`.
The project evidence pointers were updated in `AGENTS.md` and `replit.md`.

## Measurement contract

No application or model equations changed. The only numeric acceptance rule is the layout check:

`horizontalOverflowPx = document.documentElement.scrollWidth − window.innerWidth`

The test passes when `horizontalOverflowPx ≤ 0`. Browser inputs are viewport width and height in CSS pixels. Outputs are DOM bounding rectangles and horizontal overflow in CSS pixels. No tensors, raw model outputs, MathCore results, or ProofGate dispositions were involved.

**Worked example:** at a 390 × 844 CSS-pixel viewport, `scrollWidth = 390` and `innerWidth = 390`, so `390 − 390 = 0` pixels of horizontal overflow. The A mark measured 44 × 44 pixels; the MSC decal measured 40 × 23 pixels.

## Measured results

| Mode and viewport | A mark | MSC decal | Horizontal overflow |
| --- | ---: | ---: | ---: |
| JavaScript · 320 × 740 | 44 × 44 px | 40 × 23 px | 0 px |
| JavaScript · 390 × 844 | 44 × 44 px | 40 × 23 px | 0 px |
| JavaScript · 844 × 390 landscape | 44 × 44 px | 40 × 23 px | −15 px |
| JavaScript · 1280 × 900 | 44 × 44 px | 64 × 36 px | −15 px |
| No JavaScript · 320 × 740 | 44 × 44 px | 40 × 23 px | 0 px |
| No JavaScript · 390 × 844 | 44 × 44 px | 40 × 23 px | 0 px |

The seven additional routes—Learn, Evidence, Device Lab, Math, Support, Research, and Legal—each passed at 390 × 844 with JavaScript enabled and disabled. Every tested route retained the A mark and loaded decal with 0 pixels of horizontal overflow. Static legacy A boxes measured 40–42 pixels; the browser test checked their link targets at 40 pixels or larger. The root and React interactive A links measured at least 44 × 44 pixels.

These measurements describe headless Chromium layout only. They do not establish visual legibility of every detail in the decal at every screen density.

## Tests and build

- `pnpm --filter @workspace/archon-site run test:header-branding` — **passed: 124 assertions across 20 responsive states**, including JavaScript and no-JavaScript routes.
- `node artifacts/archon-site/scripts/test-theme-accessibility.mjs` — **passed: 130 assertions**.
- `node artifacts/archon-site/scripts/test-release-static.mjs` — **passed**; the script does not report an assertion count.
- `PORT=8081 BASE_PATH=/__mockup pnpm run build` — **passed**. The root run included **201 Python unit tests**, typechecking, and workspace builds. No aggregate total across separate package suites is claimed.
- `pnpm --filter @workspace/archon-site run test:pwa` — **failed before its offline checks**. The existing driver timed out waiting for the removed `[data-testid="journey-stage-navigation"]` selector. The same stale-selector failure is recorded in the 20 December portal checkpoint; this run did not verify PWA/offline behavior.

The build emitted the Vite advisory that the main JavaScript chunk exceeds its 500 kB threshold. The build still passed.

Two intermediate checks found issues that were corrected before the final browser run:

1. The first visual check showed the wordmark wrapping when the decal appeared. The wordmark and image now retain fixed, compact sizing; the browser suite asserts a one-line React wordmark.
2. The first all-route browser pass found that the JavaScript-enhanced Legal header did not style its square A mark. The shared selector was corrected; the final 124 assertions passed.

No model training or model evaluation was initiated. The root suite ran its existing tests; this checkpoint did not change model behavior, weights, training data, or historical evidence. No new dependency was added.

## Limits and release state

Physical iPhone Safari, VoiceOver, battery use, energy, and thermal behavior remain **unknown**. The screenshots and viewport checks are not physical-device results.

The screenshot `docs/research/artifacts/2026-12-21-mobile-header-branding/final-home-390.jpg` is a 390 × 844 workspace preview capture. Its SHA-256 is `6d7e3b359fa3fecce2bd4bd19a3d2583aaa82582d04e77e3ef7307c28ae88dd2`. A copy is linked from the public Evidence route. The full source and artifact hash list is `artifacts/archon-site/public/evidence/data/2026-12-21-mobile-header-branding-manifest.sha256`; the manifest does not hash itself.

The root build at `9090f2910515-dirty` temporarily reordered the generated `artifacts/mockup-sandbox/src/.generated/mockup-components.ts` registry. I restored that file to its tracked version because it was outside this request. The final managed website rebuild and browser checks then passed at `b3369079eea0-clean`, with a clean working tree. The work remains on `feature/public-portal-consolidation-v0.1`; it was not pushed, merged, deployed, or published. Read `/build-info.json` after the report-only commit restart for the current preview identity.
