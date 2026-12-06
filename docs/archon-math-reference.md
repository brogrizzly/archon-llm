# Archon math and evidence reference

The matching static page is `artifacts/archon-site/public/math/index.html`,
served from the website preview at `/math/`. It is plain semantic HTML with
inline MathML and visible text formulas; it does not require JavaScript,
external fonts, or a network connection to read.

Each math card uses the same five questions:

1. **Explain** — what the idea means in ordinary language.
2. **Define** — the symbols, units, and assumptions.
3. **Calculate** — a worked example, or an explicit reason no result is valid.
4. **Test** — the exact software evidence and what it does and does not check.
5. **Disclose** — the limits, missing inputs, and unverified claims.

The page has nine five-part cards. It covers sampled electrical energy,
optional thermal recovery, G4LO's documented six-field state surface, the
incomplete Anchor formula, the implemented Day 26 structural-provenance
prototype, Archon's model-count evidence, a separate proposed statistical
correlation model, an illustrative state-vector worksheet, and the proposed
Battery is Truth resource-budget vector. Its collapsed training note explains
backpropagation and optimizer updates without treating them as proof of model
quality.

The three generated cards are authored once as structured content in
[`artifacts/archon-site/src/content/anchor-math-cards.json`](../artifacts/archon-site/src/content/anchor-math-cards.json)
and rendered into the no-JavaScript static page by the website build. The
interactive laboratory links to this static guide instead of maintaining a
second copy of the equations. The existing geometry examples remain distinct:

- The two-dimensional illustration `(0, 0) mm` to `(3, 4) mm` has Euclidean
  length `5 mm`.
- The website's separate six-coordinate normalized fixture uses declared
  `1 m` scales for x/y and returns the dimensionless value `5` for `(3 m, 4 m)`.

Neither example evaluates the full G4LO/Anchor formula. Its numerator,
`Π` operator, threshold semantics, and other execution rules remain open.
The [G4LO trust-boundary note](g4lo-trust-boundary.md) explains why a model
output or recorded state is not itself proof or authority, and why human
verification remains required.

## Battery is Truth — Resource Budget

The proposed doctrine is
`B=(E,M,T,S,H)`: consumed energy, peak memory, elapsed time, required storage,
and generated heat. These quantities have different dimensions and must not be
added into one scalar. Evaluate them alongside correctness and useful output
quality; a smaller model can consume more total energy if repeated failures
require repeated attempts.

Suggested units are joules for energy, bytes of peak memory, seconds of elapsed
time, bytes of storage, and joules of dissipated heat where a valid measurement
method exists. Temperature rise is a separately labelled thermal proxy, not
heat energy. Record an unavailable quantity as `unknown`, never as zero or an
invented estimate.

The current browser lab reports timings, file sizes, and memory fields only
where available; manual battery or temperature observations remain proxies. It
does not provide a calibrated, complete measurement of this vector. Ordinary
hardware efficiency is an accessibility research objective, not proof of
environmental benefit or privacy. The architecture remains open to BPE, BLT,
direct bytes, and possible hybrids.

The central question is: **How much useful intelligence can we deliver within
the computational resources people already possess?** This vector is proposed
doctrine alongside the Triangle Doctrine, not a validated or implemented
resource metric.

The equal-pairwise-correlation expression
`N_eff=N/(1+(N-1)ρ)` and the weight
`w=min(1,N_eff/N_req)×V` are proposed only. The pinned Day 26 implementation
counts connected components in a provenance graph; it does not accept `ρ` or
compute that weight.

The pinned G4LO source names `d` as data/ledger state, not distance, and does
not specify units for `t`, `d`, `a`, or `e`. Therefore the new card does not
reinterpret the requested `d≤d_max` as a displacement bound. It uses a separate
illustrative symbol `r` for the 3–4–5 geometry and keeps `500 ms` and
`0.002 Wh` as auxiliary examples rather than assigning them to G4LO fields.

## Related records

- [Canonical glossary](archon-math-glossary.md)
- [Epistemic ledger](archon-epistemic-ledger.md)
- [Backpropagation and optimizer math](archon-training-math.md)
- [Anchor mathematics specification](anchor-mathematics.md)
- [Pinned G4LO math scan](4lo-math-scan.md)
- [Structured content for the three generated static cards](../artifacts/archon-site/src/content/anchor-math-cards.json)
- [Works Cited](works-cited.md)
- [2B candidate parameter ledger](archon-2b-parameter-ledger.md)
- [Golden inference test](../archon/tests/test_golden_inference.py)
- [Golden inference fixture](../archon/tests/golden/pilot-smoke-inference.json)
- [Candidate validator](../archon/validate_candidate.py)

## Status snapshot

On 5 December 2026, the Archon workspace ran the CPU golden inference test
(`1` passed), loaded the public pilot with PyTorch `2.15.0+cpu`, and reported
`94,528` parameters with model digest
`34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`.
The candidate validator matched the formula, meta-device module graph, and
declared `2,013,399,040` count; it still reported
`candidate-not-approved`. The full-size candidate was not allocated or trained.

The pinned Day 26 G4LO source document reports `16` test files and `152`
passing tests at its stated implementation checkpoint. Those tests were not
run in the Archon workspace and are recorded as source-reported, not
independently verified here. The same source marks its prototype
`SOFTWARE_MODEL_ONLY`, `physicalValidation: false`, and
`requiresReplication: true`.

Physical iPhone performance, battery use, thermal state, VoiceOver behavior,
and any complete G4LO formula result remain unverified. No claim on this page
changes those boundaries.
