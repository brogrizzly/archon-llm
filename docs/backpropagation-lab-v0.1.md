# Backpropagation Lab V0.1

**Status:** Stage 01 scalar software fixture; no model training or weight
promotion. Stages 02–07 below are proposed and not run.

This note defines the small calculus exercise in the Device Lab. It is a
deterministic teaching calculation, not an Archon training run, a G4LO bound,
or evidence that a language model improved.

## Explain

Backpropagation uses the chain rule to calculate how a loss changes when one
parameter changes. A learning-rate rule then proposes a step opposite that
gradient. This lab keeps the model to one scalar so the derivative and every
update can be checked by hand.

## Define

The fixed fixture is:

```text
y = 3w
t = 12
L = (3w - 12)^2
```

| Symbol | Meaning | Units in this fixture |
| --- | --- | --- |
| `w` | The one scalar teaching weight; base value is `2.5` | Dimensionless |
| `3` | Fixed input multiplier | Dimensionless |
| `y` | Scalar output, `3w` | Dimensionless |
| `t` | Fixed target, `12` | Dimensionless |
| `L` | Squared output error, `(y - t)^2` | Dimensionless |
| `g` | Derivative `dL/dw` | Dimensionless |
| `η` | Non-negative learning rate | Dimensionless |
| `δ` | Proposed scalar update `-ηg` | Dimensionless |
| `e` | Weight error from the fixed point, `w - 4` | Dimensionless |

All values are deliberately dimensionless teaching values. They are not Archon
model parameters.

## Calculate

Applying the chain rule:

```text
dL/dw = 2(3w - 12) × 3 = 18w - 72
w_new = w - η(dL/dw)
```

The fixed point is `w = 4`, so with `e = w - 4`:

```text
e_new = (1 - 18η)e
```

For the default `w = 2.5`, `η = 0.05`:

```text
y = 7.5
L_before = (7.5 - 12)^2 = 20.25
g = 18(2.5) - 72 = -27
δ = -0.05 × (-27) = +1.35
w_new = 2.5 + 1.35 = 3.85
L_after = (3(3.85) - 12)^2 = 0.2025
error multiplier = 1 - 18(0.05) = 0.1
```

For this exact scalar quadratic:

| Rate | Error behavior |
| --- | --- |
| `η < 0` | Rejected |
| `η = 0` | No learning; weight is unchanged |
| `0 < η < 1/18` | Monotonic convergence |
| `η = 1/18` | One-step convergence (`e_new = 0`) |
| `1/18 < η < 1/9` | Damped oscillation |
| `η = 1/9` | Persistent oscillation (`e_new = -e`) |
| `η > 1/9` | Divergence in the unguarded recurrence |

The governed simulation accepts the stable intervals and rejects persistent
oscillation and divergence before changing its candidate. The unguarded
educational simulation may display those unstable scalar trajectories. This
classification is not a bound for a neural network, an optimizer, or G4LO.

## Test

The finite V0.1 regression suite checks:

- the closed-form derivative against central finite differences at fixed
  weights, with absolute tolerance `1e-7`;
- named default output, loss, update, and recurrence values with absolute
  tolerance `1e-10`;
- exact boundary fixtures built from the same binary `1/18` and `1/9`
  constants used by the implementation, plus values on both sides;
- zero-rate no-change behavior, negative-rate rejection, non-finite input and
  overflow rejection, governed unstable-update rejection, and educational
  divergence;
- a candidate scalar overlay bound to the immutable base fixture's SHA-256;
- rollback by discarding the overlay, rereading the original fixture bytes,
  and verifying their hash. The implementation does not attempt to restore a
  floating-point base by subtracting a delta;
- toy quantization ties, zero point, scale, signed saturation, and a pair of
  sub-half-scale changes that respectively vanish and cross a quantization bin.

These tests are a finite set of named checks with explicit tolerances. Passing
them would not establish universal zero regression.

