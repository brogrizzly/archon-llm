# Archon

Archon is local-first, human-governed agentic software in development. It is
designed to process information, reason, propose actions, and operate within
deterministic, mathematically defined constraints. Its probabilistic language
and reasoning engine, **Archon LLM**, is one component—not the entire system.
**Anchor** is the deterministic computational foundation.

> **Public description:** Archon is agentic software built around the principle
> that artificial intelligence should be inspectable, resource-aware,
> mathematically constrained, and accountable to the human operating it.

The project is curiosity-driven open-source research, not a commercial venture:
“The goal isn’t to make money though, the goal is to do something cool.” It
prioritizes original mathematics, experimentation, learning, accessibility,
ordinary hardware, transparent evidence, and enjoyment. Industry applications
are possible research outcomes, not sales targets or product commitments.

This is the intended architecture, not a claim that a complete agent exists.
See the [5 December 2026 positioning checkpoint](docs/archon-positioning-2026-12-05.md)
for current implementation boundaries.

> **Status: prototype.** This repository contains a small independently
> initialized BPE pipeline pilot and a separate direct UTF-8 synthetic
> evidence experiment. The latter did not meet its predeclared 9/10 pair
> accuracy target. Neither is a general-purpose or released model. The
> proposed 2B configuration remains unapproved. Anchor's G4LO formula is
> recorded, while its execution semantics remain incomplete.

## Latest research — 2 January 2027: Resource-bounded reversible learning

