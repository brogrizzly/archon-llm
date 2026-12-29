# Archon LLM — December 29, 2026 Research Addendum

**Stage 05: Causal Deterministic Rollback, Cumulative Uncertainty, and Prior-Learning Protection**

Version: research addendum v0.1 · Date: 2026-12-29 · Status: **theoretical and synthetic proposal; not training authorization**

> Assimilate before you accumulate. Battery is truth.

## 1. Scope and provenance

This addendum assimilates the December 29 discussion, the supplied NotebookLM theoretical synthesis, the follow-up literature summary (eight reported foundational references), and ChatGPT's mathematical critique and proposed extensions. It supplements, rather than replaces, the December 27–28 Stage 05 specifications and infrastructure records. The full imported literature report and individual source documents were not available to inspect; named-source descriptions and previous project measurements below are reported, not independently reproduced here. Numbered citations in the supplied notebook synthesis did not include a bibliography, so this addendum does not invent their bibliographic identities.

No model training, real inference, exports, held-out access, frozen-artifact modifications, database changes, GitHub mutation or deployment are authorized by this document. No new experiments were executed in preparing it. Do not claim improved intelligence, generalization, correctness, abstention, energy efficiency, or selective unlearning without independent measured evidence. Keep private implementation details outside public Archon records.

### Reported baseline
- Backpropagation Lab v0.1, Stages 01–07: bounded software fixtures covering scalar recurrence, coupled two-weight masks, six-coordinate gates, immutable F32 patches, toy proposal/proof/approval/activation/recovery/rollback, signed INT8 storage, and resource-constrained Pareto comparison. The toy patch list changes; the base is hash-verified.
- Archon Micro: reported 94,528-parameter BPE causal decoder; two layers, width 64, intermediate width 128, four query heads, two key/value heads, head dimension 16, 64-token context (reported 512-byte input boundary), RoPE, pre-RMSNorm, SwiGLU, tied embeddings. Separate direct UTF-8 pilot: 54,096 parameters. Nano (approximately 50,000 parameters) is a proposed target, not an existing Nano checkpoint.
- December 28 local research-infrastructure checkpoint: `22a8eef6d7ff4ae1d30a7aa77d9173be4118156d`; 32 focused tests (14 Stage 05 synthetic, nine workflow/preflight, nine AMC-related denial/restoration), 26 protected-file hashes matched, zero optimizer steps, no actual model inference/exports or held-out reads reported. Exact integration state is unverified here.
- AMC-001-OF-001 remains proposed and blocked: trusted exact owner authentication, enforceable 2 GiB aggregate worker-tree containment, and durable cumulative budget authority unresolved. AMC-002 remains proposed/unrun. The 26,400-step continuation is not authorized.
- December 17 math experiment: reported loss 0.4919–0.5421 nats/token, 0/100 exact answers, hallucinated numbers on 59/60 insufficient-information prompts and 0/60 valid abstentions. Loss is not correctness.
- The F32 bundle was reported as 384,120 bytes and the INT8-stored bundle as 108,472 bytes. Browser compute dequantizes stored INT8 weights into F32; this is not native INT8 execution. Physical device, thermal, energy and cross-hardware replay results remain unknown.

## 2. Central research question

Under what conditions can a neural-network update be rejected, reversed, reconstructed and independently verified without introducing unaccounted numerical uncertainty or invalidating subsequent learning?

A network is a causally dependent state evolving over time, not merely an array of weights.

| Level | Meaning | Status |
|---|---|---|
| 1. Parameter restoration | Restore and verify previous parameter bytes. | Bounded synthetic foundation |
| 2. Complete training-state restoration | Restore optimizer, scheduler, buffers, random state, data cursor and relevant execution state as well as parameters. | Proposed next implementation |
| 3. Causal reconstruction | Recompute a valid learning trajectory after rejecting an earlier update. | Open research problem |

Do not confuse architecture-level activation reconstruction, checkpoint restoration, numerical replay, behavioral equivalence, and data unlearning.

## 3. Nine technical dimensions

