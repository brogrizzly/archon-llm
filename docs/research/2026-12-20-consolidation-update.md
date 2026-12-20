# 20 December 2026 — Consolidation and Evidence Update

**Status:** Safe fail-closed research and presentation changes verified for review. The AMC-001-OF-001 candidate remains proposed and unapproved. No candidate training, candidate generation, scoring, held-out access, queue activation, merge, or deployment occurred.

## Identity and scope

- **Branch:** `review/dec19-research-testing-work`
- **Existing local code commits:** `5933c21c211f830691a00b54e8da832036c108f1` (source-manifest verification) and `e826d6991d7a95691d6ef53736f43fb149e5bfb9`, `b825be0fc6995dd1545b89c39a1d69e38b3bba9f` (website consolidation)
- **Tested site build:** `b825be0fc699-clean`, built `2026-12-20T16:13:58.301Z`
- **Build-info SHA-256:** `a64628a5bfb3b2ac497d6257a89b7d7f1f49140ccd06c971959167db39ec7685`
- **Built artifact-manifest SHA-256:** `cb83216db5d3ac8f8fa06639d231df425f26fdd776b9d560a6b182e01bf7e639`; it omits its own hash.
- **Evidence route:** `/evidence/#december-20-runtime-overhead` in the workspace preview. This is not a production deployment.
- **External evidence manifest:** `docs/research/artifacts/2026-12-20-runtime-overhead/sha256-manifest-v2.json`; it hashes this report and the referenced source, output, and historical artifacts, and omits its own hash.

The prior report `docs/research/2026-12-20-archon-micro-runtime-overhead-checkpoint.md` and its v1 manifest remain unchanged. This update records the later source-manifest reconciliation, site evidence corrections, and verification results; it does not replace earlier measurements.

## Regressions and provenance

### AMC source manifest

The immutable Dec 19 AMC manifest remains byte-for-byte unchanged at SHA-256 `1232684387ee3d7cac1cbd8c5938ebfc3a0077403a137a3d5ad155f58bd32e2f`. It records `archon/micro_correctness.py` as 9,169 bytes with SHA-256 `ba4bf5748271db162a1a3b849389455cd8cc73aac5ee4c928a469b22e905c51f`. Git history confirms that historical source at commit `85d0994022ed2c912693fef2349cf5b452e8b8f6`.

The current 9,311-byte source is SHA-256 `efd056609fffc84609b94bb5cdd33792bfaa8962ed261ca0ef1f2cb98ee892e9`. It contains the Dec 20 `build_overfit_split` refactor so the frozen overfit path can load its 16 rows without materializing development splits. Rather than regenerate the old manifest, the branch has a versioned current-source manifest at `docs/research/artifacts/2026-12-20-amc-001/current-source-manifest.v1.json`, SHA-256 `6316b8a35576009e162b5637e0751b5b0427b68aeb44f7459a9d023d29002bc4`. It links the original manifest hash, historical source hash, and current source revision `dc03cfdd0361c6cddee38fa99e1168bf637fa4de`. The Evidence route exposes a byte-identical public copy and the route test checks its JSON response. No historical source or artifact was regenerated.

### December 16 snapshot manifest

The frozen public manifest `artifacts/archon-site/public/evidence/data/2026-12-16-show-your-work-manifest.json` remains unchanged at SHA-256 `a7a05c01d96c4e80553092432e56aeff0f5c50024caa35f079b0d5657d3195f7`. It records a README snapshot of 35,495 bytes, SHA-256 `28b45d9976ecb41e2e706a7149d363e3c738cf8d9751c224ce64c27399ebe0d9`. The current README is 38,253 bytes with SHA-256 `af7f55b567960b8b5e1d6d1c1fe803eb004ac46eed19eb243084a0fbe403c470`. At the manifest's declared source checkpoint `ffedccf091ec92e7a18ca2a38eed36d740ee4201`, README is 35,133 bytes with SHA-256 `ba3ef66b817798ceb2ed21e49a73619c757d40e40a44d480ddb2cdcf81c8401c`; the manifest's pinned README hash instead matches its content at later commit `e41c109b193c0729445bd8a75ce69acb777ca540`. This is an existing source-snapshot provenance inconsistency, not a change made here.

The release test previously compared every historical source/document hash to the current working tree, so later legitimate edits caused a false failure at `README.md`. It now validates the manifest's historical byte/hash fields and verifies current bytes for the dated immutable public evidence payloads. It does not claim that mutable source or documentation files still equal the December 16 snapshots. The historical manifest is preserved for review; its source-revision ambiguity remains unresolved.

## Homepage evidence order

The no-JavaScript landing page already presents the intended sequence: “Why Be Excited About Archon?” → the five-step Discover/Understand/One Triangle/Inspect/Experiment journey → “Two tests, two different jobs” → the full historical evidence section. The five-step navigation links to its `#learn-inspect` stage; it is not intended to jump directly to the later evidence section. The release test had incorrectly required a direct `#static-evidence` link in that navigation. The test now checks the actual accessible order, five steps, the Inspect destination, and that the complete evidence section follows. The page content order was not moved merely to satisfy the old assertion.

## Test activity: mechanics versus candidate execution

The focused synthetic command completed **37 tests, 37 passed** in 6.829 seconds:

```text
PYTHONDONTWRITEBYTECODE=1 ./.pythonlibs/bin/python -m unittest \
  archon.tests.test_micro_training_runner \
  archon.tests.test_micro_overfit_review \
  archon.tests.test_resource_accounting \
  archon.tests.test_supervisor_portability_and_math -v
```

The full root command completed successfully at source HEAD `5933c21c211f830691a00b54e8da832036c108f1` while the website working tree was dirty:

```text
PORT=8081 BASE_PATH=/__mockup pnpm run build
```

It ran 201 Python unit tests (201 passed, 0 failed; 17.750 seconds), the TypeScript suites (21 Anchor tests and 130 inference-library tests passed), candidate configuration validation, full typecheck, and workspace builds. The focused Python modules are included in the 201-test root suite; do not add those counts as unique coverage. After the site-only final copy/test edits, all website scripts and the site typecheck were rerun against the final source.

The test activity is not an AMC run:

- The focused suite and root suite each ran the existing synthetic causal-forward unit test. Each invocation initializes a fresh seed-44 BPE test model and makes two forward calls to compare prefix logits: four test-only forward calls across the two commands. This is not an evaluation of the frozen UTF-8 16-example set.
- The full root suite's existing generic synthetic-pilot regression made two independent CPU runs capped at two optimizer steps each (four generic fixture optimizer updates), one resume call after the target step was already reached (zero additional updates), and two inference calls capped at three generated tokens. Actual generated token counts were not captured. This is existing generic BPE test-fixture behavior, not AMC-001.
- The overfit scorer contract test uses a fake generator. The live candidate-entrypoint denial test refuses before candidate setup. There were **zero AMC-001 candidate optimizer updates, candidate generation calls, candidate scores, or candidate checkpoints**.
- No held-out records were accessed. Replication seeds 77/88/99, the 55-checkpoint queue, the final holdout, and the 2,013,399,040-parameter candidate remain locked or untrained as before.

## Focused CPU measurements retained

The earlier 9/16 supervisor result remains historical: seven children failed before fixture start under a per-process 512 MiB virtual-address limit. That is a worker startup failure, not OOM evidence or proof of memory enforcement. The separate supplied local reference report records 16/16 synthetic checks using `python -m unittest discover -s tests -v`; it reports zero optimizer updates and inference calls, and does not establish aggregate containment.

The new five-process-per-backend measurements remain limited to a fixed `[2,3] × [3,2] → [2,2]` CPU matrix fixture, expected `[[58,64],[139,154]]`. Median / nearest-rank p95 timings are milliseconds; RSS is observed per-process bytes:

| Backend | Process wall, ms | Framework import, ms | Matrix fixture, ms | Median observed peak RSS, bytes |
| --- | ---: | ---: | ---: | ---: |
| Python 3.13.11 standard library | 253.144 / 269.903 | 0 / 0 | 0.014 / 0.016 | 17,321,984 |
| PyTorch 2.15.0+cpu | 3,777.458 / 3,994.146 | 3,235.208 / 3,500.067 | 0.810 / 1.589 | 228,761,600 |
| NumPy | Unavailable; not installed | N/A | N/A | N/A |

NumPy was not installed. The standard-library child also reported 171.140 ms parent startup, 161.432 ms child entry, 13,459,456-byte baseline RSS, and 13,725,696-byte observed peak after touching a synthetic 262,144-byte allocation. It ran without a memory cap. The cgroup probe was read-only and did not find a delegated 2 GiB aggregate worker-tree limit. RSS is observation, not enforcement. The measurements do not establish full-model performance, aggregate containment, energy, thermal behavior, or physical-iPhone results.

## Verification results

After the final evidence copy changes:

```text
pnpm --filter @workspace/archon-site run test
pnpm --filter @workspace/archon-site run typecheck
PORT=8081 BASE_PATH=/ pnpm --filter @workspace/archon-site run build
pnpm --filter @workspace/archon-site run test:release-routing
pnpm --filter @workspace/archon-site run package:offline
```

- All **15 website test scripts passed**, including 34 Archon Micro proposal assertions, 71 theme/accessibility assertions, and the runtime-overhead source/data parity checks.
- Site TypeScript typecheck passed.
- Release routing passed for homepage, Math, Research, Evidence, Labs, legal route, manifest MIME, exact public-model bytes/hashes, and the current-source manifest response.
- Root-hosted site build passed and generated 1,279 public search records; offline packaging passed with 29 files, 6,869,748 bytes, SHA-256 `28ff93b16998181ba3351255e52ec5e68302f3e0a67637b62fb887057e66b752`. Physical iPhone installation remains untested.
- The final clean workspace preview build is `b825be0fc699-clean`; the full root build above was run earlier at `5933c21c211f-dirty`. The Evidence route was visually checked at 390×844 and 1440×1000 after the final clean build. Its data table remains horizontally scrollable in a labeled, keyboard-focusable region; the static route contains the same evidence without JavaScript.
- Vite emitted non-blocking warnings for the classic `site-shell.js` tag, runtime `site-theme.css` resolution, and a minified main chunk larger than 500 kB. The build completed successfully.

At the time of this report, the workspace `test` and `build` workflow status cards still showed `FAILED` without new logs, while the corresponding direct root command above passed. This report distinguishes those stale workflow states from the completed shell run.

## Preserved boundaries and remaining blockers

- `AMC-001-OF-001` remains proposed/unapproved: seed 44, direct UTF-8, 90,560 parameters, frozen 16 examples, 500 proposed cumulative steps, 600 proposed seconds, 2 GiB proposed aggregate memory, one CPU training thread.
- The local SQLite accounting prototype is synthetic-only and is not connected to trusted execution.
- No independently authenticated owner approval is available, and no independently verified OS-level aggregate worker-tree cap is active. Both remain execution blockers.
- Energy in joules, physical battery, thermal, and physical iPhone measurements are unknown/null.
- Existing historical artifacts remain unchanged; the Dec 16 source-manifest revision ambiguity above is still open.

No training, candidate inference evaluation, held-out access, replication, queue unlocking, merge, or deployment is authorized by this evidence record. GitHub synchronization is handled separately after a live remote-head check; the `main` branch is not a target.
