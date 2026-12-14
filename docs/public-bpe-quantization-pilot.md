# Public BPE F32 and INT8 comparison pilot

**Status:** Host-verified experiment; production re-publish and mobile-device checks remain open
**Checkpoint:** Public CC0 BPE smoke-test pilot, seed 7331, 94,528 parameters
**Date:** 4 December 2026

## 14 December 2026 profile addendum

This dated addendum profiles the existing public BPE checkpoint without
retraining it or changing its weights. The original 4 December export and
comparison results below remain historical evidence.

The bounded harness uses the public `g4lo-01` evaluation prompt (39 tokens in
the JavaScript runtime, 16 generated tokens). It records the prompt hash, never
prints the prompt or output, and verifies both downloaded bundle pins before
running. The public F32 and INT8-stored files and source checkpoint hashes match
the checked-in manifest. Both candidates produced the same output hash,
`ed0ccc952310b909d2aec382b31811acb7153c5745e043174d62e1fd0fb5ebd7`; this is
output agreement for one deliberately poor repeated-text completion, not
correctness or quality evidence.

### Shared JavaScript runtime, measured on Node

The profiler invokes the same `verifyAndLoadPublicBpeBundle` and
`generateLocalOutput` functions used by the browser worker. Timings below are
from one Node 24.24.0 / Linux x64 host run. They are not browser-engine or
iPhone measurements. Load timing starts after the harness reads the source
file; it includes pin/size checks, hashing, metadata validation, and tensor
materialization. The one cold generation is followed by five warm generations.

| Candidate | Bundle bytes | Retained model tensor arrays | Load total | Bundle hash | Metadata/layout validation | Tensor materialization and finite checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| F32 | 384,120 | 378,112 bytes | 25.09 ms | 13.16 ms | 8.21 ms | 3.68 ms |
| INT8-stored | 108,472 | 100,864 bytes | 7.44 ms | 3.45 ms | 3.52 ms | 0.42 ms |

The 420-byte tokenizer token-array total is shared. Retained model array bytes
count exact typed-array payload sizes; they exclude parsed metadata objects,
temporary allocations, browser worker transfers, and peak process memory. The
loader's `preflightChecksMs` were 0.03 ms (F32) and 0.05 ms (INT8-stored).

| Candidate | Warm median prefill | Warm median decode loop | Warm median prompt validation/tokenization | Warm median output validation/UTF-8 decode | Warm median total | Warm median first token |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| F32 | 14.40 ms | 7.08 ms | 0.03 ms | 0.03 ms | 21.18 ms | 14.63 ms |
| INT8-stored | 13.39 ms | 6.98 ms | 0.03 ms | 0.02 ms | 20.44 ms | 13.42 ms |

One cold generation measured 64.28 ms total for F32 and 62.52 ms for
INT8-stored. The cold stage values varied sharply between candidates, so one
cold sample is not a ranking or stable estimate. The INT8-stored arrays still
dequantize for floating-point model operations; the comparison does not measure
native INT8 arithmetic.

### Independent Python CPU path

`archon/runs/pilot/inference.pt` has SHA-256
`34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`, matching
the public source checkpoint. Its tokenizer hash also matches the public
manifest. On the same host and prompt, the Python output hash matched both
JavaScript outputs. Python ran with 3.13.11, PyTorch 2.15.0+cpu, and four Torch
threads.

| Python stage | One cold load |
| --- | ---: |
| Read manifest/tokenizer, parse, and `torch.load` | 63.61 ms |
| Provenance validation | 0.12 ms |
| Model construction, state-dict copy, and finite checks (combined) | 373.43 ms |
| Checkpoint SHA-256 pass | 4.07 ms |

The checkpoint file is 387,241 bytes; the model parameter arrays total 378,112
bytes. The cold generation measured 407.79 ms, including 406.30 ms in model
forward calls. Five warm runs had a 19.45 ms median total, of which model
forward calls used 18.43 ms. Prompt validation was 0.16 ms, tokenization
0.14 ms, input tensor initialization 0.01 ms, argmax plus `.item()` 0.16 ms,
output validation/UTF-8 decoding 0.10 ms, and sequence growth 0.32 ms. The
repeated `torch.cat` calls allocated 6,080 bytes of new output-tensor payload
across this 16-step run; this is not a peak-memory measurement. The cold
forward path includes startup effects and should not be compared with the warm
median.