1. **Architecture:** Shared parameters, tied embeddings, attention, residuals, normalization and nonlinearities can cause local changes to affect downstream outputs. Byte Latent Transformer (BLT) entropy-based patching can change the sequence structure discretely when a boundary moves. Freeze the entire patcher (parameters, threshold, algorithm and input procedure) initially; later version and restore it explicitly.
2. **Backpropagation/optimization:** Reverse-mode AD accumulates gradient contributions where computation branches. AdamW moments and bias-correction counters retain history; restoring only weights generally does not restore the original trajectory. Learning-rate schedule, clipping, weight decay, gradient accumulation, and data order matter. Nonlinear, state-dependent updates generally do not commute.
3. **Reversibility:** Inverse subtraction can differ in F32 due to rounding; quantization loses information. Prefer verified snapshots or deterministic replay. Matching a base hash alone does not guarantee replay equivalence.
4. **Uncertainty:** Local perturbation bounds may underestimate global drift if correlations and amplification are ignored. Certified conservative bounds are valid only under stated assumptions; empirical validation on fixed fixtures is evidence, not a universal proof.
5. **State dependencies:** Track parameter bytes, optimizer, scheduler, gradients where applicable, RNGs, exact data position, dynamic patcher, and execution compatibility.
6. **Causality:** After rejecting an ancestor, descendant records remain immutable historical evidence, but their applicability and authorization on a reconstructed branch must be re-established.
7. **Learning:** Lower loss may coexist with worse generalization or abstention. Over-rejection can stall learning or create trivial abstention. Compare raw neural results separately from assisted outputs.
8. **Thermodynamics:** Proposed, rejected, verified and rolled-back work all consumes resources. Count them in end-to-end measurements. Battery percentage and elapsed time are not joules.
9. **Hardware:** Reduction order, BLAS/kernel choice, software versions, dtype, parallelism, and device differences affect reproducibility. Fixed seeds alone are insufficient. Establish a pinned execution envelope; cross-platform determinism remains unproven.

### BLT boundary illustration

For a next-byte entropy estimator, a reported example boundary rule is

$$H(x_i)>\theta_g \quad\text{or}\quad H(x_i)-H(x_{i-1})>\theta_r.$$

A small parameter shift near the threshold may change a discrete boundary and downstream latent shapes. Freeze the entropy estimator and rules in early tests; do not rely on smooth perturbation bounds across a boundary crossing.

## 4. Mathematical foundation

### 4.1 Complete state and immutable base

Let the immutable base parameters be $\theta_0$ with $h_0=\operatorname{SHA256}(\operatorname{CanonicalBytes}(\theta_0))$.

$$S_t=\langle\theta_t,h_0,\mathcal P_t,(m_t,v_t,t),\eta_t,g_{\mathrm{acc}},\mathrm{RNG}_t,\mathcal D_{\mathrm{idx}},\mathcal B_t\rangle.$$

- $\theta_t$: parameters; $\mathcal P_t$: ordered active approved patch lineage.
- $m_t,v_t,t$: first/second optimizer moments and bias-correction counter.
- $\eta_t$: complete scheduler state, not merely the current rate.
- $g_{\mathrm{acc}}$: accumulated gradients and accumulation position.
- $\mathrm{RNG}_t$: state of every relevant random stream.
- $\mathcal D_{\mathrm{idx}}$: data manifest, split, sampler/shuffle state and cursor.
- $\mathcal B_t$: BLT segmentation model/configuration and relevant boundary state.

This is a **candidate state tuple**, not a universal minimality proof. Include persistent module buffers, optimizer hyperparameters and parameter group mappings, loss scaler if mixed precision, state serialization version, exact execution/version manifest, and any other mutable inputs that affect the next transition. Define checkpoint boundaries explicitly (e.g. completed optimizer step rather than mid-forward pass).

For deterministic transition $T_t$:

$$S_t=T_t(S_{t-1};C_t),$$

where $C_t$ represents the pinned input/configuration and execution contract.

### 4.2 Replay and inverse adjustment

$$\theta_{\mathrm{inv}}=\operatorname{fl}(\operatorname{fl}(\theta+\Delta\theta)-\Delta\theta).$$

In general, $\theta_{\mathrm{inv}}\ne\theta$ due to rounding. Exact restoration uses a verified snapshot or replay of complete deterministic transitions:

$$S_{\mathrm{active}}\leftarrow\operatorname{Replay}(S_0,\mathcal P_{1:k};C_{1:k}).$$

$$\operatorname{VerifyReplay}\iff H(S_0)=h_{S_0}\ \land\ H(S_{\mathrm{active}})=h_{S_k}\ \land\ \operatorname{SemanticValid}(\mathcal P_{1:k}).$$

