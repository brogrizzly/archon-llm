# AMC-001 — Execution and Research Integrity Hardening Sprint

**Date:** 25 December 2026 (Pacific time)  
**Status:** Owner-requested documentation checkpoint; proposed engineering acceptance checklist, not an execution authorization or test result.  
**Companion:** [AMC-002 — Correctness-First Hybrid Byte Learning v0.2](2026-12-25-amc-002-correctness-first-hybrid-byte-learning-v0.2.md), checkpoint commit `2080ce18e2631eb2bc7861b45cb83eb09f850794`.  
**Existing contracts:** [AMC-001](2026-12-19-archon-micro-correctness-tuning.md), [AMC-001-OF-001](2026-12-20-amc-001-overfit-preregistration.md), [resource supervisor review](2026-12-20-resource-supervisor-integration-review.md), [backpropagation stages 01–07](archon-backpropagation-stages-01-07-v0.1.md).

## 1. Purpose and boundary

Harden Archon Micro Correctness (AMC) as a controlled scientific instrument before attempting a learned BLT hybrid. Prove that the pipeline can measure improvement accurately; a reduction in cross-entropy, a high conditional success rate obtained by rejecting most inputs, or reviewer-corrected output is not a model-only correctness result.

**Falsifiable engineering hypothesis:** The isolated AMC runner can preserve frozen inputs, compute the intended causal loss and bounded updates, recover without exceeding its approved budgets, and independently generate and score exact complete answers at the preregistered checkpoints. Any violation fails the gate. Subsequent memorization and generalization are separate questions.

Preserve AMC-001-OF-001 unchanged: seed 44; direct UTF-8 258-symbol codec; existing 90,560-parameter two-layer width-64 model; frozen 16-example batch; answer-suffix-only causal loss with separator and EOS; AdamW LR 0.001, weight decay 0, gradient clip 1; context 64; one CPU thread; at most 500 cumulative optimizer steps, 600 cumulative seconds, 2 GiB aggregate worker-tree memory. Evaluate at 0, 25, 50, 100, 250, 500 and stop on the first 16/16 exact complete outcome under the frozen scorer. Passing is a memorization sanity check, not generalization.

Registration SHA-256: `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`; fixture SHA-256: `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`. Check actual source pins before execution; do not rewrite frozen files to make a test pass.

No new weights or real model runs under this plan. No held-out data, 26,400-step continuation, new dependencies, parameter increase, quantization, queue unlock, site deployment, or access to private G4LO implementation. AMC-002 remains a proposed successor, not an amendment to OF-001.

## 2. Five independent gates

| Gate | Required evidence | Failure action |
| --- | --- | --- |
| Data integrity | Exact manifest/fixture identity, allowed paths, framing, split isolation, no evaluation-label access by generator | Fail closed; preserve evidence; investigate provenance |
| Mathematical integrity | Correct shifted targets/masks, causal forward and gradients, finite bounded parameter updates, reproducible checkpoints | Abort candidate before unsafe update or promotion |
| Learning integrity | Scheduled raw generation; exact complete independent score; first 16/16 pass or recorded failure at cap | No automatic scale-up, retry, or retuning |
| Authority integrity | Trusted external approval, enforced worker-tree/time containment, durable atomic cumulative accounting and resume | No real optimizer or generation operation |
| Evidence integrity | Independent scorer, predeclared failure categories, per-checkpoint counts, reproducibility and resource unknowns | Do not claim demonstrated correctness |

All gates must pass their applicable prerequisites. A local editable flag, plausible log, passing mocked test, or environmental probe cannot substitute for production authority or containment. Engineering tests and actual model training have different approval boundaries.

## 3. Work package A — trusted execution and durable accounting

- [ ] Reuse the existing fail-closed `require_execution_supervision()` boundary in `archon/micro_training_runner.py`; do not bypass it or substitute a synthetic token.
- [ ] Verify trusted external owner approval bound to exact registration/fixture digests, seed, codec, objective, and all resource ceilings. Distinguish file-integrity hashes from identity/authorization.
- [ ] Verify dedicated kernel-enforced 2 GiB aggregate process-tree containment (including descendants), separate wall-time enforcement, one training thread, and fail-closed pre-launch behavior. A parent limit, RLIMIT_AS, and sampled RSS are not aggregate enforcement.
- [ ] Reserve cumulative spent and in-flight time/step budget atomically; test concurrent admission, interruption, crash, partial write, rollback and retry. Count attempted/reserved work conservatively after uncertainty.
- [ ] Account for scheduled scoring and checkpoint overhead within the time/memory bound. Keep optimizer-step counts distinct from inference calls and synthetic resource units.
- [ ] Use an isolated candidate directory bound to registration digest, seed, objective and run identity. Test incompatible checkpoint rejection and preservation of the prior checkpoint.
- [ ] Demonstrate synthetic-only supervisor contract tests; report blocked production host requirements honestly. Only a separately approved exact OF-001 run can advance to real model work.

## 4. Work package B — scheduled generation and early stopping