### Bottleneck finding and limits

No ragged segment reduction appears on the public model's inference path. The
browser runtime tokenizes a prompt, runs transformer prefill, and performs
autoregressive cached steps; the Python path calls the full model again for
each token and extends the token tensor with `torch.cat`. Neither path calls
the ragged CPU reducer. The Device Lab's bounded JSON patching is data-only and
is not passed into this model runtime. Therefore, the ragged reduction is not
shown to be on the critical path, and these measurements do not justify a
ragged-kernel optimization.

The homepage Amdahl explorer is explicitly hypothetical: its default 50%
runtime fraction and 4× kernel speedup are user-adjustable assumptions, not
measured Archon values. The formula does not feed benchmark timings into its
controls. GCC is available, but this workspace has no `clang`, `emcc`,
`wasm-ld`, `wasm-opt`, `wasm-tools`, or Rust toolchain. A standalone WASM SIMD
prototype was therefore blocked; no compiled SIMD result exists. No WebGPU
ragged kernel, physical-device result, battery/energy result, or process
peak-memory measurement was collected.

The profile callbacks are opt-in and do not change generated output. The
instrumented JavaScript runtime is also exercised in the browser regression
flow for real user-triggered public inference; the stage timings above remain
host-side Node measurements. See
[`archon/profile_inference.py`](../archon/profile_inference.py) and
[`profile-public-bpe-runtime.ts`](../lib/archon-inference/scripts/profile-public-bpe-runtime.ts)
for repeatable local profiling.

## What was exported

The public `inference.pt` checkpoint was read on the host with PyTorch's
`weights_only=True` option. Two data-only Safetensors files were made for the
workspace preview:

| File | Meaning | Size | SHA-256 |
| --- | --- | ---: | --- |
| `archon-bpe-reference-f32.safetensors` | Original full-precision tensors | 384,120 bytes | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| `archon-bpe-experimental-int8-rowwise.safetensors` | Experimental signed, row-wise INT8 matrix weights | 108,472 bytes | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |

The INT8 download is 275,648 bytes smaller, or 71.8% smaller than the F32
download (about 3.54 times smaller). Each matrix row stores one F32 scale;
normalization vectors remain F32. This is weight-only quantization, not
activation quantization. The tied output projection is represented once and
declared as an alias. The unique model parameter count remains 94,528.

Both files contain tensor data and string metadata only. The browser does not
load PyTorch pickle files, execute downloaded model code, or fetch a replacement
model. Generated `.safetensors` files are excluded from Git and from the
service-worker precache. The owner selects both files explicitly. They can
optionally be copied into this site's IndexedDB after verification, then
re-verified and loaded with **Load saved files** after an offline relaunch.
Browser storage can still be cleared; keep a backup in Files.

For matrix row `r`, the exporter sets `s[r] = max(abs(W[r])) / 127`
(or 1 for an all-zero row), rounds `W[r] / s[r]` to the nearest integer,
and clamps it to [-127, 127]. The local runtime uses `q[r] * s[r]`.
Activations still use floating-point arithmetic; an 8-bit weight file does
not establish an integer-only compute path or a lower energy cost.

## Entry points and downloadable exercise

The current workspace preview's top **Open the G4LO math exercise** link lands
at `/#g4lo-math`. Its inputs are directly addressable at
`/#g4lo-displacement`. The top **Aa Access** settings offer Japanese, Korean,
French, Spanish, Ukrainian, US English, and UK English, plus larger text,
higher contrast, and equation/words-only display. The entry copy and primary
G4LO controls are translated; research, the existing guide and other demos,
and extended technical notes remain explicitly English. Language selection
does not confer multilingual ability on this English BPE pilot. Fixture x/y
units remain metres in every language; changing language does not convert
measurements.

