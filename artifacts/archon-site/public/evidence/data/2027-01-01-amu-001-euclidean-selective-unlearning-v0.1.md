# Archon — Euclidean Selective Unlearning v0.1 (AMU-001)
Date: 2027-01-01 (Pacific)
Status: PROPOSED / NOT EXECUTED / NO AUTHORIZATION
Context: Stage 05 deterministic rollback, selective unlearning and sufficient intelligence research. Separate from AMC-001 R4 and AMCA; do not change their specifications, authorization gates or frozen artifacts.

## Research question
How little computational work is necessary to remove an unwanted learned behavior while preserving useful capabilities? Investigate deterministic rollback, selective correction, and calibrated abstention as different operations. Suppressing a response, producing a corrected answer, or abstaining does not prove removal of a datum's influence. Compare genuine unlearning claims with retraining without the unwanted data, and preserve records of assumptions and failures.

## Euclidean objective
For parameter vector theta in R^n (the existing AMC experimental model has n=90,560, distinct from the historical public BPE pilot), theta' = theta + delta.
d(theta,theta') = ||delta||_2 = sqrt(sum_i delta_i^2).
Proposed constrained objective: minimize ||delta||_2^2 subject to L_F(theta+delta) <= eta; L_R(theta+delta)-L_R(theta) <= epsilon; ||delta||_2 <= tau.
L_F is a specifically registered failure-to-correct loss on unwanted behavior; L_R is a retention loss, with thresholds and allowed data scope independently registered before execution. Use per-capability retention guards (not only an average). A small parameter displacement does not establish small behavioral change; parameter scaling/reparameterization affects the metric. Infeasible constraints must deny activation, not silently relax thresholds.

Optional objective: L = L_correct + lambda L_retain + mu L_preserve. When investigating EWC-style preservation, L_preserve = 1/2 sum_i F_i (theta_i' - theta_ref,i)^2 with nonnegative estimated importance F_i; specify and measure estimator. This is not a guarantee of exact erasure or retention; compare to unweighted baseline.

## Projection
Let J_R be the local Jacobian of selected retained outputs with respect to parameters at theta. P_R = I - J_R^dagger J_R; delta = P_R delta_0. For an exact pseudoinverse, J_R P_R = 0; thus J_R delta=0, a first-order condition, not nonlinear/global retention. For a smooth retained output f_R, f_R(theta+delta)=f_R(theta)+J_R delta+O(||delta||_2^2) with appropriate local second-order regularity. Rank, singular-value tolerance, numeric precision, cost and infeasibility matter; never form a dense n-by-n projector or assert a practical resource bound and never assume projection improves the correction objective. Apply the projector implicitly or investigate matrix-free Jacobian products in a later registered experiment. Separate actual verification after correction from analytic conditions.

Toy example (illustrative; no model): retained output r(theta)=theta_1, unwanted output f(theta)=theta_1+theta_2, theta=(2,3), r=2 and f=5; desired f*=2. Minimum-norm unconstrained correction (-1.5,-1.5) changes r to 0.5. With retention r'=2, J_R=(1,0), P_R=diag(0,1); the constrained minimum-norm correction is (0,-3), theta'=(2,0), f'=2 and r'=2, Euclidean displacement 3. Projecting the unconstrained delta alone gives (0,-1.5), which does NOT fully correct f; solve the correction within the retained subspace. This illustrates the cost of retention, not proof of neural model behavior.

## Cumulative displacement and uncertainty
theta_K=theta_0+sum_{k=1}^K delta_k; Euclidean triangle inequality: ||theta_K-theta_0||_2 <= sum_{k=1}^K ||delta_k||_2.
Maintain a separate uncertainty bound U_k <= L_k U_{k-1}+u_k with justified downstream amplification and compatible units; do not substitute displacement for uncertainty. Proposed activation requires all gates, independent correctness/retention, bound and authorization. Exact rollback restores verified committed snapshots (including training state when applicable) or deterministic replay; do not assume floating-point inverse subtraction is bit-exact. Recompute affected descendants on a new causal branch; preserve immutable historical evidence.

## Comparative study (proposed)
A: retraining from a matched initial state/dataset schedule excluding unwanted material (reference, not merely a single answer change); compare distribution/behavior over pre-registered independent tests, with replicated cohorts when separately approved. B: deterministic snapshot rollback + causal replay. C: conventional corrective learning. D: Euclidean projected correction. E: Euclidean correction + EWC-style weighted preservation. Match initial weights, data scope, allowed compute and evaluator where meaningful; record differences. A deliberately wrong arithmetic association can serve as first synthetic correction task, not a privacy erasure guarantee.
Metrics: correction success, residual unwanted behavior across registered paraphrases/cases, strict correctness and EOS, retention per capability and aggregate, abstention separately from rejection, displacement, uncertainty, rollback state hashes, time, peak resource usage, actual measured energy. E_U = C_verified/J only if J is positive and actually measured, where C_verified counts completed corrections meeting retention and correction gates; missing joules or incomplete results are null. Do not convert battery percentage to joules. Compare costs including replay, optimizer, evaluator and persistence. Correction alone is not evidence of data deletion or generalization; stronger privacy unlearning claims require distinct threat model and evidence.

## Proposed model-free acceptance
1. Exact toy correction, retained output and displacement; projected unconstrained step alone is insufficient.
2. Projector identity J_R P_R≈0 under explicit numerical tolerance; rank-deficient and infeasible cases fail closed, not silently pass.
3. Test first-order versus nonlinear retention discrepancy, including adversarial retention regression.
4. Separate uncertainty accounting from displacement, include downstream amplification and threshold denial.
5. Snapshot hash and causal replay checks; no inverse-subtraction guarantee.
6. JSON registration pin, immutable approval/data scope, duplicate/replay denial, metric denominators and null measurement checks.
7. Compare to retrained reference; distinguish correction, abstention, exact rollback and removal of data influence. No model activity authorized by these proposed tests.

## JSON proposal (illustrative registration only)
```json
{
  "schema": "archon.stage05.unlearning.v0.1",
  "experimentId": "AMU-001",
  "status": "PROPOSED",
  "executionAuthorized": false,
  "model": {
    "name": "Archon Micro",
    "parameters": 90560,
    "seed": 55,
    "weightHash": null
  },
  "geometry": {
    "metric": "euclidean_l2",
    "objective": "minimum_feasible_displacement",
    "projection": "retention_jacobian_nullspace",
    "numericalTolerance": null
  },
  "constraints": {
    "forgetLossThreshold": null,
    "maxRetentionDegradation": null,
    "maxParameterDisplacement": null,
    "maxCumulativeUncertainty": null
  },
  "verification": {
    "independentScorer": true,
    "retentionTestRequired": true,
    "retrainedReferenceRequiredForUnlearningClaim": true,
    "snapshotRollbackRequired": true,
    "parameterHashRequired": true,
    "energyMeasurementRequiredForEfficiencyClaim": true
  },
  "governance": {
    "humanApprovalRequired": true,
    "durableAttemptAccounting": true,
    "automaticActivation": false,
    "failClosed": true,
    "heldoutAccessAuthorized": false,
    "trainingAuthorized": false
  },
  "results": {
    "forgetScore": null,
    "retentionScore": null,
    "euclideanDisplacement": null,
    "cumulativeUncertainty": null,
    "energyJoules": null,
    "rollbackVerified": null
  },
  "decision": "BLOCKED_PENDING_RESEARCH"
}
```

## Roadmap and boundaries
AMC-001 R4 and AMCA readiness remain the immediate priority; AMU-001 is a separate subsequent Stage 05 proposal. No model loading, training, inference, held-out access, dependency addition, production authorization, weight change, deployment or mathematical novelty claim. Keep G4LO private. Existing research history remains immutable. This checkpoint contains derived formulas and a linear illustrative arithmetic example, not implemented or measured model results.
