# 16 December 2026 — Correctness and consolidation checkpoint

This work starts from the frozen workspace commit
`ee492e23b1dc088225bcd1a85651fc1ea86bd415` on `main`. It preserves that commit
and adds a new local change set after it. No training, held-out access, queue
unlock, model deployment, website publication, or GitHub push occurred.

## Primary finding: the diagnostic model did not answer the prompts

The existing host verifier was rerun against the pinned 94,528-parameter,
Seed 7331 public BPE checkpoint and its F32 and INT8-stored bundles. The run
reproduced all 100 fixed diagnostic prompts:

| Measure | F32 | INT8-stored, FP32 compute | Block-only INT8, FP32 compute |
| --- | ---: | ---: | ---: |
| Exact independent fixture answers | 0/100 | 0/100 | 0/100 |
| Raw full-completion agreement with F32 | 100/100 reference | 77/100 | 77/100 |
| Raw completion changes versus F32 | — | 23/100 | 23/100 |
| Numeric answer spans in raw completions | 0/100 | 0/100 | Not independently rescored in this pass |

The 100 prompts are diagnostic synthetic validation, not untouched final-test
evidence. The verifier reports `heldout_test_used: false`. F32 and INT8-stored
bundles are pinned to the same checkpoint and tokenizer. The F32 file is
384,120 bytes; the INT8-stored file is 108,472 bytes. Stored INT8 weights are
dequantized for floating-point computation; this is not native INT8 inference.

### Input, training, decoding, and scoring audit

- The checkpoint manifest records seed 7331, 94,528 parameters, a 320-token
  byte-BPE vocabulary, 2 transformer layers, width 64, 4 attention heads,
  context length 64, and the fixed corpus/split digests.
- The pilot config records 80 next-token training steps, batch size 8,
  learning rate 0.001, CPU, and one thread. It uses a small
  project-authored prose corpus; the model was not instruction-tuned.
- Training and inference use the same pinned byte-BPE vocabulary and BOS/EOS
  codec. Inference encodes prompt bytes as BOS + BPE pieces + EOS, keeps BOS,
  removes prompt EOS, selects greedy argmax, and stops at EOS, context limit,
  or 16 generated tokens. The existing BPE streaming decoder reconstructs
  generated token bytes as strict UTF-8.
- The verifier formats fixed structured prompts and fixed expected answers.
  Its score normalizes the *whole completion* and compares it to the expected
  numeric value using exact `Decimal` equality. It does not extract an answer
  span. Every F32 and INT8-stored completion in the 100-case rerun lacked a
  numeric answer span, so answer extraction cannot explain the zero score.
- There is no demonstrated tokenizer framing, inference codec, or decoding
  mismatch in this path. The repeated token continuations are consistent with
  a tiny, briefly trained next-token pilot being evaluated on instruction-like
  synthetic questions, but this audit does not experimentally isolate the
  cause. It does not establish what training change would fix the model.
- This host verifier does not call MathCore or ProofGate. Therefore these
  records have no MathCore disposition; a missing disposition is not a
  rejection. The independent fixture scorer is an evaluation oracle, not a
  runtime validator.

## Ten failure traces

`archon/trace_dec16_correctness_failures.py` deterministically reruns ten fixed
prompts from the existing 100-case diagnostic. It writes the same JSON bytes to
`docs/research/artifacts/2026-12-16-ten-case-correctness-trace.json` and the
website's downloadable evidence directory. The report includes prompt UTF-8
bytes, SHA-256 and lengths; full BPE input IDs; each model's generated token
IDs, raw completion, finish reason, per-step top-three logits and top-1/top-2
margin; fixture answer and exact-match result; numeric candidate scan; and an
explicit `mathcore_disposition: not_invoked`.
Its provenance includes the checkpoint training manifest hash
`551dd47d4923290bf5ecdfeb429accbc457039c73bd8d7abb129e26bfe275832`, the
recorded 80-step CPU training config, corpus digest, and train-partition digest
and counts. It did not open the held-out split data.

These traces preserve top-three logits at each actual greedy step, not full
vocabulary logit vectors. For example, `g4lo-01` is 42 UTF-8 bytes and 39 model
input tokens. Its expected denominator is 5; F32 selects BPE token 275 (`"ed "`)
with logit 9.6087 over token 97 (`"a"`) at 9.4607, then repeats `"ed "` for
the 16-token limit. Its INT8-stored output is the same non-answer continuation.
The ten selected prompts cover all five existing prompt families; all ten fail
the exact fixture score in both variants.