The displayed denominator uses native MathML with a translated spoken label
and a visible plain-language description. The words-only option removes the
symbolic display. This is accessibility support, not a claim of WCAG
certification or completed VoiceOver/Safari validation.

The manual **Download offline exercise ZIP** link serves
`/downloads/archon-offline-exercise.zip`. Recreate it only after building:

```sh
PORT=8081 BASE_PATH=/ pnpm run build
node artifacts/archon-site/scripts/package-offline-exercise.mjs
./.pythonlibs/bin/python -m archon.verify_offline_exercise \
  --json-out docs/offline-exercise-host-check.json
```

The archive includes the built static shell, the fixed local JavaScript
runtime, both public models and `START-HERE.txt`. It is **not an iOS app
package**. Opening the HTML inside the iPhone Files preview is not a supported
installation method. The instructions require a trusted HTTPS root host and
Safari's Add to Home Screen before a physical-phone offline test. The ZIP
does not publish or install anything. The other demos still require their
API and can fail when this static package is used alone.

The host verification downloads the actual ZIP through the workspace proxy,
checks its CRC, bounded expansion, safe names, public model file hashes, and
exclusion of weights from precache, then extracts it into a temporary
directory and checks all 17 files through a transient loopback HTTP server.
This validates the served download and static files, **not** browser execution
of the extracted application or iPhone installation. Exact ZIP size/digest
and counts are in
[`offline-exercise-host-check.json`](offline-exercise-host-check.json).

## Host verification

Commands run from the workspace root:

```sh
./.pythonlibs/bin/python -m archon.export_public_bpe_bundles
./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles \
  --json-out docs/public-bpe-quantization-eval.json
pnpm --filter @workspace/archon-inference run test
pnpm --filter @workspace/anchor-core run test
```

PyTorch was `2.15.0+cpu`. The export verifier checked the pinned source
checkpoint and tokenizer digests, Safetensors lengths and SHA-256 values,
tensor names, dimensions, finite F32 data, the one-MiB cap, and the tied-weight
alias. It compared every F32 tensor against the source independently. For the
INT8 file it dequantized the stored bytes and scales and checked each matrix
element against its source value, with maximum absolute rounding error no more
than half that row's scale (plus `1e-6` tolerance). It also checked that
non-matrix tensors remained exactly equal.

The original frozen host baseline used 20 project-authored coordinate prompts,
greedy generation capped at 16 tokens, and the two actual exported files.
Nineteen raw completions were identical; one changed:

- `g4lo-01`, x=3, y=4: both returned exactly
  `ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ` and stopped at
  `max_new_tokens`. The independent fixture denominator is 5.
- `g4lo-02`, x=0, y=0: both returned the same 16-token repeated text and
  stopped at `max_new_tokens`. The independent fixture result is a zero-motion
  no-op with denominator 0.
- `g4lo-20`, x=0.000001, y=0: the F32 reference returned exactly
  `ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed `; the INT8 file returned
  exactly `am is is is is is is is is is is is is is `; both stopped at
  `max_new_tokens`. The independent fixture denominator is 0.000001.

These are poor, repetitive model continuations, not verified arithmetic
answers. The one changed completion shows that quantization changed the model's
text on one of these test prompts; it does not establish that either model is
more accurate. The original 20-case record remains preserved in Git history.

The expanded, versioned `archon-public-bpe-standardized-prompt-suite-v1`
contains 100 project-authored prompts: 20 G4LO displacement fixtures, 20 short
count prompts, 20 Japanese/Korean/French/Spanish/Ukrainian prompts, 20 UTF-8 and
punctuation prompts, and 20 progressively longer inputs. Each prompt fits the
64-token context and 512-byte request limit. On the same CPU and actual bundles,
greedy generation changed **23 of 100** raw completions and matched on 77.
This is still output agreement only, not correctness or language-quality
evidence. The full 100-case record—including exact prompts, outputs, finish
statuses, token IDs, first-token identities and EOS probabilities, and input
sizes—is in
[`public-bpe-quantization-eval.json`](public-bpe-quantization-eval.json).

