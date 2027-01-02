# Archon Stage 05 — Synthetic Matrix Laboratory v0.1.0

**Date:** 2027-01-02 (Pacific)  
**Disposition:** PROPOSED / NOT EXECUTION-AUTHORIZED FOR MODEL EXPERIMENTS  
**Parent checkpoint:** Stage 05 v0.3.1, commit 38ce56048bc9e3a5ab26edbeddb8dde867b93444.  
**Identifiers:** S05-MAT-002 (2×2), S05-MAT-004 (4×4).  
**Motto:** Assimilate before you accumulate. Battery is truth. Correctness before scale.

## 1. Problem and research question

Can a small, resource-bounded learning system propose, validate, reject, restore and reconstruct weight updates with auditable numerical fidelity, causal provenance, retained capabilities and measured physical cost? Archon proposes changes; independent mathematical checks validate candidate state transitions; a causal ledger records exact scope, parentage and replay evidence; edge hardware constrains resource usage; a trusted human authorizes actual execution. This is a public Archon research interface, not an implementation or disclosure of private G4LO.

These matrix laboratories deliberately precede model activity. The first contains four synthetic parameters; the second contains sixteen. They are analytical transformations, not learned neural-network updates or actual data-deletion experiments. No Archon weights, R4 fixture contents or held-out examples are required.

Hypotheses: (H1) removing an earlier state-dependent update by inverse subtraction or reusing stale descendants will not generally match clean reconstruction; (H2) independently recomputing the surviving transformations from a verified unaffected checkpoint will match the declared deterministic reference; (H3) a justified local sensitivity bound and numerical-error bound will cover observed finite-precision drift for the declared domain; (H4) a resource-bounded reconstruction strategy may be cheaper than scratch retraining under matched retention/reference fidelity, but may also be more expensive. The first two fixtures establish finite mathematical counterexamples/controls, not the truth of H3 or H4 at model scale.

## 2. Lab A: 2×2 matrix — causal reversal

Input and output are real 2×2 matrices, four dimensionless toy parameter entries, fixed row-major storage. Define:

$$W_0=\begin{bmatrix}1&2\\3&4\end{bmatrix},\quad
 A=\begin{bmatrix}1&1\\0&1\end{bmatrix},\quad
 B=\begin{bmatrix}1&0\\1&1\end{bmatrix}.$$

Transformation order is left multiplication by A and then B:

$$W_1=AW_0=\begin{bmatrix}4&6\\3&4\end{bmatrix},\quad
 W_2=BW_1=\begin{bmatrix}4&6\\7&10\end{bmatrix}.$$

Actual signed state-dependent deltas:

$$\Delta_A=W_1-W_0=\begin{bmatrix}3&4\\0&0\end{bmatrix},
 \quad\Delta_{B\mid A}=W_2-W_1=\begin{bmatrix}0&0\\4&6\end{bmatrix}.$$

Exclude A. Reference algorithm: start from W0 and recompute only B, not its historical delta:

$$W_{\rm ref}=BW_0=\begin{bmatrix}1&2\\4&6\end{bmatrix}.$$

Naive subtraction of the earlier delta, or stale descendant delta replay:

$$W_{\rm naive}=W_2-\Delta_A=W_0+\Delta_{B\mid A}
 =\begin{bmatrix}1&2\\7&10\end{bmatrix}.$$

$$W_{\rm naive}-W_{\rm ref}=\begin{bmatrix}0&0\\3&4\end{bmatrix},
 \quad \|W_{\rm naive}-W_{\rm ref}\|_F=5.$$

This supplies a new 3–4–5 *matrix reconstruction* example, distinct from the existing public G4LO denominator fixture. Fresh causal replay is exactly W_ref in rational/integer arithmetic. Inverse-transforming A itself is also not automatically the correct counterfactual: A and B do not commute (AB differs from BA), and applying A^{-1} to W2 need not undo the earlier A in context. Do not confuse a mathematical inverse, inverse delta subtraction, snapshot restoration and counterfactual replay.

Controls: retaining both events reproduces W2; excluding neither is not unlearning; excluding both reproduces W0; reversing the event order changes the output; identity/disjoint commuting transformations can be exact negative controls for the noncommutation hypothesis. A fresh approved causal event on the reconstructed branch must bind the new parent state/head, never reuse a stale receipt.

## 3. Lab B: 4×4 matrix — coupled block reconstruction

Input/output are 4×4 matrices of sixteen dimensionless entries. With I=I2 and 0 the 2×2 zero matrix, define:

$$W_0=I_4,\quad A=\begin{bmatrix}I&I\\0&I\end{bmatrix},\quad
 B=\begin{bmatrix}I&0\\I&I\end{bmatrix}.$$

Explicit transforms:

- A = [[1,0,1,0],[0,1,0,1],[0,0,1,0],[0,0,0,1]]
- B = [[1,0,0,0],[0,1,0,0],[1,0,1,0],[0,1,0,1]]

$$W_1=A,\quad W_2=BA=\begin{bmatrix}I&I\\I&2I\end{bmatrix}.$$

