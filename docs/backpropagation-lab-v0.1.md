# Backpropagation Lab V0.1

**Status:** Stages 01–07 are implemented deterministic software fixtures or
analytical experiments; no model training or model-weight promotion has occurred.
Physical iPhone acceptance remains a separate pending gate.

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
them does not establish universal zero regression.

The candidate overlay here is only a separate scalar teaching value. It is not
persistent and is never promoted into the inference runtime. A separate
two-value analytical patch-list demo has a local in-memory activation path with
explicit approval, recovery, and base-hash rollback; it cannot promote model
weights. No autonomous model updates are allowed.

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

## Research stages and current status

Stages 01–07 now have deterministic scalar, two-weight, patch, quantization and
resource-accounting software evidence. They are not neural-network or model-scale
experiments. Physical iPhone acceptance is a separate pending gate; browser
simulation is not physical acceptance.

| Stage | Scope | Current checkpoint |
| --- | --- | --- |
| 01 | Scalar derivative and rate boundaries | Implemented, tested; dimensionless fixture only |
| 02 | Coupled target/anchor two-weight methods and masks | Implemented and executed; four methods, both exact solutions, interval feasibility and 50-unit budget |
| 03 | Six-coordinate update governance | Proposed Archon mapping, tested software toy; not canonical G4LO semantics |
| 04 | Immutable F32 patch artifacts | Implemented and tested; analytic deltas only |
| 05 | Proof, explicit approval, in-memory activation, recovery and hash rollback | Implemented/tested prototype; not production ProofGate or Anchor Ledger |
| 06 | Signed INT8 patch storage and fixed-lattice search | Implemented and tested; dequantized F32 arithmetic, not native INT8 |
| 07 | Resource-constrained learning and finite Pareto comparison | Implemented and executed; operation proxies only, physical readings unknown |
| Physical gate | iPhone performance, accessibility, offline, battery, thermal and memory | Pending; not run |

The full versioned protocol contains the complete derivations, exact outputs,
resource definitions, tolerances, test matrices, and pending phone checklist:
[`docs/research/archon-backpropagation-stages-01-07-v0.1.md`](research/archon-backpropagation-stages-01-07-v0.1.md).
The Evidence page and Device Lab provide static readable summaries and a
user-triggered deterministic runner. Missing physical readings remain unknown.

## Implementation references

- Scalar arithmetic and quantization fixture:
  [`lib/archon-inference/src/backprop-lab.ts`](../lib/archon-inference/src/backprop-lab.ts)
- Unit tests:
  [`lib/archon-inference/test/backprop-lab.test.ts`](../lib/archon-inference/test/backprop-lab.test.ts)
- Coupled experiment, proposed six-gate mapping, F32 patch proof, quantization,
  and Stage 07 resource ledger:
  [`docs/research/archon-backpropagation-stages-01-07-v0.1.md`](research/archon-backpropagation-stages-01-07-v0.1.md)
- Interactive lab:
  [`artifacts/archon-site/src/components/backpropagation-lab.tsx`](../artifacts/archon-site/src/components/backpropagation-lab.tsx)
- No-JavaScript lab explanation:
  [`artifacts/archon-site/public/labs/index.html`](../artifacts/archon-site/public/labs/index.html)
- Evidence roadmap:
  [`artifacts/archon-site/public/evidence/index.html`](../artifacts/archon-site/public/evidence/index.html)
- General training-math note:
  [`archon-training-math.md`](archon-training-math.md)
