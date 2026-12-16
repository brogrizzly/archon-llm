# 16 December 2026 — BPE drift reproduction and ablation canaries

This checkpoint records a bounded host reproduction and synthetic decision-engine
canaries. It does not authorize training, held-out access, deployment, or release
of a model. The requested starting revision `32a6939f550f` is an ancestor of the
workspace history, not the current checkout. The generated report records its
actual source commit and dirty state.

## Verified host comparison

The existing host verifier was changed so its normal comparison path does not
load or score the pilot corpus held-out split. It verified the existing 94,528
parameter, Seed 7331 public BPE model and ran the same 100 fixed prompts on host
PyTorch CPU.

- F32 bundle: 384,120 bytes,
  SHA-256 `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69`.
- INT8-stored bundle: 108,472 bytes,
  SHA-256 `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd`.
- 77/100 complete token sequences matched; 23 changed. This exactly reproduces
  the immutable expanded 100-prompt report (77/100). The separate historical
  December 4 comparison remains 19/20 and was not rerun as a second study.
- An exact, independent comparison with fixed fixture answers scored 0/100 for
  F32, 0/100 for INT8-stored, and 0/100 for the block-only INT8 intervention.
  The prompts are diagnostic synthetic validation, not untouched final-test
  data. This negative correctness result is separate from output agreement.
- All 23 changed completions were answer-text/token changes; none were
  classified as formatting-only. No safety prompts were present, so safety
  changes are not assessed. No learned or validator abstention was observed.
- First generated-token divergence used zero-based indices with prompt tokens
  excluded and logits evaluated on the common teacher-forced prefix. Fifteen of
  23 divergences occurred at generated token index 0. Across those first
  divergences, F32 top-1/top-2 margins ranged 0.00221–0.08895, INT8-stored
  margins 0.00258–0.08432, and maximum absolute logit differences
  0.14142–0.14917.
- The extra block-only representation serialized in memory to 168,552 bytes
  (SHA-256 `69c5759e625dd6039b250006898e3853b6742642fa1b17358165d7d088fb49b3`).
  It kept the embedding F32 and quantized other matrices, but did not write a
  separate file. The LM head is tied to the embedding; independent interventions
  are not possible without changing the model.
- Current “row-wise” scales are already one scale per output channel. A second
  per-channel trial would be the same method, not an independent intervention.

The complete prompts, raw completions, token sequences, first-divergence metrics,
scoring labels, provenance and limits are in
[`artifacts/2026-12-16-int8-drift-audit.json`](artifacts/2026-12-16-int8-drift-audit.json).
The website serves the same bytes at
`artifacts/archon-site/public/evidence/data/2026-12-16-int8-drift-audit.json`.

## Synthetic ABL-0001 canaries

The existing zero-dependency ablation engine was reused; no new engine was added.
Three named synthetic gate cases returned UNLOCK, ITERATE and STOP. A conflicting
STOP/UNLOCK case returned STOP and identified `STOP-KNOWN-VIOLATION`. None
authorized execution. Malformed-schema, forged-config-hash authorization,
missing-metric, missing-budget and corrupted-ledger checks also ran.

These are decision-mechanics fixtures, not model evaluation or scientific
validation. ABL-0001 remains a draft, H001–H005 remain untested, human identity
is not authenticated by the existing engine, and its local hash chain is not
tamper-proof. No training or held-out access occurred; the 55-checkpoint /
26,400-step queue remains locked.

The report is
[`artifacts/2026-12-16-abl-0001-canary.json`](artifacts/2026-12-16-abl-0001-canary.json).

## Preserved evidence and remaining work

The frozen 11-seed validation JSON remains SHA-256
`0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4`.
The Seed 55 reproduction comparison remains
`42ad6a4ac002156826f336336bbd1b44d17f7d9bf356c8806f3232b493cc51e4`.
The historical 100-prompt host report remains
`c593769d0ff984507b043908d1b0c4f58eac3c18ce89e99e9ce271a8e15d21d4`.
No historical file was rewritten.

The Labs benchmark now records file-selected versus IndexedDB source, bundle
verification/load profiles, first inference after model load, one excluded
warmup per variant, per-run generation-stage profiles, and warm-sample median
and nearest-rank p95 in local JSON exports. Automated headless Chromium exercised
this against the local model pair with three validation fixtures at 390 × 844;
the test checked stage rows, source and metadata but did not preserve numeric
samples as a research artifact. This is not a verified desktop-browser run.
INT8 decode is not separately timed from prefill/decode, the ragged reducer is
not called, and whole-page JS heap is not total process or GPU memory.

This pass did not run physical iPhone tests, model training, or WebGPU inference.
The host timings 21.18 ms, 20.44 ms, and 19.45 ms remain
historical host measurements, not browser or device results. No energy or
physical-memory values are inferred.

## Commands and status

- `./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles --json-out docs/research/artifacts/2026-12-16-int8-drift-audit.json`
  — completed; held-out test use is explicitly `false`.
- `./.pythonlibs/bin/python -m evals.ablation.canaries`
  — completed; report hash is recorded in the external artifact manifest.
- `./.pythonlibs/bin/python -m unittest archon.tests.test_ablation_canaries archon.tests.test_ablation_engine -v`
  — 30 tests passed.
- `pnpm --filter @workspace/archon-site run test` — all ten configured website
  test scripts passed, including 17 benchmark-export checks.
- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` —
  passed. Vite reported the existing 628 kB main-chunk warning; the build also
  printed a non-fatal PyTorch warning because NumPy is absent.
- `pnpm --filter @workspace/archon-site run test:release-routing` — passed
  routes, build identity, external artifact manifest, model hashes and MIME
  checks.
- `pnpm --filter @workspace/archon-site run test:pwa` — passed all four routes
  at 390 px and 1,440 px with JavaScript enabled and disabled, user-triggered
  local generation, and the new three-pair stage-profile/export assertions.
  The full suite then failed at the existing offline rollback assertion:
  `offline rollback restores the immutable baseline runtime cap`. This check
  remains unresolved.
- `pnpm run build` — tests and workspace typechecks passed, but this direct
  shell invocation stopped while building the unrelated mockup-sandbox because
  `PORT` was not set. The site was separately built with its declared
  `PORT=22435 BASE_PATH=/` configuration.

No training, held-out access, physical-device measurement, deployment, or GitHub
push was performed. The current workspace changes remain local.
