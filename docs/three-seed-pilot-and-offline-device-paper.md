# From Three CPU Runs to Quantized Offline Archon

**Engineering paper — 3 December 2026**

**Status:** Measured pilot results and a proposed device-validation path. This is
not a model-release claim, a device benchmark, or a legal assessment.

## Abstract

This paper records three CPU training runs of Archon’s private 49-record
byte-level BPE pilot and lays out a cautious path toward quantized inference on
a user’s device. Each run used the same 80-step configuration and the same
448 held-out target tokens. The selected seed’s pooled held-out cross entropy
was 4.460004 nats per token; the mean across the three seeds was 4.689470.
All three improved substantially from random initialization, but the task is
too small to establish general language capability.

The device goal is offline inference after installation, with bounded resource
use, no remote fallback, and no unsupported battery claims. The current
workspace has no device runtime, installable iOS app, or authenticated model
download. Apple’s Core AI, Core ML, PyTorch ExecuTorch, and a browser-local
Transformers.js path are candidates, not integrations already proven to work
with Archon. The recommended next step is an export-and-parity spike on a
rights-cleared pilot, followed by measured 8-bit and 4-bit comparisons on the
owner’s iPhone 14 Plus.

## 1. Project boundary and experimental method

Archon is local-first, human-governed agentic software in development; the
language model is one probabilistic component, and Anchor is the deterministic
computational foundation. This paper covers only a small model pilot and a
proposed device path, not a complete agent. The pilot’s next-token training
objective does not implement Anchor’s G4LO equation. The meaning of `Pi`, the
numerator, and several policy choices in G4LO remain unresolved; no part of
this experiment fills them in.

The completed experiment used a two-layer, 94,528-parameter model with a
train-only byte-BPE tokenizer. The private input archive’s fingerprint and
split hashes matched its workspace manifest before training. Three independent
random initializations—seeds 7331, 7332, and 7333—were trained for 80 CPU
optimizer steps with PyTorch 2.15.0, one thread, and the same prepared
configuration. Each final and step-zero checkpoint was reloaded and rescored
on the same paired-entry test split. The recomputed pooled metrics matched
the saved evaluations.

The test contains nine held-out entries and 448 predicted target positions
after the specified BOS/EOS framing. Loss is the token-weighted mean negative
log probability; perplexity is the exponential of that mean. Improvement is
step-zero loss minus final loss. These are text-prediction measurements on one
small split, not answer accuracy, instruction-following, or a general language
benchmark.

| Seed | Step-zero loss | Step-zero perplexity | Final loss | Final perplexity | Loss improvement |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 7331 | 62.701323 | 1.701527e27 | 4.460004 | 86.488 | 58.241320 |
| 7332 | 61.082835 | 3.372393e26 | 4.776219 | 118.655 | 56.306616 |
| 7333 | 62.147411 | 9.778618e26 | 4.832189 | 125.485 | 57.315222 |
| Mean across seeds | — | — | 4.689470 | 110.209 | 57.287719 |

Seed 7331 had the lowest final validation loss, 4.373357 nats per token, so it
was selected by validation—not by looking at the final test results. The mean
perplexity in the table is the arithmetic mean of the three seed-specific
perplexities.

