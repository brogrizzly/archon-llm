# January 1, 2027 — Public Portal Consolidation and Semantic Accessibility

**Status:** Website review complete on `site/2027-01-01-full-research-consolidation`; not published.
**Scope:** Existing Archon research portal only. No new application, dependencies, training, AMC-001 R4 execution, held-out access, frozen-weight changes, or private G4LO changes.

The read-only GitHub check before checkpointing showed review branch `site/2027-01-01-full-research-consolidation` at `7ea66717bc2edfcf4bac9d99b74c2e44459e65ab` and `main` at `38a51d26dcec3cbfa877742920f907396b219396`. The local review work remained a descendant of that review baseline.

## Problem and hypothesis

The supplied audit rated the prior portal B+ (87/100), with engineering at 94/100 and the website at 81/100. It reported 268 empty heading elements and requested semantic, responsive, localization, research-presentation, and no-JavaScript fixes while preserving all dated research.

The falsifiable hypothesis was that shared route styles and content renderers, plus explicit checks of accessible names rather than visible text alone, would produce a consistent heading outline, footer landmark, research chronology, and responsive layout without changing research artifacts. The checks covered the seven primary routes, the legacy Research alias, all seven locales where supported, and static fallbacks.

## Findings and changes

- The reported 268 empty headings did not reproduce as 268 unnamed accessible headings. `innerText` is blank for headings inside closed `<details>` even though their text remains available as a name when the disclosure is opened. The browser checks now distinguish those named, collapsed headings from genuinely empty headings. Across repeated route/theme states they recorded 3,532 named headings inside closed disclosures and zero empty accessible heading names in the checked routes.
- One real hierarchy defect remained in the no-JavaScript Evidence page: an H4 followed an H2 in the INT4 research section. The shared static renderer now emits H3 candidate headings, matching the interactive component. The no-JavaScript heading-outline check passes.
- The shared Labs footer now has a semantic, named footer landmark. The static footer and interactive route footer remain separately verified.
- Shared header spacing, H1 sizing, dated research-card headings, Math content width, Legal wordmark decoration, theme labels, and route-copy wording were aligned. Screenshots and browser checks confirmed the Math heading aligns with its brand mark within 2 CSS pixels and Legal content aligns with its header.
- The Home keeps “Try the text generator” before the research summaries. Its order is January 1, December 31, December 30, then December 29. The two supplied infographics remain unchanged, with readable text equivalents and full-size links.
- Static and interactive copy preserves the R3 strict 0/16 result and its separate separator-inclusive 16/16 diagnostic. R4 remains at 0/32 model calls; this work did not execute R4.
- The January 1 PNG remains 2,889,023 bytes with SHA-256 `fa99e4e678e2af682646aba684ce20b8b34c45ea5d551ee2568288fb845c3638`. It returned HTTP 200 as `image/png` and rendered at 1536×1024.
- The December 31 WebP remains 1,701,502 bytes with SHA-256 `56a4ee305ebc3fc49433df787d52015c3a6f170816dde1b57e239310720e3c19`. It returned HTTP 200 as `image/webp`. Both large infographics are absent from the 24-file mandatory precache manifest. The existing service worker may cache an image after a visitor fetches it while viewing the page; that runtime cache is distinct from a required first-install download.

## Measurements and units

This is a website semantics/layout change, not a model or mathematical result. Layout values use CSS pixels. The Math alignment assertion is:

`|Math H1 left edge − shared brand-mark left edge| ≤ 2 CSS px`

Responsive acceptance checks `scrollWidth ≤ viewportWidth` at 320, 390, 768, and 1280 CSS pixels. The theme browser suite sampled text pairs against the 4.5:1 normal-text threshold; it does not establish blanket accessibility conformance or physical-device behavior.

## Changed paths

The 29 changed website paths relative to the review-branch baseline are:

```text
artifacts/archon-site/index.html
artifacts/archon-site/package.json
artifacts/archon-site/public/evidence/index.html
artifacts/archon-site/public/labs/index.html
artifacts/archon-site/public/legal/index.html
artifacts/archon-site/public/math/index.html
artifacts/archon-site/public/site-portal.css
artifacts/archon-site/public/support/index.html
artifacts/archon-site/scripts/landing-page-template.html
artifacts/archon-site/scripts/render-static-route-copy.mjs
artifacts/archon-site/scripts/test-dec28-public-research.mjs
artifacts/archon-site/scripts/test-dec29-public-portal.mjs
artifacts/archon-site/scripts/test-localization-browser.mjs
artifacts/archon-site/scripts/test-offline-shell.mjs
artifacts/archon-site/scripts/test-portal-consolidation.mjs
artifacts/archon-site/scripts/test-pwa-preview.mjs
artifacts/archon-site/scripts/test-release-static.mjs
artifacts/archon-site/scripts/test-theme-accessibility.mjs
artifacts/archon-site/scripts/test-theme-contrast-browser.mjs
artifacts/archon-site/scripts/website-acceptance-manifest.json
artifacts/archon-site/src/App.tsx
artifacts/archon-site/src/components/accessibility-settings.tsx
artifacts/archon-site/src/components/december-29-home-copy.ts
artifacts/archon-site/src/components/december-29-public-research.tsx
artifacts/archon-site/src/components/december-30-r3.ts
artifacts/archon-site/src/components/january-01-governance.ts
artifacts/archon-site/src/components/new-years-validation.ts
artifacts/archon-site/src/components/site-route-copy.ts
artifacts/archon-site/src/content/december-29-public-research.json
```

