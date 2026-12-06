# 4LO Repository Math Scan

## Scope

Read-only review of `brogrizzly/4lo`, branch `main` at commit
`62edfb6ad70897fa15ae87cec543641ba05eec18`, accessed 30 Oct. 2026. The
repository tree contains 146 math-, proof-, energy-, or geometry-related path
matches. This is a targeted review of the foundational math documents, selected
specifications, and representative implementation files—not a line-by-line
formal verification of all 146 paths.

Reviewed sources include the mathematical basis, cosine/L2 analysis, MathCore
axioms, correlated-authority prototype, equation-binding report, and selected
TypeScript implementations. Findings below describe what those sources state;
they do not establish that every formula is implemented or empirically valid.
For the owner-provided plain-language trust framing and human authorization
boundary, see the [G4LO trust-boundary note](g4lo-trust-boundary.md).

## Findings

### Established mathematical tools

- The next-token probability, softmax, Shannon entropy, population-variance,
  Euclidean norm, cosine similarity, and linear interpolation equations are
  standard mathematical constructions, not G4LO inventions (G4LO, “G4LO
  Mathematical and Systems Basis”; G4LO, “Cosine Similarity and L2 Norm”).
- The worked cosine and L2 examples in the cosine/L2 document are arithmetically
  consistent. Its zero-vector warning is important: cosine similarity is
  undefined when either vector has zero norm. Its normalized-vector distance
  identity applies only when both vectors are L2-normalized.
- The entropy formula does not specify a logarithm base, so its units are
  unspecified. The variance expression shown is population variance; a sample
  variance would use a different denominator.

### G4LO-specific policies and prototype quantities

- Bounded-context updates, mode-scaled energy budgets, budget feedback, storage
  thresholds, and the “Rule of 6/11/36” are design rules or heuristics. The
  scanned documents do not provide empirical calibration for their constants
  or show that they are universal laws (G4LO, “G4LO Mathematical and Systems
  Basis”).
- The four-hour XP limit and fixed XP awards are product policies, not results
  derived by the accompanying “Human in the Loop” math document.
- The MathCore “postulates” define software invariants and authority boundaries.
  Their Euclidean presentation is organizational inspiration; the custom
  hashing, authorization, and replay rules are not propositions from Euclid’s
  *Elements* (G4LO, “MathCore Euclidean Axioms”).
- Day 26 defines `N_eff`, `κ`, and `E` as deterministic, structural prototype
  quantities. The document explicitly says they do not prove statistical
  independence or give calibrated confidence. The quorum and consequence
  equations are bounded engineering gates, not a production consensus proof
  (G4LO, “Day 26 Correlated Authority Prototype Formula”).

### State surface, energy, and thermal recovery

The pinned `docs/EUCLIDEAN_PASS.md` defines the six displayed fields as
`S=(x,y,t,d,a,e)`: x/y are workstation position, t is session continuity, d
is data/ledger state, a is attention burden, and e is human energy cost. It
does not provide numeric encodings or compatible units for those values. The
same document separately describes seven interface layers. The phrase
“6+1 architecture” was not found in the pinned source and should not be used
as a verified architecture name.

The pinned `src/core/mathcore/EnergyProofEngine.ts` calculates each sampled
power value as `voltageV * abs(currentA)` and integrates adjacent samples using
the trapezoidal mean multiplied by the timestamp difference in milliseconds,
divided by `3,600,000` to obtain Wh. This is a magnitude calculation: taking
absolute current removes charge/discharge direction, so it cannot establish
net battery discharge. `generateEnergyProofRecord` applies configured power,
per-run energy, and thermal ceilings after the integration result is
calculated.

The same source exposes `validateThermalRecovery`. Its Day 26 proof-record
path evaluates recovery only when a recovery state is supplied. The rule
requires non-negative elapsed time meeting `minimumRecoveryMs` and a supplied
temperature at or below `recoveryTemperatureC`. Missing supplied state fails
the recovery evaluation; omitting the optional state skips that gate. This is
not wired to an Archon browser sensor. Archon's resource gate accepts a
caller-supplied `thermalOk` boolean and does not read iPhone thermal state or
temperature.

### Correlated authority and reported test counts

At the later pinned source snapshot
`62edfb6ad70897fa15ae87cec543641ba05eec18`,
`prototypes/day26/correlatedAuthority.ts` implements
`assessCorrelatedConsensus` by connecting observations that share configured
provenance dimensions and counting the resulting connected components:
`effectiveIndependentEvidenceCount = clusters.length`. Shared `targetId` alone
does not join a cluster. The function has no `ρ` input and does not calculate
the equal-pairwise-correlation expression
`N_eff=N/(1+(N-1)ρ)` or a multiplicative authority weight. Its authorization
evaluation is a separate explicit gate.

