# 16 December 2026 — Show-your-work standard

This is a project evidence convention, not an engine or new authority. The
requested base was `ffedccf091ec92e7a18ca2a38eed36d740ee4201`; the workspace
was already at descendant `1f0a176a2656a52f7e325f358b316d22f93715f6`, which
contained an initial part of this implementation. That work was preserved and
extended without resetting. The update reuses the existing Evidence, Labs,
Math, dated-checkpoint, JSON-artifact, and release manifest patterns. The
Evidence route has a concise summary with native, keyboard-operable
`<details>` for the technical record.

No training, held-out access, queue unlock, GitHub push, or publication occurred.
The 55-checkpoint queue remains locked, hybrid seeds 77/88/99/101/111 remain
unlaunched, and `heldout_test_used` remains false.

## Requirement for every Archon change

Before treating an Archon change as complete, add a dated record in the existing
Evidence/Labs/Math structure. State each item below; write “not applicable” or
`null` when it does not apply or was not measured. Do not silently omit a field
or convert missing evidence to zero.

1. Original problem and a falsifiable hypothesis, or why a hypothesis is not
   applicable.
2. Exact equation, assumptions, small worked numerical example, and input /
   output shapes with units.
3. Independent reference implementation and every actual source path changed.
4. Exact test command and test/prompt/fixture counts. If the runner does not
   report an assertion count, say so rather than estimating it.
5. Expected result versus observed result, including negative results and
   failures.
6. Raw model output and intermediate calculations separately from
   MathCore/ProofGate dispositions. Use existing approved artifacts rather
   than adding prompt/output logging or persistence. “Not invoked” is not
   “rejected”; never claim private model reasoning.
7. Runtime, memory, energy, battery, device, or other result only when actually
   observed. Otherwise record `null` / “not measured”.
8. Source commit, preview build identity, artifact filenames, byte counts, and
   SHA-256 values. Put file hashes in an external manifest and omit the
   manifest's self-hash.
9. Limitations, control conditions, and any decision that remains with a human.

For future direct UTF-8 learning, dynamic patching, ragged INT8, WebGPU, and
model-cartridge work, declare matched controls, acceptance tests, and
provenance before describing a result as a finding. The `future_claim_gates`
array in the structured record lists the minimum controls. A passing mechanics
test, output match, synthetic fixture, shader source, or download size alone
does not establish model correctness or a production capability.

## Retrospective application to December 16 evidence

The internal structured record is
[`artifacts/2026-12-16-show-your-work-record.json`](artifacts/2026-12-16-show-your-work-record.json).
The public Evidence route provides expandable summaries and links to the
existing raw trace and canary artifacts. Its external
[`show-your-work hash manifest`](../../artifacts/archon-site/public/evidence/data/2026-12-16-show-your-work-manifest.json)
lists the source and artifact bytes; it intentionally does not hash itself.

### BPE agreement versus answer accuracy

- **Problem / audit question:** explain why the 100-prompt host comparison had
  77/100 raw F32/INT8-stored completion agreement but 0/100 exact fixture
  answers. The audit question was retrospective, not preregistered.
- **Scorer:** `N(s)` applies NFKC, case-folding, edge trimming, removal of
  leading/trailing whitespace/non-word/underscore characters, and whitespace
  collapse. It returns true when `Decimal(N(raw)) == Decimal(N(expected))`;
  when Decimal parsing fails, it falls back to exact normalized-string
  equality. Thus `raw="5", expected="5"` passes, while `raw="answer: 5",
  expected="5"` fails. The scorer does not extract an answer span.
- **Worked trace:** `g4lo-01` is 42 UTF-8 bytes and 39 BPE input IDs. Its
  expected answer is `5`; at the first generation step, token 275 (`"ed "`)
  had logit 9.6087 and token 97 (`"a"`) had 9.4607, a top-two margin of
  `9.6087 - 9.4607 = 0.1480`. The output repeated `"ed "` to the 16-token cap.
  The per-step output vector has 320 logits; the generation input is the
  one-batch token prefix.
- **Observed:** F32, INT8-stored, and the block-only intervention scored 0/100
  exact fixture answers. F32 and INT8-stored raw completions matched on 77/100.
  Numeric answer spans were absent in 100/100 F32 and 100/100 INT8-stored
  completions; the block-only span count was not separately measured. The
  independent fixture oracle is not a runtime validator: MathCore and ProofGate
  were not invoked.
