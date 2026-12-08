# Archon December 7 Master Traceability Checklist

**Scope:** December 7, 2026 requests in this project conversation  
**Audit recorded:** 7 December 2026
**Baseline before this audit update:** `main` / workspace commit
`4b1da6bf9dece35cd06836379c2ea0083a648be6`  
**Production status:** not deployed or freshly audited in this checkpoint

This is the index for the complete December 7 request set, not a claim that
every requested system capability is production-ready. It distinguishes
implementation, software tests, physical evidence and deployment.

## Status legend and release summary

- **Requested:** explicitly required in the December 7 work.
- **Implemented:** code or documentation exists in the project.
- **Tested:** a named automated or owner-provided test result exists. A test
  does not establish a broader claim than its fixture.
- **Deployed:** this exact checkpoint is confirmed at the public production URL.

| Requested | Implemented | Tested | Deployed | Evidence or blocker |
| --- | --- | --- | --- | --- |
| Reconcile the complete research and stabilization scope | Yes | Yes, finite workspace suites below | No | Current production URL was not checked after this workspace checkpoint; no publish was performed. |
| Keep mathematics, assumptions, results and limits traceable on the site and in GitHub docs | Yes | Static contract and Chromium checks | No | Static Labs, Math, Evidence and this checklist link to the versioned protocol; production parity remains unknown. |
| Keep physical iPhone acceptance separate from browser evidence | Yes, protocol prepared | Browser UI only; no physical run | No | iPhone/Safari, VoiceOver, actual timing, battery, thermal and memory observations remain pending. |

At the start of this audit, branch `main` and the workspace were synchronized
at the baseline commit listed above. The audit additions are reviewed and
synchronized as a separate checkpoint; the exact resulting commit is reported
in the final audit message. GitHub synchronization is not a production
deployment.

## Stage-by-stage mathematical traceability

| Request | Implemented | Tested | Deployed | Evidence and scope |
| --- | --- | --- | --- | --- |
| **01 · Scalar calculus:** preserve \(y=3w\), \(L=(3w-12)^2\), derivative \(18w-72\), recurrence and exact rate boundaries | Yes | Yes | No | `backprop-lab.ts`, its tests, static Labs, Math, Evidence, and the full protocol. Dimensionless teaching fixture only. |
| **02 · Coupled two-weight fixture:** base \((2,1)\), target/anchor losses, gradients, both intersections, four methods, masks, thresholds, and 50 units | Yes | Yes, deterministic suite and browser lab | No | Full derivation and actual outcome table in the Stage 01–07 protocol. Analytic two-weight comparison, not neural-network learning. |
| **03 · Six-coordinate governance:** \(S=(x,y,t,d,a,e)\), hard gates, clipped versus rejected proposals, preflight and rejected costs | Partial by design | Yes, toy gates and numeric fixture | No | Mapping is an Archon research proposal, not canonical G4LO semantics. Strict \(\eta=.15\) rejects; unguarded \(w=6.55,L=58.5225\); explicitly approved clipping yields \(w=3,L=9\). |
| **04 · Immutable F32 patch artifacts:** identity, base, tensor, mask, metadata/payload digests, provenance, scope, canonical composition and defensive copies | Yes, analytical prototype | Yes | No | Hashes detect changed bytes against a digest; they do not establish authorship or trust. No learned patch was made. |
| **05 · Proof and rollback:** solo/composed evaluation, explicit human approval, atomic toy activation, interrupted-write recovery and base restoration | Partial by design | Yes, including nonzero-base byte equality and SHA-256 verification | No | The local proof/event ledger is not production ProofGate or Anchor's durable Ledger. The immutable F32 base is reconstructed and byte/hash checked. |
| **06 · Quantization-aware patches:** symmetric/affine INT8 storage, pinned/recalibrated cases, lattice search and fused/separate comparison | Partial by design | Yes, exact two-value outputs asserted | No | Toy storage arithmetic only. Fused and separate buffers are compared, but no model block is altered, no native INT8 compute is run, and no quantized-patch activation/rollback path exists. |
| **07 · Resource-constrained learning:** distinct resource vector, gain rates, preflight, rejected-cost accounting and matched Pareto comparison | Yes, finite toy | Yes | No | Operation counts are proxies. Physical elapsed time, energy, memory, battery, heat and temperature are unknown; no per-second or per-joule result is reported. |
| **Physical gate:** repeatable first-iPhone Profile B and accessibility checks | Protocol only | Not run | No | Waiting for actual owner-operated phone observations. Do not mark passed from Chromium. |