Here $H$ denotes canonical state hashing, including a distinction between parameter hash and complete-state hash. Specify dtypes, shapes, byte order, field ordering and serialization; hashes alone are not authentication or proof of correctness. Recover to the latest independently verified committed state where possible, rather than automatically reverting to the original base.

### 4.3 Sensitivity and cumulative uncertainty

Local Taylor approximation:

$$f(\theta+\delta)\approx f(\theta)+J_f(\theta)\delta+\tfrac12\delta^\top H_f(\theta)\delta.$$

For a vector output, the second-order expression applies componentwise. A remainder requires assumptions about smoothness and derivative bounds; threshold crossings and other discontinuities require separate treatment.

Simple proposed additive budget:

$$U_t=U_{t-1}+u_t.$$

Amplification-aware generalization:

$$U_t\le L_t U_{t-1}+u_t.$$

Define $U_t$ as an error bound in a specified compatible metric and $u_t$ as a conservative local transition error in the same metric. $L_t$ must bound sensitivity of the transition over the relevant region; it is not an arbitrary tuning constant. For a practical certifiable budget define a computed upper envelope $B_t=L_t B_{t-1}+u_t$, and gate on $B_t\le\tau$ (if valid bounds are available). With $B_0=0$, its expanded form is

$$B_t=\sum_{k=1}^{t}u_k\prod_{j=k+1}^{t}L_j.$$

If bounds are missing, incompatible, invalid or nonfinite, the certified gate fails closed. The additive rule is a special case for $L_t=1$, or where independently justified. Empirical observed drift is a separate measurement and not a certified global bound.

Quantization: if round-to-nearest uniform quantization with no clipping applies, a scalar quantization error is bounded by $q/2$, with $q$ the configured scale. A sub-step update might vanish **or cross a boundary** depending on its initial location. With fixed monotonic quantization, the decoded delta cannot reverse the sign of an isolated scalar change, though quantization artifacts, scale changes, or composed calculations may complicate comparisons. Record clipping, scale changes, tie behavior and quantization residual.

### 4.4 Activation gate and EWC extension

$$\operatorname{Activate}(e_t)\iff V_t\land(U_t\le\tau).$$

$V_t$ requires finite values, exact schema and type checks (including rejecting Boolean sequence integers), valid pinned configuration and state references, independent mathematical/fixture validation, matching current ledger head, sufficient budget and authorized transition. Use the computed conservative envelope $B_t$ in place of $U_t$ where implementing a certificate.

Elastic Weight Consolidation (EWC), as identified in the supplied literature summary, uses a Fisher-weighted penalty:

$$\mathcal L(\theta)=\mathcal L_B(\theta)+\frac{\lambda}{2}\sum_iF_i(\theta_i-\theta_i^*)^2.$$

$\theta^*$ denotes an anchored prior task solution, $F_i$ estimated diagonal Fisher importance, $\lambda$ regularization strength.

Proposed Stage 05 candidate-risk proxy:

$$R_t=\frac12\sum_i F_i(\Delta\theta_{t,i})^2.$$

Proposed combined gate:

$$\operatorname{Activate}(e_t)\iff V_t\land(B_t\le\tau)\land(R_t\le\rho).$$

$\rho$ is a predeclared risk threshold. This extension is **not established EWC behavior** and is not a certified forgetting bound. Per-update displacement is distinct from displacement from the original protected anchor; repeated individually small changes can accumulate. Investigate an additional anchor-relative proxy $R^{\mathrm{anchor}}_t=\frac12\sum_i F_i(\theta_{t,i}-\theta_i^*)^2$ and explicit criteria for refreshing the Fisher estimate. Diagonal approximations ignore cross-coordinate correlations and depend on the data and estimation procedure. Compare against standard EWC, ungated updates, and simpler norm gates. No originality claim is made.

## 5. Causal state machine and event semantics

Original trajectory: S0 → S1 → S2 → S3 → S4.

If the update producing S2 is rejected after later commits, restore S1 and branch: S1 → S2′ → S3′ → S4′. Recompute and reauthorize applicable descendants under the new state; do not silently apply old gradients/approvals to the new trajectory. An independent event may be preserved only with explicit proof of applicable dependency and numerical/state equivalence. Historical records remain append-only.