[Visit the public Archon research portal](https://archon-llm.replit.app/) ·
[Research records](docs/research/) ·
[Stage 05 review branch](https://github.com/brogrizzly/archon-llm/tree/research/2027-01-02-stage05-resource-bounded-v0.3)

> **How little intelligence is sufficient to accomplish a useful task reliably?**

Archon is investigating correctness and calibrated abstention at small model
scales, with deterministic rollback, causal unlearning, and explicit
resource limits. The direction is synthetic matrices first, then a proposed
~50,000-parameter Nano experiment, then Micro-scale work only if the
registered gates permit it. This is a research roadmap, not a release schedule.

| Date | Research checkpoint | Evidence and limits |
| --- | --- | --- |
| 2 Jan | [Stage 05 resource-bounded reversible learning v0.3.1](https://github.com/brogrizzly/archon-llm/blob/38ce56048bc9e3a5ab26edbeddb8dde867b93444/docs/research/2027-01-02-stage05-resource-bounded-reversible-learning-v0.3.md) | Proposal with 17/17 reported synthetic scaling/arithmetic checks. Dimensionless transition coordinates, positive reference scales, explicit metric matrices, uncertainty propagation, and fail-closed resource gates. |
| 2 Jan | [2×2 and 4×4 synthetic matrix laboratory v0.1](https://github.com/brogrizzly/archon-llm/blob/6302bfb69eccb9a6d7527f952ac956e32c6e18f7/docs/research/2027-01-02-stage05-synthetic-matrix-lab-v0.1.md) | Exact toy arithmetic: naive delta subtraction leaves Frobenius errors of 5 and √2 respectively. These illustrate causal dependence, not achieved model unlearning. |
| 2 Jan | [Matrix candidate archive and v0.2 verification plan](https://github.com/brogrizzly/archon-llm/blob/95263dc32220be0c827aafaf08d68a7fd75e1941/docs/research/2027-01-02-stage05-matrix-candidate-review-v0.2-plan.md) | The supplied Python candidate reported 10/10 of its own checks; independently running and hardening it remains pending. |
| 1 Jan | [Governance and experimental boundaries](https://github.com/brogrizzly/archon-llm/blob/ef986ba93cf7e97b4e79ec3c160eca4613b414e6/docs/research/2027-01-01-boundaries-and-governance-index.md) | 24/24 artifact hashes and 95/95 reported model-free tests. R4 remains unexecuted; execution authority and hardened containment remain outstanding. |
| 1 Jan | [AMU-001 selective unlearning v0.1](https://github.com/brogrizzly/archon-llm/blob/ef986ba93cf7e97b4e79ec3c160eca4613b414e6/docs/research/2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md) | Proposed minimum-displacement/Jacobian approach; no model unlearning result. |
| 1 Jan | [Public portal consolidation](https://github.com/brogrizzly/archon-llm/blob/3adfe77b2875d536971c863f5bcb46f8a0fff68a/docs/research/2027-01-01-public-portal-consolidation.md) | 38/38 unique website acceptance scripts passed in the review environment. Not a new production deployment or physical-device validation. |
| 31 Dec | [Public portal functional audit](https://github.com/brogrizzly/archon-llm/blob/730f1381e194be7a1f6a5df79e327a80e5d055ee/docs/research/2026-12-31-public-portal-functional-audit.md) | Dated website and release-gate evidence, separate from model capability. |
| 30 Dec | [AMC-001 R3 seed-55 report](docs/research/2026-12-30-amc-001-r3-seed55.md) | One exploratory run, 500 updates, **0/16 strict exact**, **16/16 separator-inclusive diagnostic** from step 100. Strict gate not met; no generalization claim. |

### Stage 05: mathematical and hardware boundary

- Normalize each transition displacement by a positive reference scale with
  compatible units before applying a dimensionless metric. An Archon-specific
  transition profile is not a new operational definition of G4LO's
  original six coordinates.
- Use a symmetric positive-definite metric for the proposed distance and
  explicit hard constraints for eligibility. Missing required telemetry is
  unknown, not zero. Numerical uncertainty can be propagated with the
  proposed bound `b_(t+1) ≤ L_t b_t + u_t` when its assumptions are justified.
- Distinguish exact parameter restoration, full training-state restoration,
  and causal reconstruction from a verified base. Recompute dependent
  descendants instead of blindly subtracting old deltas.
- Track compute, storage, memory, precision and rollback overhead separately.
  Physical energy is unknown until measured in joules; no battery-percentage
  substitution or edge-device efficiency result is claimed.

### Current execution gates

- AMC-001 R4 is blocked and unexecuted (0/32 registered candidate calls);
  AMCA V1–V6 model outcomes are unverified. The frozen 16-example overfit
  fixture, weights, strict scoring and held-out restrictions remain in force.
  R3's one-use exploratory permission is not reusable.
- The 26,400-step continuation remains locked. No parameter expansion,
  additional training, held-out access, or deployment is authorized here.
- The Stage 05 candidate requires independent synthetic verification, full
  optimizer-state restoration checks, causal lineage checks, fixed
  quantization comparisons, and reproducible resource accounting before
  advancing. G4LO's private runtime remains outside the public repository.

**Provenance:** This 2 January README refresh summarizes existing dated
records. The newer research and portal records are linked at their recorded
commits; they are not all merged into `main`. No new experiment or deployment
was performed for this documentation update.

**Assimilate before you accumulate. Battery is truth.**

## Historical research — 29 December 2026: Learning without forgetting

[Visit the public Archon research portal](https://archon-llm.replit.app/) ·
[Stage 05 rollback and EWC review (#14)](https://github.com/brogrizzly/archon-llm/pull/14) ·
[Retention-constrained Pareto review (#15)](https://github.com/brogrizzly/archon-llm/pull/15)

![December 29 Stage 05 infographic: EWC protects prior learning, deterministic rollback restores toy state, uncertainty gates reject adjustments, and the Pareto selector filters eligible trade-offs. Four synthetic arms and their results are given in the table below.](docs/research/artifacts/2026-12-29-learning-without-forgetting.webp)

Archon is investigating how small neural networks can acquire useful knowledge
without unnecessarily damaging prior learning. The Stage 05 research combines
Elastic Weight Consolidation (EWC), complete toy-state rollback, uncertainty
gates, and a deterministic retention-constrained Pareto selector. The synthetic
rollback/EWC review (PR #14) has since merged into `main`; the separate
Pareto review (PR #15) closed without merging. Neither establishes integrated
training or improved Archon model capability.

| One-seed synthetic squared-loss comparison | Prior loss | New loss | Retained / attempted |
| --- | ---: | ---: | ---: |
| A — AdamW | 0.3504 | 0.1097 | 12/12 |
| B — AdamW + EWC | 0.3368 | 0.1177 | 12/12 |
| C — AdamW + rollback | 0.1426 | 0.3088 | 7/12 |
| D — EWC + rollback | 0.1415 | 0.3106 | 7/12 |

Lower loss is better on both axes. The registered prior-loss ceiling is
\(0.160\). C and D pass that loss ceiling; A and B do not. Compare within
matched accepted-update cohorts. C is a provisional loss-only pick among the
seven-accepted cohort with the risk gate inactive; D retains slightly better
on this fixture. This single-seed trade-off does not identify an optimal model
or prove better retention. The complete selector correctly returned **no
configuration** in all 12 populated cells of the post hoc review grid;
six cells had no run. Required per-update risk telemetry was missing.

**Reported focused verification:** 14/14 Pareto tests, 19/19 rollback tests,
14/14 earlier reference tests (separate suites), and 217 protected hashes
matched. No actual Archon training, inference, model-weight changes or held-out
reads were authorized or reported for these scoped experiments. Exact-answer
accuracy, abstention, physical memory and energy are unknown; no measured
four-dimensional frontier exists.

- [Dated implementation report](https://github.com/brogrizzly/archon-llm/blob/7e71f298cab4885c19c42d1b241ab0155c0093d4/docs/research/2026-12-29-stage-05-ewc-rollback-implementation.md)
- [Pareto review and evidence](https://github.com/brogrizzly/archon-llm/blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/2026-12-29-stage-05-pareto-review.md)
- [Cited research specification](https://github.com/brogrizzly/archon-llm/blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/2026-12-29-stage-05-pareto.md)
- [Machine-readable selection results](https://github.com/brogrizzly/archon-llm/blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/artifacts/2026-12-29-stage05-pareto/selection-results.json)
- [Selection evidence manifest](https://github.com/brogrizzly/archon-llm/blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/artifacts/2026-12-29-stage05-pareto/manifest.json)

Next (as of this checkpoint): preregister a bounded synthetic telemetry refinement, record risk for
every attempted update, and evaluate matched configurations without weakening
the retention, uncertainty or resource gates. AMC-001 remains blocked and
AMC-002 remains proposed. See the current gates above. Build smaller, prove correctness, measure efficiency.

Infographic: owner-provided December 29 design; web-optimized 1536 × 1024
WebP, SHA-256 `fcca87920d8095f9e431c8eb02706466838d7b28a5a91c1ded333a04c5ededcc`.
The artwork and the table summarize the source-reported evidence; no new
research test was run for this documentation update.

**Assimilate before you accumulate. Battery is truth.**

## Historical research baseline — 27 December 2026

This consolidation keeps the research proposals separate from completed
evidence. The December 25 AMC-001 execution-hardening checklist and AMC-002
correctness-first hybrid proposal are documentation only. AMC-002 is not
preregistered or run; its first gate remains the separately proposed AMC-001
seed-44 overfit check. The December 27 Stage 05 cumulative-uncertainty v0.2
proposal is also not implemented or execution-authorized. Its signed event and
uncertainty contract does not change the existing Stage 05 v0.1 implementation.

**Verified historical evidence:** keep the December 16 BPE 0/100 exact answers
separate from 77/100 raw-completion agreement, and from the direct-UTF-8
11-seed validation total of 395/528. These are different tasks and protocols.

**Proposed:** AMC-002 matched byte-learning and hybrid conditions; Stage 05 v0.2
synthetic cumulative-uncertainty fixture.

**Blocked:** any real AMC execution still requires trusted registration-bound
owner authorization and independently enforced aggregate worker-tree limits.
The 55-checkpoint / 26,400-step queue remains locked; no holdout access,
parameter scaling, training, or energy/device result is authorized here.

**Incomplete:** current task records still list AMC safeguards and portal
prerequisites as active or parent-blocked. The December 24 site audit remains
headless-browser evidence only; physical iPhone/Safari and VoiceOver checks are
not complete. See the [27 December consolidation report](docs/research/2026-12-27-consolidation-sprint.md)
for branch/PR/task status and verification.

## Historical research checkpoint — 19 December 2026

The December 19 research direction is **Quantum Needle of Edge AI**: a
falsifiable study of narrow, verifiable capability under consumer-device
resource constraints. “Quantum Needle” is a metaphor, not a quantum-computing
claim or a new model. The website Evidence route includes the selected
infographic, a text equivalent, measurement definitions, and the proposed
research scope.

The isolated AMC-001 CPU runner is implemented but remains fail-closed: its
registration is still `draft`, execution authority is false, and no AMC-001
optimizer step or candidate inference ran. The required root regression suite
did run 14 existing optimizer steps in temporary pilot fixtures; the browser
suite exercised existing smoke-test inference. Neither touched AMC-001 or
changed public weights. The runner validates the frozen 16-case
overfit set, 85-case training split, three development splits, codec and
parameter-count contracts, deterministic initialization, answer-only masking,
causal logits, checkpoint provenance/resume, and candidate budget. The proposed
matrix remains 24 candidates (two codecs × two loss objectives × six seeds),
at most 500 proposed steps per candidate and 12,000 proposed steps total.
Development seeds are 44/55/66; replication seeds 77/88/99 require separate
review. These mechanics tests are not model-accuracy results. The public
100-prompt diagnostic and ungenerated final holdout remain outside training and
tuning; the 55-checkpoint queue and 2B candidate remain locked/unapproved.

The hybrid plan remains 20 conditions (10 model candidates and 10 review-only
conditions) over seeds 77/88/99/101/111. Its relationship to G4LO MathCore,
ProofGate, Ledger, and human authority is conceptual, not a verified integration
or change to Anchor or the separate G4LO product. Historical 0/100 exact
numeric answers and 77/100 output agreement are distinct from the separate
395/528 direct UTF-8 validation task. Battery, energy, thermal, and physical
iPhone measurements remain unknown. See the [December 19 research checkpoint](docs/research/2026-12-19-research-and-testing.md)
and [implementation verification record](docs/engineering/2026-12-19-research-and-testing-implementation.md).

## Historical correctness checkpoint — 16 December 2026

The 16 December host diagnostic re-ran the fixed 100-prompt F32 / INT8-stored
comparison: 77/100 complete token sequences matched and 23 changed. Exact
independent fixture-answer scoring was 0/100 for each variant and for the
bounded block-only INT8 intervention. These synthetic prompts are diagnostic
validation, not untouched final-test evidence; agreement is not accuracy. The
embedding and LM head are tied, and the existing row-wise scales already equal
per-output-channel quantization, so neither was misrepresented as an independent
comparison. The full per-prompt report and raw outputs are in
[`2026-12-16-int8-drift-audit.json`](docs/research/artifacts/2026-12-16-int8-drift-audit.json).
Ten representative failures now have byte, BPE-token, per-step top-logit,
completion, and scorer traces in
[`2026-12-16-ten-case-correctness-trace.json`](docs/research/artifacts/2026-12-16-ten-case-correctness-trace.json).
The verifier compares complete normalized completions, not extracted answer
spans; none of the F32 or INT8-stored outputs contains a numeric answer. The
host path invokes neither MathCore nor ProofGate.

Three zero-dependency synthetic gate canaries exercised UNLOCK, ITERATE, and
STOP; a conflicting STOP/UNLOCK case resolved to STOP. They do not authorize
execution or provide scientific validation. ABL-0001 remains a draft, H001–H005
remain untested, held-out data was not used, and the 55-checkpoint / 26,400-step
queue remains locked. Hashes and preservation references are in the
[16 December checkpoint](docs/research/2026-12-16-benchmark-and-ablation-canary-checkpoint.md)
and its [external artifact hash manifest](docs/research/artifacts/2026-12-16-artifact-hashes.json).
The separate
[correctness and consolidation checkpoint](docs/research/2026-12-16-correctness-and-consolidation-checkpoint.md)
preserves prior artifacts, explains why the 395/528 direct UTF-8 validation
result is not comparable, and records that this BPE pilot was not
instruction-tuned.
The [show-your-work standard](docs/research/2026-12-16-show-your-work-standard.md)
now applies to every Archon change. It uses the existing Evidence, Labs, Math,
and dated-artifact conventions and records the December 16 correctness,
rollback, synthetic-canary, and WebGPU availability results without adding an
engine or turning missing measurements into zero.

The homepage now introduces the research aims before the detailed evidence.
The Labs now records browser-stage timing into a user-triggered local JSON
export. A three-pair validation in automated headless Chromium exercised the
profile and export, but its numeric browser samples were not retained as dated
research evidence; this was not a verified desktop run. Browser session scope
remains unverified; physical iPhone measurements remain unavailable, and
historical host timings are not browser or device results. The PWA suite passed
mobile/desktop route checks with and without JavaScript, browser-local
generation, and offline rollback. The rollback test now activates the target
tab before pointer input; the patch returns to the unchanged 16-token baseline.
No training, held-out access, publication, or GitHub push was performed for
this checkpoint.

The latest work consolidates existing components and prepares measurements; it
does not add another engine. AnchorCore is present; FileAnchorLedger uses Node
file and crypto APIs and is not connected to browser inference. No canonical
G4LO MathCore, ProofGate, or Watch integration is present in this checkout. The
public BPE path does not invoke the ragged reducer, so ragged/SIMD optimization
remains deferred. A separate optional WebGPU matrix-projection experiment is
documented below.

The existing D001 notebook now records a proposed physical-iPhone baseline:
matched F32 and INT8-stored files/workloads, offline status, repeated cold and
warm trial identifiers, and output agreement separate from accuracy. It remains
a manual recorder; actual phone runs are still required. Battery and elapsed
time remain proxies, not joules.

The five-seed hybrid plan for 77, 88, 99, 101, and 111 remains proposed.
Pairwise contrasts isolate BPE versus fixed bytes, fixed bytes versus byte
novelty, and byte novelty versus proposed Shannon-entropy patches. Held-out data
stays isolated. The 55-checkpoint / 26,400-step queue remains locked. Read the
[15 December consolidation and measurement checkpoint](docs/research/2026-12-15-consolidation-and-measurement-checkpoint.md).

The optional WebGPU experiment now runs WGSL matrix projections against the
existing JavaScript CPU implementation for the verified 94,528-parameter BPE
pilot. It decodes row-wise INT8 bytes on demand and accumulates in FP32; attention,
normalization, activations, and token selection remain on CPU. The default public
inference path is still CPU-only. No full-GPU model, native INT8 arithmetic,
physical iPhone result, energy result, or 2B allocation is claimed. See the
[15 December WebGPU forward-path record](docs/research/2026-12-15-webgpu-forward-path-prototype.md).
The 16 December headless Chrome check had no WebGPU adapter: shader pipelines
were not compiled, no GPU dispatch occurred, and CPU fallback is not GPU
inference verification.

The 2,013,399,040-parameter candidate is counted but untrained. Theoretical
weight-only arithmetic is 8,053,596,160 bytes at four bytes per parameter or
2,013,399,040 bytes at one byte per parameter; these are not artifact sizes or
measured memory.

## Historical host profile — 14 December 2026

The public BPE inference path does not call a ragged segment reducer. On one
host, the shared JavaScript runtime recorded five-run warm total medians of
21.18 ms (F32) and 20.44 ms (INT8-stored); the independent Python path recorded
19.45 ms warm, with 18.43 ms spent in model forward calls. These host profiles
are not browser-stage, iPhone, energy, or peak-memory measurements. No
ragged-kernel optimization is supported by this evidence. The homepage Amdahl
explorer uses hypothetical inputs only; its default values are not Archon
measurements. A WASM SIMD prototype is blocked by the absence of a WASM
toolchain. See the [dated profile and stage details](docs/public-bpe-quantization-pilot.md#14-december-2026-profile-addendum).

The inference suite passed 124/124 checks, and the targeted ragged-browser
benchmark passed with no network requests or browser errors. The full PWA
browser suite passed the four routes at mobile and desktop sizes with and
without JavaScript, and completed one user-triggered local generation; it then
failed at the offline-rollback assertion for restoring the immutable baseline
runtime cap. Physical iPhone behavior remains untested. Full details are in the
[14 December research addendum](docs/research/2026-12-13-archon-research-checkpoint.md#14-december-2026-inference-profile-addendum).

The standard-library-only [Ablation Engine v0.1](docs/research/2026-12-14-ablation-engine-v0.1.md)
records five unproven hypotheses and keeps ABL-0001 in draft. It does not invoke
inference or training. Its dataset, model, seeds, runtime, budgets, and output
measurements remain unselected; the 11-seed baseline hash is verified unchanged.
On 15 December, GitHub `main` and `site/december-12-audit` were synchronized at
`32a6939`, with all local branches pushed. The new 15 December consolidation
checkpoint and recorder changes are workspace-only and have not been pushed or
published.

## Historical research checkpoint — 13 December 2026

Lead with two equal tracks: learning quality and efficient computation. The
eleven-seed direct UTF-8 report is **validation-only**: 395/528 exact answers,
132/264 complete pairs, and two numeric outputs for unknown values. The archived
manifest marks Seed 55's 600-step investigative reproduction complete, with
matching start, selected, and selection-record hashes. A separate baseline
retraining is not verified; the reproduction did not use held-out data, so the
historical 7/10 test score has no fresh retest.

The ragged tensor result is a reconstructed JavaScript CPU reference: 15/15
acceptance fixtures, 7/7 hardening suites, and 256,296 packed versus 526,336
dense bytes for one specified workload. It is not WASM SIMD, real WebGPU, full
model inference, or an energy/iPhone measurement. Fixed-length patches,
causal byte novelty, and proposed Shannon entropy boundaries remain distinct.

The next work is queued, not launched: five checkpoint positions through 2,400
steps for each of eleven seed plans, plus matched hybrid/non-hybrid runs for
seeds 77, 88, 99, 101, and 111. A new held-out evaluation and fixed corpus,
parameter budget, learning rate, training budget, and quantization method are
required within each pair. The D001 iPhone notebook records manual evidence but
does not run inference or invent measurements. Read the [dated research
checkpoint](docs/research/2026-12-13-archon-research-checkpoint.md) and the
[current research plan on the website](/evidence/#current-research-plan).

## Central research question

> “Can a bunch of little AIs working together do the job of one big AI without
> burning as much electricity?”

We are testing the hypothesis that small models running on personal devices can
share intelligence to complete a task with less total electricity. This has not
been proved; coordinating models could use more energy. Distributed execution,
shared intelligence, and lower total energy are research questions, not claims
about current Archon capabilities.

## Project areas

- [`anchor/`](anchor/README.md) — the mathematical specification and
  deterministic core for Anchor.
- [`archon/`](archon/README.md) — candidate configuration and independent
  tokenizer/model training code.
- [`docs/`](docs/) — project scope, model card, pilot evaluation, roadmap, and
  the [three-seed pilot and offline-device paper](docs/three-seed-pilot-and-offline-device-paper.md).
- [`docs/anchor-mathematics.md`](docs/anchor-mathematics.md) — the supplied
  G4LO formula, the separate normalized 3–4–5 test fixture, and unresolved
  meanings.
- [`docs/g4lo-trust-boundary.md`](docs/g4lo-trust-boundary.md) — the owner’s
  plain-language G4LO trust principle and the human authorization boundary.
- [`docs/archon-math-reference.md`](docs/archon-math-reference.md) — the
  static-safe, five-part math cards and evidence boundaries, also available
  from the website at `/math/`.
- [`docs/archon-math-glossary.md`](docs/archon-math-glossary.md) — the
  canonical one-sentence glossary for Archon, Anchor, G4LO, and the pilot.
- [`docs/archon-positioning-2026-12-05.md`](docs/archon-positioning-2026-12-05.md) —
  owner-approved system identity, component roles, design objectives, and
  prototype limits.
- [`docs/archon-industry-applications-2026-12-06.md`](docs/archon-industry-applications-2026-12-06.md) —
  dated industry strategy hypotheses, possible measurements, and explicit
  boundaries; it is not a ten-feature implementation backlog.
- [`docs/static-reading-layer-acceptance-gate.md`](docs/static-reading-layer-acceptance-gate.md) —
  the permanent boundary and measurable release gate for readable static pages,
  interactive labs, and local runtime assets.
- [`docs/archon-epistemic-ledger.md`](docs/archon-epistemic-ledger.md) — what
  is established, implemented, source-reported, proposed, or still unverified.
- [`docs/archon-2b-parameter-ledger.md`](docs/archon-2b-parameter-ledger.md) —
  the checked parameter count for an unapproved, untrained model proposal.
- [`docs/brand-assets.md`](docs/brand-assets.md) — approved local Morgan Software
  & Systems artwork and future header-mascot behavior.
- [`docs/utf8-byte-direction.md`](docs/utf8-byte-direction.md) — the planned
  next representation and device-validation direction.
- [`docs/four-arm-byte-research-protocol.md`](docs/four-arm-byte-research-protocol.md) —
  a proposed, not-yet-run BPE/UTF-8-byte research design, gated on physical
  iPhone acceptance.
- [`docs/archon-webgpu-wasm-research-direction-2026-12-08.md`](docs/archon-webgpu-wasm-research-direction-2026-12-08.md) —
  the dated browser CPU/WASM/WebGPU backend matrix, proposed comparison stages,
  measurement boundaries, and current blockers.
- [`docs/research/archon-int4-research-directions-2026-12-08.md`](docs/research/archon-int4-research-directions-2026-12-08.md) —
  dated INT4 control/model research tracks, theoretical raw-size math, and
  compatibility, quality, energy, and physical-device gates. The Evidence page
  includes a no-download nibble-packing explainer.
- [`docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md`](docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md) —
  the One Triangle interface audit, strict input contract, deterministic and
  adversarial evidence, actual local BPE comparison design, mandatory
  clean-environment reproducibility contract, pinned model hashes, explicit
  tolerances, 18 acceptance tests, and pending independent and physical-device
  replication.
- [`docs/research/direct-utf8-pilot-postmortem-2026-12-08.md`](docs/research/direct-utf8-pilot-postmortem-2026-12-08.md) —
  the direct UTF-8 counting pilot's observed failures, unknown cause,
  hypotheses, and proposed controlled ablations.
- [`docs/research-review-001.md`](docs/research-review-001.md) — curated sources,
  research goals, and limits on transferring literature or device claims to
  Archon.
- [`docs/private-offline-milestone.md`](docs/private-offline-milestone.md) —
  Safetensors integrity, browser-local inference parity, and remaining phone
  checks.
- [`docs/archon-iphone-chat-dock.md`](docs/archon-iphone-chat-dock.md) —
  the workspace-only local chat dock, privacy controls, browser tests, and
  physical iPhone acceptance steps.
- [`docs/archon-day27-mobile-bridge.md`](docs/archon-day27-mobile-bridge.md) —
  the bounded prompt envelope and local proposal receipt, including its
  idempotency, privacy, and physical-validation limits.
- [`docs/backpropagation-lab-v0.1.md`](docs/backpropagation-lab-v0.1.md) —
  the scalar calculus lesson and current Backpropagation stage summary.
- [`docs/research/archon-backpropagation-stages-01-07-v0.1.md`](docs/research/archon-backpropagation-stages-01-07-v0.1.md) —
  complete two-weight derivations, F32 patch proofs, signed quantization,
  resource constraints, reproducible results, tests, and pending iPhone gate.
- [`docs/research/december-7-master-traceability.md`](docs/research/december-7-master-traceability.md) —
  request-by-request status, evidence, deployment boundary, and exact remaining
  gaps for the December 7 research and release work.
- [`docs/research/december-10-consolidation-and-site-repair.md`](docs/research/december-10-consolidation-and-site-repair.md) —
  browser-local inference repair, dated workspace verification, production API
  blocker, and physical-device acceptance still pending.
- [`docs/research/2026-12-12-website-visual-audit.md`](docs/research/2026-12-12-website-visual-audit.md) —
  dated navigation, accessibility, responsive-layout, Bigfoot social-preview,
  and production-parity evidence.
- [`docs/research/2026-12-13-archon-research-checkpoint.md`](docs/research/2026-12-13-archon-research-checkpoint.md) —
  current validation scope, exact Seed 55 artifact reproduction, ragged CPU
  limitations, proposed matched experiments, and D001 measurement protocol.
- [`docs/public-bpe-quantization-pilot.md`](docs/public-bpe-quantization-pilot.md) —
  F32 versus experimental INT8 files, host output changes, and phone-test limits.
- [`AGENTS.md`](AGENTS.md) — contributor governance and evidence status; not a
  compliance attestation.
- [`threat_model.md`](threat_model.md) — prototype trust boundaries and
  security guarantees.
- [`docs/works-cited.md`](docs/works-cited.md) — MLA 9 reference and source credit.
- [`docs/4lo-bibliography-review.md`](docs/4lo-bibliography-review.md) — a
  curated map of 4LO's wider AI, math, systems, and energy references, distinct
  from Archon's bounded formula exercise within the wider G4LO environment.

## Historical component baseline — December 2026

| Area | Status |
| --- | --- |
| Project name and relationship | Archon is agentic software in development; Archon LLM is one component and Anchor is its deterministic foundation |
| Anchor formula | G4LO formula supplied; `Pi`, numerator semantics, and numeric policy unresolved |
| Large architecture | Candidate count 2,013,399,040 matches the config and implementation; not approved or trained |
| Small training pipeline | Reproducible two-layer CPU pilot, independent byte-BPE tokenizer, random initialization |
| Direct UTF-8 evidence experiment | Three CPU seeds trained; held-out complete-pair scores 5/10, 2/10, 3/10; target not met |
| Eleven-seed direct-byte follow-up | 395/528 exact answers and 132/264 complete pairs on frozen validation only; no new held-out test |
| Seed 55 reproducibility | Start/selected checkpoint and selection-record hashes match; no held-out retest |
| Ragged tensor reference | Reconstructed JavaScript CPU workload: 15/15 fixtures, 7/7 hardening suites, 256,296 packed vs 526,336 dense bytes |
| Hybrid comparison | Proposed seeds 77/88/99/101/111 with matched non-hybrid controls; not run |
| Industry applications | Ten prospective uses are hypotheses, not sales targets; no industry outcome is established |
| Pilot data | Tiny project-authored fixture; public CC0 1.0 release confirmed |
| Evaluation | Held-out token loss/perplexity measured; not a language-capability benchmark |
| Pilot artifacts | Tiny 94,528-parameter smoke-test bundle included under CC0 1.0 |
| Browser-local public demo | Workspace homepage runs the real BPE pilot after a user action; the published site still needs a new release |
| Website synchronization (13 December) | GitHub `main` and `site/december-12-audit` were at `8cafb59`; local site branch had three local commits and uncommitted checkpoint edits; no push for this checkpoint |
| Production website identity (13 December) | Public `build-info.json` reported `1331101d8477`; Bigfoot social asset returned HTTP 200. Current December 13 workspace changes are not in that build. |
| Production Python endpoint | `POST /api/archon/demo` returned `503 INFERENCE_UNAVAILABLE` on 10 December 2026; root cause remains unconfirmed |
| Dynamic Patching V0.1 | Workspace Device Lab prototype: local data overlays, fixed math correction, and a lower-only BPE token cap; no weight changes |
| Backpropagation Lab V0.1 | Stages 01–07 deterministic scalar/two-weight/patch/quantization/resource fixtures; no model training or model-weight promotion |
| Full-scale or production weights | None |
| 49-record manual-corpus pilot | Three 80-step CPU seeds completed; owner-authorized CC0 archive published separately |

The December 1 public pilot handoff added explicit corpus splits and paired
per-entry checkpoint scoring. The owner confirmed public redistribution rights
and authorized the corpus and derived weights under CC0 1.0. The complete
[source and run archive](https://github.com/brogrizzly/archon-llm/releases/tag/owner-authorized-pilot-2026-12-03)
is also linked from
[`docs/i-chin-ching-corpus-pilot.md`](docs/i-chin-ching-corpus-pilot.md) and
[`archon/configs/i-chin-ching.json`](archon/configs/i-chin-ching.json).
The phone-build handoff is recorded in
[`docs/archon-phone-build-2026-11-10.json`](docs/archon-phone-build-2026-11-10.json).

The separate direct UTF-8 evidence pilot uses only frozen, project-authored
synthetic pairs. Its selection, full start/selected test outputs, and manual
preview checks are summarized in
[`docs/evidence-pilot-evaluation.md`](docs/evidence-pilot-evaluation.md);
weights and the full report are included in the linked reproducibility archive.

## Static reading and interactive lab boundary

The website has two distinct layers: a readable, semantic guide and an
executable laboratory. Core explanations, equations, variable definitions,
glossary, research evidence, and limitations must be present as ordinary HTML
(with MathML where useful) and remain readable without JavaScript. Interactive
inference, clipboard/voice controls, benchmarks, MathCore/Vault/Ledger
experiments, and model weights must load only when a visitor chooses or reaches
the relevant lab; weights require a separate explicit action. After explicit
installation, the offline laboratory must continue to work without a silent
remote fallback.

Treat the acceptance gate in
[`docs/static-reading-layer-acceptance-gate.md`](docs/static-reading-layer-acceptance-gate.md)
as a permanent design constraint. Every release report records actual initial
transfer and JavaScript bytes, paint/startup timing, no-JavaScript readability,
offline behavior, phone-layout and accessibility results, and whether each
observation came from browser automation or a physical device. The math guide
uses five parts—**Explain, Define, Calculate, Test, Disclose**—and keeps
unresolved semantics explicit.

The homepage also provides a translated, five-stage **Discover → Understand →
One Triangle → Inspect → Experiment** journey. Beginner, intermediate, and
technical reading levels change the explanation and the page controls: beginner
opens a guided glossary entry, intermediate shows the triangle derivation, and
technical exposes the strict JSON/UTF-8 contract and a Device Lab link. Stage
progress, reading level, and glossary state persist locally. Generated semantic
HTML keeps the lessons and glossary readable without JavaScript; the probability
and model-size interactions are simulations, not live inference. The
[One Triangle software experiment and evidence checkpoint](docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md)
are linked from the website's Labs and Evidence routes. See
[`docs/archon-learn-journey-2026-12-08.md`](docs/archon-learn-journey-2026-12-08.md)
for the content boundary, historical evidence, and release status.

The One Triangle lab's optional actual-inference mode reuses the already-loaded,
SHA-256-verified public BPE F32 and experimental INT8-stored bundles in one
browser worker. The INT8 weights are dequantized for floating-point compute.
The model proposes candidate area/perimeter values; deterministic geometry
checks them independently. Output agreement is not correctness. An explicit
human decision labels the evidence only and does not commit state. Evidence is
page-memory-only until a user exports JSON; no raw prompt or output text is
included. Browser offline tests are not physical iPhone Safari evidence.

The workspace homepage now uses the same genuine browser-local BPE pilot rather
than depending on the Python endpoint. A fresh Chrome/155 workspace run retrieved
the pinned model files after the user pressed **Generate**, verified and loaded
them, and returned actual model output. That output is experimental, not a
quality result. The public Python endpoint returned `503 INFERENCE_UNAVAILABLE`
during the historical December 10 check; its root cause remains unconfirmed.
On December 13, public `build-info.json` reported commit `1331101d8477`, and the
canonical Bigfoot social image returned HTTP 200. The current December 13
research and Device Lab changes are not in that build. See the
[December 10 consolidation checkpoint](docs/research/december-10-consolidation-and-site-repair.md)
and [December 13 research checkpoint](docs/research/2026-12-13-archon-research-checkpoint.md).

The workspace Device Lab also contains a bounded Dynamic Patching V0.1
experiment. It validates local JSON data, requires a separate explicit approval
and activation, records local patch events, and can only reduce a per-run BPE
token cap. Its browser controls are not ProofGate or authenticated owner
approval. It does not learn or modify weights. See
[`docs/dynamic-patching-v0.1.md`](docs/dynamic-patching-v0.1.md) for the schema,
recovery behavior, tests, and limits.

The Device Lab also includes **Backpropagation Lab V0.1**. Stages 01–07 cover
the dimensionless scalar recurrence, coupled two-weight methods and masks,
proposed six-coordinate update gates, immutable analytic F32 patches,
toy proof/approval/activation/recovery/rollback, signed INT8 storage, and a
finite resource-constrained Pareto comparison. These are software fixtures,
not language-model training. The isolated patch demo changes only an in-memory
toy patch list; the base is hash-verified on rollback. Its quantized arithmetic
is dequantized floating-point math, not native INT8. Physical iPhone
performance, energy, battery, memory, heat, thermal, offline, Safari, and
VoiceOver validation remain pending. The [Evidence page](/evidence/#backpropagation-roadmap)
shows actual results; the complete equations and reproducible tests are in
[`docs/research/archon-backpropagation-stages-01-07-v0.1.md`](docs/research/archon-backpropagation-stages-01-07-v0.1.md).

The 12 December website audit corrected shared page navigation, Device Lab
section navigation, the full-width iPhone guide, journey deep links, and CTA
contrast while preserving research content and Bigfoot/Morgan artwork. The
workspace social preview uses a faithful derivative of the canonical MSC
Bigfoot art. The December 13 public check confirmed the canonical Bigfoot
Open Graph/Twitter image and HTTP 200 for its asset. GitHub `main` and
`site/december-12-audit` were at `8cafb59` when checked; the local site branch
was three commits ahead with checkpoint edits still uncommitted. No push or
publish was performed for the December 13 changes. See
[`docs/research/2026-12-12-website-visual-audit.md`](docs/research/2026-12-12-website-visual-audit.md)
for measured contrast, route, offline, and viewport results, and the
[December 13 checkpoint](docs/research/2026-12-13-archon-research-checkpoint.md)
for the current GitHub and production boundary.

## Direct UTF-8 experiment

The separate direct UTF-8 evidence experiment is a task-limited supervised
model, not a replacement for the BPE pipeline baseline. It uses an eight-byte
generation cap and did not meet its held-out first-pass target. See
[`docs/utf8-byte-direction.md`](docs/utf8-byte-direction.md) and the
[first-device validation plan](docs/archon-first-device-validation.md).

## Working principles

1. Keep mathematical definitions precise, versioned, and independently
   reviewable.
2. Distinguish established decisions from proposals and unanswered questions.
3. Record model, data, and evaluation details before making performance claims.
4. Do not describe a pipeline pilot as a trained full-scale or production-ready
   model.

## Historical pilot reproduction commands — not current authorization

These commands document the original pilot workflow; they are not permission
to launch training or override any current execution gate.

With Python 3.13 and the dependency installed:

```sh
python -m pip install -r archon/requirements.txt
python -m archon.validate_candidate
python -m unittest discover -s archon/tests -v
python -m archon.train --run-dir archon/runs/pilot
```

In this Replit workspace, use `./.pythonlibs/bin/python` instead of `python`
when running these commands.

See [`archon/README.md`](archon/README.md) for settings and
[`docs/pilot-evaluation.md`](docs/pilot-evaluation.md) for measured results and
limitations.

## Included pilot checkpoint

For reproducibility, [`archon/checkpoints/pilot-smoke-test/`](archon/checkpoints/pilot-smoke-test/)
contains the 80-step CPU pilot checkpoint, tokenizer, manifest, and evaluation
record. It is a 94,528-parameter pipeline smoke test, not the proposed 2B model
or a general-purpose language model. The corpus and derived pilot artifacts
are released under CC0 1.0; source code remains under MIT.

The workspace website can export this public checkpoint as a data-only F32
reference and an experimental row-wise INT8 comparison file:

```sh
./.pythonlibs/bin/python -m archon.export_public_bpe_bundles
./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles
```

The generated downloads are kept out of Git and the app's automatic offline
cache. They are not proof of on-device speed, accuracy, battery life, or energy
use.

The Archon website has a keyboard-reachable Benchmark Lab. Its
quick, paired-comparison, three-case validation, and 20/50/100-run endurance
tests use the loaded public model files in a browser worker. Recovery and
physical-device stress are clearly manual-only; the browser does not read
battery or temperature. Users may explicitly save the verified public weights
in local IndexedDB for an offline app-shell relaunch; the browser can clear that
storage, so keep a Files backup. Benchmark results remain in page memory until
the user chooses **Export JSON**. A separate checkbox can save new records to
append-only IndexedDB history in this browser (maximum 200 records / 2 MiB),
with explicit load and delete controls. That local history is not encrypted or
account-bound and may contain prompts, raw outputs, and manually entered device
notes. Exports also contain this information and are never uploaded by Archon.
Browser timings, file sizes, and any available whole-page memory/resource
measurements are reported separately from physical-device battery or thermal
measurements.

The website keeps the home page and its reading content separate from interactive
experiments: `/` is the entry and hosted text demo, `/evidence/` is the English
research/testing page (`/research/` is an alias), `/labs/` is the English Device
Lab, and `/math/` is the static, no-JavaScript mathematics guide. The seven
language choices apply to the entry page, beginner guide, glossary, and home-page
G4LO exercise; the hosted demo, research page, and Device Lab remain English.
On the home page, the interactive geometry calculator is loaded only when the
reader reaches its static 3–4–5 introduction. The Device Lab has one shared
model selector and file loader; only one local runner and worker is mounted at
a time, and changing experiments clears the file handles.
At the start of the
7 December release-stabilization work, production was still an older build:
`/math/` returned the homepage, and the manifest had the wrong MIME type. The
workspace release server now routes `/math/` to the standalone guide, returns
build information as JSON, serves the manifest as
`application/manifest+json`, and returns binary model files with their pinned
sizes and SHA-256 hashes. These checks are from the local workspace build, not
the public deployment. No production publish has been performed in this
checkpoint; production parity still needs a publish followed by a fresh public
URL audit.

The 7 December Chrome 155 workspace audit measured the initial 390 × 844 mobile
page at 529,350 transferred bytes, including 382,651 bytes of JavaScript;
first contentful paint was 380 ms and the app-ready mark 734 ms in that run.
The G4LO calculator and its language copy were not loaded at first view; the
static 3–4–5 explanation remained available.
The service worker now precaches only the reader shell and caches optional lab
chunks when the user opens them; model weights are never in the automatic
cache. Browser automation opened the Device Lab in a fresh offline tab after
the selected public weights had been saved to IndexedDB, rejected deliberately
corrupted saved weights, and recovered after valid files were selected again.
The browser denied persistent-storage preference, although the tested
IndexedDB data survived the tab relaunch. Browser/OS eviction remains possible.
These are Chromium results, not physical iPhone or Safari acceptance.
The 7 December statement below records that checkpoint's release boundary; a
December 13 public check reports build identity `1331101d8477`. The current
December 13 workspace research changes have not been pushed or included in that
production build.

The interactive comparison labels its runtime beside the actions:
“Runtime: Dequantized F32 compute · Not native INT8. 71.8% is file-size
reduction only; 19/20 is host-side agreement, not accuracy.” Read the
[release measurements and physical-device checklist](docs/static-reading-layer-acceptance-gate.md),
the [historical quantization record](docs/public-bpe-quantization-pilot.md),
and the [first-device validation plan](docs/archon-first-device-validation.md)
before treating workspace results as production evidence.

The unpublished workspace preview also has an **Open local chat** dock in the
G4LO exercise. After the two public model files are verified, it runs the
experimental INT8-weight BPE pilot in the browser worker, with a 512-byte input,
64-token context, and 16-token output cap. It has no remote inference fallback.
The weights are stored as INT8 but calculations currently use dequantized
floating-point values; this is not true integer compute. Optional browser speech
requires separate consent and may send audio to the browser/vendor. Native
textarea paste and iPhone keyboard dictation remain distinct. The dock is not
published, and physical Safari, VoiceOver, microphone, battery, and thermal
acceptance remain open. See
[`docs/archon-iphone-chat-dock.md`](docs/archon-iphone-chat-dock.md).

Run the expanded host-side quantization check with:

```sh
./.pythonlibs/bin/python -m archon.export_public_bpe_bundles
./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles \
  --json-out docs/public-bpe-quantization-eval.json
```

The synthetic suite compares 100 fixed prompts across five families. Its
changed-output count measures disagreement between F32 and experimental INT8,
not which model answered correctly. See
[`docs/public-bpe-quantization-pilot.md`](docs/public-bpe-quantization-pilot.md)
for the observed result and device limits.

## License

The project code is licensed under the MIT License; see [`LICENSE`](LICENSE).
The pilot corpus has a separate declaration in
[`archon/data/README.md`](archon/data/README.md).

## Privacy, data sovereignty and research scope

Archon follows a local-first research approach and human authorization. Local storage is not a zero-knowledge guarantee; network-capable features and hosting may involve remote processing or logs. Battery is truth: physical energy and thermal values remain unknown unless measured. See [research and privacy boundaries](LEGAL.md) and the [engineering standard](docs/engineering/README.md). Existing licensing remains unchanged.
