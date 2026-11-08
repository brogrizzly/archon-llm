# Direct UTF-8 byte CPU pilot

**Status:** experimental pipeline run; not a model release
**Run:** `utf8-byte-cpu-pilot-v2`
**Purpose:** verify independent training from random initialization with the
versioned direct-byte codec. This run did not reuse the ByteBPE checkpoint or
fit a subword vocabulary.

## Run configuration

| Setting | Value |
| --- | --- |
| Codec | `archon-utf8-bytes-v1`; raw UTF-8 IDs 0–255, BOS 256, EOS 257 |
| Model | 2-layer causal Transformer; hidden 64; intermediate 128 |
| Vocabulary / parameters | 258 / 90,560 |
| Context / batch | 64 / 8 |
| Initialization / seed | Random / 7331 |
| Optimizer / steps | AdamW / 2,000 |
| Runtime | Python 3.13.11, PyTorch 2.15.0+cpu |
| Hardware | x86_64 CPU, one PyTorch thread, CUDA unavailable |
| Training-loop time | 20.33 seconds; not a throughput benchmark |
| Loss mask | BOS ID 256 excluded; byte and EOS targets scored |

The run uses the same 63 original project-authored passages as the pipeline
fixture. Its deterministic split has 50 training, 6 validation, and 7 test
passages. The corpus SHA-256 is
`843dec3e3e1b2dbb2a80437c34e4c19afa4ef1f73e5868eb8ec02e70a25632d8`.
Training, validation, and test split hashes are recorded in the run manifest.
This corpus is too small to establish language quality or generalization.

## Measured result

| Evaluation | Target positions | Cross entropy (nats/position) | Perplexity |
| --- | ---: | ---: | ---: |
| Validation at initialization | 501 | 62.4382 | 1.31 × 10²⁷ |
| Validation after 2,000 steps | 501 | 6.0188 | 411.10 |
| Held-out test after 2,000 steps | 647 | 5.0027 | 148.81 |

These values are diagnostics on a tiny fixture, not benchmarks. Short local
generation smoke checks produced valid UTF-8 but incoherent fragments. No
external benchmark, human quality review, safety or instruction-following
evaluation, or iPhone 14 Plus runtime/device evaluation was performed.
Target counts exclude BOS target positions and include byte and EOS targets.
They are not a pure bits-per-byte measurement.

The earlier `utf8-byte-cpu-pilot-v1` run included BOS in its loss and is
superseded. Its files remain as an audit trail; do not use it for evaluation.

## Checkpoint and reproduction

The direct-byte inference checkpoint SHA-256 is:

```text
ea58f764cce87fa11f4d6f2bfe2e2118b61a1b5907170641c4859422ab5b586a
```

The v2 run files, including `manifest.json`, `evaluation.json`, `inference.pt`,
`last.pt`, and the codec description, are preserved in
[`../archon/checkpoints/utf8-byte-cpu-pilot-v2/`](../archon/checkpoints/utf8-byte-cpu-pilot-v2/).
The evaluation record includes the checkpoint hash. Reproduce with:

```sh
python -m archon.train \
  --config archon/configs/extended-cpu-pilot.json \
  --tokenizer-format utf8-bytes \
  --run-dir archon/checkpoints/utf8-byte-cpu-pilot-v2
```

The run directory must be empty for a fresh training run. This artifact is not
the planned Archon 0.1.0-alpha.1 release checkpoint, and public use remains
unapproved.
