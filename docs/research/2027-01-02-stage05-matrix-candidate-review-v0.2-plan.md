# Stage 05 — Matrix laboratory candidate review and v0.2 hardening plan

**Date:** 2027-01-02 (Pacific)  
**Status:** CANDIDATE ARCHIVED / STATIC REVIEW ONLY / NOT INDEPENDENTLY EXECUTED / NOT RELEASED  
**Parent:** 6302bfb69eccb9a6d7527f952ac956e32c6e18f7 (matrix laboratory definition v0.1)  
**Candidate:** [s05_matrix_lab.py](artifacts/2027-01-02-stage05-matrix-candidate/s05_matrix_lab.py), owner-supplied transcript copied into an isolated research artifact. This is not wired into the Archon package, site, training runner, or CI. Original external source bytes were not independently available to hash; the manifest pins the archived copy. No changes to dependencies. NumPy is required by the candidate, but its installed availability/version is unverified; do not install it here.

## 1. Provenance and evidence

The owner supplied the code plus this reported run output. The labels below are the candidate's own labels and are not evidence that the complete research acceptance contract passed.

~~~text
[1/10] Dimensionless scaling & metric validation: PASS
[2/10] Independent matrix arithmetic oracle: PASS (Lab A err=5.0, Lab B err=sqrt(2))
[3/10] Exact snapshot byte restoration & F32 tensor sizing: PASS
[4/10] Detection of inverse-delta & precision drift: PASS
[5/10] Full optimizer-state restoration (Momentum & AdamW): PASS
[6/10] Rejection of stale descendant deltas: PASS
[7/10] Verified causal reconstruction against clean reference: PASS
[8/10] Quantization & low-rank error characterization: PASS (INT8 err=0.0340, Rank-1 err=1.8619)
[9/10] Monotonic resource accounting & spectral bound (L_t=1.618034): PASS
[10/10] Independent reproduction digest: PASS (05c301c76c7527fe...)
ALL 10/10 STAGE 05 SYNTHETIC MATRIX CHECKS PASSED (digest=05c301c76c7527fe...)
~~~

The digest is only a supplied prefix, not a reconstructible full hash. No environment fingerprint, raw evidence, independent run log or original file digest was supplied. Preserve this report without upgrading it to a verified result. The earlier 17/17 v0.3.1 scaling-contract tests and the independent documentation arithmetic (squared reconstruction errors 25 and 2, momentum fractions 7/16 and 9/16, illustrative spectral recurrence) remain separate prior results; do not sum those with this candidate's 10 items. No actual quality, physical energy or data unlearning measurement exists.

Original research problem and hypotheses remain those in the [matrix definition](2027-01-02-stage05-synthetic-matrix-lab-v0.1.md) and [v0.3.1 proposal](2027-01-02-stage05-resource-bounded-reversible-learning-v0.3.md). The 2x2 and 4x4 transformations are four and sixteen dimensionless parameters respectively, not a learning/model experiment. The expected clean counterfactual is B W0, not W2 minus the original A delta. Fixed-map Frobenius amplification has spectral bound phi = (1+sqrt(5))/2; this does not extend automatically to quantization, optimizer dynamics or other nonlinear maps.

## 2. Static review: candidate assertion vs required research evidence