Additional measurements from the same host run:

- Greedy token sequences were exactly identical for 77/100 prompts. Across
  1,319 aligned generated positions, 1,042 token IDs matched (79.00%). Position
  agreement is not a quality score.
- At each reference-generated prefix, comparing the two models on the same
  input tokens gave mean full-logit cosine similarity **0.999979**, mean top-5
  Jaccard overlap **0.93845**, and mean top-5-union Jensen–Shannon divergence
  **0.0000946 nats**. The top-5 probabilities are renormalized only over the
  union of both top-five token sets; this is not full-vocabulary KL.
- On the checkpoint's seven held-out public-corpus documents (399 predicted
  tokens), F32 perplexity was **151.63** and the dequantized INT8 weights were
  **151.76**. This small language-modeling check uses the original training
  objective and a fixed held-out split; it is not a general language-quality
  result.
- The data files were **384,120 bytes** (F32) and **108,472 bytes** (row-wise
  INT8). The current browser runtime restores INT8 values to float weights for
  inference; it does not yet use integer matrix-multiply kernels. The browser
  Benchmark Lab measures local load time, first-token and total generation
  times, token throughput, and model-file sizes. Optional heap and page
  resource-timing readings are explicitly labelled as partial browser metrics.
  None of these host or browser metrics establishes iPhone speed, energy per
  token, battery life, or thermal behavior.

The browser-runtime tests load the same exported files, verify them, and match
the host PyTorch strings on the 3–4–5 and changed 0.000001 cases. A modified
copy is rejected before inference. The browser suite now also checks that the
served download URLs return the exact pinned bytes and hashes, saves both
verified public files to IndexedDB, opens a fresh offline browser tab, reloads
the saved files without reselecting, and runs real local inference there.

## Workspace browser and build checks

Observed in a real browser at 390 × 844 CSS pixels:

- Enter opened the top settings; Escape closed them and returned focus to
  their summary.
- All six requested language options changed `document.lang`, the entry
  heading, settings and G4LO heading. The additional US English option remains
  available.
- Words-only removed the symbolic equation; larger text and higher contrast
  changed their actual document settings.
- The top G4LO link reached `#g4lo-math` with focus on its labelled section.
  Initial 3,4 input gave the independent denominator 5; 0,0 gave the explicit
  zero-motion no-op.
- The actual public model downloads had their pinned lengths and digests. Both
  were selected as browser `File` objects and passed the real loading handler,
  then were written to IndexedDB only after verification.
  Clicking the comparison control produced the expected raw outputs for both
  3,4 and 0.000001,0, including the INT8 change and 16-token finish.
- A fresh Chromium tab with network disabled loaded the cached app shell,
  loaded the separately saved files from IndexedDB, checked the hashes again,
  and ran real model inference beside the independent denominator. The model
  files were not present in the service-worker cache.
- A separate browser tab ran an actual 100-run benchmark, received a simulated
  hidden-page visibility event, and observed the worker's real `terminate()`
  method call. The run was recorded as stopped, the comparison became
  unavailable, and restoring visibility did not restart it. This verifies the
  page handler in Chromium; it does not reproduce iOS memory pressure or an
  operating-system kill.
- The browser suite changed one saved INT8 byte in IndexedDB. Loading the
  damaged record failed its SHA-256 check, stopped the loaded worker, and
  disabled comparison. Selecting the original files again passed verification
  and restored local generation. The corrupt bytes existed only in the
  temporary test browser profile.
- Launch menu reached the Benchmark Lab and focused its heading. The real
  validation mode ran three F32/8-bit pairs (3–4–5, zero, and tiny displacement)
  and displayed expected geometry separately from each actual model output.
  Endurance controls started, paused, resumed, and stopped a 100-run capped
  session; this is not a sustained phone-performance result. A separate
  page-background test terminated a running worker and did not restart it on
  return to the foreground. Corrupt IndexedDB bytes failed SHA-256 validation,
  stopped the worker, and recovered after reselecting verified files. Export JSON
  downloaded the session's prompts and raw outputs only after the user clicked
  Export; no request to an external host was observed during inference. An
  opt-in, append-only browser history stores at most 200 records / 2 MiB, with
  explicit load and delete actions. A fresh offline tab loaded these saved
  records. Device profiles and manual battery observations are separate from
  actual model timing; the profile A idle control blocks model inference.
  Battery percentage points are not joules or direct energy measurements.
