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
service-worker precache. The owner must tap each download and choose both local
files before the browser will load them.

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

The frozen host comparison used 20 project-authored coordinate prompts,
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
more accurate. The complete 20-case record, including every prompt, raw string,
finish status, and denominator, is in
[`public-bpe-quantization-eval.json`](public-bpe-quantization-eval.json).

The browser-runtime tests load the same exported files, verify them, and match
the host PyTorch strings on the 3–4–5 and changed 0.000001 cases. A modified
copy is rejected before inference.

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

- The active Replit workspace preview still requires the internet.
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
