# Archon website visual audit — 12 December 2026

## Status and scope

This checkpoint records the website corrections made on the dedicated
`site/december-12-audit` branch. The branch was based on fetched `origin/main`;
it does not include the separate UTF-8 investigation branch. No training,
checkpoint, model, or private research artifact was changed. Production was not
deployed or modified.

The audit preserves the existing Bigfoot and Morgan artwork, C64 palette,
mathematical material, existing routes, reduced-motion behavior, and the
interactive research work. It corrects navigation, layout, reading flow,
contrast, and social-preview metadata rather than simplifying or replacing
research content.

## Corrections

1. **Navigation and page identity.** Home, Research & testing, Device Lab, and
   Math guide now share a consistent top navigation. The current page receives
   `aria-current="page"`. The `A` badge continues to open Archon chat, and the
   shared `Aa Access` controls remain available.
2. **Device Lab navigation.** Added the missing `offline-model-lab` target and a
   sticky, responsive section navigation. Its scroll offset follows the
   measured, wrapped header height. Navigation and document order are:
   Offline model bench → F32/INT8 → Dynamic Patching → Backpropagation →
   One Triangle → iPhone setup. The iPhone guide is full width, not trapped in
   an empty grid column. Direct links and same-hash activation open its
   disclosure and focus the guide.
3. **Controls and contrast.** The Experiment CTA, Step 05, scalar Apply, and
   Run software fixture use dark text on the lime primary color. Disabled
   controls stay disabled and use legible styling. The selected benchmark label
   remains readable; deterministic mode still disables Mock and Quick mode
   still disables endurance counts. The audit caught a more-specific link rule
   overriding the Experiment CTA text color; that override is now explicitly
   resolved.
4. **Guided journey.** Home stage links restore from the URL, synchronize with
   browser back/forward, and avoid duplicate listeners. Deep links restore the
   requested stage. Technical mode no longer repeats the canonical-state
   heading/formula; it retains the One Triangle fixture and links to Labs and
   Evidence. The everyday example remains optional.
5. **Research content and static routes.** The existing seven-stage roadmap,
   evidence, equations, historical failures, glossary, and static math guide
   remain present. No-JavaScript routes retain readable navigation and
   substantive content.
6. **Favicon and direct-route identity.** Kept the existing C64 `A` SVG favicon
   rather than replacing the mark with unrelated artwork. The nested `/math/`
   guide resolves its relative favicon directly; the release-routing test checks
   an HTTP 200 response and `image/svg+xml` content type.
7. **Social preview artwork.** The source is the existing canonical MSC
   Bigfoot artwork: `artifacts/archon-site/src/assets/brand/runway-msc-bigfoot-decal.png`
   (1920 × 1088; SHA-256
   `4ab35498d17b5a66d5ba877f8754f352a0f6b7655190c532a85ca08c5c0eb14e`).
   The social card is a faithful 1200 × 680 WebP derived from that source at
   `artifacts/archon-site/public/assets/runway-msc-bigfoot-social.webp`
   (SHA-256
   `4865b148f763eeeae709efcd38504655801e7125c497d8bec1d69a65ee548ac3`).
   Open Graph and Twitter metadata use the absolute URL
   `https://archon-llm.replit.app/assets/runway-msc-bigfoot-social.webp`,
   `summary_large_image`, dimensions, and descriptive alternative text. The
   existing pink-moth takeoff animation and static fallback were preserved.
8. **Holiday artwork remains pending.** No approved Christmas/Santa variant
   exists in the inspected assets. No replacement or fabricated artwork was
   made. A future separate variant must preserve the pink moth, original
   animation behavior, static fallback, and reduced-motion behavior.

## Verification evidence

### Automated preview

`pnpm --filter @workspace/archon-site run test:pwa` passed in headless
Chrome 155 against the built workspace preview. It checked all four routes
(`/`, `/evidence/`, `/labs/`, `/math/`) at 390 × 844 and 1440 × 1000, with
JavaScript enabled and disabled (16 route/viewport/script combinations), plus
an 844 × 390 landscape viewport.

Measured results from that run:

- No page or body overflow at phone widths 375, 390, and 430 pixels, nor at the
  tested landscape and desktop viewports.
- Home Step 05 contrast: **9.18:1**.
- Experiment launch CTA contrast: **10.54:1**.
- Disabled Next control contrast: **8.77:1**.
- Selected benchmark label contrast: **12.06:1**; disabled benchmark labels:
  **11.15:1**.
- The current navigation link had **10.54:1** contrast and exactly one current
  page marker on each route.
- Sticky Device Lab navigation measured the wrapped phone header at
  **151.375 CSS pixels**; its scroll offset matched that measured height.