The pinned `correlatedAuthority.redteam.test.ts` contains 10 test cases for
authorization-stage separation, independent roots, shared sources, shared
model/prompt lineage, time bursts, mixed 1,100-observation support, ID churn,
missing evidence, consequence limits, and deterministic replay. This scan read
the source and tests through the GitHub integration; it did not execute them.
The recursive tree at the pinned later snapshot contains 11 `.test.ts` files
under `prototypes/day26/`.

The Day 26 formula document records **16 test files / 152 tests passed** at
earlier implementation checkpoint
`1044661d9f7d5758464bdb04bf148f73d3b7e28b`. That is a source-reported,
historical result, not a test count reproduced here. The later tree's 11 files
do not match that older figure; the difference between snapshots is not
reconciled. The formula document also records wider repository test/build
issues and labels the prototype `SOFTWARE_MODEL_ONLY`,
`physicalValidation: false`, and `requiresReplication: true`; see the pinned
Day 26 document in [`works-cited.md`](works-cited.md).

The Archon page therefore presents the equal-correlation calculation and
validity-weight formula only as a distinct proposal. Its structured copy is
stored at
[`artifacts/archon-site/src/content/anchor-math-cards.json`](../artifacts/archon-site/src/content/anchor-math-cards.json)
and generated into static HTML at build time. Identical copied evidence may be
assigned full dependence by a conservative provenance policy, but shared model
weights alone do not establish a statistical correlation value of `ρ=1`.

These source notes do not modify G4LO or make its private test suite part of
Archon's verified test results.

### Implementation cautions

- `calculateL2NormDelta` in `beltMath.ts` implements an L2-style distance over
  the union of object keys, but silently treats missing or nonnumeric values as
  zero. That can turn malformed or differently shaped state into a plausible
  distance; an explicit schema and rejection policy would be safer.
- `validateTensorIntegrity` checks for empty/non-finite values and near-zero
  variance. Variance alone does not establish matrix rank or singular-value
  collapse, so the `RANK_COLLAPSE` label overstates what this check proves.
- `applyDifferentialPrivacy` adds Gaussian noise using
  `sigma = sensitivity / epsilon`. This alone is not enough to establish a
  differential-privacy guarantee: the implementation does not specify the
  adjacency model, clipping, a `delta` parameter, composition accounting, or
  calibrated sensitivity. Treat it as experimental noise injection, not a
  privacy guarantee.
- `calculateTensorInverse` returns the elementwise negative of the input. That
  is an additive inverse, not a matrix inverse; the name should be changed or
  its intended operation clarified.
- `calculateNextState` uses `tanh(delta / 100)` and fixed update multipliers.
  The scanned sources do not derive or calibrate those constants.
- In `MathCore.validateProposal`, the representative path passes
  `riskWeight: 0` and assigns 36 chambers when the participant count is
  positive. Those values are fixed by the implementation path, not calculated
  from a risk model.
- The generated equation-binding report records three equations, zero
  citations, unresolved sources, and unbound equations at its recorded
  24 July 2026 scan. Treat that report as a dated diagnostic, not as proof that
  the current repository has been exhaustively checked (G4LO, “Equation
  Binding Report”).

## What these sources establish for Archon

At the pinned commit above, the selected 4LO basis presents the L2 norm as a
standard way to measure vector length. That supports the mathematical operation
used in Archon's small geometry fixture; it does **not** derive or define the
owner-supplied G4LO formula. The six-coordinate normalization, scales, and
zero-reference setup belong to Archon's separate test fixture.

Archon's host-side fixture tests check the expected 3–4–5 result and the
zero-displacement no-op, along with input and boundary cases. They are evidence
about that TypeScript calculation only. They do not validate `Π`, the original
numerator, a complete G4LO result, the language model's text, or any physical
device behavior. See
[`anchor-mathematics.md`](anchor-mathematics.md) for the exact equation,
proposed fixture, units, test boundary, and unresolved terms.

## Attribution and use in Archon

Archon should credit G4LO for any borrowed implementation or project-specific
design. Cite Euclid only for the relevant classical geometry; do not attribute
G4LO’s state-transition, authorization, hash-chain, or quorum rules to Euclid.
The current project bibliography adds stable links to the reviewed G4LO sources.

For Archon model weights, keep a neural parameter delta `Δθ` distinct from a
G4LO state-change record. G4LO’s base-state and provenance binding can inform
the adapter manifest, but it does not define the tensor-delta format.

## License note

The repository does not contain an MIT license. Its root `LICENSE` is a custom
“G4LO License v1.1”; `LICENSE.md` points to `docs/LICENSE.md`, which is a
separate “4LO Studios Hybrid Commercial License.” These files state different
terms. This scan does not decide which governs. Archon already has a standard
MIT `LICENSE`, which I left unchanged. No 4LO source code was copied into this
report.

## Works Cited

See the project-wide [Works Cited](works-cited.md) for MLA 9 entries and
commit-pinned links to the G4LO documents, code, and license files reviewed.