| Candidate item | What the supplied code actually checks | Required correction / disposition |
|---|---|---|
| 1 Scaling | 3-4-5 and invalid scale/NaN examples; weighted numerical formula | Does not bind unit, coordinate order, domain, scale provenance, known/unknown telemetry or per-axis/aggregate caps. Reuse v0.3.1 contract; finite positive weights for a metric, zero yields seminorm; reject overflow and nonfinite outputs, distinguish zero geometry from forbidden division. Keep canonical G4LO S unchanged. |
| 2 Matrix oracle | Pure Python integer multiplication, verifies squared residuals 25 and 2 | Sound arithmetic foundation. Independently verify full reference matrices, input shape/type, noncommutation, identity and disjoint commuting controls; reject malformed dimensions. |
| 3 Snapshot | Byte length and raw F32 sizing; restore method hashes reconstructed base elsewhere | Length is not byte-identical full-state restoration. Canonical dtype/shape/order/endianness, state and payload binding, corruption/truncation denial, exact snapshot copy and hash comparison, state-equivalence reference. |
| 4 Precision | FP64/FP32/FP16 causal example, tiny update disappears | Causal mismatch is not inverse rounding drift; tiny update checks loss of resolution but the inverse restores w in that example. Add FP32 non-inverse counterexample, format-specific controls and precision on both matrix shapes. |
| 5 Optimizers | Momentum demonstrates stale history divergence and recomputation; AdamW only checks one finite update | No AdamW restore/replay comparison. Record full state and verify next ten consecutive matched steps, including moments, bias-correction/scheduler counters and state hashes; independent oracle. Momentum arm is useful but not complete optimizer checkpoint proof. |
| 6 Stale descendants | Rejects mismatched current value-based head | Head is merely raw array bytes. Equal states can occur on different histories; no unique IDs, proposal, proof, policy or authorization binding. Check stale head, duplicate event, wrong parent, altered payload and stale approval independently. |
| 7 Causal reconstruction | Replays fixed surviving transforms; numeric norm matches integer reference | Counterfactual arithmetic is promising, but replacing events with surviving list deletes historical records and rewrites parent refs using reused IDs. Append new branch/restore/recompute records with new IDs, preserve original events, recompute validity and approvals. |
| 8 Quantization/low-rank | Reports reconstruction norms on W_test; rank-one error compared with INT8; recomputes scale after tiny delta | Not a fixed-scale sub-quantum test; no residual/code-change/clipping assertions or matched storage budget. Record fixed/recalibrated cases separately; compress actual deltas in addition to full matrix. Include factor/scale/header bytes and exact/approximate distinction. |
| 9 Accounting/bounds | Checks selected counters and positive illustrative sequence; energy None; spectral norm of A variants | No admission/reservation, caps, stop, uncertainty threshold, post-work settlement or unknown-required telemetry denial. Negative cases for all work paths; verify active-state and external monotonic accounting separately. |
| 10 Reproduction | Same-process summaries hashed twice, rounded scalar values | Not independent reproduction. Pin full canonical evidence and runtime, rerun separate fresh processes, preserve complete digests and exact bytes/tolerances, compare independent integer/rational oracle. |

Other static findings: frozen dataclass does not make contained NumPy array bytes immutable; np.asarray may alias caller input. The candidate does not validate exact matrix shapes, unique IDs, finite calculated states or all quantizer inputs. Some important side effects (including activation calls) occur within assert expressions; python -O may skip them entirely. Use explicit guards and standard-library unit tests, not assertions as operational authorization. Array-only byte digests do not bind dtype, shape or semantic context; in-memory snapshots/hash chains do not authenticate an owner or establish independent durable accounting. Replay of a fixed transform is valid for these fixtures, not justification for reusing old numerical gradients in a model.

For fixed FP32 round-to-nearest, the specific control w=2^24, delta=1 yields fl(w+delta)=w and fl(fl(w+delta)-delta)=2^24-1, so exact restoration by subtraction fails. Use dtype-specific examples and explicitly verify actual output bytes before claiming precision behavior. This control was specified, not run in this review.

## 3. Proposed v0.2: causal integrity and complete optimizer restoration

This is a hardening plan, not a patch to the archived candidate.