This report and its external hash manifest are the only additional paths. No image, research source record, model bundle, weight, lockfile, or dependency was changed.

## Verification

The final acceptance run was `2027-01-02T005757139Z-25086` (UTC; January 1 Pacific). It started and ended on branch `site/2027-01-01-full-research-consolidation` at `c85d5ea0b62b052d5158371f86164da071e977ee`, with a clean worktree both times.

- `pnpm --filter @workspace/archon-site run typecheck`: PASS, exit 0.
- `pnpm --filter @workspace/archon-site run test`: PASS; the static suite completed, including 175 theme/accessibility assertions.
- `CHROMIUM_PATH=/repl/tools/bin/chromium pnpm --filter @workspace/archon-site run test:acceptance`: PASS, 38/38 unique script files (24 default, 14 additional); 0 FAIL, 0 BLOCKED, 0 SKIPPED, 0 NOT RUN. These are script results, not a count of individual test cases.
- The acceptance runner reused verified preview build `795d537d473cd26d76b20057fc484e682ac739f8` (`795d537d473c-clean`) after confirming the app/public inputs were unchanged from that clean build. The isolated preview server and `/build-info.json` readiness check passed with HTTP 200. The active workspace preview was not replaced by another build.
- The localization browser suite passed 112 locale/route/viewport states and 20 no-JavaScript states. The theme suite passed 3,120 sampled contrast pairs, 72 overflow checks, 96 route/theme heading-name checks, 48 no-JavaScript theme-route states, 16 mobile Aa/footer hit-area checks, 33 checkbox/radio label checks, 8 deep-link/disclosure checks, 8 mobile-menu keyboard cycles, and 2 Labs skip-link activations.
- The January 1 browser suite passed at 390 and 1280 pixels, including image HTTP/MIME/rendering, Home chronology, and Research/Evidence/Math links. The offline-shell suite passed after relaunch with 8 routes and 0 offline network failures.
- The PWA suite passed its 28 route/viewport audits, JavaScript and no-JavaScript route checks, and offline checks. Its existing public BPE browser test did perform local inference on 15 fixed pairs per public bundle: F32 and INT8-stored each scored 0/15 exact complete answers, with 15/15 raw-text agreement. Agreement is not correctness. The offline phase recorded no inference network requests. This was not AMC-001 R4, did not use held-out data, and did not change weights.
- The WebGPU browser check passed its unavailable-device handling, but headless Chromium reported no adapter or dispatch. No GPU inference or hardware result was obtained.
- The exact image hashes, source links, static fallbacks, and dated chronology passed the January 1 and portal-consolidation contracts.

The first full acceptance attempt, `2027-01-02T005208450Z-21682`, reported 36/38 PASS and 2 FAIL. The failures were test-contract mismatches: the offline test treated a runtime-cached image as if it were in the mandatory precache list, and the PWA test still expected 17 Math cards after two January 1 cards were added. The offline test now checks the actual precache manifest; the PWA test expects 19 cards and explicitly asserts both January 1 records. The final run above passed all 38 scripts.

Raw acceptance reports are preserved locally under `generated-artifacts/website-acceptance/`; `.gitignore` excludes them, so they are not part of the GitHub checkpoint. The separate production release build was not run, and no publish or deployment occurred.

No unresolved software defect was found within the final website acceptance scope. This statement does not include physical-device, GPU, or model-quality claims.

## Limits and remaining decisions

The interactive interface was checked in all seven locales. Static/no-JavaScript page copy remains English-only and displays an English-scope notice; it was checked at mobile and desktop sizes across the routes, not translated into seven no-JavaScript locales. No physical iPhone/Safari/VoiceOver validation was performed. The unavailable browser GPU means WebGPU dispatch remains unverified. This work makes no claim about model accuracy, energy, battery, thermal behavior, or physical-device performance. The passing website suite does not establish any of those results. Publication remains a separate human decision.

The external hash manifest is `docs/research/artifacts/2027-01-01-public-portal-consolidation-manifest.json`; its own hash is intentionally omitted.
