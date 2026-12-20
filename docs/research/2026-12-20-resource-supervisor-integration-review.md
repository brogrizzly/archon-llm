# December 20, 2026 — Resource supervisor integration review

- **Status:** Real AMC execution remains blocked; no training or model inference ran.
- **Workspace base:** `774319e5de418126954222a5cd7e70fa1092452c`
- **Implementation checkpoint commit:** `e36b2e28faa2c5d59743d4edb95d4385f30cfda4`
- **PR #8 head at review:** `74649bc37dae124ede66b24f5b93693fbf8da1f3`
- **Reference reviewed:** `0235830a19854c449ff25c91013191ca77d60688`, branch `review/dec20-resource-supervisor-reference`

## Scope and decision

The request was to apply the private review's resource-supervisor reference to
the existing Archon runner without replacing its architecture, changing the
canonical AMC-001-OF-001 registration, accepting the reference's fixture
registration, or treating its synthetic approval token as owner authorization.
The reference was inspected in its own review branch. Its 1,536 lines were not
copied into Archon: it is explicitly synthetic-only and its report says it does
not provide authenticated approval, durable transactional accounting, or
kernel-enforced worker-tree isolation.

The smallest safe integration is a read-only environment report and a
fail-closed barrier at the start of the existing `run_candidate` path. The
barrier runs before registration authorization, split loading, model creation,
generation, or optimizer calls. It does not grant execution based on `RLIMIT_AS`,
sampled RSS, writable-probe results, a caller-built token, or editable JSON.

## Existing proposal preserved

`AMC-001-OF-001` remains **proposed and unapproved**. Its registration bytes,
fixture and design remain unchanged:

- Seed 44, development cohort, existing direct UTF-8 codec, 90,560 parameters.
- The exact frozen 16-example overfit fixture, SHA-256
  `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`.
- At most 500 cumulative optimizer steps, 600 cumulative seconds, and
  2,147,483,648 bytes aggregate memory; one CPU training thread.
- Replication seeds 77/88/99 remain reserved. The 55-checkpoint queue, final
  holdout, and untrained 2B candidate remain untouched.
- Registration SHA-256:
  `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`.

## Host measurements and blockers

A read-only probe observed Linux 6.18.68, cgroup v2, and an 8 GiB workspace
parent limit. The current shell process belongs to a job-specific cgroup whose
`memory.max` reads `max`; the cgroup directory and control files are not
writable. This is **not** a delegated per-run 2 GiB group. The workspace parent
limit and observed `memory.current` are not evidence that an AMC worker tree
would be contained. `RLIMIT_AS` limits a process's virtual address space and is
not an aggregate physical-memory cap.

No trusted external owner-approval proof or durable atomic budget reservation
service is available to this runner. Its local JSON authorization fields are
not authenticated identity. Therefore the runner cannot safely reserve
consumed and in-flight steps/time across simultaneous launches, crashes,
interruptions, or resume. The gate reports all three blockers and denies
execution.

## Reference test result

In an isolated temporary checkout of the exact reference branch, ran:

```text
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. python3 -m unittest discover -s tests -v
```