- **Reference paths:** `archon/verify_public_bpe_bundles.py`,
  `archon/trace_dec16_correctness_failures.py`, and
  `lib/archon-inference/src/browser/runtime.ts`. The ten-case trace stores
  prompt bytes, token IDs, top-three logits per step, raw completions, score,
  and `mathcore_disposition: not_invoked`.
- **Commands:** `./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles
  --json-out /tmp/archon-dec16-correctness-rerun.json` (100 diagnostic prompts);
  `./.pythonlibs/bin/python -m archon.trace_dec16_correctness_failures` (10
  traced prompts). Both completed successfully. The commands do not report a
  unit-test assertion count.
- **Limits:** this result is diagnostic synthetic validation, not untouched
  final-test evidence. No framing mismatch was demonstrated, but the cause of
  failure was not isolated. December 4's 19/20 is raw agreement; the frozen
  direct UTF-8 395/528 result is another model/task/split. Neither substitutes
  for the BPE accuracy result.
- **Artifacts:** ten-case trace SHA-256
  `de37d523cee437c7c19b9e352329ded167d757a443cf181675e64f191a8724d0`;
  100-prompt audit SHA-256
  `1250efb92fbbf038ec558a760578a5bb69b576db1c825615cda1eaee263e9c05`.
  The frozen 11-seed result remains
  `0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4`.

### Offline rollback driver

- **Problem / hypothesis:** the PWA test timed out while restoring the
  generation cap. The falsifiable driver hypothesis was that an inactive CDP
  target received no pointer click. Instrumentation recorded a pre-fix click
  count of zero while the button was enabled.
- **State example:** the experiment lowers the cap from the immutable
  `16/16 tokens` baseline to `8/16`; explicit rollback must restore active patch
  `none` and cap `16/16`. Token count is the unit. This is a state transition,
  not a performance result.
- **Observed failure and correction:** target activation plus scrolling still
  produced a second timeout with click count zero and cap 8/16. The driver now
  calls `Page.bringToFront`, waits for document focus, rechecks the actual hit
  target after scrolling, and waits for the click event before reading the
  state. The next PWA run passed and observed one click, active patch `none`,
  and cap 16/16.
- **Raw output versus disposition:** both raw completions after rollback were
  `ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ` (16 token pieces) for F32
  and INT8-stored. After removing only volatile browser timing, each matched
  its online baseline. The event journal recorded `Returned to baseline`.
  MathCore and ProofGate were not invoked. No app cap or rollback rule changed.
- **Changed/reference paths:** only
  `artifacts/archon-site/scripts/test-pwa-preview.mjs` changed for this fix;
  `artifacts/archon-site/src/components/dynamic-patching-lab.tsx` is the
  unchanged behavior under test. Raw completion is not a MathCore/ProofGate
  disposition.
- **Command / count:** `pnpm --filter @workspace/archon-site run test:pwa`
  passed. It covers 4 routes × 2 viewport widths × JavaScript enabled/disabled
  (16 route configurations) plus online/offline generation, saved-weight
  integrity, patch activation, rollback, and recovery. The runner does not
  report one aggregate assertion count.
- **Limits / provenance:** no production behavior was changed; no physical
  iPhone or Safari result follows. The checked browser build identity was
  `ffedccf091ec-clean`. The external checkpoint manifest lists the test-script
  SHA-256 and byte count.

### Synthetic gate canaries

- **Problem / hypothesis:** test deterministic gate mechanics without
  registering or executing a real experiment. The mechanics hypothesis was
  that `STOP` has precedence over `UNLOCK`, and `UNLOCK` only enables human
  review.
- **Exact fixture rules:** `STOP` when `known_violation_count > 0`. The
  synthetic `UNLOCK` case requires `quality_improvement >= 1` and
  `known_violation_count == 0`, with integrity and all budget observations
  present. Otherwise the result is `ITERATE` or `STOP` under the full gate
  checks. Overall precedence is `STOP > UNLOCK > ITERATE`.
- **Worked example:** synthetic metrics `{quality_improvement: 1,
  known_violation_count: 1}` return `STOP` with
  `STOP-KNOWN-VIOLATION`; `execution_authorized` stays false. The `quality`
  threshold is a dummy gate value without a scientific unit. Violation count
  is a count.
- **Important qualification:** the source canary artifact uses values such as
  zero joules, zero training steps, and zero participant minutes as synthetic
  fixture inputs. They are not measurements; actual energy, training, memory,
  and time are not inferred from them and are `null` in the show-your-work
  record.
