# Archon pilot test matrix

**Status:** Automated CPU coverage and browser-local checkpoint parity exist.
The built web app shell cold-started offline in headless Chromium; physical
iPhone installation and energy measurements remain unverified.

## Keep the pilots separate

- The BPE checkpoint is a tiny next-token generation pilot.
- The direct UTF-8 evidence checkpoint is a supervised count-answer experiment.
  Its frozen synthetic held-out result is 5/10 exact pairs for the selected seed
  and remains below its stated first-pass target.

Do not use the count-answer probe as a language-quality benchmark, and do not
report its scores as BPE results or as manual-corpus results.

## Six testing threads

| Thread | Automated coverage | Evidence still required |
| --- | --- | --- |
| Repeatability | Training tests compare same-seed checkpoint tensors; the versioned BPE golden now runs the same prompt twice and compares raw output and finish status. | Keep settings, checkpoint digest, and tokenizer/codec fixed when comparing runs. |
| Prompt changes and held-out examples | The frozen 20-pair evidence test set remains separate from the new three-case prompt-sensitivity probe. The probe varies 3 → 0 → missing and keeps box 8 in every prompt. | Run against a completed selected evidence checkpoint and inspect exact expected/actual strings. This does not establish generalization beyond this tiny synthetic task. |
| Input boundaries | Tests cover empty input, malformed and incomplete UTF-8, repetitive text, reserved IDs, context/output limits, and structured request failures. Existing pending tokenizer/CLI tasks cover additional loader and CLI error cases. | Keep pending boundary tasks distinct; do not call the suite a red-team benchmark. |
| Stopping and cancellation | BPE inference tests distinguish EOS, output cap, and context stop. The local module worker reports EOS, output cap, or invalid UTF-8. UI cancellation and a visibility-change stop both terminate a non-returning test worker. | The real eight-byte pilot completes too quickly to measure cancellation latency; repeat interruption tests on a phone with longer runs. |
| Offline-runtime parity | Dedicated worker loads a digest-pinned Safetensors bundle, uses a local forward pass with KV cache, and has no inference fetch or remote fallback. The frozen 20-case synthetic split matched PyTorch exactly: 20/20 token sequences and 20/20 finish reasons. A corrupted bundle was rejected. A built app shell cold-started in headless Chromium after network disable; local generation completed from a user-selected file. | Repeat the install/cold-start/airplane-mode test in Safari on the owner’s iPhone. The model file must be selected again; it is not cached. |
| Device and resource measurements | `lib/archon-inference/test/resource-gate.test.ts` covers missing/stale data, failed gates, and rejection of battery-percent-only input. | The ongoing efficiency objective is to reduce measured energy per generated token. Measure energy per token and per request with suitable instrumentation alongside latency, memory, thermal behavior, cancellation, and airplane-mode behavior. Record unknowns as unknown; never infer energy from battery percentage or synthesize device readings. |

## Running the checks

From the workspace root:

```sh
./.pythonlibs/bin/python -m unittest archon.tests.test_golden_inference archon.tests.test_prompt_sensitivity -v
./.pythonlibs/bin/python -m unittest archon.tests.test_tokenizer_boundaries archon.tests.test_byte_inference archon.tests.test_evidence_pilot -v
pnpm --filter @workspace/archon-inference test
pnpm --filter @workspace/archon-inference exec tsx test/verify_offline_parity.ts
pnpm run test
pnpm run typecheck
PORT=8081 BASE_PATH=/__mockup pnpm run build
```

Run the three-case probe only when a completed evidence run is available:

```sh
RUN_DIR=/path/to/selected-evidence-run
./.pythonlibs/bin/python -m evals.evidence.prompt_sensitivity --run-dir "$RUN_DIR"
```

The report prints the synthetic prompt, expected answer, raw actual answer,
finish reason, checkpoint digest, and four totals: correct, incorrect,
context-limited, and errors. It does not substitute expected answers when
inference fails. Keep the output labeled as a three-case probe and separate
from the frozen 20-pair benchmark.

## Measured prompt-probe baseline

On 3 December 2026, the probe ran against the existing validation-selected
seed-11 checkpoint, digest
`53cd70d88815fe5ddaa214fb228acb5c231acc7c9617b66bbf7503eb542a7a89`.
The run used the frozen synthetic prompts only; it did not train or alter the
checkpoint.

| Case | Expected | Actual raw answer | Finish reason | Score |
| --- | --- | --- | --- | --- |
| `known-count` | `3` | `unknown` | `eos` | Incorrect |
| `zero-count` | `0` | `unknown` | `eos` | Incorrect |
| `missing-count` | `unknown` | `unknown` | `eos` | Correct |

Total: 1/3 correct, 2/3 incorrect, 0 context-limited, 0 errors. The model
returned `unknown` even when a count was stated. This is a result for this
three-prompt wording probe only—not a replacement for the frozen 20-pair
evaluation, not a general-language score, and not an answer-verification
signal. `eos` only means generation stopped.

## Limits of the current evidence

- Unit tests can verify deterministic code paths and evaluation bookkeeping;
  they do not establish that the tiny model understands language.
- Headless Chromium verified the built web app shell and local inference while
  offline. Native iPhone installation, Safari background behavior, quantization,
  and device measurements are not verified.
- The local offline page has no owner identity binding and does not host a model
  download URL; the user must supply the bundle as a local file.
- A passing resource-gate fixture is not a battery-admission result.
- User-facing or persisted test reports must not contain private prompts,
  training records, credentials, or hidden reasoning.

See the [first-device validation plan](archon-first-device-validation.md) for
the physical-device protocol and required measurements.
