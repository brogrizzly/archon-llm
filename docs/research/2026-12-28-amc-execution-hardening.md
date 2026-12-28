# AMC Execution Hardening — 28 December 2026

**Scope:** local synthetic review on `review/2026-12-28-amc-execution-hardening`, based on synchronized `ca302197606d422f65ce493f82c2e92b3a1fe966`.
**Disposition:** isolated synthetic contracts added; AMC execution remains blocked. No push, merge, deployment, training, model inference, or held-out access is represented by this report.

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

Exact commands and counts will be appended after the final focused test pass.
The following boundaries are fixed for this checkpoint:

- Only the synthetic Stage 05 contract, synthetic SQLite accounting contracts,
  and fail-closed AMC preregistration contracts may be run.
- No full root suite is included if it would materialize the final holdout or
  invoke unrelated model-generation checks.
- No training seed is activated; no optimizer step, AMC inference call, or
  held-out read occurs.
- Frozen model bundles, tokenizer files, benchmark datasets, and historical
  reports remain unchanged; their before/after hashes will be recorded.
- No claim of aggregate OS memory enforcement, owner authentication, hardware
  energy, battery efficiency, or physical iPhone testing is made.

## Status and next gate

**Implemented in this checkpoint:** fail-closed rejection of locally asserted
owner approval; synthetic integer-tick uncertainty, restricted canonical
hashing, deterministic event digest verification, privacy-limited synthetic
evidence records, and base-derived toy snapshot restoration tests.

**Still proposed/incomplete:** full Stage 05 v0.2 transition engine, independent
two-implementation hash conformance, external owner identity verification,
delegated aggregate worker-tree containment, trusted durable accounting
integration, and any real AMC execution. AMC-002 and Stage 05 remain proposed.

No deployment is allowed or requested. Any GitHub review branch/PR must be
reviewed as code-only safeguards and synthetic evidence; it does not constitute
training authorization.