### Preserved equations and exact fixture values

**Scalar recurrence**

\[
y=3w,\quad L=(3w-12)^2,\quad \frac{dL}{dw}=18w-72,\quad
e_{\text{new}}=(1-18\eta)e.
\]

- \(0<\eta<1/18\): monotonic convergence; \(\eta=1/18\): one-step solution.
- \(1/18<\eta<1/9\): damped oscillation; \(\eta=1/9\): persistent oscillation;
  \(\eta>1/9\): divergence; negative rates are rejected.
- At \(w=2.5,\eta=.05\), gradient \(-27\), delta \(+1.35\), new \(w=3.85\),
  and loss \(20.25\to.2025\).

**Coupled target and frozen anchor**

\[
w_0=(2,1),\quad L_x=(3w_1+2w_2-7)^2,\quad
L_y=(w_1^2+w_2^2-5)^2,
\]
\[
\nabla L_x=2r(3,2),\quad \nabla L_y=4q(w_1,w_2),\quad
\nabla q=2(w_1,w_2).
\]

The exact intersections are \((1,2)\) and \((29/13,2/13)\). At
\(\eta=.05\), the raw target gradient is \((6,4)\), delta \((-.3,-.2)\),
candidate \((1.7,.8)\), \(L_x=.09\), \(L_y=2.1609\). The four matched regimes
are unconstrained SGD, reject-only, tangent projection plus circle retraction,
and anchor-regularized SGD with \(\lambda=.25\). Both one-coordinate masks
were checked. Thresholds are \(L_x\le.01,L_y\le.05\), cumulative L2 radius
1.6, and 50 evaluation units. Only tangent projection passed those finite
full-mask thresholds; this is not a general regression or forgetting result.
For mask \([1,0]\), target-compatible \(w_1\) is approximately
\([1.6333,1.7000]\), versus anchor-compatible \([1.9433,2.0551]\). For mask
\([0,1]\), target-compatible \(w_2\) is \([.4500,.5500]\), versus
anchor-compatible \([.8811,1.1062]\). The intervals are disjoint for the
declared approximate thresholds; this was calculated and tested, not inferred
from exact-intersection failure.

**Proposed six-gate example**

The six gates are heterogeneous and checked independently. At \(w=2.5\) and
\(\eta=.15\), the unguarded raw \(\delta=4.05\) gives \(w=6.55\) and
\(L=58.5225\). Strict governance rejects before gradient work. An explicitly
authorized clipped proposal uses \(\delta=.5\), gives \(w=3\), and reduces the
toy loss \(20.25\to9\); its declared anchor loss changes \(0\to1\). Clipping is
not silently applied in strict mode.

**Patch-composition fixture**

\[
A=(-1,1),\quad B=(3/13,-11/13),\quad
w_0+A+B=(16/13,15/13).
\]

The solo target/anchor intersections are valid in this analytic fixture.
Composition has target loss \(1\), anchor loss
\((364/169)^2=132496/28561\), and overlap cosine \(-14/\sqrt{260}\). The proof
rejects this composition. Separate disjoint and compatible fixtures pass;
another positive-cosine pair fails its composed loss gate. This is evidence
that geometric diagnostics do not replace outcome recomputation.

**Stage 06 storage fixtures**

Symmetric quantization uses signed codes \([-127,127]\), zero point \(0\),
ties-to-even and explicit saturation. Affine quantization uses \([-128,127]\),
include-zero calibration and an explicit affine zero point. Tests cover zero
range, ties, saturation and bounds.

- Q6.1 micro patch \((-.004,+.003)\): no pinned codes change; parity fails.
- Q6.2 pinned \(B\): saturates and rejects; explicit clipping still fails
  parity. Recalibrated \(B\) passes its toy gates.
