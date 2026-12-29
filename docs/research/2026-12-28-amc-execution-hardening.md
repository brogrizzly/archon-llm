# AMC Execution Hardening — 28 December 2026

**Scope:** local synthetic review on `review/2026-12-28-amc-execution-hardening`, based on synchronized `ca302197606d422f65ce493f82c2e92b3a1fe966`.
**Code checkpoint:** `71275b7c41d5dab28ec7e6b06c368cc3120bd664`, following `6e09528dff13020b9c7973771b0beeb7e45300dc` and `28f12ffbb4e0420e9bcc20ff72fa1a32eb3394e5`; `28f12ff` is a direct child of the requested base.
**Disposition:** isolated synthetic contracts added; AMC execution remains blocked. The review branch is intended for PR review only. No main merge, deployment, AMC training, AMC inference, or AMC final-holdout access is represented by this report.

## Purpose and hypothesis

The December 27 consolidation report, AMC-002 proposal, AMC-001 hardening
checklist, and Stage 05 v0.2 proposal were read before implementation. This
checkpoint prioritizes authorization and resource-containment blockers, then
adds a small independent synthetic reference for cumulative uncertainty,
canonical hashes, chained evidence, and deterministic snapshot restoration.
It does not implement a new model or integrate Stage 05 into the public Lab.

**Falsifiable synthetic hypothesis:** independently recomputing the fixed
integer-tick gate and event digests gives the same outputs on repeat runs;
over-budget or tampered records fail closed; restoring a prior toy snapshot
reconstructs state from the pinned base and immutable patch artifacts without
changing the base or subtracting deltas.

## Authorization and containment

The runner now rejects local JSON approval fields even when a synthetic record
sets `human_approved`, supplies a plausible reference and timestamp, computes
its own registration digest, and claims all host checks are ready. No trusted
external owner identity verifier is configured. This is an intentional blocker,
not a missing value that local registration edits can fill.

Before any separate AMC execution request, the owner must approve one exact
registration and fixture through an independently authenticated owner-controlled
channel. The approval receipt must bind the registration SHA-256, fixture
SHA-256, candidate ID, development seed 44, direct UTF-8 codec, answer-only
objective, fresh initialization, all step/time/memory/thread ceilings, and a
single-use run identifier. A verifier must validate the channel identity and
the complete binding against a trust anchor provisioned outside this checkout,
reject replay or altered caps, and record consumption before execution. A local
boolean, editable JSON receipt, synthetic test token, or ordinary file hash is
not owner authentication. This channel and verifier are **not implemented**;
the next human decision is to provide/approve an independently authenticated
authorization procedure for a future exact registration. This checkpoint does
not authorize training.

The cgroup check remains read-only. A visible parent `memory.max`, writable
probe, RLIMIT, or sampled RSS cannot establish an aggregate cap for the worker
tree. No delegated per-run cgroup with kernel-enforced 2 GiB containment was
available to this code path; the runner continues to report `ready: false`.
No process was placed in a cgroup and no training worker was launched.
The SQLite budget module remains a local accounting prototype, not a trusted
execution service. Its existing tests were rerun as synthetic mechanics only.
The read-only host probe observed cgroup v2 at
`/user.slice/shell.slice/shellexec-49603d71-22d4-4de3-8f89-ce5dd390ad0c.scope`;
the current group was readable but not writable, its `memory.max` was not
available (`null`), and observed `memory.current` was 150,601,728 bytes. No
dedicated worker-tree cgroup was verified, so this observed value is not a cap.

## Stage 05 synthetic reference

The new isolated module is `archon/stage05_uncertainty_reference.py`; tests are
in `archon/tests/test_stage05_uncertainty_reference.py`. It does not import the
model, inference worker, training runner, Anchor, or private G4LO code.

For each toy patch, the contract checks:

```text
delta = w_after - w_before
u_delta = u_before + u_after
U(candidate) = sum(u_delta for every active and proposed patch)
abs(delta) > u_delta
U(candidate) <= B
```

All quantities use exact integer ticks of `10^-6` dimensionless units. The
fixture's synthetic baseline is 420000 ticks, its cumulative ceiling is 5000
ticks, and arithmetic is recomputed from the full candidate set. Signed deltas
do not cancel absolute uncertainty. A candidate is never activated by this
reference function; a rejected gate result does not mutate the active tuple.

Worked synthetic example: patch 001 has `+15748` ticks with uncertainty `1700`;
patch 002 has `-10000` ticks with uncertainty `3800`. Each patch individually
clears its magnitude check, but candidate uncertainty is `1700 + 3800 = 5500`,
which exceeds `B = 5000`. The expected disposition is
`CUMULATIVE_UNCERTAINTY_EXCEEDED`; patch 001 remains the active state.
Exactly 5000 passes the uncertainty ceiling only, while 5001 fails. This is
arithmetic test evidence, not a model result or a bound measured from model
weights.

The reference uses a restricted canonical JSON subset: UTF-8 input, ASCII
strings, unique object keys, safe integer numbers, no floats, no negative-zero
lexemes, and domain-separated SHA-256 digests. Event receipts form a deterministic
hash-linked sequence. A caller can compare the final head to an externally
retained expected head; the local chain is not signed, durable, tamper-proof, or
an identity mechanism. Evidence records omit prompts/raw outputs and explicitly
record zero optimizer steps, zero inference calls, no holdout access, and null
energy. Physical-device validation remains false.