The owner confirmed public redistribution rights and authorized CC0 1.0 release
of the source and derived weights on 3 December 2026. The
[reproducibility release](https://github.com/brogrizzly/archon-llm/releases/tag/owner-authorized-pilot-2026-12-03)
contains the source archive, splits, fingerprints, per-entry scores, logs, and
checkpoints. This records the owner's statement, not an independent legal
review. The original workspace copies remain ignored.

## 2. What the measurements do—and do not—show

The loss drop shows that the optimizer learned to predict tokens in this small
corpus. The final perplexities, between 86.488 and 125.485, also show why a
large relative improvement from random initialization must not be described as
a capable assistant. The evaluation did not test broad knowledge, reliable
recall, safety, or generalization to other sources.

Quantization cannot repair this limitation. It represents trained weights with
fewer bits, usually reducing file size and sometimes memory traffic or latency.
It can also change logits and outputs, and it cannot create capabilities that
the training run did not learn. Quantization is therefore a deployment
optimization to evaluate after model quality and rights are suitable for the
intended use.

The 49-record BPE pilot is also distinct from the workspace’s other models. The
separate seed-11 direct-UTF-8 evidence model has 54,096 parameters and a separately
verified Safetensors export; it scored 5/10 held-out synthetic pairs. That
export is not the 49-record BPE model, is not quantized, and is not an iOS
runtime. Neither checkpoint is a general-purpose release.

## 3. Why a 4-bit target needs device measurements

For the current proposed 2,013,399,040-parameter architecture, an ideal
4-bit weight payload is

```text
2,013,399,040 parameters × 4 bits ÷ 8 = 1,006,699,520 bytes
```

That is about 960 MiB before scales, zero points, alignment, model metadata,
unquantized layers, tokenizer/runtime files, or temporary buffers. The
separately proposed direct-byte variant is estimated at 1,946,818,560
parameters; its ideal 4-bit weight payload is 973,409,280 bytes, about 928 MiB.
These are arithmetic lower bounds, not measured package sizes or evidence
that either model fits an iPhone.

Runtime memory is larger than the weight file. As an illustration, for the
currently described 32-layer candidate with four KV heads, head dimension 128,
batch size one, 4,096 cached positions, and FP16 key/value cache, the cache
alone is approximately 256 MiB. Activations, attention workspaces, allocator
overhead, quantization metadata, and the operating system add more. Actual
available storage and application memory on the target iPhone 14 Plus have not
been measured.

The 94,528-parameter pilot is useful for checking conversion and packaging,
not for demonstrating the capacity or efficiency of a 2B model. Its raw
4-bit weight estimate is only 47,264 bytes, before metadata; that small absolute
size makes it a poor proxy for large-model memory pressure.

## 4. Recommended route to offline device inference

### Stage A — Freeze a releasable baseline

Keep the released research weights out of public website assets and application
bundles. The owner has authorized the source and derived weights under CC0 1.0;
future corpora and checkpoints still need their own rights review. For runtime
engineering, begin with a rights-cleared checkpoint such as the existing
project-authored CC0 smoke-test pilot, or train a new byte pilot on
rights-cleared material. Do not relabel BPE weights as a direct-byte model.

Freeze the model architecture, tokenizer/codec version, prompt framing,
checkpoint digest, test prompts, and evaluation script. Preserve an unquantized
reference checkpoint and its outputs before converting anything.

### Stage B — Prove export and local inference before quantization

The first native candidate should be Apple Core AI: Apple currently documents
support beginning with iOS 27, matching the recorded target OS, and an
`.aimodel` workflow based on PyTorch conversion and a Swift runtime (Apple,
“Core AI”; Apple, “Integrating On-Device AI Models”). This is a promising
fit—not proof that Archon’s custom decoder exports. Use a small pilot to test
the actual operations, fixed input shapes, and incremental generation. If the
custom model does not convert cleanly, compare Core ML Tools or ExecuTorch’s
backend-specific export path rather than rewriting the model silently.

For the first spike, require:

1. Load the same checkpoint and codec in PyTorch and the device runtime.
2. Compare logits within a declared tolerance and compare deterministic
   greedy tokens on a frozen prompt set. Record expected divergences instead
   of hiding them.
3. Verify strict UTF-8 output, BOS/EOS behavior, context limits, and the
   existing cancellation and output bounds.
4. Disable network access during inference and confirm the app makes no model,
   telemetry, or fallback request.
5. Run cold-start and repeat tests on the actual phone, not just a simulator.

For a browser/PWA experiment, Transformers.js supports local model paths and
settings that disable remote models. Its documentation also notes that the
WebGPU path depends on browser support, which varies by platform and version
(Hugging Face, “Use Custom Models”; “Running Models on WebGPU”). Archon still
needs a compatible export and a fully local copy of the runtime assets. The
current Replit website preview is hosted and requires internet; it is not this
offline path.

### Stage C — Quantize as a measured experiment

First compare the full-precision exported model against PyTorch. Then test
8-bit weight compression as a conservative baseline and 4-bit weight-only
compression as the size target. Apple’s Core ML Tools documents 4-bit and
8-bit weight quantization, while noting that this linear weight compression
keeps runtime operations at floating-point precision; it is not the same as
quantizing every activation (Apple, “Quantization”). ExecuTorch likewise makes
quantization dependent on the target backend and its supported configurations
(PyTorch, “Quantization Overview”).

Try a small, documented set of group/block sizes supported by the selected
runtime. Keep embeddings, output projection, or numerically sensitive layers
at higher precision when measurements justify it. Use only rights-cleared
calibration examples. Although this 49-record corpus is now released under CC0
1.0, it is too small and narrow to stand in for general-purpose calibration
data.

For every candidate, record package size, peak resident memory, first-token
latency, tokens per second, valid UTF-8 completion, exact-task results, held-out
loss/perplexity, cancellation behavior, and any quantization-induced failures.
Set acceptance limits before looking at the final comparison. Evaluate each
runtime and quantization mode separately; do not assume 4-bit weights are
faster or more accurate.

### Stage D — Package safely, then test the real phone

The current Safetensors export demonstrates bounded data-only tensor storage
and integrity checks. It is not an app installer, executable runtime, or
authenticated download. The app should load a pinned model asset and codec,
verify length, tensor dimensions, version, and SHA-256 before activation, and
contain no pickle or model-supplied executable code. Keep application code and
weights separate and auditable.

The first install should have no remote fallback or inference telemetry. If a
model is bundled, clearly state its version, size, license, and capabilities.
If a model is downloaded separately, require an actual owner/user identity
control where needed, an authenticated transfer, integrity verification, and a
clear failure path. No such private download path exists in the current
workspace.

On the iPhone 14 Plus, record free storage, OS/build, runtime, model digest,
quantization, context/output limits, and memory observations. Test airplane
mode after installation; cold load; cancellation; backgrounding; repeated
requests; thermal behavior; and accessible status announcements. Measure
battery or energy only with a stated method and controlled conditions. The
existing resource gate must defer optional work when required evidence is
missing or stale. Do not manufacture hardware readings, infer joules from
battery percentage, or claim proven battery life.

## 5. Decision and success gate

Proceed in this order: rights-cleared baseline → export spike → PyTorch/runtime
parity → 8-bit and 4-bit evaluation → signed or otherwise integrity-pinned app
package → physical-device offline tests. Keep the current Replit preview
separate from the on-device build.

The first successful milestone is not “2B on iPhone.” It is one small,
rights-cleared checkpoint that loads locally, produces bounded valid output
with no network access, can be cancelled, stays within predeclared memory and
latency budgets, and survives airplane-mode testing after installation. Only
then should the team increase model size. A larger checkpoint advances only
when measured task quality, quantized quality, memory, latency, thermal
behavior, and energy all meet explicit per-device limits.

No quantized Archon checkpoint, on-device forward pass, iOS installation, or
physical-phone battery measurement is claimed by this paper.

## Works Cited

Apple. “Core AI.” *Apple Developer Documentation*,
https://developer.apple.com/documentation/coreai. Accessed 3 Dec. 2026.

Apple. “Integrating On-Device AI Models in Your App with Core AI.” *Apple
Developer Documentation*,
https://developer.apple.com/documentation/coreai/integrating-on-device-ai-models-in-your-app-with-core-ai.
Accessed 3 Dec. 2026.

Apple. “On Device Llama 3.1 with Core ML.” *Apple Machine Learning Research*,
1 Nov. 2024,
https://machinelearning.apple.com/research/core-ml-on-device-llama.
Accessed 3 Dec. 2026.

Apple. “Optimization Workflow.” *Guide to Core ML Tools*,
https://apple.github.io/coremltools/docs-guides/source/opt-workflow.html.
Accessed 3 Dec. 2026.

Apple. “Quantization.” *Core ML Tools API Reference*,
https://apple.github.io/coremltools/docs/source/coremltools.optimize.coreml.quantization.html.
Accessed 3 Dec. 2026.

Hugging Face. “Running Models on WebGPU.” *Transformers.js Documentation*,
https://huggingface.co/docs/transformers.js/guides/webgpu. Accessed 3 Dec. 2026.

Hugging Face. “Use Custom Models.” *Transformers.js Documentation*, version
3.8.1,
https://huggingface.co/docs/transformers.js/v3.8.1/custom_usage.
Accessed 3 Dec. 2026.

PyTorch. “Model Export and Lowering.” *ExecuTorch Documentation*, version 1.5,
https://docs.pytorch.org/executorch/1.5/using-executorch-export.html.
Accessed 3 Dec. 2026.

PyTorch. “Quantization Overview.” *ExecuTorch Documentation*, version 1.5,
https://docs.pytorch.org/executorch/1.5/quantization-overview.html.
Accessed 3 Dec. 2026.

“Three-Seed Pilot Results and Offline Device Plan.” *Archon Project*,
[`i-chin-ching-corpus-pilot.md`](i-chin-ching-corpus-pilot.md). Workspace
evidence, accessed 3 Dec. 2026.

“First-Device Validation Plan.” *Archon Project*,
[`archon-first-device-validation.md`](archon-first-device-validation.md).
Workspace plan, accessed 3 Dec. 2026.

“Private Seed-11 Offline Milestone.” *Archon Project*,
[`private-offline-milestone.md`](private-offline-milestone.md). Workspace
evidence, accessed 3 Dec. 2026.

“Archon UTF-8 Byte Direction—Agent Handoff.” *Archon Project*,
[`utf8-byte-direction.md`](utf8-byte-direction.md). Workspace design record,
accessed 3 Dec. 2026.
