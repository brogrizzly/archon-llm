# December 29 Public Research Portal Assimilation

**Recorded:** 29 December 2026
**Scope:** Website copy, static fallbacks, diagrams, and website-only verification. This is not a research execution report or publication approval.

## Problem and hypothesis

The homepage still led with the December 19 snapshot, while the December 29 synthetic EWC, rollback, and Pareto evidence was available only in research files. The portal needed a brief visitor-facing summary that distinguished verified selector mechanics from untested Archon model behavior.

**Hypothesis:** one versioned copy source, rendered into the React and static routes, can make the homepage, Research, Evidence, and Math explanations consistent without changing any experiment, model file, or live site.

## Baseline and scope

- Review branch: `site/2026-12-29-public-research-assimilation`.
- Website implementation commit and clean preview build: `97117dce36a71b15ce5c2a79f1e8539ffc7eab68`.
- Preview identity: `97117dce36a7-clean`; `workingTreeDirty: false`.
- Portal branch base and fetched GitHub `main`: `6c023c3fbbd3a05612ca4f32007401437a6b2b96`.
- Separate local `main` was preserved at `98bc1df0c81145e8d19459bd6b7b538c0db6a4cb`.
- The research source reports remain pinned to PR #14 commit `7e71f298cab4885c19c42d1b241ab0155c0093d4` and PR #15 commit `562efa18e80e9bd6f068d329485066445744f696`. Every linked report, results file, addendum, and manifest path was verified in its pinned Git tree.
- No research code was merged. PRs #12, #14, and #15, local `main`, the live deployment, frozen weights, tokenizer, and datasets were not changed.

## Portal changes

The homepage now places a compact “Learning without forgetting” checkpoint after the existing introduction and primary local-demo action. It uses three short sentences and one dated Evidence link. The older December 19 art remains in the historical archive, not in the homepage hero.

The Research route adds a plain-language description, a responsive two-objective scatter and a four-arm table. These are one-seed synthetic squared-loss values, not model accuracy:

| Arm | Prior loss | New loss | Accepted / attempted |
| --- | ---: | ---: | ---: |
| A · AdamW baseline | 0.3504 | 0.1097 | 12 / 12 |
| B · AdamW + EWC | 0.3368 | 0.1177 | 12 / 12 |
| C · AdamW + rollback | 0.1426 | 0.3088 | 7 / 12 |
| D · EWC + rollback | 0.1415 | 0.3106 | 7 / 12 |

All arms attempted 12 updates, but their accepted-count cohorts differ. A/B are comparable to each other; C/D are comparable to each other. The two cohorts are not presented as a matched comparison. The fixed prior-loss ceiling is `0.16 = 0.0225 anchor loss + 0.1375 registered slack`.

Within the provisional two-loss view, C and D are nondominated in the seven-accepted cohort. The selector chooses C under the new-loss-first rule only when the per-update risk threshold `rho` is inactive. This is not a full-gate recommendation. No full-gate candidate was selected in the 12 populated grid cells: A/B exceed the prior-loss ceiling, while C/D have no measured per-update-risk telemetry and fail an active `rho` gate closed. Six `lambda=8` cells were not run. The 18-cell grid is a post hoc reanalysis, not 18 experiments. No four-objective frontier exists; energy and peak memory are unknown, not zero.

The Math route preserves progressively disclosed synthetic equations:

- Standard EWC: `L_new(theta) + (lambda / 2) sum_i F_i (theta_i - theta*_i)^2`.
- Its parameter gradient contribution is `lambda * F_i * (theta_i - theta*_i)`.
- Toy update-risk proxy: `R_t = (1/2) sum_i F_i (theta_t,i - theta_(t-1),i)^2`; anchor-relative risk is separately defined.
- Synthetic cumulative uncertainty: `B_t = L_t B_(t-1) + u_t`; these fixture bounds are not globally certified.
- Eligibility gates apply before Pareto dominance. The provisional 2D loss view is distinguished from a measured 4D view `(L_prior, L_new, E_J, M_peak_MiB)`. Missing active-gate telemetry rejects a candidate.
- Exact snapshot restoration is distinguished from inverse floating-point updates; durable crash recovery and trusted owner authentication are not claimed.