Trace report SHA-256:
`de37d523cee437c7c19b9e352329ded167d757a443cf181675e64f191a8724d0`.

## Historical results are different experiments

- The December 4 BPE result, 19/20 identical raw completions, measured
  agreement with a reference output on a separate 20-prompt host comparison.
  It did not measure answer accuracy.
- The frozen direct UTF-8 result, 395/528 exact answers and 132/264 complete
  pairs with two numeric unknown outputs, is a different model, task, and
  validation protocol over the frozen eleven-seed report. It is validation
  evidence used during selection, not a fresh held-out evaluation.
- Seed 55 reproduction hashes and all historical JSON remain unchanged.
  These values do not contradict the BPE model's 0/100 result.

The previous external artifact manifest was verified entry by entry before
adding this checkpoint's manifest. The new manifest
`2026-12-16-correctness-checkpoint-manifest.json` lists the frozen validation
report, Seed 55 reproduction, December 4 BPE evaluation, 100-prompt diagnostic,
ablation registry, and both copies of the new ten-case trace. Its own hash is
intentionally omitted to avoid self-reference.

## Offline rollback and WebGPU status

The immutable baseline cap remains 16 tokens. The existing data-only runtime
patch can lower it to 8; rollback returns to the fixed 16-token baseline. The
timeout came from the browser test driver: it sent pointer input to a newly
created, non-activated tab, so no click event fired (the recorded click count
was zero) while the visible button remained enabled. The test now activates the
target before pointer input, scrolls immediately, asserts the pointer hit target,
and waits for the inference worker's idle boundary. The full PWA suite passed:
after rollback, both local model outputs returned to 16 generated tokens and
the event journal recorded “Returned to baseline.” No app cap or rollback rule
was weakened or changed.

The WebGPU forward-path code contains WGSL projection shader sources and
adapter/pipeline/dispatch code. The December 16 headless Chrome 159 run used a
390 px emulated viewport, but `navigator.gpu` returned no adapter. The report
shows `Compiled WGSL pipelines: Not compiled`, no dispatch, no GPU parity, and
no GPU inference. The CPU F32 and INT8-stored fallback paths completed in that
run; their one-run timings are not a performance comparison. No physical GPU or
iPhone result follows from this browser test.

## Verification run

- `./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles --json-out /tmp/archon-dec16-correctness-rerun.json`
  — passed; 100 prompts, 77/100 F32/INT8-stored raw agreement, 0/100 exact
  fixture answers for each variant and block-only intervention,
  `heldout_test_used: false`.
- `./.pythonlibs/bin/python -m archon.trace_dec16_correctness_failures`
  — passed; ten records, 0/10 exact answers in either output variant, no
  MathCore calls. Report SHA-256 is listed above.
- `pnpm run test` — passed: 151 TypeScript tests (21 core, 130 site) and 125
  Python tests; the candidate parameter-count validation matched
  2,013,399,040 and kept the candidate unapproved.
- `pnpm run typecheck` — passed for libraries and artifacts.
- `PORT=8081 BASE_PATH=/__mockup pnpm run build` — passed tests, typecheck, and
  workspace builds. Vite retained its existing warning that the main chunk is
  larger than 500 kB; PyTorch printed a non-fatal warning because NumPy is not
  installed in this workspace.
- `pnpm --filter @workspace/archon-site run test:pwa` — passed in Chrome
  159.0.8154.58. Four routes passed at 390 and 1,440 px with JavaScript both
  enabled and disabled; online/offline model checks and rollback from 8 to 16
  tokens passed.
- `pnpm --filter @workspace/archon-site run test:webgpu-browser` — passed as an
  availability-aware test. Browser errors were empty; WebGPU was unavailable,
  so GPU shader compilation, dispatch, parity, and inference remained unrun.
- Served evidence checks returned HTTP 200 for the Evidence page, ten-case
  trace JSON, correctness manifest, and build-info JSON. The current preview
  identifies its pre-commit source as `ee492e23b1dc-dirty`.

## Scope and next evidence

The 55-checkpoint / 26,400-step queue remains locked; hybrid seeds 77, 88, 99,
101, and 111 remain proposed. No held-out split was loaded. The 2,013,399,040
parameter candidate remains untrained. Historical 11-seed results, December 4
evidence, Seed 55 hashes, routes, and disclaimers remain preserved.

Before another model optimization or training decision, determine whether the
model can produce any correctly formatted answer on a preregistered diagnostic
set and identify the failure mechanism with controlled changes. Any future
evaluation must retain raw completion, answer extraction, independent ground
truth, and any MathCore/ProofGate disposition as separate records.