The candidate overlay is only a separate scalar teaching value. It is not
persistent, it is not a model weight delta, and it is never promoted into the
inference runtime. The immutable fixture remains the baseline. Candidate
promotion is not implemented; any future model change must preserve an explicit
review and human-approval boundary. No autonomous model updates are allowed.

### Toy INT8 preview

The optional illustration uses signed INT8 codes with scale `0.25`, zero point
`0`, round-to-nearest with ties to even, and saturation to `[-128, 127]`.
Dequantization is `(q - zeroPoint) × scale`. It is only a scalar storage
illustration, not native INT8 arithmetic, a model compatibility result, or
evidence of lower energy.

- `2.5 → 2.6` changes the scalar by less than half the scale; both map to code
  `10` and dequantize to `2.5`.
- `2.625 → 2.725` also changes the scalar by less than half the scale, but the
  starting value lies at a ties-to-even boundary: the first maps to code `10`,
  while the second maps to code `11` and dequantizes to `2.75`.

## Seven-stage research roadmap

Only Stage 01 is implemented, as a software-only scalar fixture. The remaining
stages are proposed, not run:

| Stage | Scope | Reproducible criteria and status |
| --- | --- | --- |
| 01 · Scalar baseline | Exact derivative, update recurrence, boundaries, candidate discard, and scalar quantization preview | Implemented in the Device Lab; automated result is reported in the release test record. No model checkpoint changed. |
| 02 · Small-network chain rule | Analytic gradients and per-layer norms | Proposed. Freeze a small network and compare gradients with central finite differences under declared tolerances. |
| 03 · G4LO-constrained updates | Mathematical constraints on updates | Proposed and blocked. Define and test the canonical meaning and units of all six coordinates in `S` before claiming or testing bounds. Scalar stability is not a G4LO bound. |
| 04 · Independent weight deltas | Candidate model parameter changes | Proposed. Bind exact tensor names, shapes, dtypes, provenance, resource limits, and immutable base hash. A neural parameter delta is distinct from G4LO `WeightDelta` state/provenance records. |
| 05 · ProofGate regressions and Ledger rollback | Human-governed promotion and recovery | Proposed, not integrated with this lab. Define a finite regression set and tolerances, retain changed outputs and failures, require explicit human approval, and verify rollback against original bytes/hash. The local overlay is not ProofGate or Anchor's append-only state Ledger. |
| 06 · Quantized compatibility | Model-level quantized representation | Proposed. The current toy scalar preview is not native INT8 compute. Compare compatible model outputs against a float reference and separately record file size, memory, and time. |
| 07 · Physical iPhone resources | First constrained hardware reference | Proposed and pending. Record device/browser/build, repeated workload, elapsed time, memory where exposed, offline behavior, accessibility, and observed battery/thermal state. Battery percentage is not direct energy; thermal delta requires instrumentation. |

Stages need reproducible fixtures, results, retained failures, evidence, and a
checkpoint before they can be called complete. Missing measurements stay
unknown. Browser simulation is not physical iPhone acceptance.

## Implementation references

- Scalar arithmetic and quantization fixture:
  [`lib/archon-inference/src/backprop-lab.ts`](../lib/archon-inference/src/backprop-lab.ts)
- Unit tests:
  [`lib/archon-inference/test/backprop-lab.test.ts`](../lib/archon-inference/test/backprop-lab.test.ts)
- Interactive lab:
  [`artifacts/archon-site/src/components/backpropagation-lab.tsx`](../artifacts/archon-site/src/components/backpropagation-lab.tsx)
- No-JavaScript lab explanation:
  [`artifacts/archon-site/public/labs/index.html`](../artifacts/archon-site/public/labs/index.html)
- Evidence roadmap:
  [`artifacts/archon-site/public/evidence/index.html`](../artifacts/archon-site/public/evidence/index.html)
- General training-math note:
  [`archon-training-math.md`](archon-training-math.md)