The five method references retain their source citations: Deb et al., https://doi.org/10.1109/4235.996017; Mavrotas, https://doi.org/10.1016/j.amc.2009.03.037; Kirkpatrick et al., https://doi.org/10.1073/pnas.1611835114; Geifman and El-Yaniv, https://papers.nips.cc/paper/2017/hash/4a8423d5e91fda00bb7e46540e2b0cf1-Abstract.html; and Henderson et al., https://jmlr.org/papers/v21/20-312.html.

Evidence gives the latest result first, keeps historical test counts explicitly historical, and links to pinned PRs #14/#15 and their reports, raw results, and manifests. Direct Research, Evidence, and Math anchors remain present in the no-JavaScript copy. The Math direct link still opens its collapsed outer disclosure.

## Verification

The dated copy lives in `artifacts/archon-site/src/content/december-29-public-research.json`; React components read it directly, and `scripts/render-static-route-copy.mjs` renders the no-JavaScript pages from the same data. No dependencies were added.

| Command/check | Result |
| --- | --- |
| `pnpm --filter @workspace/archon-site run typecheck` | Passed. |
| `node scripts/test-dec28-public-research.mjs` | Passed; retained December 28 evidence and chronology checks. |
| `node scripts/test-dec29-public-portal.mjs` | Passed, 150 content, chronology, accessibility, source-link, and static-copy checks. |
| `node scripts/test-release-static.mjs` | Passed; existing no-JavaScript research and archive contract retained. |
| `pnpm run test:release-routing` | Passed route/reload, cache manifest, build-info, manifest MIME, pinned model-byte/hash, and missing-model checks. |
| `pnpm run test:offline-shell` | Passed: all 8 routes rendered offline after relaunch; 24 shell assets; no model/weight databases, automatic model requests, or offline network failures. No model bundle was loaded and no inference occurred. A parallel invocation first hit `ENOTEMPTY` during temporary browser-profile cleanup after assertions passed; a serialized rerun passed. |
| `pnpm --filter @workspace/archon-site run test:theme-browser` | Passed: 2,340 WCAG AA text-pair samples, 72 route/viewport overflow checks, 96 empty-heading checks, 48 no-JS theme states, 16 mobile Aa/footer hit-area checks, 33 checkbox/radio label targets, 8 deep-link/disclosure checks, 8 mobile-menu keyboard cycles, 2 Labs skip-link activations, and persisted theme switching. |
| `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build:portal` | Passed. Clean build identity is `97117dce36a7-clean`. |

Measured headless page heights were 4,805 px for the 390 px homepage, 3,189 px for the 1280 px homepage, 4,433 px for Evidence at 1280 × 937, and 4,999 px for the no-JavaScript Evidence page at 1280 × 937. Labs measured 900/937 px and Math 1,951 px with JavaScript, and 2,594/4,139 px without it. Evidence meets the requested 5,000 px target in this browser by one pixel; that margin is narrow and is not a guarantee across other fonts, zoom levels, or browsers.

Screenshots from the built workspace preview:

- `generated-artifacts/dec29-portal-review/home-390-final.jpg`
- `generated-artifacts/dec29-portal-review/research-390-final.jpg`
- `generated-artifacts/dec29-portal-review/research-1280-final.jpg`
- `generated-artifacts/dec29-portal-review/evidence-390-final.jpg`
- `generated-artifacts/dec29-portal-review/evidence-1280-final.jpg`
- `generated-artifacts/dec29-portal-review/math-390-final.jpg`

The clean build re-verified existing inputs without exporting or writing model files:

| Input | SHA-256 |
| --- | --- |
| Public model manifest | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Source checkpoint | `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593` |
| Tokenizer | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |
| F32 public bundle | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| INT8-stored public bundle | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Archived December review PDF, 9,548,368 bytes | `a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988` |
| Generated offline exercise package, 1,635,743 bytes | `b8d5e344b70b5f88971a91cd093c8fe44e51cc08e888dd4bc11b62ee2a976548` |

The PR #15 report's 217/217 protected-hash result and the PR #14/earlier Stage 05 test counts are cited as historical source evidence; this website-only update did not rerun those research tests. No root workspace tests, model inference, training, export, held-out access, database mutation, deployment, or production publish was performed. The build emitted existing Vite warnings for classic script tags, runtime CSS paths, and a JavaScript chunk over 500 kB; the build completed successfully.

## Limits and release status

The plots and measurements are deterministic synthetic software evidence, not evidence of improved Archon learning, retention, accuracy, abstention, energy efficiency, or globally valid uncertainty. Physical iPhone/Safari, VoiceOver, battery, thermal, energy, and measured memory results remain unknown. Browser emulation is not physical-device testing.

