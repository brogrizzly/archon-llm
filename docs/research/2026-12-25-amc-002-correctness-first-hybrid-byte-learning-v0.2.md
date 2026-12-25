# AMC-002 — Archon Micro: Correctness-First Hybrid Byte Learning v0.2

**Date:** 25 December 2026 (Pacific time)  
**Status:** Owner-requested research checkpoint; proposal only, not preregistered for execution, not run.  
**Audited GitHub base:** `6db5e748c2baed794b738dbeba1bcf9eba3350df`  
**Predecessor:** [AMC-001](2026-12-19-archon-micro-correctness-tuning.md) and its immutable [AMC-001-OF-001 registration](artifacts/2026-12-20-amc-001-overfit/registration.json).

## 1. Decision and falsifiable question

Correctness and appropriate abstention precede parameter scaling, quantization, and energy claims. Maintain the historical 94,528-parameter BPE checkpoint and the existing two-block, 90,560-parameter direct-byte AMC configuration as distinct references. Treat the latter as the primary prospective matched control, not as a proven arithmetic model. The historical 54,096-parameter direct-UTF-8 counting model is another distinct family.

**Hypothesis:** At Micro's actual short sequence lengths and a declared Micro-scale parameter and resource budget, answer-focused supervision and/or a causal byte-patch architecture can improve raw complete-answer correctness while preserving useful coverage and reducing or at least not increasing total task cost. The hypothesis can fail: answer-focused masking might harm parsing, hierarchical patching might reduce reasoning depth, or routing/decoder costs may outweigh savings. Retain negative results. A reliable direct-byte control may be the better architecture.

Do not unlock the 26,400-step continuation, change frozen artifacts, scale the model, use final holdout data, or train under this checkpoint. Owner's 2B ceiling is a maximum, not a target; the existing approval requirements remain binding. Archon is open source; do not expose or modify the private G4LO implementation.

## 2. Evidence and source audit

| Historical finding | Interpretation |
| --- | --- |
| 94,528-parameter BPE pilot, 320-entry vocabulary | Existing historical pipeline pilot, not useful reasoning evidence. |
| 90,560-parameter direct-byte AMC configuration, 258 symbols | Same two-layer width-64 backbone; prospective control, not a trained hybrid. |
| December 16: F32 and INT8-stored 0/100 exact; 77/100 raw completion agreement | Agreement is not accuracy. INT8 storage is not native INT8 compute. |
| December 17: math arms approximately 0.4919–0.5421 nats/token at 300 steps but 0/100 exact; 59/60 unknown cases received numeric outputs; 0/60 correct abstentions | Low loss does not establish completed responses or calibrated uncertainty. |
| Separate frozen direct-byte counting validation: 395/528 exact, 132/264 complete pairs over 11 seeds | Different task, architecture and protocol; not a controlled comparison with BPE arithmetic. |
| December 19 patch reference and batch preflight | Synthetic mechanics, not learned latent performance. |
| Backpropagation stages 01–07 | Scalar/two-weight calculus, constrained updates, governance, immutable toy weight deltas, composition, rollback, quantization and resource accounting; not neural hybrid training. |

Source map (reviewed at the base above): [December 17 results](2026-12-17-bpe-correctness-pilot-results.md), [AMC-001](2026-12-19-archon-micro-correctness-tuning.md), [December 19 hybrid track](2026-12-19-research-and-testing.md), [backprop stages](archon-backpropagation-stages-01-07-v0.1.md), [supervisor review](2026-12-20-resource-supervisor-integration-review.md), [overfit preregistration](2026-12-20-amc-001-overfit-preregistration.md). The audit found matching relevant Python content in GitHub and Replit for `archon/model.py`, `archon/micro_training_batch.py`, `archon/micro_training_runner.py`, and `archon/hybrid_patch_reference.py`; this is not complete repository synchronization verification.