Rollback reconstructs the selected state from the immutable base and the
verified, digest-pinned patch artifacts. A bad base, snapshot, or missing
artifact raises quarantine instead of returning a successful restore. This is a
synthetic scalar fixture, not Stage 05's existing two-weight F32 implementation
and not a real neural-weight rollback.

## Pending-task review

- Task #72, “Keep the website checks aligned with the approved page order,”
  remains pending and blocked by the concurrency limit. It is separate from
  this model-safeguard work; no site assertion or website behavior changed.
- Task #76, “Keep the PWA check aligned with the new homepage,” remains pending
  in the task list, but its stale-selector wait was already repaired in the
  December 27 consolidation and the PWA suite passed there. No new PWA run or
  task-state change is claimed here.

## Verification record

Focused final-code verification:

| Command | Observed result |
| --- | --- |
| `PYTHONDONTWRITEBYTECODE=1 ./.pythonlibs/bin/python -m unittest archon.tests.test_stage05_uncertainty_reference archon.tests.test_resource_accounting archon.tests.test_micro_overfit_review archon.tests.test_micro_training_runner.MicroTrainingRunnerTests.test_local_json_approval_never_authenticates_owner_identity -v` | **36 passed**, 0 failed: 13 Stage 05 reference, 13 SQLite accounting, 9 preregistration/authorization, 1 runner authorization test. |
| `pnpm --filter @workspace/archon-inference exec tsx --test test/backprop-patch-research.test.ts` | **10 passed**, synthetic toy rollback regression. |
| `pnpm run typecheck` | Passed before the final Python-only hardening diff; the final diff changes no TypeScript. The managed build log also records all configured TypeScript typechecks passing. |
| `python3 -m py_compile archon/stage05_uncertainty_reference.py archon/micro_training_runner.py archon/tests/test_stage05_uncertainty_reference.py archon/tests/test_micro_training_runner.py archon/tests/test_micro_overfit_review.py` | Passed. |
| `git diff --check` | Passed. |

The configured `test` workflow (`pnpm run test`) and `build` workflow
(`PORT=8081 BASE_PATH=/__mockup pnpm run build`) also ran at 15:01 UTC. Their
logs report 201 Python tests passing, 21 Anchor Core tests, 130 inference-
library tests, site contract scripts, typechecks, and the workspace package builds.
Those logs contain the pre-hardening test name
`test_synthetic_replication_approval_requires_a_separate_review_record` and do
not show the new Stage 05 tests, so they are baseline evidence, not a full-suite
validation of code checkpoint `71275b7`. The full Python suite includes
pre-existing synthetic pilot train/resume and public-pilot inference tests.
Those generic pilot tests use their own generated synthetic `test` partition
and therefore did access that partition; it is separate from the AMC final
holdout. The AMC fixture builder contains only overfit/train/dev splits.
Neither workflow created an AMC candidate or ran AMC optimizer steps. The
focused final-code tests avoid both inference and development/final AMC test
splits.

A separate `artifacts/archon-site: web` build failed during the same time window
with `ENOENT` for
`artifacts/archon-site/dist/public/evidence/reviews/2026-12/slide-07.webp`.
The root build later generated the archived slides, including slide 07, but the
cause of the overlapping build failure was not confirmed. No site source was
changed for this checkpoint. The dedicated PWA/browser suite was not rerun.

No AMC training seed was activated; AMC optimizer steps and AMC inference calls
were **0**; the AMC final holdout was not accessed. Generic synthetic pilot
regression tests in the managed workflow did perform their existing small
train/resume and model-inference checks, including the pilot's own synthetic
test partition. No 26,400-step continuation or parameter scaling was run.
PyTorch emitted its installed warning that NumPy is not installed; these
synthetic contract tests did not require NumPy or install dependencies.

SHA-256 values observed for protected artifacts:

| Artifact | SHA-256 |
| --- | --- |
| Public F32 bundle | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Public INT8-stored bundle | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Public model manifest | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Frozen 16-row AMC overfit fixture | `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c` |
| Original AMC source manifest | `1232684387ee3d7cac1cbd8c5938ebfc3a0077403a137a3d5ad155f58bd32e2f` |
| Proposed seed-44 registration | `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa` |
| Tokenizer implementation | `87d1e3e4831a4048384cda2a6f50e6c8db1a86f9f80acf17d311bcf909d53485` |
| Both checked-in public pilot tokenizer JSON files | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |

No protected artifact path changed. The initial manifest hash command used a
stale path; the corrected path above was hashed successfully. No build identity
is claimed for the website because website source was not changed and the
separate preview build failed.
The sibling
`docs/research/artifacts/2026-12-28-amc-execution-hardening/sha256-manifest.json`
pins the changed source/test/report bytes and the code checkpoint.

## Status and next gate

**Implemented in this checkpoint:** fail-closed rejection of locally asserted
owner approval; synthetic integer-tick uncertainty, restricted canonical
hashing, deterministic event digest verification, privacy-limited synthetic
evidence records, and base-derived toy snapshot restoration tests.

**Still proposed/incomplete:** full Stage 05 v0.2 transition engine, independent
two-implementation hash conformance, external owner identity verification,
delegated aggregate worker-tree containment, trusted durable accounting
integration, and any real AMC execution. AMC-002 and Stage 05 remain proposed.

No deployment is allowed or requested. A review branch/PR contains code-only
safeguards and synthetic evidence; it does not constitute training
authorization. The next execution blockers are (1) an owner-selected,
independently authenticated authorization mechanism bound to the exact frozen
registration and all caps and (2) a delegated kernel-enforced aggregate worker-
tree memory boundary. Neither can be supplied by editing this repository.