$$\Delta_A=\begin{bmatrix}0&I\\0&0\end{bmatrix},\quad
 \Delta_{B\mid A}=\begin{bmatrix}0&0\\I&I\end{bmatrix}.$$

Excluding A, the clean reference is B. Naive subtraction or stale replay instead gives:

$$W_{\rm naive}=\begin{bmatrix}I&0\\I&2I\end{bmatrix},\quad
 W_{\rm naive}-W_{\rm ref}=\begin{bmatrix}0&0\\0&I\end{bmatrix}.$$

$$\|W_{\rm naive}-W_{\rm ref}\|_F=\sqrt2.$$

The lower-right block retains unwanted influence after naive subtraction. The reference is recovered by recomputing B from W0. This is an exact finite counterexample, not a proof that real transformer blocks satisfy this coupling model. Record raw deltas, parent/child byte identities and independently recomputed expected output.

## 4. Geometry, uncertainty, precision and quantization

Original six-coordinate G4LO state S=(x,y,t,d,a,e) is unchanged. For a registered coordinate domain, scale signed displacement by a finite positive compatible reference scale, z_i=(s'_i-s_i)/sigma_i. Weighted geometry:

$$d_G(z)=\sqrt{z^\top Gz},\quad G=I_6\text{ initially, or registered SPD}.$$

Policy weights are dimensionless and separate from unit scales. Missing telemetry remains null; zero geometry distance is not proof of identical state; a division by zero must deny. Individual resource/correctness/retention/authorization gates remain independent of aggregate scores.

The separate Archon transition profile is q=(||Delta W||_F/W_ref, u/U_ref, E/E_ref, M/M_ref, T/T_ref, B_bytes/B_ref). Here B_bytes is storage, not transformation B. Baselines and units are pinned; use actual decoded deltas and distinguish displacement from uncertainty. See v0.3.1 and its 17/17 model-free arithmetic canaries (historical results, not repeated here).

For the left linear map T(W)=AW, the induced Frobenius norm Lipschitz bound is ||A||_2, since ||A X - A Y||_F <= ||A||_2 ||X-Y||_F. For the 2×2 shear, A^T A has eigenvalues (3±sqrt5)/2; the largest singular value is phi=(1+sqrt5)/2≈1.618034. B is A transpose and has the same bound; the 4×4 block shears have the same singular values repeated twice (after a simultaneous basis permutation into two identical 2×2 shears). For each of these fixed maps, a justified propagated envelope is

$$b_{t+1}=L_t b_t+u_t,\quad L_t=\phi,$$

provided u_t bounds arithmetic/representation error in the same Frobenius units across the specified region. Example u=.001, b0=0 yields b1=.001, b2≈.002618034, b3≈.005236068; a cap .005 admits the second envelope and rejects the third. This is arithmetic, not measured error, and require conservative computation/upward rounding if used as a certificate. L=1 additive case remains distinct. A discontinuous quantizer, scale change, clipping, optimizer step or BLT boundary cannot inherit the smooth fixed-map bound without a separate proof. Persist active-state bound separately from the monotone external attempt/work budget, never refund rejected or restored attempts.

Proposed numeric arms: exact integer/rational oracle; FP64, FP32, FP16 only where explicitly supported; signed INT8 storage with fixed scale, ties-to-even, no silent clipping; dequantized F32 compute (not native INT8). Declare endianness, layout, rounding, scale/zero point, clipping and precision before execution. The integer matrix entries above may be exactly representable in several formats, so add a fractional drift canary and boundary controls; do not require drift on every case. For FP32, fl(fl(2^24+1)-1)=2^24-1, not 2^24. For fixed round-to-nearest uniform scale s and no clipping, per-coordinate error ≤s/2 and Frobenius bound sqrt(n)s/2; independently assess accumulation. Test quantization changes that vanish and changes that cross code boundaries. Compare raw bytes, max deviation and Frobenius error, not equality after arbitrary numerical tolerance. Optional low-rank delta approximation ΔW≈UV: compare reconstruction error and measured cost; exact claims require bit-exact verified reference bytes, not just small loss or reduced size.

## 5. Optimizer and retention extensions (proposed, not executed)

The initial fixed transformations are not optimization. Introduce a separate toy momentum state (W,m,k) with declared row-major matrix shapes, deterministic rational schedule beta=1/2, learning rate eta=1/4, gradient g=W-X for squared loss L_X=||W-X||_F²/2. Set m0=0 and k0=0; m' = beta*m+g, W'=W-eta*m', k'=k+1. Pin target matrices X, order, any masks and an independent reference before executing this extension. Compare restoring only W with restoring W,m,k and recomputing the next ten transitions. For an analytic scalar embedded in the first cell, w0=1, m0=0, X=0, first step m1=1, w1=3/4; at fixed w1, full-state next m2=5/4, w2=7/16; falsely resetting m to zero gives m2=3/4, w2=9/16. This explicitly shows the risk of weight-only restore. Extend to AdamW only with pinned moments, counter, schedule, RNG, sampler, buffers, loss scaler, gradient accumulation and complete state serialization.

For retention compare unweighted Euclidean correction, Jacobian-nullspace constrained correction, EWC proxy and independently recomputed retention tests under matched attempted/accepted steps and resource scopes. Projection is first-order only; compare against nonlinear retention failure and infeasibility. A successful correction, rejection, abstention or exact snapshot rollback alone is not data unlearning. A future data-exclusion experiment must specify reference algorithm, excluded data, retained data/order, preprocessing, random-state policy and reference equivalence; no privacy-erasure claim from matrix examples. Keep ledger metadata-only, no prompts, raw outputs, private data or secrets.

## 6. Edge hardware and budget accounting

The raw F32 arithmetic for the 2×2 and 4×4 matrices is:

| Item | 2×2 (4 parameters) | 4×4 (16 parameters) |
|---|---:|---:|
| Parameters | 16 B | 64 B |
| One delta | 16 B | 64 B |
| Two F32 Adam moment arrays | 32 B | 128 B |
| Parameters + moments | 48 B | 192 B |

These are exact raw tensor sizing values, not measured peak memory. Measure end-to-end wall time from monotonic clock, aggregate worker-tree peak and enforcement method, storage bytes (peak/retained definitions), precision, actual energy with documented instrument/boundary, and separately temperature/battery observations. Count proposals, rejections, verification, snapshots, hashing, restoration, replay and cleanup. Reserve before work; reject unknown active measurements and stop after overrun; do not convert battery percent to joules or substitute elapsed time. Correct complete answers per measured positive joule remains Archon's intelligence metric; verified reconstruction/correction cases per joule is a separate metric with retention/reference fidelity qualified. Pure matrix operations have no answer/abstention measure (N/A).

## 7. Prospective acceptance matrix

All below are conditions for subsequent separately reviewed bounded implementation. No real model authorization arises from this document.

| ID | Required result |
|---|---|
| M01 | Independent integer oracle gives the exact matrices, residuals and squared Frobenius errors 25 and 2; include order/identity controls. |
| M02 | Hash-verified immutable base and complete snapshot restoration with exact bytes, not just matching values; corrupted state denied. |
| M03 | Fresh causal replay matches clean reference; stale delta/receipt/head/parent denied, history preserved. |
| M04 | Finite-precision negative and exact controls; quantization residual under stated assumptions; unknown modes denied. |
| M05 | Full optimizer checkpoint restores next-step trajectory; weight-only counterexample and ten-step comparison, independent oracle. |
| M06 | Analytic spectral bound and conservative numerical envelope; threshold equality and over-cap rejection; invalid/unknown bounds deny. |
| M07 | Retention, correction, abstention and exact unlearning assessed distinctly; predefined retention/correction limits, no automatic candidate activation. |
| M08 | Resource reservation, unknown-telemetry guard, failed-work preservation, measured comparison and complete evidence; no fabricated joules. |
| M09 | Independent clean-environment reproduction of registered fixtures, source commit, input digest, environment, precision, output hash and failures. |

Start with 2×2 then 4×4. Increase to larger synthetic tensors only after these mechanics, and only then consider proposed Nano (~50,000 parameters) and distinct public Micro pilot (94,528 parameters). The actual R3/R4 model has 90,560 parameters and remains a separate experiment. No scaling authorized. Existing AMC-001 R4 strict paired contract (seed 55, 16 A +16 B, one ASCII-space difference, unchanged frozen weights/scorer, no retries or optimizer steps) remains blocked, as do actual AMCA V1–V6 results, trusted exact-scope approval, hardened aggregate containment/anti-escape and independent replay-resistant attempt authority. Preserve the frozen files, held-out restrictions, locked continuation and G4LO privacy. No training, deployment, public website change, Replit build, dependency or gate changes.

## 8. Evidence and provenance

Primary records: [Stage 05 v0.3.1](2027-01-02-stage05-resource-bounded-reversible-learning-v0.3.md), [earlier cumulative uncertainty](2026-12-27-stage05-cumulative-uncertainty-v0.2-proposal.md), [AMU-001](2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md), [Jan 1 governance index](2027-01-01-boundaries-and-governance-index.md), [show-your-work standard](2026-12-16-show-your-work-standard.md). Stage 05 prior EWC/retention Pareto branch records at 562efa18e80e9bd6f068d329485066445744f696 remain referenced, not merged. No external literature or novelty claim independently verified in this checkpoint.

Standalone arithmetic check in the documentation session confirms matrix outputs, squared residuals, noncommutation, momentum fractions and spectral-bound formula. No project tests, simulator, model training, inference, optimizer implementation, data/weight access, hardware benchmark or actual unlearning executed. The companion manifest records the exact scope and file hash. Physical validation false; energy, peak memory, timing, accuracy, retention, replay fidelity and actual unlearning outcomes null. No production build identity; the enclosing Git commit identifies this record. The full acceptance matrix is **proposed, not passed**.