`archon/train.py` implements ordinary neural backpropagation (cross-entropy, backward, clipping, AdamW). The AMC runner also has real optimizer code, but `require_execution_supervision()` fails closed before model construction. Its generic loop has no scheduled overfit-generation evaluations or first-pass early stop, so it is not yet the execution realization of OF-001. The existing `evaluate_overfit_split` is independently testable and should be reused. `hybrid_patch_reference.py` partitions byte spans with a prefix-only callback; it has no trained entropy model or latent transformer. The [dynamic patch lab](../dynamic-patching-v0.1.md) is declarative runtime overlays, different from byte-sequence patches and from learned neural weight deltas. Do not conflate them.

## 3. Phase 01 — finish AMC-001-OF-001 first

Preserve the exact canonical registration and original 16-row fixture (registration SHA-256 `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`; fixture SHA-256 `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`). Do not edit these frozen files to implement the successor.

- Existing seed 44, direct UTF-8, 90,560 parameters; answer-suffix-only causal loss (separator, answer, EOS), AdamW LR 0.001, weight decay 0, clip 1.0, frozen-order batch of 16, one CPU thread, context 64.
- Existing ceilings: 500 cumulative optimizer steps, 600 cumulative wall seconds, aggregate worker-tree memory limit 2 GiB. Reserve evaluation and checkpoint overhead within the declared run budget rather than treating evaluation as free. No cap expansion or bypass.
- Adapt the runner in a separate reviewed change to evaluate at steps 0, 25, 50, 100, 250, 500, stop at the first 16/16 exact complete canonical responses with EOS under the frozen scorer, record every reached checkpoint and all failure classes. Ensure prompt-only generation, no labels in generation, no repaired outputs, no MathCore answers, model eval/no-grad and restoration of train mode. No duplicate or extra optimizer update on evaluation/resume. If the cap is reached, report failure; no automatic retuning or restart.
- Test via synthetic mocks first: evaluation schedule, exact counts, step-zero pass, early stop, interruption/resume, atomic checkpoints, negative/incorrect/malformed/no-EOS outputs, finite loss/gradients/weights, parameter count, scope, and no development/final holdout access.
- Before actual run, verify trusted external owner authorization bound to exact registration/fixture/seed/caps; enforce dedicated aggregate worker-tree containment, wall-time limits, and durable atomic accounting of spent and in-flight budget across crashes and concurrent launches. Current runner/host probes are not enforcement. Do not accept local editable booleans or synthetic tokens as approval.
- Passing only proves memorization/pipeline sanity, not generalization. Failing requires investigation and a separately approved revised protocol. No AMC-002 training until OF-001 has been reviewed.

## 4. Phase 02 — matched objective ablation on direct-byte control

After the predecessor gate and a new registration, compare the existing unmodified two-block direct-byte backbone with identical raw examples, seed initialization, optimizer and sampling schedule when feasible. Retain full next-token CE and answer-only masked CE as controls. Add independently normalized weighted prompt supervision:

```text
P = actual next-byte targets for prompt (excluding padding)
A = actual next-byte targets for separator, answer and EOS
L_prompt = mean(-log p(y_t | y_<t)) over P
L_answer = mean(-log p(y_t | y_<t)) over A
L_weighted = alpha * L_prompt + L_answer
alpha in {0.05, 0.10} (proposed development-only sweep)
L_full = (|P| * L_prompt + |A| * L_answer) / (|P| + |A|)
L_answer_only = L_answer
```

Full-sequence loss is token-count-weighted, not necessarily alpha=1. Normalize groups separately, ensure nonempty relevant groups and record denominators; exclude pads, BOS as a prediction target, and masked labels correctly. Masking the prompt target loss does not prevent gradients flowing through prompt representations. A separate short full-sequence warmup can be tested later as its own arm with the same total budget; do not combine changes without an ablation.

Example: `Q: 7 + 5 =\nA:` -> ` 12<EOS>`. Supervised suffix targets are space, 1, 2, EOS (four targets). For context length 64, a batch of B records has input and target shapes [B,64], logits [B,64,258], and ignored target IDs -100. CE units are nats per supervised symbol. No accuracy or efficiency outcome implied.