- Result containers used a polite live region. This checks markup and DOM
  updates, not a physical screen-reader announcement.

The initial equation grid caused page-level horizontal overflow. The grid
children were constrained with `min-width: 0`; a later default-state browser
reload and a final 390px screenshot showed the corrected layout. A 320px
default-settings reflow check also found no page-level horizontal overflow.
The equation has its own keyboard-focusable horizontal scroll region.

The offline comparison above did run with browser networking disabled, but it
was Chromium on the host, not Safari or an installed iPhone Home Screen app.
No native pinch-to-zoom, VoiceOver, or physical-device storage eviction test
was performed.

The consolidated browser test also checks that `build-info.json` is served as
valid JSON with a 12-character build revision, and that each model endpoint
returns the pinned byte count and SHA-256 rather than the HTML fallback page.
Run it against the workspace preview after the build, and against production
after publishing:

```sh
pnpm --filter @workspace/archon-site run test:pwa
ARCHON_PREVIEW_URL=https://archon-llm.replit.app \
  pnpm --filter @workspace/archon-site run test:pwa
```

## Initial pre-publish check — historical

This records the pre-publish observation only; it is superseded by the
post-publish production audit below. Before publication, all three public
endpoints returned HTTP 200 with `text/html; charset=utf-8`, 2,433 bytes, and SHA-256
`1104ad9806547cf8e87b39168967b0b85d9e99a4377121b103e3dd34df3a942b`:
`/build-info.json`, `/models/archon-bpe-reference-f32.safetensors`, and
`/models/archon-bpe-experimental-int8-rowwise.safetensors`. The model endpoints
therefore served HTML, not the expected 384,120-byte F32 or 108,472-byte
row-wise INT8 bundles. The public `Last-Modified` was 3 December 2026. No
production publish was performed as part of that workspace update.

## Consolidation regression results

Observed in the workspace on 4 December 2026:

- `pnpm run test`: Anchor 21/21, inference 23/23, and Python 82/82; 126
  unit tests passed, zero failed, zero skipped. The candidate parameter
  validator and the website-copy check also passed; the copy check covered
  seven locales and 84 glossary entries.
- `pnpm run typecheck`: passed across workspace libraries, site, API, sandbox,
  and scripts.
- `PORT=8081 BASE_PATH=/__mockup pnpm run build`: passed all tests and
  typechecks, then built all packages. Vite emitted its non-fatal large-chunk
  warning for the website bundle.
- `pnpm --filter @workspace/archon-site run test:pwa`: passed against the
  workspace preview and, after publication, against production in Chrome
  155.0.8059.79 at 390 × 844 CSS pixels. Production build-info was valid JSON
  and identified commit `76fbdddbef74`; both binary responses matched their
  expected sizes and digests.

## Production and offline audit

The public site at <https://archon-llm.replit.app> was rechecked on 4 December
2026. This post-publish result supersedes the earlier same-day observation of
HTML fallbacks:

| Response | Status/type | Bytes | SHA-256 or identity |
| --- | --- | ---: | --- |
| `/build-info.json` | 200 `application/json` | 53 | Build `76fbdddbef74`, version `0.0.0` |
| F32 reference | 200 `application/octet-stream` | 384,120 | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Experimental row-wise INT8 | 200 `application/octet-stream` | 108,472 | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |

The production browser suite verified the Launch menu, keyboard focus into
G4LO, and the three-case Benchmark Lab. On the tiny-displacement example, the
F32 and INT8 outputs differed; both remain poor repetitive continuations and
stopped at the 16-token limit. The expected geometry was independently shown
beside the raw model output.

