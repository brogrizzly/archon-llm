# Archon Backpropagation Research: Stages 01–07

**Checkpoint:** 7 December 2026
**Version:** 0.1
**Maturity:** bounded software-model experiments and analytical fixtures
**Physical validation:** not performed
**Model weights changed:** no

This document records executable equations, fixture derivations, actual deterministic
results, finite test criteria, and limitations for the Archon Backpropagation Lab.
It does not claim that Archon has learned from these experiments. The toy patch
artifacts are hand-authored analytical deltas, not trained model updates.

The interactive runner is at [`/labs/#backpropagation-research-experiments`](../../artifacts/archon-site/public/labs/index.html#backpropagation-research-experiments)
in the website source and preview. Its equations and explanatory results are also
included in ordinary semantic HTML so reading them does not require JavaScript.
Interactive execution is local, user-triggered, and limited to the fixtures below.

## Status at this checkpoint

| Stage | Status | Scope |
| --- | --- | --- |
| 01 Scalar calculus | Implemented, tested, deterministic | One dimensionless variable; no model update |
| 02 Coupled two-weight regimes | Implemented, executed, deterministic | Analytic target/anchor losses, four methods, two masks |
| 03 Six-coordinate governance | Implemented, tested as a proposed Archon mapping | Not canonical G4LO semantics or production ProofGate |
| 04 F32 patch artifacts | Implemented, tested, deterministic | Two-value analytical patch payloads |
| 05 Proof, human approval, activation, recovery, rollback | Implemented, tested in a toy in-memory ledger | Not Anchor’s durable Ledger or a production promotion path |
| 06 Quantization-aware patches | Implemented, tested, deterministic | Signed INT8 storage plus dequantized F32 toy arithmetic |
| 07 Resource-constrained learning math | Implemented, executed, deterministic | Operation-count Pareto comparison; no physical resource metrics |
| Physical iPhone acceptance | Pending, not run | Separate release gate; no observations supplied |

All seven software stages are finite mathematical fixtures. They do not establish
neural-network safety, language-model quality, protection from catastrophic
forgetting, or superiority over another system. Physical iPhone timing, memory,
battery, energy, thermal, offline, Safari, and VoiceOver observations remain
unknown.

## Common fixture and notation

Stages 02–07 use the same two-weight base and objective:

\[
w_0=(2,1), \qquad
L_x(w)=(3w_1+2w_2-7)^2, \qquad
L_y(w)=(w_1^2+w_2^2-5)^2.
\]

Here \(w_1,w_2\) are dimensionless toy parameters; \(L_x\) is a target loss and
\(L_y\) is a squared residual for a frozen anchor constraint. They are not
measured model metrics. At the base, \(L_x=1\), \(L_y=0\).

Define \(r=3w_1+2w_2-7\) and \(q=w_1^2+w_2^2-5\). Direct differentiation gives:

\[
\nabla L_x=2r(3,2), \qquad
\nabla L_y=4q(w_1,w_2), \qquad
\nabla q=2(w_1,w_2).
\]

The tangent projection uses the constraint normal \(\nabla q\), not
\(\nabla L_y\). At a point on the circle \(q=0\), \(\nabla L_y=0\), which is
not the normal direction needed for a first-order tangent calculation.

### Feasibility of a target line and anchor circle

For the generalized line \(3w_1+2w_2=b\), its distance from the origin is
\(|b|/\sqrt{13}\). The anchor circle has radius \(\sqrt{5}\). Therefore an
intersection exists exactly when:

\[
\frac{|b|}{\sqrt{13}}\le\sqrt{5}
\quad\Longleftrightarrow\quad
|b|\le\sqrt{65}.
\]

The actual fixture uses \(b=7\), so intersections exist. Constants \(10\) and
\(14\) are outside the bound and are rejected as infeasible. Solving both
equations gives two valid exact points:

\[
(w_1,w_2)=(1,2)
\quad\text{or}\quad
\left(\frac{29}{13},\frac{2}{13}\right).
\]

Both have zero target and anchor loss. Neither is privileged as the one required
solution.

At the initial point, \(r=1\), so \(\nabla L_x=(6,4)\). With \(\eta=0.05\):

\[
\delta_{\rm raw}=-\eta\nabla L_x=(-0.3,-0.2),\qquad
w_1^{\rm candidate}=(1.7,0.8).
\]

The candidate has \(L_x=0.09\) and \(L_y=2.1609\). An unconstrained target-only
limit is the orthogonal projection onto the target line:

\[
w_{\rm target}=\left(\frac{23}{13},\frac{11}{13}\right),\qquad
L_y(w_{\rm target})=\frac{225}{169}\approx1.3313609467.
\]

Thus target loss can improve while the frozen anchor criterion regresses.

### Approximate feasibility under partial authority masks

The acceptance bands are \(L_x\le0.01\) and \(L_y\le0.05\), with the base
coordinate held exactly fixed where the binary authority mask is zero.

For mask `[1,0]`, \(w_2=1\). The target band requires
\[
w_1\in[1.633333\ldots,1.7],
\]
while the anchor band requires
\[
w_1\in[\sqrt{4-\sqrt{0.05}},\sqrt{4+\sqrt{0.05}}]
\approx[1.94333,2.05509].
\]
The intervals do not overlap.

For mask `[0,1]`, \(w_1=2\). The target band requires
\(w_2\in[0.45,0.55]\); the anchor band requires
\(w_2\in[\sqrt{1-\sqrt{0.05}},\sqrt{1+\sqrt{0.05}}]\), approximately
\([0.881,1.106]\). These intervals also do not overlap. The conclusion is
specific to these approximate thresholds, base and fixture; it is computed,
not inferred merely from exact-solution infeasibility.

## Stage 01 — scalar calculus baseline

### Explain

This stage checks a single quadratic loss so the derivative and update behavior
can be inspected by hand. It is not a neural-network experiment.

### Define

\[
y=3w,\quad t=12,\quad L=(y-t)^2=(3w-12)^2,\quad
\frac{dL}{dw}=18w-72.
\]

With \(e=w-4\), the exact gradient-descent recurrence is
\[
e_{\rm new}=(1-18\eta)e.
\]
The parameter \(w\), target \(t\), loss \(L\), error \(e\), and learning rate
\(\eta\) are dimensionless in this fixture.

### Calculate

For \(w=2.5,\eta=0.05\), the gradient is \(-27\), the proposed delta is \(+1.35\),
the new value is \(3.85\), and loss changes from \(20.25\) to \(0.2025\).

The recurrence multiplier gives:

| Rate | Behavior in this scalar recurrence |
| --- | --- |
| \(\eta=0\) | no learning |
| \(0<\eta<1/18\) | monotonic convergence |
| \(\eta=1/18\) | reaches the target in one step |
| \(1/18<\eta<1/9\) | damped oscillation |
| \(\eta=1/9\) | persistent oscillation |
| \(\eta>1/9\) | divergence |
| \(\eta<0\) | rejected by the lab |

### Test

The scalar module checks named fixtures to \(10^{-10}\), central finite
differences to \(10^{-7}\), exact rate-boundary cases, governed rejection,
invalid/non-finite input rejection, separate candidate storage, and rollback by
rereading and SHA-256-checking the original baseline bytes. The toy quantizer
documents scale, zero point, ties-to-even rounding and saturation.

### Disclose

The unguarded teaching mode can display divergent rates. The governed toy mode
rejects its configured unstable cases. Neither mode changes Archon weights.
Scalar stability is not a general neural-network or G4LO stability theorem.

## Stage 02 — coupled two-weight regimes

### Explain and define

This experiment compares methods from the same base, learning rate, masks, loss
functions and evaluation-unit cap. The four methods are distinct:

1. **Unconstrained SGD:** raw target gradient; anchor checks are reported but do
   not veto updates.
2. **Reject-only gate:** computes a raw proposal and rejects it if the declared
   per-step gates fail; it does not search for a replacement direction.
3. **Tangent-projected update:** projects the target gradient into the
   authorized tangent subspace, proposes a step, then retracts to the anchor
   circle and rechecks the mask, step norm and cumulative drift.
4. **Anchor-regularized SGD:** uses \(\nabla L_x+\lambda\nabla L_y\), with
   \(\lambda=0.25\), then is evaluated against the same final gates.

All use \(w_0=(2,1)\), \(\eta=0.05\), \(L_x\le0.01\), \(L_y\le0.05\), maximum
50 attempted steps/evaluation units, and cumulative L2 radius 1.6. The toy
evaluation ledger charges one initial baseline bundle and two evaluation units
for each attempted proposal that reaches gradient and validation work. A request
that cannot reserve both remaining units is counted as an attempted, rejected
request but performs no unbudgeted calculation.

### Test and actual full-mask results

| Method | Final weights | Target loss | Anchor loss | Attempts; accepted/rejected | Units | Outcome |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Unconstrained SGD | (1.7692307692, 0.8461538462) | \(7.98\times10^{-26}\) | 1.3313609467 | 25; 24/1 | 49/50 | budget exhausted; anchor gate fails |
| Reject-only gate | (2,1) | 1 | 0 | 1; 0/1 | 3/50 | not feasible; base retained |
| Tangent-projected | (2.2266314584, 0.2052129344) | 0.0081577465 | approximately \(7.10\times10^{-30}\) | 15; 15/0 | 31/50 | passes the declared toy criteria |
| Anchor-regularized, \(\lambda=.25\) | (2.0286007236, 0.5409820075) | 0.0281454931 | 0.3506032189 | 25; 24/1 | 49/50 | budget exhausted; both final thresholds fail |

The two partial masks each run all four methods. The tangent method reports no
target-improving direction inside either frozen-coordinate tangent subspace.
The interval calculation above independently shows why the stated approximate
target and anchor bands cannot both be satisfied under either one-coordinate
mask.

### Disclose

“Feasible” means only the finite loss, drift, authority-mask and budget gates
listed here. The operations are arithmetic proxies, not joules or wall-clock
timings. This toy does not test SGD/Adam on a trained network, layerwise norms,
language quality, or catastrophic forgetting.

## Stage 03 — six-coordinate governance research

The toy uses six distinct, heterogeneous hard gates:

| Coordinate | Proposed Archon toy meaning | Check |
| --- | --- | --- |
| \(x\) | target-loss improvement | candidate target loss is lower than the current loss |
| \(y\) | frozen anchor/held-out constraint | candidate anchor loss is within the declared tolerance |
| \(t\) | session, expiry, attempt and learning-rate policy | reject expired/out-of-envelope requests and over-cap steps |
| \(d\) | per-step and cumulative parameter drift | L2 step and cumulative radius are rechecked after projection |
| \(a\) | authorization and parameter scope | explicit human session approval and binary coordinate mask |
| \(e\) | compute and validation budget | reserve before calculation; charge rejected work and stop on overrun |

These quantities are not combined into an unnormalized Euclidean norm. This
table is a **proposed Archon update policy mapping**, not a definition of the
canonical G4LO vector \(S=(x,y,t,d,a,e)\). The meanings and units of G4LO's
canonical coordinates remain governed by its source. This prototype does not
import or redefine that runtime.

The earlier one-weight governance fixture checks strict rejection at
\(\eta=0.15\). In a separately authorized clipped-proposal mode, the raw delta
is \(4.05\), the bounded delta is \(0.5\), \(w\) becomes \(3\), and target loss
changes \(20.25\to9\). In the unguarded comparison, \(w=6.55\) and loss is
\(58.5225\). The declared frozen-anchor loss changes \(0\to1\) in clipped mode.
The multi-weight comparisons are in Stage 02.

## Stage 04 — immutable modular F32 patch artifacts

### Artifact contract

The software-only artifact binds:

- schema/version, unique patch ID, target component, and compatible base hash;
- tensor ID, fixed two-value shape, signed F32 dtype, little-endian byte order,
  and binary parameter mask;
- exact payload SHA-256 and canonical sorted-key metadata SHA-256;
- source, method, fixture metrics, scope, and explicit authorization metadata;
- resource limits and rollback/recovery identity.

Hashes detect byte/metadata changes relative to the supplied digest; they do not
prove authorship, provenance truth, or trust. JavaScript `Object.freeze` does not
protect typed-array bytes, so payload bytes are encapsulated and read only by
defensive copy. Composition does not mutate the base. Patch IDs are sorted to a
canonical order, each accumulation uses explicit Float32 rounding, and rollback
reconstructs and rehashes the immutable base rather than subtracting deltas.

### Analytic composition fixtures

For the shared base \((2,1)\):

\[
A=(-1,1),\qquad B=(3/13,-11/13).
\]

Applied alone, \(A\) reaches \((1,2)\), and \(B\) reaches
\((29/13,2/13)\); each is an exact zero-loss intersection. Composed:

\[
w_0+A+B=(16/13,15/13),\quad L_x=1,\quad
L_y=(364/169)^2=132496/28561\approx4.639053254.
\]

The overlap cosine is
\[
\frac{A\cdot B}{\|A\|\|B\|}=-\frac{14}{\sqrt{260}}\approx-0.86824.
\]
This pair is correctly rejected by the finite loss proof.

Independent fixtures test disjoint tasks
\(L_A=(w_1-1)^2,\ L_B=(w_2-1)^2\) with disjoint coordinate masks, and a
compatible overlapping pair. A separate same-direction pair has cosine \(+1\)
but fails its composed target-loss bound. Cosine, disjointness, positive
similarity, or separate solo success is not a substitute for recomputing
composed behavior.

## Stage 05 — proof gates, approval, activation and rollback

The toy proof recomputes baseline, every solo patch, and the composed patch on
the fixture's task/retention functions. All baseline, solo and composed bundles
must fit the declared evaluation budget. A proof is tied to the exact base hash
and exact composed patch IDs; a passing proof for a different pair cannot
authorize another pair.

The in-memory demo records separate proposal, rejection, proof, approval,
activation-prepared, activation, recovery and rollback events. Activation
requires a separate explicit approval and occurs as an atomic in-memory swap
after proof. Interrupted preparation recovers the previously active patch list.
Rollback compares the restored immutable base bytes against their SHA-256.
Counters and elapsed/resource observations are never rolled back.

The page can activate only the passing disjoint analytical pair in its local
demo ledger, simulate interrupted activation/recovery, and roll back. It cannot
change Archon inference weights or production state. This event list is a
prototype, not persistent, authenticated, append-only storage, production
ProofGate, or Anchor's state Ledger.

## Stage 06 — quantization-aware patch experiments

### Quantizers

Rounding is to nearest with ties to even. Symmetric signed INT8 uses codes
\([-127,127]\), zero point zero, and
\[
s=\max_i|v_i|/127\quad(\text{or an explicit pinned }s>0),\qquad
q_i=\operatorname{clip}(\operatorname{roundEven}(v_i/s),-127,127),\qquad
\hat v_i=sq_i.
\]
The all-zero range uses scale 1. Saturation is counted separately.

Affine signed INT8 uses codes \([-128,127]\). With calibration range
\([v_{\min},v_{\max}]\), optionally expanded to include zero:
\[
s=(v_{\max}-v_{\min})/255,\quad
z=\operatorname{clip}(\operatorname{roundEven}(-128-v_{\min}/s),-128,127),
\]
\[
q_i=\operatorname{clip}(\operatorname{roundEven}(v_i/s)+z,-128,127),\quad
\hat v_i=s(q_i-z).
\]
Zero range uses scale 1 and zero point 0. The signed ranges, saturation,
zero-point derivation, include-zero calibration and ties-to-even are explicit in
the code and tests.

### Fixed cases and observed outcomes

The shared base scale is \(s=2/127\approx0.01574803150\). Its codes are
\((127,64)\), dequantized values \((2,128/127)\), and baseline quantization
residual norm \(1/127\approx0.00787401575\).

| Case | Scale / codes | Dequantized weights | Target loss | Anchor loss | Changes / saturation | Result |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Q6.1 pinned micro patch \((-0.004,+0.003)\) | \(2/127\), (127,64) | (2, 1.007874016) | 1.0317440635 | 0.0002499571 | 0 / 0 | rejected: patch displacement disappears and parity fails |
| Q6.2 pinned B, reject saturation | \(2/127\), (127,10) | (2, 0.157480315) | 0.4692789386 | 0.9510149433 | 1 / 1 | rejected scale pin |
| Q6.2 pinned B, clip then revalidate | \(2/127\), (127,10) | (2, 0.157480315) | 0.4692789386 | 0.9510149433 | 1 / 1 | rejected parity after explicitly allowed clipping |
| Q6.2 recalibrated B | 0.01756511205, (127,9) | (2.230769231, 0.1580860085) | 0.0000719055 | 0.0000017491 | 2 / 0 | accepted by this toy gate |
| Q6.3 pinned A | \(2/127\), (64,127) | (1.007874016, 2) | 0.0005580011 | 0.0002499571 | 2 / 0 | accepted by this toy gate |
| Q6.4 fixed-scale 9-neighbor search | 0.02, selected (112,7) | (2.24,0.14) | approximately 0 | 0.00138384 | 2 / 0 | 7 of 9 neighbors feasible; selected by fixed tie-break |

Q6.4 checks masks, target loss, anchor loss, drift and the full candidate
budget. It searches in a fixed order and breaks ties by target loss, anchor
loss, then ascending code pair. Its displacement-survival ratio is about
1.02203; it is not capped at 1. A zero F32 displacement yields N/A, not a
fabricated ratio. Residual norm, code changes, saturation and behavior losses
are separately reported.

### Disclose

All loss evaluations use dequantized floating-point values. The comparison of a
fused requantization with separately quantized patch buffers is a two-value
software fixture. At base \((2,1)\), patches \(A,B\), and scale \(2/127\), the
fused dequantized result is \((1.2283464566929134,1.1496062992125984)\), the
separate-buffer result is
\((1.2283464670181274,1.1653543710708618)\), and maximum absolute difference
is \(0.015748071858263435\). This records a numerical difference, not runtime
acceleration. The regression test asserts these outputs and difference. No
experiment in this stage performs native INT8 matrix computation, modifies a
model block, demonstrates storage savings for a full checkpoint, or measures
battery or energy. Quantized artifact activation and a quantized-patch rollback
path are not implemented; the tested byte-exact rollback applies to the
immutable F32 base.

## Stage 07 — resource-constrained learning math

### Proposed resource vector

The research resource budget is
\[
B=(E,M,T,S,H),
\]
where \(E\) is energy consumed, \(M\) peak memory required, \(T\) elapsed time,
\(S\) storage required, and \(H\) heat generated. This is a vector of distinct
quantities, not a scalar sum. Evaluate it alongside correctness and useful
output quality. Suggested units are joules, peak bytes of memory, seconds,
storage bytes, and joules of dissipated heat where that quantity can actually
be measured. A temperature rise is a separately named thermal proxy, not heat
energy. Unknown remains unknown.

Battery percentage is an observation, not a direct energy measurement. Energy
is reported only from a valid instrument or a measured power trace. Given
measured power samples, the trapezoidal estimate is
\[
E\approx\sum_{i=0}^{n-1}
\frac{P_i+P_{i+1}}{2}(t_{i+1}-t_i),
\]
with watts and elapsed seconds producing joules. An unmeasured browser timing,
percentage drop, or temperature change is never converted into joules or heat.
Ordinary-hardware efficiency is an accessibility research objective here; it
does not prove environmental or privacy benefits. A smaller model may consume
more total resources if it repeatedly fails and must retry.

### Gain, constraints and budget

Target gain is
\[
G=L_x(w_{\rm old})-L_x(w_{\rm new}).
\]
Negative gain is preserved as negative. Gain per elapsed second is shown only
when elapsed time is explicitly marked measured and is positive. Gain per joule
is shown only when energy is explicitly measured and is positive. Otherwise
the value is N/A/unknown; zero or negative denominators are invalid.

The intended constrained objective is to maximize \(G\) while independently
requiring:

- frozen-anchor loss \(L_y(w_{\rm new})\le L_{y,\rm ref}+\tau\);
- session expiry, learning-rate envelope, and attempted-step horizon;
- per-step L2 bound \(\|\delta_k\|_2\le r\);
- cumulative L2 and L-infinity drift bounds from immutable \(w_0\);
- explicit human session authorization and a binary coordinate mask;
- bounded inference, training, validation and storage budgets.

These are heterogeneous gates and are not combined into a unitless distance.
The module separately records inference, training, validation, and storage
operation counts. These are software proxies. Optional elapsed seconds, measured
joules, peak-memory bytes, measured heat joules, battery-percentage observations,
temperature change, and storage bytes remain separate fields; measured-value
flags must agree with the corresponding values. Any rejected or failed attempt
that performed work retains its actual cost. Before work, the system reserves its worst-case bounded cost; if the
reserve does not fit, it rejects before gradient or validation work. If actual
cost exceeds the reservation or total budget, the ledger records it and stops
further work. Counters are not rolled back. A missing measurement cannot satisfy
a configured measured-resource ceiling. The matched comparison currently has no
physical instrumentation: elapsed time, joules, peak memory, heat, temperature
change, and battery change are explicitly unknown.

### Matched finite comparison

The deterministic comparison reuses the same base, target/anchor losses,
\(\eta=.05\), 50-evaluation-unit ceiling, and final limits for raw SGD,
reject-only gating, tangent projection/retraction, \(\lambda=.25\)
regularization, analytic F32 patches A and B, pinned Q6.3, and fixed-lattice Q6.4.
The finite Pareto objectives are target gain (maximize), anchor regression
(minimize), evaluation units (minimize), and toy payload bytes (minimize).
Inference, training-gradient, and validation counts are also reported separately.
The Pareto set is based only on these declared toy metrics and feasibility.

| Feasible candidate | Target gain | Anchor regression | Gradient/training ops | Validation evaluations | Total units | Toy payload bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tangent projection | 0.9918422535 | approximately 0 | 15 | 16 | 31 | 0 |
| Analytic F32 patch A | 1 | 0 | 0 | 2 | 2 | 8 |
| Analytic F32 patch B | 1 | 0 | 0 | 2 | 2 | 8 |
| Q6.3 pinned A | 0.9994419989 | 0.0002499571 | 0 | 1 | 1 | 6 |
| Q6.4 fixed-lattice | 1 | 0.00138384 | 0 | 9 | 9 | 6 |

The two F32 patch candidates are the exact analytical A and B vectors from
Stage 04, each tested alone against the same frozen two-weight target and anchor.
The listed toy payload sizes count only two F32 values (8 bytes) or two INT8
codes plus one 4-byte scale (6 bytes; zero point is fixed at zero); they exclude
manifests, software, runtime and real model storage.
They are not package-size or device-memory results. The feasible nondominated
set for these exact metrics is tangent projection, F32 patch A, F32 patch B,
Q6.3, and Q6.4. A and B have tied metrics here; this is not a universal method ranking.
Raw SGD, reject-only, and regularized SGD fail at least one declared final gate.

For this run elapsed time, joules, battery change, heat, phone performance,
memory footprint and model-scale behavior are unknown. The experiment does not
publish gain/second or gain/joule for these candidates.

## Finite verification suite and reproducibility

Run the deterministic library suite:

```sh
pnpm --filter @workspace/archon-inference run typecheck
pnpm --filter @workspace/archon-inference run test
```

The stage-specific tests check:

- scalar derivatives, boundary rates, finite differences and hash rollback;
- line/circle feasibility, rejected constants, both intersections, exact
  gradients, finite differences, target-only limit, approximate partial masks,
  all four regimes, step traces and budget accounting;
- six independent gates, strict and separately authorized clipped proposals,
  masked projection, expiry, preflight, rejected-work costs and rollback;
- patch byte/metadata integrity, defensive copies, base identity, duplicate IDs,
  scope, non-finite rejection, canonical ordering, F32 rounding, drift and solo
  versus composition proofs;
- explicit approval, proof identity binding, atomic activation, interrupted
  recovery, failed-proof promotion, and SHA-256 rollback;
- symmetric and affine signed INT8 boundaries, ties-to-even, zero range,
  include-zero calibration, saturation, scale pinning, clipping/revalidation,
  quantization error, disappearing changes, lattice budgets/masks/tie-breaks,
  survival ratio greater than one, exact fused-versus-separate buffer output,
  and F32-base byte-exact rollback;
- resource denominators, negative gain, measured-power integration, unknown
  readings, preflight rejection, failed-attempt accounting, overrun stop,
  deterministic replay and feasible-only Pareto filtering.

Numeric fixture comparisons use explicit `1e-12`/`1e-15` tolerances where
floating arithmetic is involved; central-difference gradient checks use
absolute error below `1e-7`. The exact tolerances reside beside each test.
This is a finite regression suite, not a claim of universal zero regression.

The browser-lab action records that it ran the deterministic in-page fixtures
and shows the table, proof and event outputs. No weights or network requests are
needed. The present source checkpoint is not deployed; publication parity has
not been verified.

## Verification snapshot — workspace only

**Date:** 7 December 2026. This is a fresh local-workspace run, not a public
deployment audit or physical-phone result.

- `pnpm run test`: Anchor 21/21, Archon inference 102/102, static website
  contracts passed, and Python 82/82. The candidate-parameter checker reported
  2,013,399,040 parameters and kept the candidate unapproved.
- `pnpm run typecheck`: passed across libraries, site, API, mockup sandbox and
  scripts. The production build completed successfully.
- `pnpm --filter @workspace/archon-site run test:pwa`: passed in headless
  Chromium 155.0.8059.79. It exercised the in-page Stages 02–07 runner and
  approval/rollback controls; static no-JS math reading; direct `/math/` and
  `/#research-testing` loads and reloads; and 375, 390, 430 px and 200% text
  scaling checks. At 390 px, the automated first-load sample reported 532,714
  transferred bytes, 385,043 JavaScript bytes, 288 ms first contentful paint,
  and 561.9 ms app-ready time. These are one browser-workspace sample, not
  physical-device or public-site measurements.
- The browser test verified the published model bundle files locally against
  384,120-byte F32 and 108,472-byte INT8 sizes and their pinned SHA-256 values.
  It also exercised offline relaunch with explicitly saved files, rejection of
  deliberately corrupted saved weights, recovery from verified files, and a
  simulated hidden-page stop. The run labels offline as an observation, not
  proof. Browser automation does not establish Safari storage retention or
  airplane-mode behavior.
- Static lab and Evidence pages render the equations and tested summaries
  without JavaScript. The interactive runner is user-triggered; the toy
  experiments do not request or modify Archon model weights.

### Later pre-release visual and traceability pass

The later workspace pass rechecked this stage matrix against
`docs/research/december-7-master-traceability.md`. It confirmed the same finite
fixtures and their limits; no physical or model-scale evidence was added.

- The full root test/build pass again reported Anchor 21/21, Archon inference
  102/102, and Python 82/82. Typecheck and all workspace builds passed.
- The final Chrome 155 preview audit passed 16 route/viewport/script-mode
  combinations: `/`, `/evidence/`, `/labs/`, and `/math/`, at 390 × 844 and
  1440 × 1000, each with JavaScript enabled and disabled. It also rechecked the
  375/390/430 px math layouts, 200% text scaling, keyboard-accessible equation
  regions, direct `/math/` navigation/reload, and `/#research-testing` reload.
- One browser first-load sample measured 545,592 transferred bytes, of which
  387,557 were JavaScript; first contentful paint was 636 ms and app-ready was
  638.9 ms. These are volatile Chromium workspace observations, not production
  or physical-device measurements.
- The route regression passed for the static math page, reload, cache manifest,
  build identity, manifest MIME, exact model download sizes/hashes, and missing
  model handling.
- The visual fixes remain uncommitted and unpublished. GitHub `main` remains at
  the pre-release checkpoint; production was not updated or freshly audited.

At this checkpoint the workspace changes are not deployed. Public production
parity has not been checked or changed.

## Physical iPhone testing — pending

Before any phone claim, run the owner-operated fixed profile on a named iPhone
and Safari version. Record build ID, model hash, browser, OS, repetition count,
elapsed clock time, battery observations, thermal observations and how each
value was obtained, memory where exposed, offline state, accessibility checks,
failures and interruptions. Preserve the raw result and its date. Do not convert
battery percent to energy. Report thermal delta only when an instrumented
measurement exists. VoiceOver and Safari/PWA behavior require physical testing.

## Source and evidence map

- Implementation: `lib/archon-inference/src/backprop-lab.ts`
- Stage 02/03 coupled fixture: `lib/archon-inference/src/backprop-coupled-experiment.ts`
- Stage 03 governance toy: `lib/archon-inference/src/backprop-governance.ts`
- Stage 04/05 artifacts and proof ledger: `lib/archon-inference/src/backprop-patch-research.ts`
- Stage 06 quantizers: `lib/archon-inference/src/backprop-quantization.ts`
- Stage 07 resource ledger: `lib/archon-inference/src/backprop-stage07-resources.ts`
- Tests: matching `lib/archon-inference/test/backprop-*.test.ts` files
- Interactive UI: `artifacts/archon-site/src/components/backprop-research-stages.tsx`
- Static semantic lab reading: `artifacts/archon-site/public/labs/index.html`
- Evidence roadmap: `artifacts/archon-site/src/components/research-rounds.tsx`

## Version history

- **0.1 — 7 December 2026:** recorded scalar, coupled two-weight, six-gate,
  analytical F32 modular patch, proof/approval/rollback, INT8 storage, and
  resource-constrained toy stages; kept physical iPhone acceptance pending.
