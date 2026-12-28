# 28 December 2026 — Final Release Stabilization Record

**Status:** Pushed for review in [draft PR #13](https://github.com/brogrizzly/archon-llm/pull/13). No merge performed.
**Repository:** `brogrizzly/archon-llm`
**Review branch:** `review/2026-12-28-final-release-stabilization`
**GitHub main at inspection:** `ca302197606d422f65ce493f82c2e92b3a1fe966`
**PR #12 at inspection:** open/draft, head `97899b1aa639ee6738c2ac76e8aaf68f6f4ee488`; unchanged by this review.
**PR #13 initial head:** `87db45f68799051202818819a96584fed03b3a5e`; subsequent report metadata synchronization is documentation-only.
**Workspace head before this record:** `c80b0fad9e7b89d208a4760399469483605901f8`.

## Decision

The site-only changes and focused website checks are ready for a separate code
review. This record does **not** authorize a merge or a new deployment. A
managed deployment was recorded during this work despite the current
no-deployment boundary; the live build is therefore documented as an
unauthorized safety-boundary deviation, not as approval. The deployment is
currently successful and serving the site. No further deployment action was
taken.

The managed root `test` and `build` workflows also ran. Their logs show existing
pilot inference, bundle-export, and synthetic training/resume tests. I did not
start those workflows manually. The event source is not recorded, so the exact
initiator is unknown. This was outside the authorized verification scope. It
prevents a blanket claim that no inference, export, or synthetic training
activity occurred in the workspace. The logs do not show an AMC-specific run,
seed activation, or final-holdout access.

## Work included for review

The source branch had 12 commits ahead of the inspected GitHub `main` before
this stabilization record was added. Its source diff changed 52 paths before
the report and manifest were added. This review adds documentation-only commits
for the report, machine-readable evidence manifest, and checksum lists. The
branch includes the earlier December 28 public documentation assimilation and
its screenshots, plus the stabilization changes:

- The React Learn navigation opens with keyboard focus on its first visible
  link, traps Tab navigation, restores focus on Escape or trigger-close, and
  avoids glossary deep-link autofocus stealing focus from navigation.
- The static navigation restores focus to its toggle when closed.
- The site pipeline serializes writes to shared build/archive output. The
  `portal` and `release` modes verify existing pinned public model assets
  read-only and do not invoke the model exporter. The existing `full` mode
  still includes the exporter.
- The managed preview uses `build:portal`; the production artifact build uses
  `build:portal:release`. This configuration does not itself publish.
- Synthetic build-plan and offline-shell checks cover the no-exporter portal
  plan, lock serialization, clean service-worker installation, cold browser
  relaunch, and network-disabled reader routes.
- Browser checks now exercise menu focus, keyboard wrapping, Escape, and focus
  restoration across the public routes.

No model architecture, weights, tokenizer, dataset, private G4LO
implementation, or inference behavior was intentionally changed. No new
dependency was added.

The full path list and textual diff were reviewed. The additions are limited to
the existing Archon public portal, its site-specific checks, the dated
December 28 research-copy source, and review screenshots. A credential-pattern
scan found no private-key or provider-token material. The public-facing G4LO
references do not add private implementation details. The protected-file and
image hashes are in
`docs/research/artifacts/2026-12-28-final-release-stabilization/evidence-manifest.json`.
`release-artifacts.sha256` records the report, manifest, and screenshot
checksum-file digests.

## Safety-boundary deviations reported by managed systems

### Root test and build workflows

The root workflow log shows `pnpm run test`; the build workflow shows
`pnpm run build`, which itself runs tests, typecheck, and workspace builds. The
root test completed successfully, including 201 Python tests, 130
inference-package tests, and 21 Anchor tests. It also included tests named
`test_smoke_checkpoint_matches_versioned_golden`,
`test_short_query_uses_bundled_public_weights`,
`test_actual_exported_bundles_round_trip_without_reading_heldout_data`,
`test_codec_comparison_runs_same_pilot_and_writes_metrics`, and
`test_training_checkpoint_resumes_and_repeats_from_seed`. These names indicate
the suite exercised pilot inference, bundle-export verification, and
synthetic training/resume behavior. The exact optimizer-step count of those
fixtures is not recorded here.

The root build entered `run-site-pipeline.mjs full`; that plan includes
`prepare-public-models.mjs`. The workflow log does not establish whether that
step rewrote any local bundle, but it was part of the executed full plan. The
post-workspace hashes below still match the frozen expected values. Hash
equality does not prove that no temporary generation occurred.

This evidence is recorded as managed-environment activity, not as permission
for model work. The focused site checks described later are separate and do
not substitute for, or sanitize, the root workflow activity.

### Published deployment

Read-only deployment metadata reports a public, successful Autoscale deployment
at `https://archon-llm.replit.app` in region `us-west4`. The deployment record
lists build `4ba84c1b-b3c2-4a3e-9090-804e999a3144`, source commit
`486d2d6008d10f8977f5591b7f70148a1b5af6f1`, and account `Brogrizzly`.
Deployment metadata identifies the account field but does not establish intent.
The workspace also contains deployment bookkeeping commit
`c80b0fad9e7b89d208a4760399469483605901f8`; it has the same source tree as its
parent `486d2d6008d10f8977f5591b7f70148a1b5af6f1`.

The live `build-info.json` reports identity
`486d2d6008d1-clean`, built `2026-12-28T16:36:27.031Z`. It differs from the
previously inspected 24 December production build `d2085208c30b-clean`.
All eight public routes and the service-worker, precache, and build-info
endpoints returned HTTP 200 in the read-only route check. No new deployment was
performed for this report.

The deployment build succeeded at `2026-12-28T16:37:37.807Z`. Its log shows the
artifact production build running `build:portal:release`, including the
read-only model-asset verifier; it does not show the root test workflow.
The deployment build also ran `pnpm install`; the log says the lockfile was
current and `Already up to date`, with no dependency changes.
Deployment startup logged six failed readiness probes from
`2026-12-28T16:37:20.951Z` through `16:37:21.113Z`:
`healthcheck / returned status 500` and
`healthcheck /api returned status 500`. Both artifact processes were still
starting. The site server reported listening at `16:37:21.168Z`, the API
server reported listening at `16:37:21.242Z`, and the deployment reported
success at `16:37:27Z`.

Read-only endpoint metrics for `16:30–16:45Z` report 265 requests and zero
5xx responses; `/` had one 4xx among four measured requests. The API
`/api/healthz` startup request returned 200. The startup probes failed
temporarily before listeners were ready; available evidence does not show a
continuing 5xx incident. Their exact cause beyond startup timing is not
confirmed.

## Workflow and deployment trigger findings

- `.replit` defines `runButton = "Project"`. The `Project` workflow runs the
  `test` and `build` workflows in parallel. The root build expands to root tests,
  typecheck, and all workspace builds. There is no `autoStart` setting in this
  configuration. Logs do not identify who or what initiated the root workflow
  run; the configured Project run button is the known launch path, not a
  verified event source.
- No `.github/workflows` files or push-trigger definitions were present at
  inspection. A branch push is not configured here to start the root Project
  workflow.
- The deployment API records a user-associated successful build. The Replit
  deployment documentation describes publishing as requiring a Publish action.
  The record does not establish the operator’s intent; this owner-designated
  deviation remains unauthorized for purposes of this task.
- Production's configured artifact build uses `build:portal:release`, but a
  publish still rebuilds and changes production. No publish, merge, or
  production configuration change is part of the remaining review steps.

For future website-only work, use the existing artifact's scoped commands:

```sh
pnpm --filter @workspace/archon-site run typecheck
pnpm --filter @workspace/archon-site run test
pnpm --filter @workspace/archon-site run test:site-build-pipeline
pnpm --filter @workspace/archon-site run test:theme-browser
ARCHON_PREVIEW_URL=http://127.0.0.1:22435 \
  pnpm --filter @workspace/archon-site run test:offline-shell
pnpm --filter @workspace/archon-site run build:portal
```

The root `Project` run button must not be used for this scope: it launches the
root test/build pair. Do not use `pnpm run build` or the website package's
`build` script for a website-only checkpoint; the latter selects `full` and
includes `prepare-public-models.mjs`. Use `build:portal` for the local preview
and `build:portal:release` only when a separately authorized release build is
needed. The release command is not a publish authorization. Avoid clicking
Publish; it is an external production change. These are scoped safeguards, not
a claim that Replit can prevent a user or platform from manually launching a
workflow or publishing.

## Focused website verification

All results below were run against the site-only preview. No root command was
started by the agent in this pass.

| Command | Result |
|---|---|
| `pnpm --filter @workspace/archon-site run typecheck` | Passed |
| `pnpm --filter @workspace/archon-site run test` | Passed, all 18 site-level scripts |
| `pnpm --filter @workspace/archon-site run test:site-build-pipeline` | Passed; portal/release plans omit the exporter and two concurrent synthetic lock probes serialized |
| `pnpm --filter @workspace/archon-site run test:theme-browser` | Passed; 2,328 sampled WCAG AA text pairs, all at least 4.5:1; 72 route/viewport overflow checks; 96 route/theme empty-heading checks; 48 no-JavaScript states; 16 Aa/footer targets; 33 checkbox/radio label targets; 8 deep-link/disclosure checks; 8 keyboard menu cycles; two Labs skip-link activations |
| `ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:offline-shell` | Passed; eight routes rendered from the service worker after a network-disabled browser relaunch; 24 cached shell assets; zero model requests or offline network failures; no weight database on a clean visit |
| `pnpm --filter @workspace/archon-site run test:release-routing` | Passed; release routes, reloads, MIME, build info, cache manifest, model asset hashes, and missing-model response |
| `pnpm --filter @workspace/archon-site run test:research-review-archive` | Passed; original PDF identity, transcript, and eight generated slide assets checked |
| `pnpm --filter @workspace/archon-site run test:dec28-public-research` | Passed; source-copy parity, pinned links, chronology, no-JavaScript copy, and synthetic Stage 05 boundaries |
| `pnpm --filter @workspace/archon-site run build:portal` | Passed; serialized site-only build, archive rendering, search index, service-worker manifest, and offline exercise packaging |

The site test suite's first run exposed a stale source-contract check that
expected `focus()` without its `{ preventScroll: true }` option. The assertion
was updated to check focus restoration with that option and passed on rerun.
The first browser-menu run also did not activate the native button because the
test driver omitted Enter's text payload; the driver was corrected and the full
browser suite passed. These were stale test-driver assumptions, not changes to
the acceptance behavior.

The contrast browser run sampled Day, Low-glare, and Red-relief, each in
standard and high-contrast modes. Minimum sampled text contrast was 6.95:1.
Expanded Evidence-link minima were 9.19:1 in Day and 10.26:1 in Low-glare,
including stored-theme reload checks. The browser matrix covered
320×800, 375×812, 390×844, 430×932, 640×900, 768×900, 1280×900,
1280×937, and 844×390 CSS px. No browser errors, failed requests, or model
requests were recorded by that layout suite.

The stabilization screenshots cover Home, Learn, Evidence, Labs, Math, Support,
and Legal at 390×844, 844×390, and 1280×937 CSS px. Their paths are under
`docs/research/artifacts/2026-12-28-final-release-stabilization/screenshots/`;
`screenshots.sha256` records their hashes. These are headless browser captures,
not physical iPhone, Safari, or VoiceOver testing.

The offline-shell check tested app-shell relaunch only. It did not download,
persist, load, or use model weights. No inference, training, or held-out test
was intentionally run by the focused site checks. Physical energy, battery,
thermal, Safari, and VoiceOver measurements remain **UNKNOWN**.

The managed build also reports non-blocking Vite warnings: classic
`site-shell.js` and `site-search.js` are not bundled as modules; generated
theme/portal/search CSS remains a runtime-resolved link; and the main minified
JavaScript chunk is over 500 kB. The build succeeded; these warnings were not
changed in this stabilization pass.

## Protected artifact verification

The protected-file comparison found 110 tracked evidence, manifest, and PDF
paths with identical Git blobs at the inspected `origin/main` and the
pre-report workspace head. No protected tracked path was changed or missing.
All tracked files under `archon/` and `evals/` also have no diff against
`origin/main`.

The following current workspace files match the pinned SHA-256 values:

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Public F32 weights | 384,120 | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Public INT8-stored weights | 108,472 | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Public model manifest | 1,186 | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Extended CPU-pilot tokenizer | 2,878 | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |
| Pilot smoke-test tokenizer | 2,878 | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |
| Public source checkpoint hash pinned by model manifest | — | `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593` |
| December 24 research-review PDF | 9,548,368 | `a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988` |

The manifest also records the hashes of the two model test-journal PDFs, the
complete set of 110 protected tracked evidence paths, and all 21 stabilization
screenshots. It excludes itself and the report checksum sidecar.
`screenshots.sha256` is verified from its parent directory with:

```sh
cd docs/research/artifacts/2026-12-28-final-release-stabilization/screenshots
sha256sum -c ../screenshots.sha256
```

## Outstanding limitations and next steps

- The managed root workflows ran outside the authorized scope. Their exact
  trigger is not in the logs, and their test names indicate pilot inference,
  bundle-export verification, and synthetic training/resume activity.
- A successful deployment is already live at build
  `486d2d6008d10f8977f5591b7f70148a1b5af6f1`. This is recorded as an
  unauthorized safety-boundary deviation, not as release approval. Do not
  publish, redeploy, or roll back as part of this review.
- The startup health probes returned six transient 500s before listeners were
  ready. The deployment succeeded, later endpoint metrics reported zero 5xx,
  and public routes returned 200. The startup probe timing issue is observed;
  no infrastructure change is proposed in this website review.
- `git diff --check origin/main...HEAD` reports trailing whitespace on four
  metadata lines in the pre-existing December 28 documentation-assimilation
  report. Those spaces are its Markdown hard-break formatting; its
  `documentation.sha256` sidecar verifies. That historical report and its
  checksum were left unchanged.
- No full model-weight persistence test or model inference was run by the
  focused website verification. Physical iPhone/Safari/VoiceOver, battery,
  energy, and thermal observations remain unknown.
- Review [draft PR #13](https://github.com/brogrizzly/archon-llm/pull/13); keep
  PR #12 and GitHub `main` unchanged. Merge and future publication require
  separate approval.
