# December 27 Consolidation Sprint

**Scope date:** 27 December 2026
**Verification recorded:** 28 December 2026
**Disposition:** Verified on an isolated review branch; no research run or production deployment.

## Summary

This checkpoint brings the reviewed AMC-002 and Stage 05 v0.2 documents into
the current Archon research baseline, carries forward only two reviewed portal
changes, repairs stale PWA-test synchronization conditions, and updates the
research index and roadmap. It does not implement a speculative research
architecture. AMC-001-OF-001, AMC-002, and Stage 05 v0.2 remain proposals or
blocked work as stated below.

## Git identities and reconciliation

| Item | Identity |
| --- | --- |
| Repository | `brogrizzly/archon-llm` (public; GitHub API confirmed) |
| GitHub `main` at verification | `6db5e748c2baed794b738dbeba1bcf9eba3350df` |
| Workspace before this sprint | `review/public-portal-v0.3-2026-12-24` at `1cdfae0593616ddf6816e94b03e81d55f510a05e2`, clean |
| Local safety checkpoint | `checkpoint/2026-12-27-pre-consolidation` at `1cdfae0593616ddf6816e94b03e81d55f510a05e2` |
| Isolated working branch | `review/2026-12-27-consolidation` |
| Code and test checkpoint before this report | `3077dcb9fbf0a85968f3e698af4a0e7b09837fce` |
| Final code and PWA-test checkpoint | `e6f3321de1fe320facc5d6f9b1ad7d97d6555ce6` |
| Report-update parent | `abf3cde8b7e43bc48561a2d9b1f55972cc787c67`; 27 commits ahead of `main`, zero behind |

At the code checkpoint, `origin/main` was an ancestor of the review branch:
zero commits behind and 23 ahead. The independently queried GitHub `main` SHA
matched `git ls-remote`. The initial worktree was clean; no unrelated dirty
changes were stashed or removed. No merge-conflict paths remain.

The following source histories were reconciled:

| Source | GitHub source head | Local disposition |
| --- | --- | --- |
| `docs/amc-002-hybrid-correctness-2026-12-25` | `db7d36d57ace3462d6e4534e9a8baf74b36351ad` | Merged normally as `12954355d17fb6b2b4b6ff96633eadb34868e924`; adds the AMC-001 hardening checklist and AMC-002 proposal. |
| `docs/stage05-cumulative-uncertainty-v0.2-2026-12-27` | `32934036a5007c739307d2110c04ba966292cbaf` | Merged normally as `f985f8cf16b97482c0f1b8f336a3c4e645bcfb56`; adds the Stage 05 v0.2 proposal and source-hash manifest. |
| `review/2026-12-24-portal-template-finish` | `0dbeb288c4999acbee09dae1a09043f81ee7073e` | Not merged wholesale. Only reviewed commit `7df209edf3aef32d4b939ba6096a5be52af9e13b` (portal CSS) and `6435126c630d695f203bc4d64142e6e2f8386134` (Math jump spacing) were ported as `bac6f6878e55d9641d0340d94b2f3528945da45b` and `5cae71de5536cc3a3e20acaf284cd9e1eaa7d8a2`. |

The candidate review branch predates the local December 24 presentation archive
and holiday assets. Porting the two scoped changes avoided replacing those
newer files. The report/index update is `e2e21fc11a19f0710c521042b84e6d4058425a20`.
The PWA test-driver corrections are `3077dcb9fbf0a85968f3e698af4a0e7b09837fce`,
`d1a192b850db4c7249ff50546dd9e231487fd95f`, and
`e6f3321de1fe320facc5d6f9b1ad7d97d6555ce6`.
No force-push, reset, or direct push to `main` was performed. No production
deployment or publish action was performed.

The branch also contains earlier local December 24 portal/archive work already
present at the safety checkpoint. No model weights, tokenizer, training data,
held-out set, frozen manifest, or private G4LO implementation was added or
changed.

## Research status

### Verified historical evidence

- The December 16 BPE diagnostic remains **0/100 exact answers** and **77/100
  raw-completion agreement**. Agreement is not correctness.
- The separate eleven-seed direct-UTF-8 validation remains **395/528 exact**.
- These are historical results from different protocols. This consolidation
  produced no new accuracy result. The earlier **63/63 focused mechanics
  checks** and runtime-overhead samples remain prior software evidence, not new
  model results.
- Existing Stage 05 v0.1 implementation and its historical tests were
  preserved; the v0.2 proposal explicitly says its runtime tests were not run.

### Proposed

- AMC-001-OF-001 remains the proposed seed-44, 16-example overfit sanity check.
- AMC-002 remains a correctness-first hybrid research proposal. It is not
  preregistered or run.
- Stage 05 cumulative uncertainty v0.2 remains
  `PROPOSED_NOT_IMPLEMENTED`. Its manifest pins the proposal SHA-256
  `1b98c2c3c7eb1a0d51ada3d7ed66cb3b7a533332fe14d70df24f278a0e075ffc`;
  its seven source Git blob references match the reviewed Stage 05 source
  branch. The manifest SHA-256 is
  `6db94efaaa2e58bbe83013ecf2b1b79be6d3f4098947e5fed51d6ae8f5bd88b5`.