- **Observed / tests:** PASS → UNLOCK; insufficient synthetic improvement →
  ITERATE; known violation → STOP; conflict → STOP; missing metric and missing
  budget measurement → ITERATE. The canary report and 30 ablation engine/canary
  tests passed. No canary granted execution authority.
- **Reference paths:** `evals/ablation/canaries.py`,
  `evals/ablation/engine.py`, `evals/ablation/registry.json`,
  `archon/tests/test_ablation_canaries.py`, and
  `archon/tests/test_ablation_engine.py`.
- **Limit / artifact:** these are synthetic decision tests, not scientific
  validation. ABL-0001 is still draft, H001–H005 are untested, the local event
  chain is not tamper-proof, human identity is not authenticated, and the
  55-checkpoint queue remains locked. Canary report SHA-256:
  `fea5d96920c0bba243e6e937f17c2de8bbdafa288dfd2db833ebf10fad5febda`.

### WebGPU adapter unavailable

- **Problem / question:** separate shader source presence from pipeline
  compilation, actual dispatch, CPU parity, and end-to-end GPU inference.
- **Reference equation:** a linear projection is
  `y[i,j] = sum(k=0..K-1, x[i,k] * W[j,k])`, with input `[M,K]`, row-major
  weights `[N,K]`, and output `[M,N]`. The registered elementwise check, if a
  dispatch occurs, is
  `|GPU - CPU| <= 1e-4 + 1e-4 * |CPU|`.
- **Illustrative arithmetic only:** at CPU reference `2.0`, the bound is
  `0.0001 + 0.0001 × 2.0 = 0.0003`; a candidate `2.0002` would be within it.
  These example values are not GPU measurements.
- **Observed:** Chrome 159 at 390 CSS pixels returned no WebGPU adapter.
  WGSL source exists, but shader compilation was not attempted, no GPU dispatch
  occurred, no GPU output shape, GPU timing, GPU allocation, or parity was
  observed, and GPU inference remains unverified. In the final single headless
  browser run, CPU fallback full-run wall time was 76.9 ms for F32 and 45.6 ms
  for INT8-stored. Retained CPU tensor arrays were 378,112 and 100,864 bytes
  respectively; these are observed retained arrays, not total memory. The run
  was not repeated, accuracy was not scored, the host hardware identity is not
  known, and no iPhone result follows. The test returned no browser errors.
- **Reference paths:** `lib/archon-inference/src/browser/webgpu-linear.ts`,
  `lib/archon-inference/src/browser/runtime.ts`,
  `artifacts/archon-site/src/workers/webgpu-forward-verification-worker.ts`,
  `artifacts/archon-site/src/components/webgpu-forward-lab.tsx`, and
  `artifacts/archon-site/scripts/test-webgpu-forward-browser.mjs`.
- **Command:** `pnpm --filter @workspace/archon-site run test:webgpu-browser`
  passed as an availability-aware test; no aggregate assertion count is
  reported. The separate 15 December SwiftShader software-adapter experiment
  is documented at
  `docs/research/2026-12-15-webgpu-forward-path-prototype.md`; it is not a
  physical GPU or iPhone result.

## Implementation paths and verification for this standard

The public summary and disclosures live in the existing React Evidence route
(`artifacts/archon-site/src/App.tsx`) and its no-JavaScript static counterpart
(`artifacts/archon-site/public/evidence/index.html`). The accessible disclosure
controls are native `<details>/<summary>`. The static release tests and PWA
route checks are extended in their existing scripts. The machine-readable
record and external hash manifest are dated artifacts; no runtime engine,
dependency, endpoint, or new navigation route is added.

The preview's current commit, dirty status, build date, and input artifact hashes
remain available from `/build-info.json`. The new external manifest lists the
bytes and SHA-256 of this record, the developer checkpoint, public Evidence
copy, changed test/source paths, and referenced historical artifacts. It omits
its own hash.

## Open decisions

- Keep H001–H005 untested and ABL-0001 unregistered, unauthorized, and unrun
  until a human approves a frozen preregistration and compute budget.
- Keep the 55-checkpoint / 26,400-step continuation queue and hybrid seeds
  locked.
- Do not access held-out data, train, publish, or push from this checkpoint.
- Require each future experiment to have matched controls and explicit
  acceptance tests before collecting or presenting results.
