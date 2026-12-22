# Archon LLM — Public Portal Readability Stabilization

**Date:** 22 December 2026
**Status:** Workspace preview only; not deployed or published
**Source revision:** `b3e7692da097abe7b975dd7981f371290a6d72fd`
**Checkpoint:** Local `main` commit `b3e7692da097abe7b975dd7981f371290a6d72fd`; not pushed, deployed, or published. A pre-existing generated mockup-components change was included in that local checkpoint and remains the only separately modified working-tree path; I did not alter it during this portal pass.

## Problem and bounded hypothesis

The Evidence and legacy Research static pages declared every anchor as `#a8f5ff`. That unlayered rule overrode the app’s theme-aware link utility, including in React-rendered Evidence content. The owner reported 1.15:1 on cream and 1.06:1 on lavender after changing from Dark / Low-glare to Light / Day. Reusing the existing `--reader-link` token should make these links follow the established theme palette without creating another theme system.

Contrast is the unitless WCAG ratio:

`(Lmax + 0.05) / (Lmin + 0.05)`

where `L` is relative luminance normalized to 0–1. The browser test samples rendered foreground/background colors; it is a sampled check, not a full-page conformance certification.

Worked example: in Day mode, the existing link token `#004b59` over the page color `#f2f0e8` has relative luminances 0.0575 and 0.8702, so `(0.8702 + 0.05) / (0.0575 + 0.05) = 8.56:1`. The browser test record is a rendered text/background pair with route, theme, contrast setting, label, and computed colors; the pair returns a unitless ratio. The lowest observed pair across the tested pages was 6.95:1.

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
| Standalone HTML report | 375 × 812 and 1280 × 937 passed; no scripts, no horizontal overflow, skip link focused the main report |
| Console exceptions and failed HTTP requests | 0 and 0 |
| Model endpoint or model-weight requests from browser checks | 0 |

The responsive matrix used 320 × 800, 375 × 812, 390 × 844, 430 × 932, 640 × 900 (a 200%-zoom-equivalent CSS viewport, not actual browser zoom), 768 × 900, 1280 × 900, 1280 × 937, and 844 × 390 landscape.

Initial document heights were 2,902 CSS px for Home at 1280 × 900 and 4,406 CSS px at 390 × 844. At desktop, Evidence measured 2,172 px, Labs 900 px, and Math 4,602 px. Their static/no-JavaScript equivalents at 1280 × 937 measured 2,055 px, 937 px, and 2,736 px. Native disclosures keep the archived content present and directly linkable while reducing initial scroll length.

Compared with the earlier reported 13,280 px desktop Home reference, 2,902 px is about 78.1% shorter. The earlier value was not captured in a same-build controlled comparison.

The test changed themes through the existing settings controls, reloaded Evidence, expanded its verification section, and rescanned its actual rendered links. The test also asserted that the browser made no model or inference requests; it did not run the demo.

## Verification commands and results

- `pnpm --filter @workspace/archon-site run test` — passed all 15 site checks, including theme/accessibility (174 assertions), public route copy for seven locales, 147 glossary entries, 68 Day 27 bridge assertions, 17 benchmark-import checks, and static Math/Learn checks.
- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` — passed. Vite emitted the existing large-chunk warning; the local PyTorch exporter warned that NumPy is unavailable. No dependency was installed. The existing public F32 and INT8-stored bundles were materialized from workspace data with their recorded hashes unchanged; this was not a network download or inference run.
- `ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:theme-browser` — passed with the counts above.
- `node --check artifacts/archon-site/public/site-shell.js` — passed.
- `node --check artifacts/archon-site/scripts/test-theme-contrast-browser.mjs` — passed.
- `git diff --check` — passed.
- `pnpm run test` — passed after the site changes: 21 Anchor Core tests, 130 inference-library contract tests, all 15 site checks, and 201 Python tests. Candidate parameter accounting completed and left the candidate unapproved.
- `pnpm run build` — passed after the site changes: root typecheck and workspace builds completed. The offline exercise package passed ZIP integrity (29 files, 1,585,702 bytes; SHA-256 `f1ffef111324aeee53d00629c136e7e2508a92b8be7a763d2057b5b0815f9c5f`); this packaging check did not test cold-start behavior.

The first direct site-build invocation omitted required `PORT` and failed before Vite started; rerunning with the command above passed. An earlier managed workflow start hit `EADDRINUSE` while port 22435 was occupied; after the manual server ended, the managed preview workflow started and is now serving the built site on 22435.

## Changed source paths

- Static public readers: `artifacts/archon-site/public/evidence/index.html`, `artifacts/archon-site/public/research/index.html`, `artifacts/archon-site/public/labs/index.html`, and `artifacts/archon-site/public/math/index.html`.
- Shared shell and theme: `artifacts/archon-site/public/site-portal.css`, `artifacts/archon-site/public/site-shell.js`, and `artifacts/archon-site/public/site-theme.css`.
- React routes/preferences/copy: `artifacts/archon-site/src/App.tsx`, `artifacts/archon-site/src/components/accessibility-settings.tsx`, `artifacts/archon-site/src/components/site-route-copy.ts`, and `artifacts/archon-site/src/index.css`.
- Regression coverage: `artifacts/archon-site/scripts/test-theme-contrast-browser.mjs`.
- Evidence record: `docs/research/2026-12-22-portal-readability-stabilization.md`, `docs/research/artifacts/2026-12-22-portal-readability-stabilization.sha256`, `artifacts/archon-site/public/evidence/data/2026-12-22-portal-readability-stabilization.md`, `artifacts/archon-site/public/evidence/data/2026-12-22-portal-readability-stabilization.html`, and `artifacts/archon-site/public/evidence/data/2026-12-22-portal-readability-stabilization.sha256`.

## Build identity and limits

The generated `build-info.json` identifies source commit `b3e7692da097abe7b975dd7981f371290a6d72fd`, marks the working tree dirty, and reports identity `b3e7692da097-dirty`. It records source checkpoint SHA-256 `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`, tokenizer SHA-256 `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137`, and model manifest SHA-256 `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1`. F32 bundle SHA-256 remains `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69`; INT8-stored bundle SHA-256 remains `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd`.

No AMC pilot training, website model-demo inference, model-quality evaluation, network weight download, Git push, deployment, or publication occurred. The root tests exercised synthetic training and inference-library contracts; these checks are not model results. Offline cold start and service-worker behavior were not tested in this pass. The 640 CSS-pixel viewport approximates the reflow width of 200% browser zoom; actual browser zoom, physical iPhone, VoiceOver, Safari, and assistive-technology testing remain unverified. No screenshots were captured.

The full readable report is served at `/evidence/data/2026-12-22-portal-readability-stabilization.html`; its Markdown source and integrity manifest are adjacent.