The preview build is clean and ready for website review. It has not changed the live site; publishing requires separate owner approval. This report records a review checkpoint, not a release claim.

## Addendum: homepage infographic (29 December 2026)

**Correction to the status above:** after this report was written, the live site reported build `7f8ffb99c058-clean`, following a publish recorded in project history at 14:31 UTC. The "has not changed the live site" statement describes the earlier checkpoint only. The homepage change below is not published.

- Problem: the homepage card had no December 29 graphic.
- Change: the card now shows the owner-committed `docs/research/artifacts/2026-12-29-learning-without-forgetting.webp` (1536 x 1024, 408,724 bytes, SHA-256 `fcca87920d8095f9e431c8eb02706466838d7b28a5a91c1ded333a04c5ededcc`), copied byte-for-byte to `artifacts/archon-site/public/assets/`, with alt text, a collapsed text equivalent, and Research and Evidence links. Copy comes from `december-29-public-research.json` for both React and static pages.
- No new research, equations, or measurements. Values and limits are those in the sections above.
- Checks: site typecheck; `pnpm --filter @workspace/archon-site run test` (includes 152 December 29 checks); theme/browser suite (2,340 contrast pairs); release routing; offline shell (8 routes, 24 cached assets, zero model requests). Assertions describing the old three-paragraph card were updated to the new content.
- Measured homepage height rose from 4,805 to 5,121 px at 390 px wide and from 3,189 to 3,608 px at 1280 px.
- Limits: the image is not in the precached shell, so offline display was not verified; its text equivalent is in the page. Small text in the graphic needs the full-size view on a phone. No physical iPhone, Safari, or VoiceOver test.

## Addendum: Public Portal Visual Consolidation v0.4 (29 December 2026)

### Findings and changes

- The Math guide's wrapper used invalid subtraction inside `min()`, so the browser ignored the intended width constraint. Replaced it with valid `calc()` sizing, tuned the three responsive gutters to match the shared brand mark, and verified the title alignment within 2 CSS px at 390 × 844, 844 × 390, and 1280 × 900.
- Reduced the Math H1 scale, switched its jump links to the shared touch-sized chip pattern, and made its Important note a compact shared callout. Added equivalent inline quick-jump styling so the static guide remains readable without JavaScript.
- Standardized Lab quick-jumps in the React and static pages. Both now show the same ten destinations, including WebGPU; the efficiency method and count-pilot anchors remain available as related links. The ten chips meet 44 px minimum height and fit at all three target widths.
- Aligned the homepage research card to its hero's full content width. The local demo stays the leading action, the summary stays at two paragraphs, both Research and Evidence links remain, and the text equivalent stays collapsed. The image keeps its responsive 34 rem maximum display width to avoid increasing page height, and now uses lazy loading in both React and static output.
- The Learn page already defaulted a clean visit to Beginner with the glossary collapsed and persisted explicit choices. Browser coverage now confirms those behaviors after reload and a glossary deep link; no runtime change was needed.
- No empty Evidence headings were present. Expanded the static and browser checks to scan H1–H6 on every public route rather than deleting nonexistent content.
- No research data, equations, dates, citations, or frozen artifacts changed. This UI-only change adds no mathematical inputs or units; those are not applicable. The December 29 infographic remains byte-identical (SHA-256 `fcca87920d8095f9e431c8eb02706466838d7b28a5a91c1ded333a04c5ededcc`).

### Verification

| Check | Result |
| --- | --- |
| `pnpm --filter @workspace/archon-site run typecheck` | Passed. |
| `pnpm --filter @workspace/archon-site run test` | Passed the website-only suite, including 174 accessibility checks, 153 December 29 content checks, Learn journey coverage for seven locales, and the no-JavaScript static contract. |
| `pnpm --filter @workspace/archon-site run test:theme-browser` | Passed 2,328 WCAG AA text-pair samples, 72 route/viewport overflow checks, 96 route/theme empty-heading checks, 48 no-JavaScript theme-route states, mobile hit-area checks, keyboard/disclosure checks, saved Learn preference reload, all ten Lab chips, and Math title alignment within 2 px at the three target widths. |
| Release routing | Passed route/reload, cache-manifest, build-info, manifest MIME, pinned model-byte/hash, and missing-model checks. |
| Offline shell | Passed: all 8 public routes rendered after offline relaunch; 24 shell assets were cached; no model/weight databases, automatic model requests, or offline network failures. |
| `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build:portal` | Passed. |
| `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build:portal:release` | Passed without publishing. |

