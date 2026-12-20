# 20 December 2026 — Archon Micro Runtime v0.1: Framework-Overhead Checkpoint

**Status:** Synthetic mechanics and framework-overhead evidence only. AMC-001-OF-001 remains proposed and unapproved. No AMC candidate model was initialized, trained, or evaluated.

## Identity and scope

- **Source implementation commit:** `1d24b53aefcad548202aba537c46693de93f85db`
- **Source branch:** `review/dec19-research-testing-work`
- **Pre-change checkpoint:** `10435c45393da0293842d30afeb38e4dcb0398d7`
- **Tested website build:** `1d24b53aefca-clean`, built `2026-12-20T15:51:41.251Z`
- **Build-info SHA-256:** `ad296c78246a79d0f1c59fc34e2ac79c0963dcedc44333a452125a9ff39471d0`
- **Evidence index:** `/evidence/#december-20-runtime-overhead` in the workspace preview; not deployed.
- **Evidence manifest:** `docs/research/artifacts/2026-12-20-runtime-overhead/sha256-manifest.json`. It hashes the report, implementation, static page, build identity, and result artifacts; the manifest omits its own hash.

This checkpoint addresses the Dec 20 supervisor-reference portability failure without importing the reference fixture registration, changing the canonical AMC-001 registration, or weakening the 500-step, 600-second, 2-GiB, one-thread proposal. It adds a standard-library startup fixture, synthetic-only transactional-accounting mechanics, a fixed-tensor arithmetic comparison, fresh-process timing records, and an accessible Evidence summary. It does not replace PyTorch, change Archon’s architecture or model path, or connect the accounting prototype to real execution.

## Existing registration and historical evidence

The exact candidate remains **AMC-001-OF-001**, proposed and unapproved:

- Seed 44, development cohort, existing direct UTF-8 codec, 90,560 parameters.
- Frozen overfit fixture: 16 examples; SHA-256 `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`.
- Registration SHA-256: `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`.
- Proposed limits: 500 cumulative optimizer steps, 600 cumulative seconds, 2,147,483,648 bytes aggregate memory, one CPU training thread.
- Replication seeds 77/88/99 remain reserved. The 55-checkpoint queue and final holdout remain locked. The counted 2,013,399,040-parameter candidate remains untrained.

The two protected artifact hashes were rechecked and matched. The frozen 11-seed public JSON still hashes to `0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4`. No historical record or manifest was rewritten.

The earlier isolated reference suite’s **9 passed / 7 failed** remains historical evidence in `docs/research/2026-12-20-resource-supervisor-integration-review.md`. Its seven child-process cases failed before the workload started because the Python launcher could not reserve page-summary memory under a per-process 512-MiB `RLIMIT_AS`. This is a startup failure, not an observed OOM and not evidence that a memory limit was reached. That report remains unchanged.

## Problem, hypothesis, and method

**Problem.** A process-start failure had been mixed with resource-supervisor test outcomes. Sampled RSS and a per-process virtual-address limit cannot establish aggregate worker-tree memory containment.

**Hypothesis.** A pinned, standard-library child can start without an artificial address-space cap and separately report parent startup time, child interpreter entry, baseline RSS, and observed peak RSS. Its exit classification can distinguish spawn failure, unconfirmed startup, timeout, invalid output, and an unexplained worker exit without asserting OOM.

**Method.** `archon/synthetic_supervisor_fixture.py` touches a fixed 262,144-byte synthetic allocation and records `/proc/self/status` observations. `archon/synthetic_supervisor_probe.py` runs only that child, uses a startup marker, and classifies process outcomes. It applies no memory limit and invokes neither model nor optimizer code.

**Observed fixture run.** The child exited successfully. Parent-observed startup was 171.140 ms; child interpreter entry was 161.432 ms. Child baseline RSS was 13,459,456 bytes and observed peak RSS was 13,725,696 bytes after the synthetic allocation. These are process observations, not a cap or a worker-tree measurement. `memory_enforcement` is `not_tested`; `oom_inferred` is false; optimizer steps and model inference calls are both zero.

## Framework-overhead experiment

**Inputs and expected output.** Both available backends received the same CPU-only matrices:

```text
A = [[1, 2, 3], [4, 5, 6]]   shape [2, 3]
B = [[7, 8], [9, 10], [11, 12]]   shape [3, 2]
C[i,j] = Σ(k=0..2) A[i,k] B[k,j]   output shape [2, 2]
C expected = [[58, 64], [139, 154]]
```

Worked element: `C[0,0] = 1×7 + 2×9 + 3×11 = 58`. Each of five samples per available backend used a new process. Filesystem caches were not flushed. `p95` uses nearest rank, `sorted[ceil(0.95×n)-1]`; with five observations it is the maximum observed value.