- Q6.3 pinned \(A\) passes its toy gates.
- Q6.4 searches at most nine neighboring codes, accounts for all candidates,
  and deterministically chooses \((112,7)\) from seven feasible neighbors.
- At base \((2,1)\), patches A/B and scale \(2/127\), fused dequantized values
  are \((1.2283464566929134,1.1496062992125984)\); separately quantized
  buffers give \((1.2283464670181274,1.1653543710708618)\). The maximum absolute
  difference is \(0.015748071858263435\). This is an arithmetic comparison,
  not a speed or model-block result.

The quantization path is storage encoding followed by dequantized floating
point arithmetic. Native INT8 matrix compute and quantized-patch activation
are not implemented. Byte-exact rollback is verified for the immutable F32
base; do not imply a quantized-patch rollback implementation exists.

**Stage 07 resource math**

\[
B=(E,M,T,S,H),\quad G=L_x(w_{\rm old})-L_x(w_{\rm new}).
\]

The vector contains distinct energy, peak-memory, elapsed-time, storage and
heat quantities; it is not a scalar sum. Gain per time or energy is emitted
only for explicitly measured positive denominators. Energy integration uses
measured power and time; battery percentage and temperature change are separate
observations/proxies. The finite feasible Pareto set is tangent projection,
F32 patches A and B, Q6.3 and Q6.4, under the named toy budgets. The result is
not a universal method ranking.

The comparison uses the same base, losses, \(\eta=.05\), 50-unit cap and final
gates for raw SGD, reject-only, tangent projection, \(\lambda=.25\)
regularization, F32 A/B, pinned Q6.3 and lattice Q6.4. The recorded feasible
Pareto candidates are:

| Candidate | Target gain | Anchor regression | Gradient/training ops | Validation evaluations | Total units | Toy payload bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tangent projection | 0.9918422535 | approximately 0 | 15 | 16 | 31 | 0 |
| Analytic F32 patch A | 1 | 0 | 0 | 2 | 2 | 8 |
| Analytic F32 patch B | 1 | 0 | 0 | 2 | 2 | 8 |
| Pinned Q6.3 A | .9994419989 | .0002499571 | 0 | 1 | 1 | 6 |
| Fixed-lattice Q6.4 | 1 | .00138384 | 0 | 9 | 9 | 6 |

The payload values are toy-only: 8 bytes for two F32 values, or 6 bytes for two
INT8 codes plus one 4-byte scale; they exclude manifests, runtime and model
storage. Raw SGD, reject-only, and regularized SGD fail at least one declared
final gate. Zero/negative denominators, negative gains, rejected-work costs,
exhausted budgets, unknown measurements, rollback, and deterministic replay are
covered by `backprop-stage07-resources.test.ts`.

## Earlier December 7 requirements retained

