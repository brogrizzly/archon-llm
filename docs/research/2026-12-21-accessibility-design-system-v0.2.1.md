# Archon LLM — Accessibility and Shared Design-System Checkpoint v0.2.1

**Date:** 21 December 2026  
**Scope:** Presentation and accessibility corrections across the existing Archon public portal  
**Status:** Workspace review only; no push, merge, or deployment

## Problem and hypothesis

The homepage disclaimer and Device Lab section navigation had low contrast in dark themes. Legal and legacy research routes drifted from the shared header/footer conventions. Several static footer links and accessibility controls were smaller than the 44 CSS-pixel touch target. The homepage repeated the short “research aims / not production claims” status immediately before a fuller disclaimer.

**Hypothesis:** Reusing the existing portal color tokens, shared navigation/footer patterns, generated build metadata, and the current accessibility preference control will correct the measured contrast and route drift without changing model behavior, evidence, or offline semantics.

## Method and example

For each sampled text foreground/background pair, the browser check computes WCAG relative luminance from rendered sRGB colors and then:

```text
contrast ratio = (L brighter + 0.05) / (L darker + 0.05)
```

The implemented browser gate applies 4.5:1 to every sampled text pair, including emphasized and link text, in the Day, Low-glare, and Red relief themes with standard and high-contrast settings.

Worked Day-theme example: turquoise link `#004b59` on off-white `#f2f0e8` has relative luminances 0.057534 and 0.870236, respectively. The ratio is `(0.870236 + 0.05) / (0.057534 + 0.05) = 8.56:1`, above the 4.5:1 threshold.

Viewport inputs are CSS pixel widths/heights; the overflow measure is `max(documentElement.scrollWidth, body.scrollWidth) - documentElement.clientWidth`, where a value ≤ 1 px is accepted to allow rounding. Touch target dimensions are rendered CSS pixels. No model tensors, prompts, inference, or training data were inputs to these checks.

## Changes

- Replaced hard-coded dark text/surfaces on the homepage disclaimer, Device Lab sticky header/section links, runtime notices, static pages, and legacy `/research/` alias with existing theme-aware tokens.
- Removed the repeated “Research aims · not production claims” kicker from both homepage variants and the no-JavaScript template. Kept the full research-capability disclaimer, specific caveats, and battery/energy qualification.
- Aligned the static legal route’s brand/accessibility link styling, added an active “Research & privacy limits” navigation item, and retained its legal disclosure.
- Added Learn and Support links to no-JavaScript footers where they were missing; set footer Learn and Aa Access hit areas to at least 44 × 44 CSS pixels.
- Added a shared static footer to the legacy `/research/` route.
- Exposed a generated full commit SHA and build-info link in React and static footers. The SHA comes from generated build metadata; an unavailable value is never replaced with a guessed SHA.
- Added browser tests for route-active state, contrast, heading emptiness, no-JavaScript color states, mobile hit areas, keyboard menu behavior, skip-link focus, and the existing theme preference persistence.
- Added a dated Evidence card with a structured record, source references, screenshot hashes, and explicit limits.

No theme engine, dependency, route, evidence result, model code, inference path, or service-worker behavior was replaced.

## Routes and measurements

The browser run covered `/`, `/learn/`, `/evidence/`, legacy `/research/`, `/labs/`, `/math/`, `/support/`, and `/legal/`.

- 1,938 sampled text/color pairs passed the browser’s 4.5:1 threshold across three themes and two contrast settings.
- 56 route/viewport checks covered widths 320, 375, 390, 430, 768, and 1280 CSS pixels plus 844 × 390 landscape; no overflow exceeded the 1 CSS-pixel rounding tolerance.
- 96 checks found no empty H2–H4 headings across route/theme/script states.
- 48 no-JavaScript route/theme states passed.
- 16 mobile checks verified Aa Access and footer Learn hit areas at 44 × 44 CSS pixels or larger.
- Two direct deep-link checks scrolled to the new Evidence checkpoint with JavaScript on and off while reduced motion was emulated.
- Six keyboard/preference checks covered active menu opening, focus transfer into the drawer, Escape closure and focus restoration, access to all three theme controls, Day selection/persistence, and Escape closure/focus return from settings.
- Mobile header branding regression remained green: A mark 44 × 44 CSS pixels and MSC Bigfoot decal present across its 20 tested states.
- The current homepage measures 4,404 CSS pixels tall at 390 × 844 and 2,902 CSS pixels at 1280 × 900. The earlier v0.2 record measured 4,385 and 2,869 pixels, respectively; those values came from a different build and are not treated as a controlled before/after comparison.
- Five preview screenshots (home desktop/mobile, Device Lab mobile, Evidence mobile overview, and Legal mobile): see `docs/research/artifacts/2026-12-21-accessibility-v0.2.1/`.

These are headless-browser checks with computed colors and emulated viewport sizes. They are not an exhaustive full-page accessibility certification, physical iPhone Safari test, or VoiceOver test.

## Verification record

Exact successful commands and measured counts are also published in `artifacts/archon-site/public/evidence/data/2026-12-21-accessibility-design-system-v0.2.1.json`. The external SHA-256 manifest is `artifacts/archon-site/public/evidence/data/2026-12-21-accessibility-design-system-v0.2.1.sha256`.

The root build completed. Its independent suites reported 21/21 Anchor core tests, 130/130 inference-library tests, and 201/201 Python unit tests, with no reported failures or skips in those suites. Typecheck and workspace builds passed. The main Vite bundle emitted a size warning at 759.99 kB; PyTorch also warned that optional NumPy is absent in this environment. Neither warning was promoted to a passed performance claim or resolved by adding a dependency.

The current source/build SHA and dirty-state flag are read from generated `build-info.json`; they are not embedded as guessed constants in the app. The source commit and branch baseline are recorded in the structured report.

## Failure, blockers, and unverified work

- The existing `test:pwa` driver timed out before its offline checks because it still waits for the removed homepage selector `journey-stage-navigation`. No service-worker offline/relaunch result was obtained in this pass.
- This failed release gate blocks a push/merge to `main` and deployment. No sync or deployment was attempted.
- At the start of the pass, `main` was at `33e4df396aa73e5eb991d49d9dd937788b76f1c9`; the isolated feature branch already contained cumulative changes beyond this UI pass. It must not be merged as a shortcut for these fixes.
- No physical iPhone, Safari, VoiceOver, battery, energy, thermal, or screen-reader hardware test was run.
- Production was not rechecked after the pass. The last known deployed build at the start of work was `779e5598b7b7-clean`; it was not changed by this work.

## Show-your-work boundary

This checkpoint measures presentation, contrast, navigation, and browser layout only. It makes no model-accuracy, inference, privacy-retention, offline, physical-device, or production-readiness claim. Existing research and legal caveats remain in place.