- The iPhone guide remained full width in landscape and opened/focused from its
  deep link.
- Journey back/forward, stage restoration, reading-level changes, reduced
  motion, keyboard controls, 200% text sizing, and browser zoom were exercised.
- `/math/` direct navigation and reload both served the standalone guide with
  JavaScript disabled: 10 content cards and 13 MathML/equation regions remained
  readable. `/#research-testing` direct navigation and reload focused the
  research section.
- The existing local BPE model produced an actual 16-token browser-worker
  continuation after the visitor action; it was not a canned response. The
  suite also verified offline relaunch using explicitly saved, hash-verified
  weights and rejected a deliberately corrupted saved model before successful
  recovery. These are browser-automation observations, not iPhone Safari
  results or quality/energy claims.
- The social image loaded in the workspace preview at 1200 × 680.

The full JSON results are emitted by `test:pwa`; timing values vary by run and
are not device-performance claims.

### Release and regression checks

These workspace commands passed:

- `pnpm --filter @workspace/archon-site run test` — math/static-reference,
  seven-locale copy, journey rendering, chat-ledger, Day 27 bridge (68
  assertions), benchmark import (14 checks), and static release contract.
- `pnpm --filter @workspace/archon-site run typecheck`.
- `pnpm --filter @workspace/archon-site run test:release-routing` — route,
  reload, offline cache manifest, build-info, manifest MIME, direct math-guide
  favicon response and MIME, exact model bytes and hashes, missing-model
  failure, and social-image metadata/response.
- `pnpm run test` — passed, including 21 Anchor-core tests, 122 inference
  library tests, candidate count validation, and 82 Python tests.
- `pnpm run typecheck`.
- `PORT=8081 BASE_PATH=/__mockup pnpm run build` — passed the root test,
  typecheck, and package-build pipeline.

The site build still emits the Vite warning that its 503.32 kB main JavaScript
chunk exceeds the 500 kB advisory limit. The headless audit measured 503,569
transferred JavaScript bytes on first load. Browser checks do not establish
physical-device behavior.

### Bundle size

The audited homepage transferred **503,569 bytes of JavaScript** and **704,697
bytes total** on first load in the test browser. The JavaScript bundle remains
above the 500 kB warning threshold. This is a measurable follow-up for the
project's resource-efficiency work; the audit did not remove research features
or perform a broad bundle refactor.

## Public production check and release boundary

At the read-only production check, `https://archon-llm.replit.app/` returned
HTTP 200 but still served the older social metadata pointing at
`/images/brand/morgan-logo-transparent.png`. The new absolute social image URL
returned **404** on production. This confirms that the branch changes are not
public yet; it is not a deployment attempt or release approval.

No production deployment, main merge, or physical-device test was performed.
Physical iPhone Safari installation, VoiceOver, thermal behavior, battery
observations, and physical timing remain pending. Production social metadata and
image availability must be rechecked only after an authorized publication.

## 13 December recovery and homepage implementation

The website branch was fast-forwarded through recovery checkpoint
`459808c094d9a9372ad67d863a198123d832b24d` without touching the separate
uncommitted mockup-sandbox change. The recovered homepage now presents equal
Learning and Computation tracks, preserves the Seed 55 historical score and
matching checkpoint/selection hashes, and labels the eleven-seed aggregate as
validation-only. The 55 checkpoints through 2,400 steps remain proposed, not
run.

The computation track distinguishes fixed byte patches, causal byte novelty,
and proposed Shannon entropy. Its ragged results are the reconstructed CPU
fixture only: 15/15 acceptance fixtures, 7/7 hardening suites, and the
workload-specific 256,296 versus 526,336 allocated-byte comparison. No compiled
WASM SIMD kernel, real WebGPU kernel, or physical-iPhone result is claimed.

The interactive efficiency calculator accepts only visitor-entered counts and
measurements; blank or zero denominators show `N/A`, and no sample measurement
is prefilled or saved. Static homepage copies keep the full research summary and
formulas readable without JavaScript. Existing Bigfoot, moth, and social-image
assets remain unchanged; no holiday derivative was added without an approved
exact asset.

On 13 December, site typecheck, site tests, release-routing checks, and the
headless PWA suite passed. The PWA suite covered all four routes with JavaScript
enabled and disabled at 390 and 1,440 pixels, plus the 375-pixel no-JavaScript
homepage, efficiency calculator N/A cases, and balanced desktop track layout.
The rebuilt homepage JavaScript measured 516,119 transferred bytes on first
load and still exceeds Vite's 500 kB advisory; this work did not attempt a broad
bundle refactor. Production remains on older social metadata and the new social
image still returns 404; no deployment or merge to `main` was performed.