**Observed:** 16 tests discovered; 9 passed and 7 failed. The failures were the
child-process completion, timeout, memory, step, interruption, resume, and
non-finite-loss mechanics. The child interpreter exited with status 2 before
the workload could run: under the reference's 512 MiB per-process
`RLIMIT_AS`, this workspace's Python launcher reported `failed to reserve page
summary memory`. A direct bounded reproduction produced the same startup
failure. This is not an OOM measurement and does not show that a memory limit
was reached. The other nine tests were validation/denial/checkpoint synthetic
cases. The reference authors' separate report of 16 passing tests is not
reproduced in this environment.

An independent read-only cgroup check found the current process cgroup path,
`memory.max=max`, `memory.current=6,840,320` bytes at probe time, and no write
permission. The current scope exposes `memory` among v2 controllers but no
delegated subtree control. These values describe that probe only; they are not
AMC execution measurements.

## Code changes and expected effect

- `archon/micro_training_runner.py` reports the read-only cgroup facts and
  unconditional blockers. `run_candidate` stops before any model or dataset
  operation.
- `archon/tests/test_micro_overfit_review.py` checks that this barrier denies
  the actual candidate path before local authorization or model construction.
- This record documents the reference review, observed test failures, and
  precise remaining controls. It does not change the registration or public
  website/model behavior.

**Expected:** synthetic contract checks pass; the live execution path is denied.
**Measured training/inference:** 0 optimizer steps, 0 inference calls, no score,
no checkpoint. Energy, battery, and thermal remain unknown.

## Verification in this workspace

Workspace branch was `review/dec19-research-testing-work`, at
`774319e5de418126954222a5cd7e70fa1092452c` before these edits. PR #8 remained
at `74649bc37dae124ede66b24f5b93693fbf8da1f3`; the existing workspace was
four commits ahead and had no tracked or untracked changes before this review.
No existing commit was replaced.

| Command | Observed result | Scope |
| --- | --- | --- |
| `PYTHONDONTWRITEBYTECODE=1 ./.pythonlibs/bin/python -m unittest archon.tests.test_micro_overfit_review -v` | 8 passed | Synthetic scorer mocks, fixed registration/fixture checks, checkpoint provenance, and fail-closed execution barrier. No real model generation or optimizer step. |
| Reference branch, isolated temporary checkout: `PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. python3 -m unittest discover -s tests -v` | 16 discovered; 9 passed, 7 failed | Reference-only synthetic process mechanics. Seven child-process cases failed before workload startup under the per-process address-space cap; see above. |
| Read-only `/proc/self/cgroup` and cgroup-v2 file inspection | Current job scope: `memory.max=max`, `memory.current=6,840,320` bytes at observation, cgroup controls not writable | Environment facts only; not an AMC run or aggregate-memory enforcement result. |
| `git diff --check` | Passed after these changes | Whitespace validation only. |

The first focused test attempt had 7 passes and one failed assertion because
the expected diagnostic phrase did not match the blocker wording. The assertion
was corrected and the exact focused command was rerun: 8/8 passed. The root
suite and build were intentionally not run: this bounded pass used only
synthetic mechanics and read-only probes, and root tests include unrelated
optimizer/model execution. No push, merge, or deployment occurred.

The frozen registration hash was rechecked after the changes and remains
`64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`; the
fixture remains
`046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`.
SHA-256 of the implementation source and focused tests at verification:

- `archon/micro_training_runner.py`:
  `356e8fb9059076c7c808ee04bc263bdbb847a54df275084be08bae3f444660c5`
- `archon/tests/test_micro_overfit_review.py`:
  `0aeb4d64d45d7c6e6ba6bd6b931c0558b906c0e88770d1a34e9238f0ff7aa09f`

The implementation commit and report hash are recorded in the companion
`artifacts/2026-12-20-resource-supervisor-integration-review/sha256-manifest.json`.

## Required before any future run

1. A dedicated, delegated Linux cgroup v2 (or independently reviewed equivalent)
   must be created for the entire worker tree, set to exactly 2 GiB, and
   verified after placement before launch. A capability probe or parent limit
   is insufficient.
2. Approval must come from a trustworthy authenticated owner process and bind
   the exact registration digest, fixture digest, seed, codec, objective, and
   all ceilings. Local `human_approved` fields and the reference
   `AuthorizationToken` are not sufficient.
3. A durable atomic reservation/accounting mechanism must prevent concurrent
   launches, reject rollback, and conservatively consume step/time budgets
   across failures, interruptions and resume. Checkpoint/stdout claims alone
   cannot authorize a step.
4. Tests must demonstrate tree-wide cgroup placement, pre-step denial,
   cumulative-budget behavior and safe cleanup without training the model.

No supervisor was launched in production mode. No real training, optimizer
step, model inference, heldout access, seed sweep, queue unlock, deployment, or
push occurred during this review.
