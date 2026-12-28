# 28 December 2026 — Public Research Documentation Assimilation

**Status:** Local website review checkpoint; not pushed, merged, or deployed  
**Repository:** `brogrizzly/archon-llm`  
**Base:** `ca302197606d422f65ce493f82c2e92b3a1fe966`  
**Website source checkpoint:** `6292df209f09401d83b67c6167b76ceef325855f`  
**Preview build:** `6292df209f09-clean`

## Purpose and boundaries

The portal did not yet present the December 27 merged engineering evidence and
December 28 draft execution-hardening mechanics as one chronological,
reviewable record. This change adds that distinction to the existing Home,
Research, Evidence, and Math pages. It uses the existing route and static-reader
architecture; it adds no route, model behavior, training capability, account,
dependency, telemetry, or persistence.

There is no model hypothesis or model result in this work. The only worked
calculation is the synthetic Stage 05 proposal example below. Existing
measurements are copied from their pinned reports, not independently rerun or
reinterpreted.

No AMC training, inference, seed activation, parameter scaling, final-holdout
access, or 26,400-step continuation occurred. The final holdout remains
untouched. No trusted execution authorization was created.

## Portal changes

- **Home:** A compact “Latest research checkpoint · 28 December 2026” note
  distinguishes the merged December 27 engineering record from the unmerged,
  synthetic-only December 28 draft. It links directly to the dated Evidence and
  Research sections. The shorter summary keeps both existing primary actions
  visible in the 390 × 844 preview.
- **Research:** A newest-first status section identifies AMC-001-OF-001 as
  proposed, blocked, and not run; AMC-002 as proposed and unrun; and Stage 05
  v0.2 as proposed and incomplete, with isolated synthetic reference mechanics
  only. It states why trusted exact-registration approval, OS-enforced
  aggregate worker-tree containment, and durable accounting integration remain
  separate blockers.
- **Evidence:** A dated table separates the current-main documentation
  correction, draft PR mechanics, merged December 27 engineering checks,
  Efficiency Lab results, and distinct December 16/13 historical protocols.
  The table preserves each source commit, result, and limit. On narrow screens,
  its 768 px table scrolls inside a labelled region rather than squeezing
  columns or creating page-level horizontal overflow.
- **Math:** A static, JavaScript-independent Stage 05 example records exact
  integer ticks of \(10^{-6}\), the strict local-patch condition
  \(|\Delta| > u_\Delta\), and the cumulative ceiling \(U \le B\). Its table
  has a visible horizontal-scroll hint and theme-token-based contrast.
- **Static parity:** One JSON copy source feeds the React homepage and the
  generated no-JavaScript Home, Research, Evidence, and Math sections.
- **Regression expectations:** The old homepage-specific December 20 CTA check
  now points at the December 28 Evidence anchor while its historical deep-link
  assertions remain. The browser check for the removed expanded efficiency
  detail was replaced with checks for the dated checkpoint and visible primary
  actions; the separate menu-focus assertion remains enabled.

The existing disclosure, old deep links, archived evidence, research artwork,
model/demo code, and primary CTAs remain in place. The 28 December PR remains
open and draft; this work does not change its code or state.

## Source records and hash verification

Every linked report, proposal, sidecar, and manifest path was checked against
the exact local Git object at the stated commit. The report bytes also match
their sidecar or manifest digest:

