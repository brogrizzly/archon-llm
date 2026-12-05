# Archon epistemic ledger

This ledger separates established mathematics, checked software behavior,
source-reported results, proposals, and physical observations that have not
been made. A citation or passing test does not promote a claim beyond what it
actually checks.

| Claim | Classification | Evidence and status | Boundary |
| --- | --- | --- | --- |
| \(P=VI\), watt-hour conversions, the Euclidean norm, and the trapezoidal rule are established mathematical tools. | Established mathematics | Standard definitions; the Archon reference gives units and worked arithmetic. | A correct formula does not verify sensor calibration or the interpretation of measured current. |
| Archon is local-first, human-governed agentic software with Archon LLM as one component. | Owner-approved system positioning | [5 December positioning checkpoint](archon-positioning-2026-12-05.md). | This is the intended architecture; it does not establish that a complete agent or all named components are implemented or integrated. |
| `5 W × 1,800,000 ms ÷ 3,600,000 = 2.5 Wh`. | Calculated example | Direct unit conversion; not a measurement. | Do not label it a device result or battery-life estimate. |
| The reviewed G4LO energy implementation uses `V × abs(I)` and trapezoidal integration over timestamp differences in milliseconds. | Pinned-source observation | `EnergyProofEngine.integrateElectricalEnergy` at G4LO revision `62edfb6ad70897fa15ae87cec543641ba05eec18`; summarized in [the local source scan](4lo-math-scan.md). | Absolute current gives power magnitude; it does not identify charge/discharge direction or net battery discharge. |
| Thermal recovery requires both elapsed-time and recovery-temperature checks when recovery evidence is supplied to the reviewed Day 26 engine. | Pinned-source observation | `validateThermalRecovery` and `generateEnergyProofRecord` at the pinned G4LO revision; absent recovery state skips that optional gate, while missing supplied evidence rejects recovery. | Archon's resource gate does not read a temperature sensor or implement this recovery formula; its `thermalOk` input is a caller-supplied gate. Browser and physical-device temperatures have not been measured here. |
| The example with finish `10,000 ms`, current time `75,000 ms`, minimum `60,000 ms`, current temperature `31.2 °C`, and recovery limit `32 °C` passes the stated two-part rule. | Calculated example | Elapsed time is `65,000 ms`; the time and temperature comparisons are both true. | This is arithmetic over supplied numbers, not an iPhone thermal reading or a hardware admission. |
| G4LO documents `S=(x,y,t,d,a,e)` as workstation position, session continuity, data/ledger state, attention burden, and human energy cost. | Pinned-source observation | `docs/EUCLIDEAN_PASS.md` at the pinned G4LO revision. | The source does not assign compatible measurement units or numeric encodings to these fields. It is not the same as Archon's normalized geometry fixture. |
| The pinned G4LO source uses “six state fields” and separately describes seven Euclidean interface layers; it does not name a “6+1 architecture.” | Source terminology check | Reviewed `docs/EUCLIDEAN_PASS.md` and searched the pinned source for “6+1.” | Do not turn the two separate counts into a new architecture claim. |
| “Probability proposes, MathCore validates, the Ledger remembers, a Human authorizes, Reality has the last word” is the Triangle Doctrine. | Owner-provided project principle | Included as a project framing, not derived from the pinned G4LO equations. | It is a governance principle, not a theorem or evidence that those boundaries are fully implemented. |
| The 2-D displacement from `(0,0) mm` to `(3,4) mm` has length `5 mm`. | Established mathematics / illustrative example | \(\sqrt{3^2+4^2}=5\), with both input coordinates explicitly in millimetres. | It is not a result from the full G4LO formula. |
| Archon's six-coordinate website fixture returns dimensionless `5` for a `3 m` x-change and `4 m` y-change with `1 m` scales and other changes zero. | Implemented software fixture | The fixture uses `Math.hypot`; five `anchor-core` tests cover the 3–4–5 case, zero displacement, bounds, and invalid inputs. | It tests this declared denominator only, not the full Anchor formula, model text, or a physical device. |
| The supplied Anchor/G4LO execution expression is fully defined. | Not established | [Anchor specification](anchor-mathematics.md) preserves the supplied expression. | False: `Π`, its numeric precision and any clamping behavior, numerator semantics, units/encodings, thresholds, and the meaning of `n → 11` remain unresolved; no full numeric result is published. |
| Day 26 correlated authority proves statistical independence or safety. | Not established | Its source calls it a bounded red-team prototype and explicitly denies those proofs. | `N_eff` is a structural cluster count; `κ=N_eff/N` and `E=1−κ` are descriptive prototype quantities, not probability or calibrated risk. Promotion remains human-only. |
| G4LO Day 26 ran 16 test files and passed 152 tests. | Source-reported, not independently verified in Archon | The pinned Day 26 formula document records this count at implementation checkpoint `1044661d9f7d5758464bdb04bf148f73d3b7e28b`. | Those private-repository tests were not run in this Archon workspace; do not report them as this workspace's test results. |
| Archon's public smoke-test checkpoint contains 94,528 parameters and matches its CPU golden. | Verified software evidence | On 5 December 2026, `./.pythonlibs/bin/python -m unittest archon.tests.test_golden_inference -v` passed `1` test; PyTorch `2.15.0+cpu`, CPU model digest `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`. | Tiny pilot and deterministic fixture only; no general language quality or device performance claim. |
| The proposed 2,013,399,040-parameter layout is trained, approved, or allocated as a full model. | Not established | On 5 December 2026, `./.pythonlibs/bin/python -m archon.validate_candidate` matched formula, meta-device module graph, and declared count. | Validator reports `candidate-not-approved`; it does not allocate or train the 2B model. |
| Archon has measured physical iPhone energy per token, battery life, or temperature. | Not established | No physical-device measurement was performed for this documentation change. | Browser timings and arithmetic examples are not battery or thermal observations. |
| `INT8` storage means Archon performs integer matrix multiplication. | Not established | The existing browser runtime dequantizes row-wise INT8 weights to floating-point values before computation. | Storage compression and compute arithmetic are separate claims. |

## Source and test references

- [G4LO math scan pinned to the reviewed source](4lo-math-scan.md)
- [Anchor formula and fixture specification](anchor-mathematics.md)
- [2B parameter derivation](archon-2b-parameter-ledger.md)
- [Archon smoke-test golden test](../archon/tests/test_golden_inference.py)
- [Golden prompt and expected completion](../archon/tests/golden/pilot-smoke-inference.json)
- [Candidate count validator](../archon/validate_candidate.py)
- [Canonical glossary](archon-math-glossary.md)