The service worker cached 14 first-party app-shell files, not model weights.
After explicitly saving the verified public files in the test browser's
IndexedDB, a fresh network-disabled tab loaded them and ran local inference.
Changing a stored byte caused SHA-256 rejection, worker termination, and a
disabled comparison; reselecting the original verified files restored the
comparison. A simulated hidden-page event stopped the worker once at 0/100
benchmark runs and did not restart it when the page became visible. The
Chromium test used a temporary local browser profile; it did not write to
production storage.

`manifest.webmanifest` is served as `text/plain`; Chrome parsed the manifest and
the browser suite passed, but iPhone Safari installation compatibility remains
open. No physical-iPhone installation, VoiceOver, OS-level suspension, thermal
measurement, or battery/energy measurement was performed.

Run the production browser audit again after a future deployment with:

```sh
ARCHON_PREVIEW_URL=https://archon-llm.replit.app \
  pnpm --filter @workspace/archon-site run test:pwa
```

## G4LO fixture boundary

The interactive exercise sets the reference coordinates to
`(0, 0, 0, 0, 0, 0)` and proposed coordinates to `(x, y, 0, 0, 0, 0)`.
Horizontal and vertical coordinates use metres; the other four are fixed at
zero and use fixture units. All six scale values are 1. The displayed value is
only the normalized six-coordinate Euclidean denominator for this fixture.
When x and y are both zero, the result is explicitly a no-op; the exercise does
not divide by zero.

This does not resolve the original G4LO numerator, `Π`, summation, policy
thresholds, or full formula. It does not invoke Anchor commits or write to a
ledger. The independent calculator and the language-model continuation are
shown separately.

## What this does not prove

- Opening the hosted preview for the first time still requires internet. Its
  cached standalone web-app shell and user-saved public weights can run in an
  offline Chromium relaunch after setup.
- The downloaded files have not been installed or run on a physical iPhone.
- No iPhone load time, tokens/second, energy per token, battery life, or thermal
  behavior has been measured.
- The file-size reduction is measured; phone memory use and energy savings are
  not inferred from it.
- The PWA app shell and weights must be saved separately before an approved
  installed build can be tried offline; the production browser checks verified
  this separation only in Chromium.
- Safari compatibility with the manifest's `text/plain` response, VoiceOver,
  and all physical-device checks remain open.

The next priority is the staged physical-iPhone acceptance, not another training
run. Use the same recorded prompt on F32 and INT8, then measure load time,
generation time per token, memory, and device resource proxies. Measure energy
per generated token only with suitable instrumentation. Battery percentage is
not an energy measurement.

## 7 December 2026 workspace release check

This addendum supersedes the production-currentness statements above only for
the workspace build; the 4 December production measurements remain historical.
The 7 December release-stabilization work found production behind the current
workspace, with `/math/` falling back to the homepage. The workspace release
server now returns the standalone guide at `/math/`, JSON build information,
`application/manifest+json`, and the exact pinned model binaries. Its regression
suite passed the direct-route, MIME, missing-model, and binary hash checks. A
fresh Chrome 155 workspace run also passed an offline-tab relaunch, saved model
integrity rejection and recovery, and a simulated page-background stop.

The 7 December measurement table, including initial transfer/startup values,
precache scope, and the browser-storage persistence denial, is recorded in
[`static-reading-layer-acceptance-gate.md`](static-reading-layer-acceptance-gate.md).
No production publish occurred during this check. Do not apply the 4 December
production identity or response headers to the repaired workspace build, and
do not report the workspace results as current production parity. Safari,
VoiceOver, full browser-process cold start, iPhone suspension, battery, and
thermal checks remain open.

## Runtime reference material

- [Safetensors documentation](https://huggingface.co/docs/safetensors/en/index)
  — the data-only serialization format used here.
- [Transformers.js local/custom usage](https://huggingface.co/docs/transformers.js/en/custom_usage)
  — local model/runtime guidance. This pilot uses its own small bounded runtime,
  not a claim of Transformers.js or ONNX compatibility.
- [Transformers model documentation](https://huggingface.co/docs/transformers/models)
  — model-family reference material, not a claim that this custom architecture
  is one of those pretrained models.