| Record | Pinned source | Verified SHA-256 |
|---|---|---|
| December 27 consolidation | [`docs/research/2026-12-27-consolidation-sprint.md`](https://github.com/brogrizzly/archon-llm/blob/ca302197606d422f65ce493f82c2e92b3a1fe966/docs/research/2026-12-27-consolidation-sprint.md) and its `.sha256` sidecar | `46f05f5f1521aa39dba85b843255aeb87e33bbb43dfc94ab4f9ff7e0dbffb0ed` |
| Stage 05 v0.2 proposal | [`docs/research/2026-12-27-stage05-cumulative-uncertainty-v0.2-proposal.md`](https://github.com/brogrizzly/archon-llm/blob/ca302197606d422f65ce493f82c2e92b3a1fe966/docs/research/2026-12-27-stage05-cumulative-uncertainty-v0.2-proposal.md) and `docs/research/artifacts/2026-12-27-stage05-cumulative-uncertainty-v0.2-manifest.json` | `1b98c2c3c7eb1a0d51ada3d7ed66cb3b7a533332fe14d70df24f278a0e075ffc` |
| December 28 hardening draft | [`docs/research/2026-12-28-amc-execution-hardening.md`](https://github.com/brogrizzly/archon-llm/blob/97899b1aa639ee6738c2ac76e8aaf68f6f4ee488/docs/research/2026-12-28-amc-execution-hardening.md) and `docs/research/artifacts/2026-12-28-amc-execution-hardening/sha256-manifest.json` | `73d2f97fae3303036af8b5a62287bb6b8b5db89f0c116f27dd012ed383bd0a4c` |
| Draft PR | [PR #12](https://github.com/brogrizzly/archon-llm/pull/12), head `97899b1aa639ee6738c2ac76e8aaf68f6f4ee488` | Open / draft; not merged |

The linked research index also cites the pinned AMC-001 preregistration and
hardening checklist, AMC-002 proposal, and Stage 05 proposal and manifest. Their
paths exist at the exact `ca302…` or `97899…` commit used in each link.

The Stage 05 example is deliberately synthetic:

- Candidate 1: \(\Delta=+15{,}748\) ticks and \(u_\Delta=1{,}700\); the strict
  local test passes and \(U=1{,}700 \le B=5{,}000\).
- Candidate 2: \(\Delta=-10{,}000\) ticks and \(u_\Delta=3{,}800\); cumulative
  uncertainty becomes \(1{,}700+3{,}800=5{,}500\), so the candidate is rejected
  and Candidate 1 stays active. A sign change does not cancel prior
  uncertainty.
- The ceiling accepts \(U=5{,}000\) and rejects \(U=5{,}001\). The local rule
  rejects equality, \(|\Delta|=u_\Delta\).

Restricted canonical JSON and SHA-256 provide digest checks only. They are not
a signature, owner identity, authentication, or tamper-proof storage. The toy
reference reconstructs from a pinned base plus validated artifacts and
quarantines a mismatch; it does not subtract deltas or roll back real model
weights. It is not integrated into the model or Device Lab.

## Evidence shown on the portal

The Evidence table carries the report’s exact scope:

- The December 27 merged-main record reports 21 Anchor tests, 130 inference
  tests, 18 site/contract scripts, 201 Python tests, and a 28-check
  seven-route browser pass with JavaScript on/off and landscape. Its offline
  run used 63 cached shell assets and explicitly saved weights, with zero
  inference network requests. These results do **not** validate the separate
  draft PR.
- The December 28 hardening record reports 36 focused Python tests (13 Stage
  05, 13 accounting, 9 preregistration/authorization, 1 runner-authorization),
  10 toy TypeScript rollback tests, syntax and diff checks, and a typecheck
  before the final Python-only diff. Its managed full suite was pre-hardening;
  existing generic synthetic pilot tests used their own test partition, not
  AMC’s final holdout. The recorded PWA run was not repeated on December 28.
- The Efficiency Lab row keeps its five-sample status explicit: F32 and
  INT8-stored each scored 0/15 exact complete answers and 15/15 raw-text
  agreement; each had 3/15 EOS-complete and 12/15 partial outputs. Headless
  medians were 20.00 ms and 30.60 ms. Agreement is not correctness; stored
  INT8 uses floating-point computation. No energy or native-INT8 efficiency
  claim follows.
- December 16’s 0/100 exact and 77/100 agreement are kept separate from the
  distinct December 13 395/528 validation protocol.

Physical iPhone/Safari behavior, VoiceOver, joules, battery use, and thermal
behavior remain **UNKNOWN**. The portal does not claim improved intelligence,
training effectiveness, physical-device success, or a current offline relaunch
test from this documentation update.

## Verification record

### Passed

| Command | Result |
|---|---|
| `pnpm --filter @workspace/archon-site run typecheck` | Passed |
| `pnpm --filter @workspace/archon-site exec node scripts/test-theme-accessibility.mjs` | Passed, 174 assertions |
| `cd artifacts/archon-site && node scripts/test-release-static.mjs` | Passed; static release contract and no-JavaScript reader checks |
| `pnpm --filter @workspace/archon-site run test:dec28-public-research` | Passed; copy parity, pinned links, chronology, source paths, synthetic boundaries, and responsive table rules |
| `pnpm --filter @workspace/archon-site run test:release-routing` | Passed; route/reload, cache manifest, build-info, MIME, model hashes, and missing-model checks |
| `pnpm --filter @workspace/archon-site run test:research-review-archive` | Passed; source PDF identity, eight slide summaries/images, transcript, references, rights, and privacy checks |
| Site-only Vite build plus serialized archive and manifest steps | Passed; eight slides generated, including slide 07 |
| Read-only pinned-source checks | Passed; all linked paths exist and report/proposal digests match |
| `git diff --check` | Passed |

The site-only build command deliberately skipped the website package’s
`prepare-public-models.mjs` exporter, root tests/build, and offline package
step:

```sh
cd artifacts/archon-site
node scripts/render-static-learn.mjs
node scripts/render-static-math-cards.mjs
node scripts/render-static-route-copy.mjs
PORT=22435 BASE_PATH=/ pnpm exec vite build --config vite.config.ts
node scripts/render-december-review-archive.mjs
node scripts/inject-portal-app.mjs
BASE_PATH=/ node scripts/generate-site-search-index.mjs
node scripts/write-offline-manifest.mjs
```

`render-december-review-archive.mjs` verified the unchanged PDF at 9,548,368
bytes and SHA-256
`a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988`, then
generated eight slide images. The preview service-worker manifest contains 24
reader-shell files and excludes automatic model-weight caching; this was a
manifest build, **not** an offline PWA test.

### Failed or not run

- `cd artifacts/archon-site && ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm run test:theme-browser`
  reached the Learn route and failed at: “opening the mobile menu must move
  keyboard focus into navigation” (`false !== true`). This work changed no
  header or menu code. The browser suite therefore did not finish its full
  theme/route matrix. The Home check did pass before that failure, including
  visibility of both primary actions at 390 × 844 CSS px.
- A first site-render command was invoked from the workspace root with a
  package-relative script path and exited with `MODULE_NOT_FOUND` before any
  renderer ran. The command was corrected by changing into
  `artifacts/archon-site`; the subsequent scoped build passed.
- `pnpm run test`, `pnpm run build`, and the PWA suite were not run: the request
  prohibited model jobs, and the root/package build path includes generic
  synthetic pilot checks or the public-model exporter. No model worker was
  started and no inference button was activated.
- The managed Archon web workflow remains failed and was not restarted: its
  configured command runs the model exporter and offline packaging. A temporary
  local server served the scoped Vite output for browser checks and screenshots;
  this does not constitute a production or deployment check.
- No network-disabled relaunch/inference, full seven-route browser matrix,
  physical iPhone/Safari, or VoiceOver test was performed for this local
  documentation review.
- Vite completed with existing warnings for classic script tags and CSS links
  retained for runtime, plus a minified chunk larger than 500 kB.

### Browser layout and contrast observations

- Screenshots cover Home at 390 × 844 and 1280 × 937 CSS px, plus Research,
  Evidence, and the Math Stage 05 anchor at 390 × 844. The captured files are
  in `docs/research/artifacts/2026-12-28-public-research-assimilation/screenshots/`;
  their SHA-256 values are in
  `docs/research/artifacts/2026-12-28-public-research-assimilation/screenshots.sha256`.
- A fresh headless Chromium measurement at 390 CSS px found the Evidence table
  at 768 px wide, with 153/322/291 px columns inside a 284 px scroll region.
  Its hint was visible and document `scrollWidth` remained 390 px.
- Stage 05 table heading contrast from the applied theme tokens is 14.35:1
  (Day), 15.41:1 (Dark and Low-glare), 13.15:1 (Red-relief), 21.00:1
  (high-contrast Day), and 20.38:1 (high-contrast Dark and Red-relief). These
  are CSS color-pair calculations, not physical-device measurements.

## Protected artifact hashes and identity

After the preview build, the protected public artifacts remained:

| Artifact | SHA-256 |
|---|---|
| Public F32 weights | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Public INT8-stored weights | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Public model manifest | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Both public pilot tokenizer JSON copies | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |
| December 24 research-review PDF | `a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988` |

`build-info.json` reports `6292df209f09401d83b67c6167b76ceef325855f`,
`workingTreeDirty: false`, and identity `6292df209f09-clean`. Its artifact
manifest SHA-256 is
`3ea08aa82bceaa48b8f1626685ef8281da5f38c2eee4124236a71638430cff12`; the
precache manifest SHA-256 is
`36afabd69b9c1ee2935649071d45b1f782ee91b6b6fe5bc119770e1fabecad7c`.
The SHA-256 for this dated report is recorded in
`docs/research/artifacts/2026-12-28-public-research-assimilation/documentation.sha256`.

## Git and release state

The workspace was clean before edits. The isolated local branch is
`docs/2026-12-28-public-research-assimilation`, based on
`ca302197606d422f65ce493f82c2e92b3a1fe966`. The website checkpoint is
`6292df209f09401d83b67c6167b76ceef325855f`. This report and its screenshot
hash list are a separate local documentation-only follow-up; they do not alter
the built website source. The local `origin/main` tracking ref is
`ca302197606d422f65ce493f82c2e92b3a1fe966`, and the local review PR ref remains
`97899b1aa639ee6738c2ac76e8aaf68f6f4ee488`.

No remote write, PR update, merge, deployment, or publication was made.