| Backend | Process wall median / p95 (ms) | Optional framework import median / p95 (ms) | Fixture call median / p95 (ms) | Median observed peak RSS (bytes) |
| --- | ---: | ---: | ---: | ---: |
| Python 3.13.11, standard library | 253.144 / 269.903 | 0 / 0 | 0.014 / 0.016 | 17,321,984 |
| PyTorch 2.15.0+cpu | 3,777.458 / 3,994.146 | 3,235.208 / 3,500.067 | 0.810 / 1.589 | 228,761,600 |
| NumPy | Unavailable | Unavailable | Unavailable | N/A |

The PyTorch process had median pre-import RSS of 17,395,712 bytes and post-import RSS of 225,632,256 bytes. The “fixture call” timer includes Python list evaluation or, for PyTorch, tensor construction plus CPU multiplication. The operation is intentionally tiny and does not justify general performance claims. NumPy was absent; no install was attempted. RSS is per-process `VmRSS`/`VmHWM` observation, not aggregate worker-tree memory, a peak-memory guarantee, or enforcement.

**Expected versus measured.** Each measured backend returned the expected matrix within absolute and relative tolerances of `1e-12`. The fresh-process timing exposed a much larger PyTorch import/startup cost in this environment. These five-run observations do not predict full-model timing, model memory, or another host’s results.

## Narrow arithmetic equivalence proof

This is a separate fixed-tensor CPU float64 check, not a reproduction of Archon’s forward pass and not a model or optimizer run.

1. **Linear projection:** `Y = XWᵀ`, with no bias. `X` shape `[2,3]`, `W` in `[out,in]` layout shape `[2,3]`, and `Y` shape `[2,2]`. For the first output, `0.5×0.25 − 1×1 + 2×(−2) = −4.875`. Manual Python and PyTorch returned identical matrices; maximum absolute error was `0`.
2. **Masked cross-entropy:** `L = mean(-log softmax(Z)[y])` over labels `y != -100`. Logits shape `[2,3,4]`, labels shape `[2,3]`, four supervised positions, loss unit nats per supervised token. The manual reference and PyTorch both returned `1.1975118239308558`; maximum absolute gradient error was `2.7755575615628914e-17`. Comparison used `math.isclose` with relative and absolute tolerances `1e-12`.

For each supervised position, the reference gradient is `(softmax(z) − one_hot(y))/4`; ignored labels contribute neither loss nor gradient. The check made zero optimizer updates, did not run model inference, and did not access held-out records.

## Synthetic SQLite accounting mechanics

`archon/resource_accounting.py` is a local, standard-library SQLite prototype, not an authenticated owner service or a production ledger. It uses `BEGIN IMMEDIATE`, one unresolved reservation per registration, immutable event rows, unique reservation IDs, cursor and digest checks, and conservative accounting. Open reservations hold their full step/time allocation. Failed or interrupted reservations keep their full allocation charged. A completed segment requires a hash-verified synthetic checkpoint. The tests exercise concurrent admission, crash before reservation, crash during an uncommitted transaction, crash after a committed reservation, replay, independent step/time exhaustion, invalid checkpoint, rollback, interruption/resume, and event immutability.

The synthetic segment schedule `[10,25,50] × 5, then [25,50]` contains 17 segments and sums to 500 bookkeeping steps. At 1.2 synthetic seconds per step it totals 600 bookkeeping seconds. This is not an elapsed-time measurement, optimizer execution, or proof of host memory containment. The stored budget remains exactly 500 steps, 600 seconds, 2,147,483,648 bytes, one training thread.

## Verification

### Focused synthetic mechanics

```text
PYTHONDONTWRITEBYTECODE=1 ./.pythonlibs/bin/python -m unittest \
  archon.tests.test_resource_accounting \
  archon.tests.test_supervisor_portability_and_math \
  archon.tests.test_micro_overfit_review -v
```

**Result:** 25 tests passed, 0 failed. This comprises 13 SQLite accounting tests, four worker/arithmetic checks, and eight existing micro-overfit registration/scorer/gate tests. The latter use mocks or fail-closed checks; they do not execute AMC candidate inference or training.

### Website checks

```text
pnpm --filter @workspace/archon-site run test
pnpm --filter @workspace/archon-site run typecheck
PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build
pnpm --filter @workspace/archon-site run package:offline
pnpm --filter @workspace/archon-site run test:release-routing
```