The browser measured homepage heights of 5,121 px at 390 px wide and 3,608 px at 1280 px wide. The infographic stays capped at 34 rem while its outer card spans the hero content width. The standard 8-route matrix covered 390 px portrait, 844 × 390 landscape, and desktop layouts; the Math-specific gutter assertions ran at each of those widths.

Before-and-after screenshots are in the ignored `generated-artifacts/dec29-portal-review/` directory:

- `home-390-v04-before.jpg` and `home-390-v04-final.jpg`
- `math-1280-v04-before.jpg` and `math-1280-v04-final.jpg`
- `math-390-v04-final.jpg` and `math-844x390-v04-final.jpg`
- `home-1280-v04-final.jpg`, `labs-390-v04-final.jpg`, and `evidence-390-v04-final.jpg`

The `Learn` preference tests use a clean browser profile, then set Technical and open the glossary, reload, and follow a glossary deep link. The Evidence route scan checks every heading level, including content inside collapsed sections. Reduced-motion, theme, keyboard focus, touch target, direct-link, and no-JavaScript checks remain part of the website suite.

### Limits and release state

All verification ran in headless Chromium, not on a physical iPhone or Safari. VoiceOver and device-specific rendering remain unverified. The site build still emits its existing Vite warnings for classic script tags, runtime CSS paths, and one JavaScript chunk over 500 kB; the portal and release builds complete. No model inference, training, export, held-out access, database mutation, or production publishing occurred. This branch is a website review change only; publishing remains a separate human-confirmed action.

The reviewed website change is commit `7244e19e1e9f0fdf08dbb9e03ac71951e56ae96e`. Its clean production bundle reports `7244e19e1e9f-clean` in `build-info.json`. At verification time, the public site still reported the unchanged production identity `8bde06cf968c-clean`; this review did not publish.

## Addendum: bounded seven-locale localization audit (29 December 2026)

### Scope and result

This pass audits and corrects the existing public portal only. It retains
`en-US`, `en-GB`, `es`, `fr`, `ja`, `ko`, and `uk`, with `en-US` as the fresh
default. It adds no language, dependency, product feature, or architecture. The
review branch is `site/2026-12-29-portal-localization`, based on the v0.4
website review commit `0364451aa2f216d3081f5a39f4950e383b21426e`. The
December 29 “Learning without forgetting” copy, route labels, Learn guide,
selected research summaries, and shared research glossary now use the existing
locale sources. Research values, dates, IDs, equations, citations, units, and
their status were not changed or converted.

### Locale coverage matrix

| Area | Interactive locale behavior | Static / no-JavaScript behavior | English-only content |
| --- | --- | --- | --- |
| Home and December 29 card | Seven locales for the overview, card text equivalent, labels, and route navigation. | Static home remains US English and states that language preferences require JavaScript. | The infographic itself is English artwork; each locale has translated alt text, text equivalent, and an explicit English-artwork note. |
| Learn | Seven locales for the full five-stage guide, UI, and glossary. | The no-JavaScript guide is English and says that it does not apply language preferences. | English-only technical artifacts retain their source language and are marked as such. |
| Navigation, theme, and accessibility | Seven locales for interactive route labels, menu controls, theme labels, accessibility controls, and scope notices. Day, Low-glare, and Red relief remain unchanged. | Static route navigation remains English. Without JavaScript, theme follows the device color preference; saved language and other preferences do not apply. | Static shell labels. |
| Research and Evidence | Seven locales for page introductions and the December 29 reader summaries; detailed source records keep `lang="en"`. | Static routes remain English and identify that language scope. | Detailed records, charts, equations, citations, identifiers, and Lab controls. |
| Math guide | Seven locales for accessibility labels and a notice explaining language limits. The article remains marked English. | The guide and navigation remain English; controls are disabled and do not work or persist without JavaScript. The page follows the device color preference. | Explanations, equations, references, and recorded research values. |
| Device Lab | Seven locales for the introduction, runtime caveat, section links, and selected summaries. | Static Lab page remains English and states its scope. | Experiment controls and detailed device/research records. |
| Support | Seven locales for navigation, accessibility labels, and the translated scope notice where a non-English preference is selected. | The static page remains English and states that it does not apply preferences. | Original Support copy, payment and partnership wording, dates, and research values. |
| Legal | No legal wording is translated or rewritten. | English-only wording is identified; the static page has no language-preference behavior. | All Legal wording, intentionally preserved as the source text. |

