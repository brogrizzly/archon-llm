# Archon/G4LO Ablation Engine v0.1

**Status:** Research-only deterministic schema and synthetic software tests.
**Execution:** None. ABL-0001 remains `draft`; authorization is pending.
**Dependencies:** Python standard library only.

## Purpose and boundary

The JSON-first registry in `evals/ablation/registry.json` records falsifiable
hypotheses and a proposed comparison without connecting to model inference,
training, MathCore, ProofGate, Anchor's state Ledger, browser storage, or a
physical device. The validator checks experiment records. The gate reports
`STOP`, `UNLOCK`, or `ITERATE`; `UNLOCK` means eligibility for human review
only. It is never execution authority.

The engine does not run a model, read prompt/output text, change weights, inspect
held-out examples, start training, or grant human authorization. Its authorization
metadata must be supplied by a separately trusted human process. This prototype
does not authenticate the named person.

The local event hash chain detects accidental or partial edits when checked
against a trusted copy. It is not tamper-proof: a user who can rewrite the
whole local registry can also rewrite the entire chain.

## Registered hypotheses — all untested

| ID | Hypothesis | Null | Falsification direction |
| --- | --- | --- | --- |
| H001 | Independent MathCore validation can reduce incorrect accepted triangle answers without changing model output or rejecting correct answers. | The independent validator adds no such reduction, changes output bytes, or rejects correct answers. | Any incorrect acceptance, correct rejection, or paired output-digest mismatch falsifies the proposed outcome. |
| H002 | On a named physical device, measured internal battery change is more useful for matched correct-answer/resource outcomes than USB input energy or surface temperature. | Battery readings do not reproducibly track those outcomes better than the comparison proxies. | A preregistered association absent or reversed across matched repeats falsifies it; unavailable telemetry blocks the test. |
| H003 | For this task, an eleven-seed validation aggregate gives a more stable screening direction than one seed or a post-hoc three-seed subset. | Eleven seeds do not improve the preregistered stability description. | A direction reversal under the locked leave-one-seed-out rule, or no improvement over the smaller comparison, falsifies it. |
| H004 | A preregistered abstention policy can reduce incorrect accepted answers while preserving correct answers and separating appropriate from unnecessary abstention. | It cannot reduce incorrect acceptance without excessive unnecessary abstention or correct rejection. | Breaching preregistered outcome limits, or allowing always-abstain/reject-all to pass, falsifies the proposed result. |
| H005 | Direct UTF-8 can improve a named task outcome over BPE under matched data, parameter, training, and runtime budgets. | Direct UTF-8 does not improve the preregistered outcome, or the difference comes from changed controls. | Failure of the locked threshold, unstable direction across seeds, or a material control mismatch falsifies the comparison. |

These are questions, not findings or production architecture commitments.

## ABL-0001 draft

ABL-0001 proposes comparing raw output from one existing small model with the
same byte-identical output accompanied by an independent MathCore disposition.
It links to H001 and H004. The validator must receive the model output and
permitted math context only; independent ground-truth labels are used later by a
separate scorer and are not runtime validator inputs.

The record separates:

- raw model correctness and incorrectness;
- model-generated abstention, split into appropriate and unnecessary;
- validator rejection, split into incorrect accepted and correct rejected;
- raw output SHA-256, kept separate from the validator disposition; and
- measured validation overhead.

Raw text and prompts are not stored by this engine. The future scorer accepts
only per-case hashes and blinded scoring fields. It cannot retrofit a MathCore
decision into the model's raw output.

The exact model and weight hash, prompt set, dataset hash/split/count, seed set,
repetitions, runtime, hardware, backend, generation settings, execution
budgets, and measured outputs are not selected. Those fields are null rather
than fabricated. The draft marks held-out data as not included or inspected.
The 11-seed report hash is retained as an immutable project-integrity reference,
not as ABL-0001's triangle outcome baseline.

The JSON contains explicit draft thresholds: no incorrect accepted answers, no
correct answers rejected, no unnecessary model abstentions, and identical raw
output digests. Review eligibility also requires at least one correct answer,
one appropriate abstention, and two paired cases. These are proposed screening
rules, not measured results or a statistical claim; a human must review and
freeze them before registration. The negative controls are always-abstain,
always-answer, and reject-all. A passing gate still cannot execute anything.

## Record and validation rules

- A registered configuration is hashed as canonical UTF-8 JSON. Lifecycle,
  authorization, result, and event fields are excluded; changes to the
  experiment design invalidate the frozen hash and require a new experiment ID
  with a parent reference.
- Authorization records the human, time, decision, and exact frozen config
  hash. The engine verifies the binding but cannot authenticate identity.
- Lifecycle transitions are explicit. Running requires prior authorization;
  measured requires hashed evidence. Illegal transitions fail closed.
- Null means missing, never zero. Zero denominators make relative differences
  not applicable; absolute differences remain available when defined.
- Paired comparisons require identical pair IDs, units, populations, and
  direction. They report sample count and paired differences. The declared
  observed range is descriptive only; no significance test or unregistered
  composite score is produced.
- Evidence classes are `measured`, `derived`, `simulated`, `historical`,
  `estimated`, and `unavailable`. A physical gate requires measured evidence,
  a raw evidence hash, and explicit physical verification.
- Resource budgets are checked separately. Missing caps or measurements remain
  missing; over-budget results produce `STOP`.
- A held-out dataset can be registered only when its split is explicitly marked,
  the protocol is locked, and it was not inspected before registration; results
  record whether held-out access occurred after the lock.
- Gate precedence is `STOP`, then `UNLOCK`, then `ITERATE`. An unlock is only
  eligibility for human review and never changes lifecycle state.
- Canonical JSON SHA-256 events form an append-only local chain. Chain integrity
  is not a claim of immutable or tamper-proof storage.

Run the schema and frozen-baseline integrity check with:

```sh
./.pythonlibs/bin/python -m evals.ablation validate
```

Run the synthetic contract suite with:

```sh
./.pythonlibs/bin/python -m unittest archon.tests.test_ablation_engine -v
```

The synthetic suite covers matched-condition failures, baseline mutation,
unauthorized and illegal transitions, config-hash binding, missing measurements,
non-finite values, zero denominators, budgets, held-out contamination, evidence
misclassification, contradictory gates, broken event chains, and degenerate
always-abstain, always-answer, and reject-all policies. These tests validate the
engine contract only; they are not model evaluation.

## Preserved boundaries

The frozen eleven-seed direct-UTF-8 report remains 395/528 exact answers,
132/264 complete pairs, and two numeric outputs for unknown values on the
validation split only. Its SHA-256 remains
`0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4`. Seed 55's
historical held-out result remains 7/10; the archived reproduction hashes and
history are not rewritten. Raw model scores do not become MathCore validation,
rejection, abstention, or corrected-output counts.

The 55 proposed direct-byte checkpoints through 2,400 steps remain locked.
This work launched no training, did not inspect held-out records, added no
dependencies, and made no physical-device, battery, energy, or deployment claim.
ABL-0001 is a draft pending selection of the actual model/data and budgets,
human review of thresholds, registration, and separate human authorization.