- The site test command passed all 15 scripts, including the new raw-artifact/table consistency check. It reported 34 Archon Micro assertions, 71 theme/accessibility assertions, 68 Day 27 bridge assertions, and 17 benchmark-export assertions; other scripts report pass without individual counts.
- Site TypeScript typecheck passed.
- The site build passed. It emitted existing warnings for classic `site-shell.js`, runtime `site-theme.css` resolution, and a minified chunk over 500 kB.
- Offline package integrity passed: 29 files, 6,868,299 bytes, SHA-256 `73962b0c6380be8f1f06dcf5e6812f8179aab31a463a72cebbf35c8a29ef3e1f`. The physical iPhone installation field remains “not tested.”
- `test:release-routing` failed at its pre-existing assertion “Static homepage must place current evidence above launch navigation” (`scripts/test-release-routing.mjs:123`). The test stops there, before its later assertions. The landing-page template was not changed by this checkpoint. Static Evidence tests separately verify the new no-JavaScript table, unique IDs, same-byte raw artifact links, and internal fragments.
- The mobile and desktop Evidence section was inspected at 390×844 and 1440×1000 in the workspace preview. The desktop table is readable; the mobile layout keeps the article within the viewport and uses a focusable horizontal-scroll table region. No production page was changed.

### Automatically triggered root workflow and existing integrity blocker

The workspace-managed root test/build workflow also ran after the implementation commit; it was not part of the focused no-model command above. Its Python suite discovered 181 tests: 180 passed and one failed. The failing test was `test_current_draft_fails_closed_and_has_no_training_or_inference`, which called `validation_report()` and stopped at frozen-artifact verification because `micro_correctness.py` did not match the older AMC manifest.

- The existing manifest expects `archon/micro_correctness.py` SHA-256 `ba4bf5748271db162a1a3b849389455cd8cc73aac5ee4c928a469b22e905c51f`.
- The checked-in file is `efd056609fffc84609b94bb5cdd33792bfaa8962ed261ca0ef1f2cb98ee892e9`. `git show` confirms the file had this same digest at the pre-change checkpoint `10435c45393da0293842d30afeb38e4dcb0398d7`; this mismatch predates the current implementation.
- The historical AMC manifest was not edited to hide the mismatch. The root `build` workflow stopped at its initial test step, before root typecheck or workspace package builds.
- The automatic root suite includes an existing generic pilot regression that invokes two two-step training runs in temporary directories, a resume call, and two inference paths capped at three generated tokens. These were test fixtures, not AMC-001. No AMC candidate optimizer step, model setup, score, or candidate inference occurred.

This pre-existing manifest mismatch and the route-check failure remain open. They block claiming that all root and route-release checks passed.

## Host capability, authorization, and result status

A read-only cgroup-v2 probe recorded `memory.max` as `max` (no numeric limit), `memory.current` as 150,921,216 bytes at probe time, and the current cgroup as non-writable. This is an environment reading only. There is no independently verified delegated 2-GiB cgroup for a whole worker tree; sampled RSS is not used as a substitute.

The local SQLite prototype is not wired into the real execution path and cannot authenticate its database against rollback by the local owner. There is no independently authenticated owner approval bound to the exact registration digest and cap. The existing runner remains fail-closed. Do not infer owner approval from `human_approved` JSON, a self-signed file, a SQLite event, or a writable cgroup probe.

**AMC-001 actual result:** zero candidate optimizer steps, zero candidate inference calls, zero candidate scores, and no candidate checkpoint. **Held-out access:** none. **Public model, weights, architecture, historical evidence, registration, and 55-checkpoint queue:** unchanged. **Physical energy, battery, thermal, and iPhone measurements:** unknown / null.

## Synchronization decision

Read-only remote refs at this checkpoint were:

- Git remote repository: `brogrizzly/archon-llm`
- GitHub `main`: `33e4df396aa73e5eb991d49d9dd937788b76f1c9`
- PR #8 branch and head: `74649bc37dae124ede66b24f5b93693fbf8da1f3`
- PR #7 head: `1a585af1a404072dbc94947081f1111f80848fef`
- Local source commit: `1d24b53aefcad548202aba537c46693de93f85db`, then eight commits ahead of PR #8 and zero behind.

No push, merge, or deployment occurred. The local synthetic work is committed on the existing review branch, but it was not synchronized to PR #8 because the required delegated aggregate memory cap and authenticated owner authorization remain unavailable, and the automatic root suite and route check each exposed an existing failure. Do not merge main or publish based on this checkpoint.

## Next required decisions and controls

Before any AMC optimizer or candidate inference call:

1. Provide a trustworthy, independently authenticated owner-approval procedure that binds the exact registration SHA-256, frozen fixture SHA-256, seed, codec, objective, and all ceilings; editable local JSON does not qualify.
2. Provide a delegated OS-level cgroup v2 (or independently reviewed equivalent) for the entire worker tree, set to exactly 2 GiB and verified after placement before launch. A writable probe or per-process virtual-address limit is insufficient.
3. Integrate and validate atomic reservation/accounting in the actual trusted runner; the current local SQLite prototype is only tested in isolation and is not execution authority.
4. Resolve the pre-existing `micro_correctness.py` versus AMC manifest digest discrepancy without rewriting historical records, then obtain a passing root regression run and repair the unrelated homepage route-order assertion before synchronizing.

No timeline is assigned. No training, candidate inference, held-out access, replication run, queue unlock, push, merge, or deployment is authorized by this checkpoint.