### Blocked or locked

- No AMC optimizer step or AMC candidate inference was run. No research
  training, held-out access, replication seed activation, parameter scaling,
  or 26,400-step continuation occurred.
- Real AMC execution remains blocked on exact trusted owner authorization and
  independently verified aggregate worker-tree resource containment.
- The final holdout and the 55-checkpoint queue remain untouched.
- The root regression suite does contain existing test-only synthetic pilot
  fixtures; the repository record notes 14 temporary optimizer steps in those
  fixtures. They are not an AMC run, checkpoint, evaluation, or authorization.

## Preservation checks

| Artifact | SHA-256 | Result |
| --- | --- | --- |
| Original December review PDF, `docs/research/artifacts/2026-12-24-research-review/Archon LLM Research Review.pdf` | `a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988` | 9,548,368 bytes; unchanged from the safety checkpoint |
| Christmas Bigfoot WebP | `4ab032d06ffba6edebdce65b25ecb7f50b3b9e517134d552d0a1a8dfc1adda2b` | Unchanged from the safety checkpoint |
| Christmas Bigfoot GIF | `d54dc68c19475c75be621fc36c167ebb96422bda663615ce6c481ac516468024` | Unchanged from the safety checkpoint |
| Public F32 model bundle | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` | Unchanged |
| Public INT8-stored model bundle | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` | Unchanged |
| Public model manifest | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` | Unchanged |

The INT8 bundle is stored quantized and dequantized for floating-point
computation; no native INT8 performance or energy claim follows.

## Verification

The root command `PORT=8081 BASE_PATH=/__mockup pnpm run build` exited 0 at
`e6f3321de1fe320facc5d6f9b1ad7d97d6555ce6`. The root build invokes
`pnpm run test`, `pnpm run typecheck`, and workspace package builds.

| Suite or check | Result |
| --- | --- |
| Root JavaScript/TypeScript package tests | Passed; Anchor core 21 tests and inference library 130 tests, plus all 18 site/contract scripts. |
| Python unit tests | **201 passed**, 0 failed. |
| Archon Micro proposal contract | 34 assertions passed. |
| Theme/accessibility contract | 174 assertions passed. |
| Day 27 mobile-bridge contract | 68 assertions passed. |
| Benchmark JSON import contract | 17 checks passed. |
| Research archive, source/build, and rights/privacy contracts | Passed; original PDF size/hash and eight-slide archive verified. |
| Full typecheck | Passed for workspace libraries, API, site, mockup sandbox, and scripts. |
| Full workspace package build | Passed. The site build emitted the existing large-chunk warning (788.68 kB) and a PyTorch warning because NumPy is not installed. No package was installed. |
| Browser theme suite | Passed: 2,328 sampled text-contrast pairs, 72 route/viewport overflow checks, 96 heading checks, 48 no-JavaScript theme checks, 16 mobile Aa/footer target checks, 33 checkbox/radio label checks, eight deep-link/disclosure checks, eight mobile menu keyboard cycles, two Labs skip-link activations, and theme persistence. Sample minimums were 6.95:1 for support copy, 9.19:1 for expanded Evidence links, and 10.26:1 in low-glare mode. |
| Branding suite | 124 assertions across 20 states; no overflow. The A mark measured 44 × 44 CSS px on desktop and mobile; the MSC decal measured 64 × 36 at 1280 px and 40 × 23 on mobile. |
| Release-routing suite | Passed route reload, cache manifest, build-info, manifest MIME, pinned model hashes, and missing-model checks. |
| PWA suite | Passed in Chrome 159 at 390 px and 1440 px with JavaScript enabled and disabled: 28 route/viewport checks across all seven routes, plus 844 × 390 landscape with no overflow. |
| Offline exercise package | 29 files; 1,612,058 bytes; SHA-256 `ab4b3e21a80d2f5fc72a3565c3bdbb5924fcb4f8b0e793da952116012db876b2`; ZIP integrity passed. |

The pre-merge PWA browser run at the final code/test checkpoint used the
correct managed artifact build:
`build-info.json` reported `e6f3321de1fe-clean`, commit
`e6f3321de1fe320facc5d6f9b1ad7d97d6555ce6`, and a clean tree. It confirmed a
fresh offline tab, 63 cached reader-shell assets, no automatic model-weight
caching, a stored-model offline local inference completion (29 output
characters, 16-token limit), and zero inference network requests while
offline. The existing Efficiency Lab regression reported F32 **0/15 exact**
and INT8-stored **0/15 exact**, with **15/15 raw-text agreement**; each
completed model had 3/15 EOS and 12/15 partial outputs. Headless medians were
19.10 ms and 26.90 ms, respectively. These are synthetic regression
observations, not AMC or held-out results; no exact answers means no
correct-answers-per-second result. User cancellation and hidden-page
interruption did not auto-resume; rollback restored the baseline and a
corrupted saved model was rejected.

The test driver now waits for an enabled comparison control, the running state,
and a fresh completed result before examining model output. It no longer treats
old output elements from a previous patch state as a new run. The existing
16-token cap and exact rollback-output assertions remain intact; no assertion
was removed or relaxed.

One PWA attempt immediately after the root workspace build failed because that
build used `/__mockup` for the Archon artifact and its application CSS URL was
therefore wrong when served at `/`. The configured Archon workflow rebuilt
with its declared `BASE_PATH="/"`; the same PWA suite then passed at the clean
build identity above. Subsequent runs also passed after the state-bound
comparison wait was added.

`git diff --check` reports intentional two-space Markdown hard breaks in the
imported proposal headings. No merge markers or unresolved paths remain. This
is a formatting warning, not a failed build or test.

## Post-merge verification

PR #10 (`https://github.com/brogrizzly/archon-llm/pull/10`) merged normally
with merge commit `759fd2e17fc6bf7c79d88c500908204ef8a7dae6`; the reviewed
branch tip was `305a5b97984fca6dda1a614d1f1ac4d28d4d10bf`, based on main
`6db5e748c2baed794b738dbeba1bcf9eba3350df`. The review branch and local safety
checkpoint remain available. Local `main`, `origin/main`, GitHub API `main`,
and `git ls-remote` all reported the merge SHA. The worktree was clean after
the fast-forward. No force push, direct main push, or deployment occurred.