| Requested area | Implemented | Tested | Deployed | Evidence / limit |
| --- | --- | --- | --- | --- |
| Original research intent, not superiority claims or commercial commitments | Yes | Static page checks | No new production release | “How much useful intelligence can we deliver within the computational resources people already possess?” Discover where, when and under what constraints Archon is useful; do not try to prove superiority. |
| Homepage positioning and seven-round research path | Yes | No-JS and responsive browser checks | No | “An inspectable AI research prototype with experimental quantized inference.” “Small enough to run. Transparent enough to inspect. Rigorous enough to test.” Actual capabilities and candidates remain separately labelled. |
| Triangle Doctrine, human authority and skeptical G4LO boundaries | Yes as project framing; partial as system implementation | Existing math and release tests | Not this checkpoint | Probability proposes; MathCore validates; Ledger remembers; Human authorizes; Reality has the last word. Claims, outputs, logs and state are not truth or authority. |
| “Battery is truth; Assimilate before you accumulate” research discipline | Yes as a research principle | Documentation check | Not this checkpoint | Preserve failures and baselines before scaling; resource measurements remain distinct and unknown unless measured. |
| The resource-budget proposal \(B=(E,M,T,S,H)\) | Yes as proposed doctrine | Static and runtime tests for unknown/measurement rules | Not this checkpoint | No fabricated energy, battery, memory, heat or temperature values. |
| Seven research rounds, BLT correction and industry applications as hypotheses | Yes in existing Research/Evidence content | No-JS reading and navigation checks | Not this checkpoint | Round 05 compares BPE, direct-byte, BLT dynamic patches and possible hybrids. BLT, hybrids, applications and benefits remain candidates/hypotheses, not implemented claims. |
| Dynamic Patching V0.1 safety boundary | Yes, constrained local JSON prototypes | Inference and PWA suites | Not this checkpoint | No arbitrary executable code, remote auto-install, automatic activation, safety bypass, autonomous learning or weight updates. Approval UI is not authenticated owner identity. |
| Day 27 mobile clipboard/voice bridge | Yes as bounded prototype | Existing inference and PWA tests | Not this checkpoint | Digests are not secrecy; modality is unknown unless observed; remote speech is opt-in; physical validation false. |
| Strict UTF-8 handling and failed direct-byte pilot | Yes | Codec, tokenizer, training and pilot test suites | No new checkpoint deployed | Seeds 11/22/33 remain 5/10, 2/10, 3/10 against 9/10. Failure is preserved, not overwritten by the toy experiments. |
| Original parameter goal and smoke-test boundaries | Yes | Candidate validator, inference tests | No new checkpoint deployed | The 2,013,399,040-parameter candidate is counted but unapproved/untrained. The separate 94,528-parameter pilot is not a full model. |
| Purple A / `archon.` wordmark, Bigfoot artwork, C64 palette and language scope | Preserved | Chromium viewport/navigation checks | Current production parity not confirmed | Browser accessibility/zoom checks are not physical VoiceOver acceptance. |
| Release routes, static math, build identity, downloads and offline behavior | Workspace implementation | Release routing and Chrome PWA tests | No | `/math/` serves static content without scripts/styles, survives direct load/reload, and the Research deep link reloads. Manifest MIME, build-info and pinned hashes were checked. Public parity was not rechecked. |
| First-release checklist: downloads, persistence, airplane-mode run, timing, concurrency, thermal behavior, math/safety/accessibility, mockup parity | Partial | Chromium covers routes, saved-file relaunch/hash recovery, named math gates and responsive text/keyboard checks | No | Safari eviction, airplane-mode hardware, real concurrent-device workloads, thermal/battery measurements, VoiceOver and generated-mockup visual drift remain open. |
| December 4 historical public-BPE baseline | Preserved | Historical host comparison is documented; not rerun in this audit | No new production audit | F32 384,120 B; INT8 108,472 B; 71.8% file-size reduction; original host PyTorch CPU run matched 19/20 raw outputs. Agreement is not accuracy; compute dequantizes to F32. |

## Verification record

These results are workspace-only. They do not prove production behavior.

- `pnpm run test`: Anchor 21/21, Archon inference 102/102, Python 82/82;
  static math/release and project-copy suites passed. The site checks reported
  9 canonical five-part math cards, 24 glossary terms, 13 labelled MathML
  equations, 7 locales/147 glossary entries, 68 Day 27 assertions and 14
  benchmark-import checks. Candidate accounting matched 2,013,399,040 and
  remained `candidate-not-approved`.
- `pnpm run typecheck` and the root package build passed. A non-blocking PyTorch
  warning noted that NumPy is not installed; the Python suite still passed.
- `pnpm --filter @workspace/archon-site run test:pwa` passed in headless Chrome
  155.0.8059.79: no-JS static math with 10 visible math sections, direct `/math/` and
  `/#research-testing` reloads, 375/390/430 px viewport checks, 200% text
  scaling, keyboard-scrollable named equation regions, model download
  hashes/sizes, saved-weight offline relaunch, corrupted-file rejection/recovery,
  and simulated hidden-page stopping. The post-commit browser run at source
  commit `d7db7bb03a1f5bda0f5e155c165357504d1e45d0` reported this exact test
  identity in `/build-info.json`.
- That browser sample transferred 532,714 bytes (385,043 JavaScript), with
  304 ms first contentful paint and 555.5 ms app-ready time at the preview. It
  is one Chromium sample, not a phone or public production measurement.
