# Archon pilot test matrix

**Status:** Automated CPU coverage exists for the pilot paths. Browser-local
forward-pass parity and physical-phone measurements are not verified.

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
| Stopping and cancellation | BPE inference tests distinguish EOS, output cap, and context stop. Evidence generation reports EOS, output cap, or invalid output. | Cancellation and background-stop behavior need a real local worker/runtime; no cancellation behavior is inferred from a UI component. |
| Offline-runtime parity | No browser-local forward pass is currently implemented; the offline panel is presentational. | Once a real local runtime exists, use the same checkpoint digest and frozen prompt cases in PyTorch and the local runtime. Compare raw token IDs/output and finish reasons, then repeat after a cold start with networking disabled. |
| Device and resource measurements | `lib/archon-inference/test/resource-gate.test.ts` covers missing/stale data, failed gates, and rejection of battery-percent-only input. | Measure latency, peak memory, thermal behavior, battery change, cancellation latency, and airplane-mode behavior on actual devices. Record unknowns as unknown; do not synthesize readings or translate battery percentage into energy. |

## Running the checks

From the workspace root:

```sh
./.pythonlibs/bin/python -m unittest archon.tests.test_golden_inference archon.tests.test_prompt_sensitivity -v
./.pythonlibs/bin/python -m unittest archon.tests.test_tokenizer_boundaries archon.tests.test_byte_inference archon.tests.test_evidence_pilot -v
pnpm --filter @workspace/archon-inference test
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
- No local browser forward pass, offline install, or native iPhone runtime is
  currently verified.
- A passing resource-gate fixture is not a battery-admission result.
- User-facing or persisted test reports must not contain private prompts,
  training records, credentials, or hidden reasoning.

See the [first-device validation plan](archon-first-device-validation.md) for
the physical-device protocol and required measurements.
