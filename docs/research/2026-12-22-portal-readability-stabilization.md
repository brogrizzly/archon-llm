# Archon LLM — Public Portal Readability Stabilization

**Date:** 22 December 2026  
**Status:** Workspace preview only; not deployed or published  
**Source revision:** `26fc600385f57da51ea5e3318b73187e9e81a875`  
**Working tree:** Dirty; these site changes are uncommitted. An unrelated generated mockup file was already modified and was left untouched.

## Problem and bounded hypothesis

The Evidence and legacy Research static pages declared every anchor as `#a8f5ff`. That unlayered rule overrode the app’s theme-aware link utility, including in React-rendered Evidence content. The owner reported 1.15:1 on cream and 1.06:1 on lavender after changing from Dark / Low-glare to Light / Day. Reusing the existing `--reader-link` token should make these links follow the established theme palette without creating another theme system.

Contrast is the unitless WCAG ratio:

`(Lmax + 0.05) / (Lmin + 0.05)`

where `L` is relative luminance normalized to 0–1. The browser test samples rendered foreground/background colors; it is a sampled check, not a full-page conformance certification.

## Changes

- Replaced hard-coded cyan link colors in the Evidence and Research static readers with `var(--reader-link)`.
- Kept the existing navigation and accessibility-preference system; preserved the seven public pages and the Research alias.
- Made dated archive sections progressively disclosed with native `<details>` so content remains readable without JavaScript; retained existing IDs and deep links.
- Added the 21 December checkpoint to the React Evidence rendering so its existing stable URL works with JavaScript as well as in the static reader.
- Gave the static Labs main-content target programmatic focus, and verified the skip link with and without JavaScript.
- Added this 22 December checkpoint to the React and static Evidence readers. No research result, model behavior, evidence artifact, or benchmark value was changed.

## Measured browser results

Headless Chromium checked eight public route paths: Home, Learn, Evidence, the Research alias, Labs, Math, Support, and Legal.

| Check | Result |
| --- | ---: |
| Computed text/background pairs | 2,070 passed; all were at least 4.5:1 |
| Lowest sampled pair | 6.95:1, Support page kicker in Day / standard |
| Lowest expanded Evidence verification link | 9.19:1, Day / standard; 10.26:1 in Low-glare / standard |
| Route/viewport overflow checks | 72 passed |
| Empty-heading checks | 96 passed |
| No-JavaScript theme/route states | 48 passed |
| Mobile Aa Access and footer Learn hit-area checks | 16 passed |
| Checkbox/radio label target checks | 33 passed, each at least 44 × 44 CSS px |
| Direct deep-link and disclosure checks | 6 passed |
| Mobile-menu keyboard cycles | 8 passed: open, focus enters navigation, Escape closes and restores focus |
| Labs skip-link activations | 2 passed, JavaScript and static/no-JavaScript paths |
| Console exceptions and failed HTTP requests | 0 and 0 |
| Model endpoint or model-weight requests from browser checks | 0 |

The responsive matrix used 320 × 800, 375 × 812, 390 × 844, 430 × 932, 640 × 900 (a 200%-zoom-equivalent CSS viewport, not actual browser zoom), 768 × 900, 1280 × 900, 1280 × 937, and 844 × 390 landscape.

Initial document heights were 2,902 CSS px for Home at 1280 × 900 and 4,406 CSS px at 390 × 844. At desktop, Evidence measured 2,172 px, Labs 900 px, and Math 4,602 px. Their static/no-JavaScript equivalents at 1280 × 937 measured 2,055 px, 937 px, and 2,736 px. Native disclosures keep the archived content present and directly linkable while reducing initial scroll length.

The test changed themes through the existing settings controls, reloaded Evidence, expanded its verification section, and rescanned its actual rendered links. The test also asserted that the browser made no model or inference requests; it did not run the demo.

## Verification commands and results

- `pnpm --filter @workspace/archon-site run test` — passed all 15 site checks, including theme/accessibility (174 assertions), public route copy for seven locales, 147 glossary entries, 68 Day 27 bridge assertions, 17 benchmark-import checks, and static Math/Learn checks.
- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` — passed. Vite emitted the existing large-chunk warning; the local PyTorch exporter warned that NumPy is unavailable. No dependency was installed. The existing public F32 and INT8-stored bundles were materialized from workspace data with their recorded hashes unchanged; this was not a network download or inference run.
- `ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:theme-browser` — passed with the counts above.
- `node --check artifacts/archon-site/public/site-shell.js` — passed.
- `node --check artifacts/archon-site/scripts/test-theme-contrast-browser.mjs` — passed.
- `git diff --check` — passed.
- The pre-existing root test workflow completed before the final site edits: 21 Anchor Core tests, 130 inference-library contract tests, and 201 Python tests passed; candidate parameter accounting completed and left the candidate unapproved. These tests are not model-accuracy evidence. The root build workflow also passed before the final site edits; the website build/typecheck/site suite were run again after the relevant source edits.

The first direct site-build invocation omitted required `PORT` and failed before Vite started; rerunning with the command above passed. The managed website workflow completed build and offline-package steps but could not start its server because port 22435 was already occupied (`EADDRINUSE`). Browser checks used the already-running local server on that port.

## Build identity and limits

The generated `build-info.json` identifies source commit `26fc600385f57da51ea5e3318b73187e9e81a875`, marks the working tree dirty, and reports identity `26fc600385f5-dirty`. This is not a commit containing the uncommitted changes. F32 bundle SHA-256 remains `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69`; INT8-stored bundle SHA-256 remains `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd`.

No model training, prompted inference, network weight download, Git push, deployment, or publication occurred. Root unit/contract tests did include inference-library tests, but no website model demo or model-quality evaluation was run. Offline cold start and service-worker behavior were not tested in this pass. The 640 CSS-pixel viewport approximates the reflow width of 200% browser zoom; actual browser zoom, physical iPhone, VoiceOver, Safari, and assistive-technology testing remain unverified. No screenshots were captured.

The full readable record is also served at `/evidence/data/2026-12-22-portal-readability-stabilization.md`. Its SHA-256 is listed in the adjacent manifest.