- [ ] Reuse the existing independent `evaluate_overfit_split` contract. Implement checkpoints exactly at 0, 25, 50, 100, 250, 500; step-zero evaluation precedes optimizer updates.
- [ ] Use prompt-only greedy generation under the frozen max-generated-symbol and EOS contract; never give expected answers to the generator. Preserve the frozen scorer; no substring extraction, coercion, repair or independent MathCore answer substitution.
- [ ] Evaluate with model eval/no-grad, restore prior training mode, enforce resource caps, record reached checkpoints and exact counts. Stop at first complete 16/16 result or a specified failure/interruption/cap; no duplicate optimizer update on evaluation or resume.
- [ ] Test via fakes: step-zero pass, each scheduled pass, all incorrect until cap, malformed/invalid UTF-8/non-EOS/exception, interrupted evaluation, stale or corrupt checkpoint, resume just before/after a scheduled checkpoint, resource denial, and no dev/final data access.
- [ ] Resume from authenticated, compatible checkpoint state and durable accounting; preserve weights, optimizer, RNG states, schedule and budget. Test uninterrupted versus interrupted/resumed behavior within declared deterministic environment and comparison tolerances. Do not claim bit-identical behavior across platforms.

## 5. Work package C — mathematical and backpropagation integrity

| Test | Acceptance condition (define exact tolerances before execution) |
| --- | --- |
| Numerical gradient check | Analytic/autograd derivative agrees with central finite difference in small, smooth, double-precision synthetic fixtures. Avoid ambiguous non-smooth points; run tolerance/step-size sweep. |
| Target alignment and mask | One row per record; next-symbol labels shifted exactly once; prompt/pad targets -100 for answer-only; answer separator, bytes and EOS retained. No direct loss from masked targets; gradients may still flow through prompt representations. |
| Causality | Perturbing future bytes does not change prior logits or causal dependencies; per-row and padding isolation; compare teacher-forced and incremental prefix results. |
| Relevant gradient flow | Verify finite gradients and meaningful nonzero signal for chosen differentiable paths in suitable nondegenerate fixtures; absence of a gradient in an intentionally inactive path is not automatically a failure. |
| Scoped updates (future governed research) | Frozen coordinates remain exactly unchanged, including Adam momentum/weight decay and optimizer state; verify actual before/after deltas, not merely gradient masks. Do not alter the existing OF-001 all-trainable-weights contract. |
| Numeric stability | Check finite loss/gradients before update and finite candidate weights/state after update, before checkpoint acceptance. On failure preserve the last good checkpoint and abort; no extra retry. |
| Resource and parameter count | Count actual unique learned parameters (tied weights once); verify data shapes, bounded CPU use, measured actual steps and separately measured generation work. |

Example: a synthetic scalar fixture, L(w)=(w-3)^2, w=1, derivative -4; a central difference [L(1+h)-L(1-h)]/(2h) approaches -4. With SGD learning rate 0.1, one toy update yields w'=1.4, not an AdamW model result. This is a calculus test only.

For the actual AMC shape at B=16, context 64: inputs and target IDs [16,64], raw logits [16,64,258], ignore index -100, loss in nats per supervised symbol. Check the shifted example `Q: 7 + 5 =\nA:` -> ` 12<EOS>` (separator, 1, 2, EOS). Prompt masking is not removal of prompt context. Use synthetic microfixtures for gradient checks under separate test scope; no frozen-benchmark or real model training until authorization.

## 6. Work package D — data and independent evaluation integrity

- [ ] Verify pinned codec, architecture, registration, exact 16-row content/order and model/scorer versions before use. No silent truncation, padding leakage, cross-record attention or global train/dev data construction for the isolated overfit run.
- [ ] Prevent evaluation answer/key leakage through generator arguments, patch router, fit estimator, input formatting, replay, model selection, logs and adapters. Check prompt-only generation and prefix parity with mocked boundaries.
- [ ] Keep diagnostics outside training and use explicit partitions for unseen commutative operand groups, alternate wording, and length. Audit exact duplicates and semantic/template/operand-family overlaps. Do not inspect the final holdout; it is not yet an approved final test.
- [ ] Score full raw completion, exact canonical integer and EOS against the independent reference. Model-only output and externally reviewed/assisted/rejected dispositions remain distinct. Rejection is not a corrected answer.
- [ ] Freeze aggregation and denominators before evaluation. Record exact complete answers, wrong values, malformed and incomplete results, missing/exception results, invalid UTF-8, incorrect accepted outputs and all relevant termination reasons.
- [ ] On a future mixed answerability workload, separately report coverage, conditional correctness among answered prompts, overall correctness among answerable prompts, appropriate abstention, false abstention and unsupported numerical answers. Include reject-all, always-answer and always-abstain controls. Abstention calibration requires unseen eligible development prompts and separate future blinded evaluation.

### Failure taxonomy (diagnostic hypotheses, not inferred hidden reasoning)