Record total examples, non-padding raw bytes, supervised prompt and answer labels, actual optimizer steps, per-group loss, finite and nonzero relevant gradient norms, gradient clipping, and exact generation outcomes. Compare at equal exposure and report actual compute; equal steps do not guarantee equal compute. Use the existing independent development partitions (unseen operand groups, wording, two-digit length probes) without training on any of them. Public 100-prompt diagnostic is an immutable external diagnostic, not training data or a hidden final test. Do not design examples from it.

## 5. Phases 03–04 — architecture and fixed-patch break-even before adaptive patching

Preserve BOTH direct-byte transformer blocks for the reference. A candidate splitting the two blocks into one local-byte block and one global latent block is a risky exploratory redistribution, not the preferred baseline. A one-layer global core may lack multi-hop capacity; pooling, cross-attention, unpooling, and decoder operations consume parameter and compute budget. Prefer the simplest viable local encoder/decoder and keep enough reasoning capacity; report actual unique parameters for all modules including tied/untied heads, position and patch projections, and estimator parameters and storage. Candidate target: at or below historical Micro's 94,528 unique learned parameters, including neural estimator if used; disclose counts and architectural differences against the 90,560 control. No implicit increase.

| Architecture candidate | Purpose |
| --- | --- |
| P0 | Two-block direct UTF-8 control (no compression) |
| P1 | Fixed-size byte patches, e.g. 1/2/4 bytes as separately registered development arms |
| P2 | Entropy-adaptive causal byte patches |
| P3 | Adaptive patches for eligible prompt/context only; single-byte patches throughout the answer suffix, including separators and termination framing |

P3 is a hypothesis; route using only the already consumed explicit prompt boundary and generated prefix. Never inspect the ground-truth answer, future digit, or final answer length. P1 size=1 is a useful wiring sanity control distinct from P0 if the topology differs. All candidates emit the original byte sequence through the same strict codec. Maintain byte boundaries even inside multibyte UTF-8 code points and validate reconstruction after concatenation. Encode BOS/EOS as explicit special IDs, not byte probability classes; specify and test boundary treatment before registration.

### Causal patching

For a frozen, bounded next-byte probability estimator q fitted exclusively on training data, define entropy in bits:

```text
H_i = -sum_{b=0..255} q(b | x_<i) log2 q(b | x_<i)
```

Test strided segmentation before entropy routing. Freeze threshold, minimum/maximum length, end policy, prefix contract, estimator provenance and capacity; a simple smoothed bounded context/count estimator is a proposed first candidate rather than a second large model. Account for estimator table memory and computing probabilities. Use the same causal rules in teacher-forced training and incremental generation. If using hard boundary decisions, do not assume gradients pass through those decisions; begin with frozen routing, let gradients flow through encoder/latent/decoder weights, and register any later differentiable routing study separately.

The decoder may attend to completed **previous** patch latents plus causal within-patch local states; never to a pooled patch representation containing a byte it is currently predicting or a future byte. Test that perturbing unseen suffix bytes does not alter earlier predictions or boundaries; compare teacher-forced and incremental prefix logits and boundary choices; test inter-record/pad isolation, shape parity, strict UTF-8 round trip, non-finite rejection and per-module finite/nonzero gradients. Ensure sufficient intra-patch decoder context for multi-digit answers and EOS. Answer-suffix single-byte routing is a control to avoid decoder blindness but can remove any answer compression benefit.

Synthetic example: eight bytes, min 1, max 4, H threshold 4 bits, constant one-hot next-byte distribution (H=0) -> [4,4] byte lengths, uniform distribution (H=8) -> eight length-1 patches. This demonstrates mechanics, not learned entropy, accuracy or speed.

### Phase 03 exit gate: measure total cost at Micro's real lengths

