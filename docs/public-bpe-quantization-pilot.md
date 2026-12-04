# Public BPE F32 and INT8 comparison pilot

**Status:** Host-verified experiment; not a mobile-device result  
**Checkpoint:** Public CC0 BPE smoke-test pilot, seed 7331, 94,528 parameters  
**Date:** 3 December 2026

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
- Launch menu reached the Benchmark Lab and focused its heading. The real
  validation mode ran three F32/8-bit pairs (3–4–5, zero, and tiny displacement)
  and displayed expected geometry separately from each actual model output.
  Endurance controls paused, resumed, and stopped a 20-pair run. Export JSON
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

`PORT=8081 BASE_PATH=/ pnpm run build` passed the 19 Anchor tests, 22 inference
tests and 80 Python tests, full typechecks, and package builds. After the layout
and download-link edits the website typecheck/build and archive host check
were run again successfully. The build emitted non-fatal source-map/comment
and bundle-size warnings; no physical device performance is implied.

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
  installed build can be tried offline.

The next device test should use the same recorded prompt on the F32 reference
and INT8 bundle, then measure load time, generation time per token, energy per
generated token, memory, and device temperature on that specific device. Do not
substitute battery percentage for an energy measurement.

## Runtime reference material

- [Safetensors documentation](https://huggingface.co/docs/safetensors/en/index)
  — the data-only serialization format used here.
- [Transformers.js local/custom usage](https://huggingface.co/docs/transformers.js/en/custom_usage)
  — local model/runtime guidance. This pilot uses its own small bounded runtime,
  not a claim of Transformers.js or ONNX compatibility.
- [Transformers model documentation](https://huggingface.co/docs/transformers/models)
  — model-family reference material, not a claim that this custom architecture
  is one of those pretrained models.
