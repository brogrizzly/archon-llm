# Archon INT4 Research Directions — 8 December 2026

**Status:** Dated research checkpoint and educational explainer. No new model
weights, INT4 runtime, backend, large-model download, or physical-device result
was produced by this checkpoint.

## Research questions

> Can a bunch of little AIs working together do the job of one big AI without
> burning as much electricity?

Secondary question:

> How little memory, computation and electricity does one Archon need to make a
> useful contribution?

These are research questions, not claims that small or distributed models save
energy. Compare useful task quality and total system cost; count network,
coordination, retries, deterministic validation, and infrastructure where
measurable.

## Two separate comparison tracks

### Track 1 — existing models as controls

Pin versions, model and tokenizer hashes, execution providers, hardware, and
license terms before using any control. The following are candidate stacks, not
verified compatible combinations or selected dependencies:

| Candidate control | Planned investigation |
| --- | --- |
| Transformers.js with ONNX Runtime Web | Q4 ONNX model candidates; verify WebGPU and other execution paths separately for the exact model and package versions. |
| WebLLM / MLC | Candidate `q4f16_1` packages; verify model support, runtime requirements, artifact provenance, and licenses. |
| llama.cpp family | llama.cpp, llama-cpp-python, or Ollama with GGUF Q4_K_M or IQ4_XS candidates. Inspect the exact artifact quantization profile; the label alone does not prove the precision used by each layer. |
| Python Transformers with bitsandbytes | Candidate NF4 control, including a separately documented double-quantization and FP16-compute configuration. |
| vLLM | Candidate AWQ/GPTQ desktop or server controls after verifying model, runtime, hardware, and license compatibility. |

Do not compare package names as though they imply the same quantizer, arithmetic,
memory use, or quality. The examples below were supplied as research leads and
remain unverified:

- Qwen2.5-0.5B-Instruct, ONNX Q4, WebGPU, Transformers.js.
- Qwen2.5-3B-Instruct, bitsandbytes NF4, double quantization, FP16 compute.
- JavaScript nibble packing using a low-nibble mask and a high-nibble shift.

No dependency, model, or artifact license has been cleared here. Verify exact
compatibility, versions, provenance, and licenses before use.

### Track 2 — independent Archon model experiments

Preserve the existing pilots and their distinct task boundaries:

- **54,096-parameter direct UTF-8 count pilot:** held-out paired exact-match
  scores were 5/10, 2/10, and 3/10 for seeds 11, 22, and 33, against a 9/10
  target. None passed. **The cause is unknown.** Keep the failure and its
  proposed ablations visible.
- **94,528-parameter BPE pilot:** retain its existing checkpoint and F32/INT8
  host evidence as historical controls. The prior 71.8% result concerns artifact
  file size; the existing browser path dequantizes weights for floating-point
  compute. It is not an INT4 result or native INT8 compute result.

For each pilot separately, compare the *same trained checkpoint* in FP32, FP16,
INT8, and INT4. Pre-register group sizes 32, 64, and 128; scale and zero-point
choices; mixed-precision rules; and W4A16, meaning 4-bit stored weights with
16-bit activations. Record actual arithmetic: a W4A16 label or packed artifact
does not establish native INT4 compute. Do not treat the two pilots as
interchangeable quality baselines; they have different representations and tasks.

Pin the checkpoint hash, tokenizer, task splits, prompts, decoding configuration,
context/output limits, and measurement procedure. Preserve failed runs and
compare energy per correctly completed task only when comparable task quality
and measured joules are available.

## Candidate runtime sequence

These are implementation ideas for later review, not work completed by this
checkpoint:

1. Pin and verify the checkpoint, tokenizer, runtime, model license, and artifact
   license before loading a model.
2. Use a model-specific, verified chat template for existing tokenized controls;
   do not apply that assumption to the direct UTF-8 pilot.
3. Measure prompt prefill separately from streaming autoregressive decoding.
   Record the actual KV-cache representation and memory; KV cache is not
   automatically INT4 because weights use an INT4 format.
4. Bound context, output tokens, memory, and work. Keep deterministic math and
   schema validation independent of model generation.
5. Support explicit cancellation and safe backgrounding. Test interruption and
   thermal safeguards on the target device before making device claims.

WebGPU and WASM remain optional, separate backend experiments. WASM is not a
universal fallback and is not required for WebGPU. No speedup, mobile model-size
limit, lower-energy outcome, or iPhone GPU support is established.

## Nibble packing and affine dequantization

This is a representation illustration, not a model quantizer. For two
unsigned values in the range 0–15, declare the order explicitly:

```text
packed byte = (high << 4) | low
high = 10 = 0xA
low  =  5 = 0x5
packed byte = 0xA5 = 10100101₂
```

The interactive two-nibble example on the Evidence page changes both values and
shows the resulting hexadecimal byte and binary bits. It does not encode signed
values, choose model scales, alter any weights, or execute INT4 arithmetic.
Actual signedness, ordering, packing, and padding depend on the selected format.

One common affine dequantization expression is:

```text
dequantized_value = (q − zero_point) × scale
```

The actual format's scale granularity, zero-point rules, rounding, clipping,
padding, and kernel arithmetic must be read from the exact implementation and
artifact metadata. Do not infer those details from “INT4”, “NF4”, “Q4_K_M”, or
another short format label.

## Theoretical raw weight-size table

The Evidence-page table is calculated as:

```text
raw_bytes = ceil(parameter_count × bits_per_parameter / 8)
```

It compares FP32 (32 bits), FP16 (16), INT8 (8), and packed INT4 (4) for the two
existing pilot parameter counts, plus 500 million, 1 billion, and hypothetical
2 billion parameters. The values are theoretical raw weight bytes only; they
exclude tensor/file metadata, scales, zero points, group tables, padding,
activations, runtime overhead, and KV cache. They are not measured model files or
memory budgets. The 2B row does not mean a trained 2B Archon model exists.

## Fair measurements and governance

Record, where available:

- task correctness and useful output quality on identical frozen workloads;
- model and artifact hashes, raw and final storage sizes, scale/zero-point
  overhead, and peak memory;
- prompt prefill, time to first token, throughput, and exact backend/arithmetic;
- cancellation, backgrounding, recovery, and thermal behavior;
- actual energy in joules only when instrumentation measures it; keep elapsed
  time, operation counts, battery percentage, and external temperature separate.

Report joules per correctly completed task only when the joules are actually
measured and quality is comparable. Include retries, network and coordination,
validation, and infrastructure costs where measurable; otherwise mark them
unknown.

G4LO remains a deterministic validation and human-authorization boundary; it
does not make model outputs universally true. Any future distributed,
energy-aware routing should use measured efficiency and quality, available
resource budgets, and human authority—not speed alone. That routing is a research
direction, not an implemented capability.

Physical iPhone/Safari testing, VoiceOver, battery/energy measurements, external
temperature observations, and thermal behavior remain outstanding. No physical
result is claimed by this checkpoint.

## Roadmap connection

The existing [Archon WebGPU/WASM checkpoint](../archon-webgpu-wasm-research-direction-2026-12-08.md)
remains in force. This INT4 note extends its quantized-storage research without
replacing the JavaScript CPU FP32 reference or INT8 dequantized-F32 control, and
without changing the earlier UTF-8 failure record.