On the merged main commit, `PORT=8081 BASE_PATH=/__mockup pnpm run build`
passed again: 21 Anchor-core tests, 130 inference-library tests, 18 site and
contract scripts, 201 Python tests, full typecheck, and workspace builds. The
build retains a 789.17 kB chunk-size warning and PyTorch warns that NumPy is
not installed; no dependency was installed. Separate checks also passed:
`test:theme-browser` (2,328 contrast pairs and its route, no-JavaScript,
keyboard, and target-size assertions), `test:header-branding` (124 assertions
across 20 states), `test:release-routing`, and
`test:research-review-archive`. An initial attempt to invoke a nonexistent
`test:research-review-build` script returned `NO_SCRIPT`; the package's actual
aggregate archive script then passed.

The configured Archon preview rebuilt with `BASE_PATH="/"`; its
`build-info.json` reported clean build identity
`759fd2e17fc6-clean`. The post-merge PWA run passed in Chrome 159: 28 route,
viewport, and JavaScript-mode checks across all seven routes, plus the
844 × 390 landscape check with no overflow. It completed the existing
16-token-cap browser-local demo. Offline verification found 63 reader-shell
assets, no automatically cached model weights, a successful fresh-tab inference
using explicitly saved weights, and zero inference network requests. The
synthetic Efficiency Lab run reported 0/15 exact answers for both bundles,
15/15 raw text agreement, 3/15 EOS and 12/15 partial outputs per bundle, and
median timings of 20.00 ms (F32) and 30.60 ms (INT8-stored). These are
headless software measurements, not AMC or held-out results. User cancellation
and hidden-page interruption did not auto-resume; rollback restored the
baseline and a corrupt saved model was rejected. Physical iPhone/Safari,
VoiceOver, battery, energy, and thermal behavior remain unmeasured.

GitHub reported main was not branch-protected, had no required review
approvals, and the PR head had zero status contexts/check runs. No separate
GitHub review approval was recorded; the local diff and test results were
reviewed before the user-authorized merge.

## Remaining issues and limits

- Physical iPhone/Safari, VoiceOver, battery energy, and thermal behavior were
  not measured.
- NumPy remains unavailable; no installation was attempted.
- Screenshot captures showed a browser 404 message without exposing the
  failed-request URL. The PWA route, bundle, and offline checks passed, but that
  screenshot-console 404 is not attributed here.
- Screenshots from the final preview: `/tmp/replit-screenshots/archon-site_FDM1.jpg`
  (home, 1280 × 900), `/tmp/replit-screenshots/archon-site_yoHW.jpg`
  (home, 390 × 844), and `/tmp/replit-screenshots/archon-site_math_aDRa.jpg`
  (Math, 1280 × 900). The captures show a remaining difference between the
  SPA and static Math header styling; this sprint does not claim all portal
  consistency work is finished.
- Existing task records were not modified. Relevant outstanding items remain:
  #72 and #76 are pending under the concurrency limit; #77 is parent-blocked
  by them; #78 and #79 are parent-blocked by #77; #74 and #75 remain pending
  under the concurrency limit.
- GitHub had two unrelated open PRs at audit time: #1, “Add eight short paired
  evaluations for the public pilot,” and #2, “Add offline Archon preview and
  harden pilot recovery.” Neither was changed.
- The published deployment was not queried or changed. No publication or
  production deploy was performed.

## Recommended next steps

1. Finish the separately tracked website prerequisite/readability work and
   physical-device accessibility validation; do not infer completion from this
   headless-browser pass.
2. Keep AMC-001 blocked until the exact owner authorization and aggregate
   worker-tree memory-containment gates are independently satisfied.
3. Keep AMC-002 and Stage 05 v0.2 as proposals until their own review and
   authorization criteria are met.
4. Preserve the local safety checkpoint and review branch as history after the
   normal GitHub review/merge; do not publish as part of this consolidation.