- `test:release-routing` verified static route, reload, cache manifest,
  build-info, manifest MIME, model byte/hash, and missing-model behavior.
- Inference regression tests assert exact fused/separate Stage 06 buffers and
  byte-equal/hash-equal reconstruction of the nonzero F32 base.

### Later pre-release visual audit — local working tree

This follow-up reconciled the seven stages with the source and finite tests
without changing the research fixtures. It also resolved the six visual-audit
findings. These results are not a new commit, GitHub push, or production release.

- The final full build reran tests and typecheck: Anchor 21/21, Archon inference
  102/102, Python 82/82; all passed. Website static contracts, the 68 Day 27
  checks, and 14 benchmark-import checks also passed. Candidate accounting
  remains 2,013,399,040 and `candidate-not-approved`.
- The final headless Chrome 155 run passed all 16 combinations of four routes
  (`/`, `/evidence/`, `/labs/`, `/math/`), two viewports (390 × 844 and
  1440 × 1000), and JavaScript on/off. No horizontal overflow was detected.
  The separate math checks also covered 375/390/430 px, 200% text scaling,
  keyboard-focusable named equation regions, direct `/math/` load/reload, and
  `/#research-testing` reload.
- One preview first-load sample reported 545,592 transferred bytes, 387,557
  JavaScript bytes, 636 ms first contentful paint, and 638.9 ms app-ready.
  These browser-workspace timings are not public or physical-device evidence.
- Static/rendered homepage evidence now uses the same pilot result; the static
  route generator no longer overwrites distinct Evidence and Research pages.
  Each route has a semantic H1, consistent navigation, a skip link and the
  purple A/`archon.` brand with Bigfoot artwork. This confirms workspace
  presentation only.
- Local branch and remote `main` both remain at the supplied pre-release
  checkpoint `fafdfb7de2c3711f8d8fbbcdbc9131e129d5e90c`; the visual fixes and
  this note are uncommitted. No push or deployment occurred.

## Exact remaining gaps

1. **Production:** this audit does not publish. The current public URL has not
   been rechecked against the audit commit. A fresh public audit and any
   production deployment require a separate explicit release action.
2. **Physical iPhone/Safari/VoiceOver:** Profile B timing, airplane-mode cold
   relaunch, actual battery observations, instrumented heat/thermal readings,
   memory, concurrent workloads, storage eviction and accessibility acceptance
   remain unrun. Browser emulation is not a substitute.
3. **Canonical G4LO:** the experimental \(x,y,t,d,a,e\) mapping does not settle
   canonical G4LO coordinate semantics. No production ProofGate, authenticated
   human authorizer, or integration into Anchor's persistent state Ledger was
   added.
4. **Model scale and quantization:** no network-level Stage 02, trained
   independent patch, full-model quantization, native INT8 kernel, fused model
   block, or energy comparison was run. The fused/separate numbers above are
   only a two-value storage arithmetic fixture.
5. **Quantized rollback:** Stage 05 verifies exact F32 base reconstruction.
   There is no quantized patch activation/promotion path to roll back.
6. **Generated mockup drift:** no visual comparison of generated mockups against
   the current production site was performed in this audit.
7. **Resource measurements:** elapsed time, joules, peak memory, storage use
   attributable to a phone, battery, heat and temperature remain unknown for
   the learning experiments. Do not publish proxy counts as physical readings.

## Source map

- Scalar, coupled, patch, quantization and resource fixtures:
  `lib/archon-inference/src/backprop-*.ts`
- Corresponding automated tests:
  `lib/archon-inference/test/backprop-*.test.ts`
- Static equations/results:
  `artifacts/archon-site/public/labs/index.html` and
  `artifacts/archon-site/public/math/index.html`
- Evidence roadmap and public status summary:
  `artifacts/archon-site/public/evidence/index.html`
- Complete Stage 01–07 derivations:
  `docs/research/archon-backpropagation-stages-01-07-v0.1.md`
- Prior mobile bridge and dynamic patch boundaries:
  `docs/archon-day27-mobile-bridge.md` and `docs/dynamic-patching-v0.1.md`