Proposed states (extension of the notebook's toy state sketch):

```
BASE_VERIFIED / COMMITTED
  → PROPOSED → PROOF_CHECKED → AUTHORIZED → PREPARED
  → COMMITTED (atomic durable commit) → VERIFY
  ↘ REJECTED / FAILED_CLOSED (no active-state mutation)

PREPARED or COMMITTED interrupted
  → RECOVER → last verified committed state, or BLOCKED

COMMITTED → REVERT_PROPOSED → VERIFIED/AUTHORIZED
  → PREPARED → REVERT_COMMITTED (new append-only event)
  → VERIFY restored state
```

Prior toy proposal/check/approval/activation/rollback did not establish interruption-safe persistence. A prepare/commit protocol must distinguish durable data from publication of active state; crash tests at every boundary are required. A rejection never mutates the active model. Recovery must not grant new authority or restore consumed external budget from a rolled-back model snapshot.

Proposed event fields: schema version, digest domain, eventId, parentEventIds, exact integer sequence, string action (ACTIVATE/REVERT), instance, proposal_digest, base_state_revision, ledger_head, policy/configuration digest, before and after state hashes, signed delta reference, uncertainty bound and threshold inputs, Fisher proxy if applicable, approval reference, commit phase, and evidence reference. Canonical hashing must exclude self-referential IDs and specify byte encoding. Bind signed/verified authority to exact scope and lineage when implemented. Hash linkage alone is neither authentication nor protection against replay. Schema v0.1 and digest-domain v0.2 labels need explicit distinction in the reference code.

## 6. Failure-mode matrix

| Risk | Root cause | Required response |
|---|---|---|
| Floating-point inverse drift | Rounding/non-associativity | Immutable checkpoint or verified deterministic replay |
| Stale optimizer | Partial state restoration | Restore all trajectory-defining optimizer state |
| Orphaned descendants | State-dependent gradients/approvals | Preserve historical evidence; recompute/revalidate on new lineage |
| BLT structural change | Entropy threshold crossing | Freeze/version patcher; treat changes separately |
| Uncertainty amplification | Correlation, curvature, incompatible local metrics | Certified conservative envelope or fail closed; empirical fixtures separately |
| Quantized delta lost | Rounding, clipping, scale changes | Report actual decoded delta/residual; avoid false claims of sign flips |
| Loss/correctness mismatch | Objective differs from desired behavior | Raw exact answer, format, calibration and abstention metrics independently |
| Over-rejection | Excessively restrictive gate | Compare accepted update rates, learning trajectory and compute budget |
| Storage eviction/corruption | Browser persistence and crash | Verify on reload, recover safely or block; export independent evidence |
| Cross-platform drift | Kernels, accumulation order, precision | Pin execution envelope and distinguish same-host from portability tests |
| Invalid receipt | Boolean-as-integer or loose action/schema checks | Exact types and rehashed-invalid receipt rejection |
| Forgotten prior learning | Updates to sensitive parameters | Compare Fisher-weighted gate, anchored penalty, EWC and controls |
| Energy overhead | Rejected compute, hashing and snapshots | Count all work; physical joules only if actually measured |

## 7. Literature assimilation (reported source summaries)

The follow-up research identified eight papers/technical references. Bibliographic details for all eight were not supplied; this is a source-topic map, not a verified bibliography.

| Reference as supplied | Relevant established idea | Proposed Archon use / boundary |
|---|---|---|
| RevNet (Gomez et al.) | Reconstruct intermediate activations in reversible blocks. | Investigate activation memory savings; does not reverse optimizer history. |
| Reformer (Kitaev et al.) | Reversible residual layers and reduced activation-memory requirements. | Compare compute/memory tradeoffs in tiny models; not proof of training rollback. |
| SISA / Machine Unlearning (Bourtoule et al.) | Sharded, isolated, sliced and aggregated training using checkpoints to limit retraining work after deletion. | Compare causal replay and isolation; exact unlearning claims need a precise reference-training distribution and assumptions. |
| Shanmugavelu et al. (GPU reductions, as supplied) | Floating-point reduction ordering influences reproducibility. | Pin reduction semantics; test repeated order variation. |
| Yuan et al. (LLM inference, as supplied) | Kernel and precision choices can change numerical outputs even under greedy decoding. | Test same-host and cross-device reproducibility separately. |
| LayerCast (as supplied) | Separation of compressed weight storage from computational precision. | Compare Archon's INT8 storage/F32 computation and update fidelity; verify specific paper claims before citation. |
| PyTorch Reproducibility documentation | Complete reproducibility is not guaranteed across releases/platforms or CPU/GPU. | Record version and device; deterministic flags and seeds alone are not guarantees. |
| EWC (Kirkpatrick et al.) | Fisher-weighted prior-parameter protection against catastrophic forgetting. | Baseline and inspiration for a candidate-risk gate, not a certified forgetting bound. |

Existing notebook source topics also include backpropagation/automatic differentiation, SGD and Adam, Taylor linearization, BLT entropy patching (Pagnoni et al.), quantization (including LLM.int8 by Dettmers et al.), Archon pilot records, and proposed governance/event records. Future verified literature review should add transactional computation/write-ahead logging, atomic recovery, continual learning and exact/approximate machine-unlearning definitions. Reversible activation architecture, full-state checkpoints, unlearning, and numerical determinism address different problems; their combination is a research question, not automatically novel.

## 8. Prioritized synthetic experiments

Use synthetic vectors/toy networks only, with separately declared 50K and 94,528-coordinate targets if appropriate. No loading frozen weights or final held-out datasets. Predeclare seeds, dtype, fixture digests, acceptance thresholds, repeat count, resource limits, and expected negative controls. Record failures and costs as well as passes. Existing 32 focused tests are historical infrastructure results, not results for these experiments.

| ID | Hypothesis / test | Acceptance and falsification | Evidence/cost |
|---|---|---|---|
| E1 | Snapshot vs inverse delta vs deterministic replay in F32 and INT8; compare raw bytes and max absolute deviation over repeated updates. | Verified snapshot/replay matches committed reference bytes for defined deterministic envelope; document inverse counterexamples and cases where it is exact. A finite sample of inverse matches does not establish universal reversibility. | State and delta hashes, discrepancy vectors, timing and actual peak memory. |
| E2 | Optimizer coupling: partial vs full-state rollback on a synthetic AdamW recurrence with 10 subsequent fixed-input steps. | Full restore matches clean reference trajectory including moments and counters; partial restore divergence is a test hypothesis, not required in every degenerate case. | Complete-state hashes per step, L2/byte differences, resource overhead. |
| E3 | INT8 floor: sweep starting values, signs, deltas, scales, rounding ties and clipping. | Detect actual lost/altered deltas and boundary crossings; validate declared quantization residual bound under its assumptions. | Quantization histograms, sign/zero checks, measured memory. |
| E4 | Correlated drift and gate: toy network with local/global perturbation, curvature, boundary-sensitive cases and independently scored synthetic answer/abstention fixtures. | Counterexamples falsify inadequate local envelope; valid certified bound covers declared domain; raw accuracy and abstention separately measured. No frozen evaluation or real model. | Finite-difference/Jacobian checks, observed drift, false accept/reject, accuracy and abstention confusion matrices. |
| E5 | Recovery, resource overhead and persistence: simulate interruptions/corruptions; later independently test browser/iPhone persistence without model training. | Reject tampered state; restore latest verified commit or block safely; report any storage eviction and unknown physical joules. | Crash matrix, hashes, timing, peak memory, measured joules only with instrumentation. |
| E6 | (New extension) Prior-learning protection: compare ungated, norm-gated, standard EWC, Fisher proxy gate, and combined bound gate on two tiny synthetic tasks. | Predeclare accuracy, retention, abstention, update rejection rates and resource budget; verify tradeoffs, including cumulative anchor drift and false protection. | Raw scores per task, Fisher estimator details, learning trajectory and overhead. |
| E7 | (New extension) Causal reconstruction: reject an ancestor in a toy graph and compare naïve removal, full replay, and provably independent-event reuse to a clean reference branch. | Reconstructed active branch meets reference state/semantic checks; stale authorization and incompatible descendants rejected. | Dependency trace, state/receipt hashes, interruption trials and replay cost. |

Avoid speculative absolute runtime/RAM estimates: e.g. 94,528 F32 parameters alone occupy 378,112 bytes before headers, optimizer moments, framework buffers or snapshots, so the whole experiment cannot be assigned a universal sub-megabyte budget from vector size alone. For Adam, two F32 moment arrays are approximately twice raw parameter storage; total memory must be measured.

## 9. Research evaluation and efficiency

$$\eta_{\mathrm{intelligence}}=\frac{N_{\mathrm{correct,complete}}}{E_{\mathrm{measured\ joules}}}.$$

Report denominator scope and measurement method, including rejected proposals, verification, checkpoint and rollback overhead. If no physical energy reading exists, mark result unknown; do not substitute battery percentage, wall time or inferred watts. Separately report time, memory, storage and accepted/rejected proposals. Exact answer correctness, valid abstention, calibration, and prior-task retention are distinct metrics. Compare with baseline under equivalent resources and predeclared fixtures. No scaling solely because loss improves.

## 10. Corrections adopted and open questions

- Base-hash agreement is necessary but insufficient for exact replay; verify complete reconstructed state and semantic transitions.
- Local uncertainty estimates *can* underestimate global drift; valid conservative bounds do exist.
- Sub-quantum adjustments can cross boundaries; do not assert they always vanish or reverse sign.
- Descendant applicability is not guaranteed after rollback, while original historical receipts remain immutable evidence.
- Prefer latest verified committed state for recovery; explicitly model the crash boundary.
- The uncertainty threshold must actually enter the gate; a hash chain is not trust or replay prevention.
- Fisher-weighted displacement is a sensitivity proxy, not certified retention or global uncertainty; investigate accumulated anchor drift.
- Decide which events truly commute and show counterexamples for intertwined parameter, optimizer and RNG dependencies.
- Specify minimum checkpoint state at a defined boundary; validate complete-state serialization.
- Literature verification, full semantic replay, prepare/commit/recover, trusted approval, persistent budget, physical measurements and real-world efficacy remain outstanding.

## 11. Continuation point

Assimilate this addendum before additional architecture or training. First, formalize the uncertainty metric and contract for complete-state restorations, then use the registered synthetic E1/E2/E7 cases to test numerical and causal claims. Later investigate EWC/curvature as a controlled comparison, not a guarantee. Keep AMC blocked under its original execution requirements. Preserve public/private separation. Future authorized GitHub documentation may import this dated record without changing historical files or artifacts; this addendum itself makes no remote changes.

**End of December 29, 2026 research addendum.**

---

## Supplemental implementation note — December 29, 2026

**Status:** user authorized bounded synthetic implementation on a separate review branch, not actual Archon model training, real inference, exports, held-out access or deployment.

Treat ordinary backpropagation as a proposed transactional adjustment:

$$\theta_{candidate}=\theta_t-\eta\nabla_\theta\mathcal L.$$

For AdamW, use the optimizer's complete candidate transition rather than pretending SGD is its update rule. EWC modifies the new-task objective with the anchored Fisher-weighted penalty described above. Prior-task reference weights and Fisher estimates must remain fixed and versioned across a comparison unless a separately registered rule changes them.

The candidate includes all mutable trajectory-defining state. Keep the last verified committed state immutable. Compute candidate on isolated toy state, evaluate synthetic validation results, apply explicit gate and authorization checks, then either atomically commit the candidate or discard it; when testing rollback of an already committed state, reconstruct and verify the selected previous complete state. Do not restore external consumed execution budgets. Record both accepted and rejected candidates.

Initial comparison: four identical toy networks, matched initialization, data order, independent synthetic fixtures, optimizer configuration and resource cap:

| Arm | Method |
|---|---|
| A | Conventional AdamW |
| B | AdamW + standard EWC |
| C | AdamW + deterministic rollback |
| D | AdamW + EWC + deterministic rollback |

Use two sequential toy tasks; begin with non-model scalar or very small network fixtures only. Distinguish fixture optimization from real Archon training; no frozen Archon weights or datasets. Report prior/new task exact correctness, valid abstention separately where defined, update acceptance/rejection, and resource overhead; do not assert D wins. Include Fisher-estimator method and controls, fixed seeds, registered thresholds and independent held-out **synthetic** fixtures only (never the frozen Archon evaluation sets). Measure physical joules only if instrumentation is available; otherwise unknown.

94,528 F32 parameters occupy 378,112 raw bytes (~369 KiB); two equally sized Adam moment arrays give 1,134,336 raw bytes (~1.08 MiB) for parameters plus moments. Actual state and peak memory include other mutable buffers, allocator overhead, activations, snapshots and optimizer metadata. Treat this arithmetic as sizing only, not a measured memory result.

Initial implementation order: E1 exact snapshot/inverse negative control; E2 optimizer restoration and next-step equivalence; E7 causal branch replay and stale-receipt rejection; then E6 four-arm retention comparison. Run focused synthetic-only tests where the execution boundary is established. Abort on model or dataset access, workflow side effects, ambiguous authorization or resource containment limitations. No new dependencies or workflow expansion. Preserve historical records, GitHub main, existing PRs and private implementation boundaries.