| Observed failure | Investigation |
| --- | --- |
| Incorrect numeric symbol | Digit and numeric representation probes |
| Wrong operation result | Operator/prompt parsing probes, balanced operation fixtures |
| Incorrect multi-digit result | Place-value/carry and length generalization probes |
| Correct partial value without canonical completion | EOS, framing, maximum generation length and termination |
| Strong teacher-forced scores but wrong free-running output | Exposure/autoregressive error propagation, prefix parity |
| Unsupported numerical output on insufficient information | Abstention supervision and coverage/false-abstention analysis |
| Invalid UTF-8 or malformed answer | Codec, byte generation and strict output formatting |

Do not assert a causal mechanism solely from an observed output; use separately registered controlled probes. Do not add new prompt or raw-output persistence in conflict with existing governance.

### Illustrative scorecard (not an Archon result)

75/100 exact complete answerable cases = 75% raw correctness. 18/20 correct abstentions = 90% appropriate abstention. The remaining 25 unsuccessful answerable cases are not necessarily all wrong numerical responses (may include false abstention, malformed output or failure). The two unsuccessful unknown cases require separate disposition. Coverage and conditional correctness cannot be derived from these two numerators alone. This is a worked example, not measured performance or an acceptance threshold.

## 7. Work package E — gated progression after OF-001

These are proposed curriculum levels, not work authorized under the existing overfit registration. Do not modify the frozen AMC-001 levels/splits to match this future ladder.

| Level | Capability |
| --- | --- |
| 1 | Digit recognition |
| 2 | Operator distinctions |
| 3 | Single-digit arithmetic |
| 4 | Place value and carry |
| 5 | Unseen wording and operand families |
| 6 | Recognizing insufficient information |
| 7 | Valid structured responses |
| 8 | Retention while adding skills |

Progression requires separately registered raw correctness and retention evidence, not just falling loss. Before declaring a capability, compare the appropriate baseline and independent development probes. The existing 16/16 overfit gate is intentionally memorization only.

For AMC-002, compare adaptive models with the two-block direct-byte reference, fixed-size patches, and adaptive patches (including protected answer-byte candidate as specified in the companion). Verify decoder/latent intra-patch causality and cost of estimator, pooling/decoder, routing, memory and overall generation. At Micro's short lengths, adaptive routing may increase total cost or harm accuracy. BLT must earn its place through a preregistered joint correctness-and-efficiency gate; a negative result is valuable. Preserve development seed isolation and reserve hybrid replication seeds 77/88/99/101/111 until specification freeze. Keep AMC-001 seed assignments unchanged.

### Retention and governed updates (later research)

Start with bounded, approved training-only replay:
```text
L_candidate = L_new + lambda * L_replay, lambda >= 0
```
Separate normalization and denominators, freeze lambda and include lambda=0 control. Compare independent retention validation outcomes; record actual replay bytes and compute. Preserve prior weights immutably, base hashes, scope, approval, rollback and rejection evidence. No promotion if meaningful prior capability regresses outside preregistered bounds. Curvature penalties and teacher KL are optional later ablations, not implied by this checklist. Our existing toy backprop stages do not establish production neural governance.

## 8. Evidence checklist and done criteria

| Deliverable | Required content |
| --- | --- |
| Reviewed engineering change | Exact source changes; no frozen registration, codec, weight, queue or final holdout changes |
| Synthetic test report | Commands, versions, exact tests/counts, failures, tolerances, observed vs expected, no real training |
| Resource-readiness record | Trusted approval and actual cap enforcement evidence or explicit remaining blockers |
| Execution authorization (future) | Exact owner approval and digest-bound budget; no broad campaign approval inferred |
| OF-001 result (future) | Reached checkpoint counts, independent exact/EOS and failure counts, actual spent budget, hashes, stop reason; pass/fail separately |
| Next phase review (future) | No training/architecture scaling before review of overfit result |

Measure actual CPU latency and aggregate memory only when an appropriate supervised run has been authorized. Physical joules and thermals remain unknown unless independently measured on a device with a defined workload boundary. FLOPs, byte size, runtime and battery percentage are not joules. Record correct complete answers per measured joule only with actual measurements; no fabricated energy savings.

**Engineering order:** authority/containment + scheduled evaluation -> synthetic regression/gradient checks -> data/scorer isolation and recovery -> resolve blockers and obtain distinct exact approval -> authorized OF-001 -> review raw score and failure classes -> decide next registered comparison. Work on synthetic mechanics may proceed only if separately requested and no frozen contract is changed. No parameter increase, extended queue or premature quantization.

## 9. Checkpoint provenance and limitations

This companion is documentation only. Source basis: `archon/model.py`, `archon/micro_training_batch.py`, `archon/micro_training_runner.py`, `archon/hybrid_patch_reference.py`, existing OF-001 registration/tests and prior December 17–24 research records referenced above. Sole new file is this dated checklist. No tests, actual optimizer updates, model calls, final holdout access, device measurements, code or weights changes, public deployment, merge, or training approval are represented by this write. Verify content and single-file commit against the companion branch parent; record Git commit/blob identity.

**The goal is a small, scientifically accountable model that learns correctly and knows its limitations. Assimilate before you accumulate.**