- **Immutable event/state split:** separate eventId from state digest; canonical versioned bytes including tensor dtype/shape/endianness and payload; copy payloads defensively; reject duplicate IDs, invalid parent order/head, stale proof/approval, malformed/nonfinite data or unknown scope. Keep original active branch and historical evidence; append independently validated restore and recomputed descendant events with new unique identities. Test identical numerical state on different history heads. Restore verified snapshot or deterministic replay, not inverse subtraction. No private G4LO runtime or production ProofGate.
- **Transactional mechanics:** reserve worst-case resources before work, reject invalid/missing evidence without state mutation, isolate proposed state; recheck head and authority before commit, preserve reject/restore/cost events and never restore consumed external budget. Interruptions either restore a verified commit or quarantine. Durable and trusted authority remain separate future prerequisites.
- **Optimizer comparison:** use pinned gradients/targets, schedule and exact initial state. Compare uninterrupted baseline, weights-only restore, weights+moments with stale t, and full restore. Independent reference over ten subsequent steps with exact dtype/shape/bytes for W,m,v,t, hyperparameters, scheduler and other relevant state. Seed/RNG, cursor, buffers, scaler and patcher included if used. Moment/optimizer state is not merely a byte size. Do not claim real optimizer training or efficacy.
- **Scaling and uncertainty:** import concepts/controls from existing v0.3.1 fixture without redefining G4LO coordinates. Normalized z_i=delta_i/sigma_i with sigma_i positive, finite, compatible units; dimensionless SPD G and hard axis caps. Use b_{t+1}=L_t b_t+u_t only with justified compatible bounds and conservative rounding; for fixed linear shears L=phi, whereas local rounding u must be certified separately. Test equality, exceedance, unknown, invalid, amplification, active lineage and external budget invariants. Never treat a proxy as measured joules.
- **Quantization/compression:** fixed scale s with round-to-nearest and no clipping gives per-entry residual ≤s/2 and Frobenius ≤sqrt(n)*s/2. Test vanishing updates and boundary crossings, ties, clipping and invalid scale, compare independently recomputed decoded delta. Report changing-scale separately. Compare lossless delta representation and low-rank approximation of delta, including payload metadata, residuals and verified state; no native INT8 compute claim.
- **Hardware accounting:** record actual measured positive energy only with registered instrument/boundary; otherwise null. Memory is measured aggregate peak, not raw tensor size. Charge all proposals, rejection, hashing, checkpoints, verification, replay, cleanup and failures. Cumulative work counters remain monotonic independent of active state.
- **Independent reproduction:** no implicit new dependencies; verify already available NumPy/environment or report blocker, and consider standard-library integer/rational/struct baseline. Pin version/architecture, seeds, thread count, dtype, fixture digest, exact test command, all stdout/results, full canonical hashes and exceptions. Separate fresh process executions, compare independent oracle, manifest and expected outputs. A successful same-process digest is repeatability only.

## 4. Deferred GitHub test plan

No execution or workflow invocation is authorized by this checkpoint. The owner reported Replit credits exhausted; keep work and a reproducible future plan in the dedicated GitHub research branch. Do not add CI triggers, change GitHub workflows, launch a runner, integrate a website panel, or install packages.

A later authorized test session should first establish a controlled synthetic-only workspace and verify NumPy availability/version (no dependency changes without approval). Record source SHA-256 and runtime facts. Reproduce the archived report for comparison only, capture complete output/exit and full digest, and preserve any mismatch. Candidate command (NOT executed):

~~~sh
PYTHONDONTWRITEBYTECODE=1 python3 -B docs/research/artifacts/2027-01-02-stage05-matrix-candidate/s05_matrix_lab.py
~~~

Then implement v0.2 as a new isolated reference, not a silent modification of the saved candidate. Pin prospective fixture manifest, exact acceptance thresholds, attempt limits and test commands before executing. Require full M01–M09/RB01–RB09 acceptance from the two previous proposals as applicable, not the candidate's own ten labels. Narrow test scope: no import of project training/inference code, no root test/build, no network, no model files, no frozen datasets and no private repository. If prerequisites are absent, report blocked rather than skip or fabricate. No claims of progress on actual R4, real analysis of held-out, actual unlearning, learning improvements, resource efficiency or physical device validation.

## 5. Scope, decisions and continuity

The archived candidate is a transcription of the owner-provided chat code, placed under a research-artifact path; no runtime wiring, no dependency manifests, site changes, training, inference, frozen or held-out reads, actual energy, publishing, deployment, or merge. This session performed static review and Git object/file integrity checks only, not a Python import, compile or test. Reported values and pass labels are supplied history, not newly measured results. Full digest/independent run remains unavailable. The 17/17 arithmetic result of Stage 05 v0.3.1 is not changed.

R4 still blocked and separate: seed 55, 90,560-parameter R3 checkpoint, 16+16 paired attempts with one ASCII-space difference, zero optimizer steps/retries, strict scorer unchanged; R3 strict 0/16, separate separator-inclusive diagnostic 16/16. Actual AMCA V1–V6 results pending. Preserve exact-scope trusted authorization, independently hardened resource containment and replay-resistant attempt authority requirements. Locked 26,400-step continuation, scaling, frozen artifacts and held-out restrictions remain intact. G4LO private runtime remains outside this public research record.

Research continuation: assimilate the candidate into the existing Stage 05 specifications; verify mechanics independently, then proceed only with approved synthetic experiments. No successful test count or deployment/build identity applies to this documentation checkpoint. New artifact paths and bytes are pinned in the adjacent manifest. Commit identity is supplied by the containing Git object. No scientific novelty claim.

**Assimilate before you accumulate. Battery is truth.**