Compare fixed-size candidates and direct-byte P0 on matched dev cohorts using actual length buckets (including approximate 15–40-byte arithmetic examples; measure distribution rather than assume). Hold examples, answer supervision, context and registered resource budgets consistent; compare exact complete answer scores and matched-exposure resource use at each length. Include local encoder/decoder projections, latent attention, pooling/dispatch, routing, patch counts, padding/ragged overhead, UTF-8/frame handling, end-to-end generation and validation. Report estimated FLOPs per input byte and per complete task with counting convention; separately measure CPU timing and memory on the same host. Storage bytes, FLOP estimates, latency and battery percentage are not joules. A physical joule comparison awaits D001 or equivalent controlled measurement.

Prespecify a meaningful accuracy floor/noninferiority margin, minimum useful efficiency gain, timing protocol, repetitions and uncertainty before execution; no numeric result or threshold is assumed here. Do not promote P2/P3 if fixed patching fails to meet the joint correctness-and-resource gate without a separately preregistered reason to test an alternative. The null result (patching unsuitable at Micro's length/size) is valuable. No claims of existing ragged kernels, WASM SIMD or native INT8.

Reference: Pagnoni et al., [Byte Latent Transformer: Patches Scale Better Than Tokens](https://arxiv.org/abs/2412.09871) (2024). Its much larger models do not establish Micro-scale benefits.

## 6. Phase 05 — abstention, correctness and retention

Appropriate abstention is not achieved by rejecting all outputs. Extend a future rights-cleared synthetic training curriculum in a separate version to pair answerable examples with ambiguous/missing-information prompts that have canonical target `unknown<EOS>`. Keep task distribution and split boundaries explicit. Baseline abstention is included in L_answer as a supervised sequence, not a double-counted auxiliary term.

If weighting is necessary, register example-normalized losses:
```text
L_answer_mixed = mean(w_c * l_answer(example)) / mean(w_c)
```
where c is the known training class (answerable or insufficient information), w_c is a frozen positive class weight, and l_answer is the mean suffix CE for the example. Report class prevalence and weight values. Compare against equal weights; do not reward abstaining on answerable cases. An auxiliary digit-confidence penalty would be an optional separate hypothesis only after baseline class-balanced supervision, with precise probabilities/masks/denominators; do not silently add a second head or double-count unknown labels.

For retention (Phase 06), first investigate direct replay mixing of allowed, hashed training-only anchor examples:
```text
L_train = alpha * L_prompt + L_answer_mixed + lambda * L_replay
```
with L_replay = mean reference-task suffix CE on a disjoint, rights-cleared, previously approved replay subset from training partitions only; lambda >= 0 is frozen before any comparison and lambda=0 is the control. Record the extra exposure, storage and processing. Optional later alternative: mean KL divergence from a frozen prior checkpoint's predictive distribution on defined valid positions of approved training-only replay prompts with matched codec/vocabulary (teacher detached); measure the additional teacher compute. No curvature penalties or invented G4LO formulas in the first experiment. Use independent retention validation/sentinels to detect regression, never train on the final holdout. Calibrate confidence and abstention with separate dev data if supported; model confidence is not proof.

Use the existing backprop governance prototypes as inspiration for bounded scoped updates, explicit authority, checked base hashes, finite deltas, replay/retention gates, cost records, rejection and rollback. They are not production neural optimizer enforcement. If later testing masked parameter updates, verify forbidden coordinates remain exactly unchanged including optimizer state, weight decay and momentum, not just gradients. Do not expose private G4LO semantics.

## 7. Matched hybrid matrix and seed discipline

Keep original AMC-001 dev cohort 44/55/66 and replication cohort 77/88/99 unchanged. Design and architecture search for AMC-002 uses development seed 44; use 55/66 as additional development confirmation under a separately frozen protocol if approved. Do not inspect or use replication scores to choose loss coefficients, patch size, estimator thresholds, architecture or stopping rules.

The existing distinct five-seed hybrid comparison retains **77, 88, 99, 101, 111** as future replication IDs. They are reserved within this hybrid experiment, not asserted globally unused; prior direct-byte results are not fresh matched controls. Freeze all choices, budgets, data, scorer and analysis before hybrid replication. Treat overlapping seed identities across AMC-001 and AMC-002 as different experiment instances with separate initialization/provenance and no rep-tuning; any prior knowledge of results is disclosed. If a truly independent final result is needed, preregister fresh seed IDs and separately blinded data custody.

| Condition | Representation | Independent bounded review | Learned run |
| --- | --- | --- | --- |
| H-A | P0 direct bytes | No | Yes |
| H-B | Selected frozen patch candidate | No | Yes |
| H-C | Exactly H-A raw completions | Yes | No |
| H-D | Exactly H-B raw completions | Yes | No |

Five seeds = ten learned candidates plus ten review-only conditions, not twenty trained models. P1/P2/P3 exploratory development comparisons are additional and not folded into that count. No AMC-002 total step budget has been approved. Parameter, byte exposure, compute, time, and memory comparisons must be explicit; no posthoc best-seed promotion. MathCore may independently validate only supported bounded tasks, never feed labels/answers into raw generation. Report raw exact, assisted acceptance, rejection, and any separately labeled correction as distinct outcomes. Rejection of wrong answers is not model correctness. Include reject-all, always-answer and always-abstain controls.

## 8. Metrics and resource-aware progression

Record exact complete canonical answers with EOS among answerable cases, correct abstentions among unanswerable cases, incorrect numerical emissions, false abstentions, invalid output/UTF-8/termination, coverage and conditional correctness, accepted-correct and accepted-incorrect counts. Report all denominators and per-seed distributions. Use frozen scoring, no repair; preserve original public 100-prompt benchmark separately from AMC-001/002 development axes. Independently score unseen operand groups, templates and lengths. Do not claim unbiased final generalization from visible development data. The final holdout remains isolated. No automatic scaling: preserve the previously discussed 25/100 initial diagnostic objective (historically failed) and the stronger 75/100 per selected development seed before size-increase consideration as distinct founder gates; do not transform AMC dev denominators into /100.

| Phase | Gate (all proposed unless inherited) |
| --- | --- |
| 01 | OF-001 execution supervision + 16/16 overfit under immutable registration |
| 02 | Matched objective ablation and model-only correctness generalization |
| 03 | Fixed-patch causal/gradient tests; joint exact-accuracy and compute/resource break-even |
| 04 | Adaptive routing and protected-answer ablation only after Phase 03 review |
| 05 | Balanced abstention and useful coverage; raw outputs independently scored |
| 06 | Retention/replay, controlled governed updates, regression/rollback; freeze hybrid spec and authorize replication separately |
| 07 | Quantization only after meaningful F32 correctness, then device profiling and possible downscaling |

Use correct complete answers per measured joule = N_correct / E_total (assuming positive E), and joules per correct answer = E_total / N_correct (undefined/infinite for zero successes). Define device vs workflow boundary and include routing, all failed attempts/retries, review and escalation where applicable. Report treatment of idle baseline and physical measurement uncertainty, temperature and throttling. Never infer joules from battery percentage, file size, FLOP estimates or speed. Physical iPhone telemetry/energy/thermal measurements remain unknown.

## 9. Checkpoint scope and next work

This is documentation only, not authority for training. The sole new path is this Markdown spec. All numerical training and code-test results above are recorded historical findings; no new tests, model inference, optimizer steps, device measurement, holdout access, source/runtime changes, weight changes, publication of a trained model, site deployment, or 55-checkpoint queue unlock occurred. Do not run the root test suite for this doc-only write if it would exercise locked training/holdout paths. Verify the saved document against this proposal and the immutable base/registration; the resulting Git commit/blob identity will provide the checkpoint provenance. No private data or output logging.

Next authorized engineering request (separate from this checkpoint): design and test OF-001 scheduled generation evaluation/first-pass stopping and trusted execution containment integration using synthetic fixtures; preserve registration and all evidence, report exact tests and blockers, and seek distinct owner approval before any real optimizer step.

**Probability proposes. Mathematics validates. Backpropagation learns. Human authorizes. Battery is truth.**