The English-only boundaries above are not a claim of full page localization.
Separate full-localization work would be needed for detailed Research/Evidence
records and figures, Device Lab control surfaces and records, the Math article,
Support details, Legal wording, and static/no-JavaScript navigation. This pass
does not translate legal text or technical research artifacts.

The Learn glossary now includes localized definitions for EWC, deterministic
rollback, stability/plasticity, the Pareto frontier, uncertainty, fail-closed,
abstention, and measured joules in all seven locales. The definitions distinguish
synthetic software behavior from model behavior and distinguish model
abstention from a validator rejecting an answer.

### Preservation and responsive findings

- The December 29 synthetic results remain exactly as recorded: the fixed prior
  loss ceiling is `0.160`; the comparison retains 12 attempted updates with
  12/12 accepted for the non-rollback arms and 7/12 for rollback arms; no
  full-gate winner was selected. No Archon model was trained, and the result is
  not model accuracy, energy measurement, or evidence of model retention.
- US and UK English remain distinct where intended. Metric wording is retained
  for UK English, but recorded research values are never silently converted.
- The existing Day, Low-glare, and Red relief choices and offline shell behavior
  are unchanged. The December 29 artwork remains byte-identical
  (SHA-256 `fcca87920d8095f9e431c8eb02706466838d7b28a5a91c1ded333a04c5ededcc`).
  A 1024–1399 px header layout places navigation on its own row to prevent the
  longer Ukrainian accessibility label from creating horizontal overflow.
- The first site workflow run stopped at the static Learn renderer's old
  seven-entry glossary guard. The guard and renderer test were updated to accept
  the eight new shared terms, after which the portal build completed.

### Verification

| Check | Result |
| --- | --- |
| `pnpm --filter @workspace/archon-site run typecheck` | Passed. |
| `pnpm --filter @workspace/archon-site run test:localization` | Passed: seven locale tables, five Learn stages per locale, eight added glossary terms, eight routes, exact December 29 values, and scope/anchor checks. |
| `pnpm --filter @workspace/archon-site run test:localization-browser` | Passed 112 locale/route/viewport states (7 locales × 8 routes × 390 px and 1280 px) and 16 no-JavaScript route/viewport states, including correct document/content `lang` metadata and accessible names. No overflow, failed site requests, browser errors, model-file requests, or inference-endpoint requests occurred. |
| Fresh-default and persisted-preference browser checks | Passed: fresh `en-US` defaults; explicit `uk`, Red relief, larger text, high contrast, and equation display persisted after reload. |
| Mobile navigation and Math notice checks | Passed seven mobile-menu checks and 14 Math notice checks. |
| `node scripts/test-dec28-public-research.mjs` | Passed; retained the December 28 evidence contract. |
| `node scripts/test-dec29-public-portal.mjs` | Passed 153 content, chronology, accessibility, source-link, and no-JavaScript checks. |
| `node scripts/test-release-static.mjs` | Passed; retained the static release contract. |
| `node scripts/test-math-reference.mjs` | Passed: nine five-part cards, 24 glossary entries, 14 labelled MathML equations, and no JavaScript dependency. |
| `node scripts/test-theme-accessibility.mjs` | Passed 174 assertions. |
| `git diff --check` | Passed. |
| `artifacts/archon-site: web` | Portal build completed; existing Vite warnings for classic script tags, runtime CSS paths, and a JavaScript chunk over 500 kB remain. |

The configured portal workflow also regenerated the existing static offline
exercise package as part of its normal build: 1,660,545 bytes,
SHA-256 `fcd1cbd4beebeaec3311f1d098af1d774152442218a077c6057bad5769c2f42e`.
This is not a model bundle. The build verified existing model inputs without
exporting or writing model files. No model was loaded, no inference or training
ran, no held-out data or database was accessed, and no research PR or
production deployment was changed.

### Release boundary

This is a website review change, not a translation of every technical or legal
page and not a production publication. The branch is review-ready after the
recorded commit is pushed; publication still requires the separate human
approval. Physical iPhone/Safari and VoiceOver behavior remain unverified.
