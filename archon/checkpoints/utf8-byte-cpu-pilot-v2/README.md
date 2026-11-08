# Direct UTF-8 byte CPU pilot v2

This is an experimental 2,000-step CPU run trained from random initialization
on the project's 63-passage fixture. It supersedes v1, which incorrectly scored
BOS framing symbols in its training loss. This run excludes BOS ID 256 from the
loss and scores byte and EOS targets.

- Codec: `archon-utf8-bytes-v1` (fixed alphabet of 258 IDs)
- Model: 90,560 parameters; context length 64
- Runtime recorded in `manifest.json`: Python 3.13.11, PyTorch 2.15.0+cpu
- Evaluation: `evaluation.json`
- Inference-checkpoint SHA-256:
  `ea58f764cce87fa11f4d6f2bfe2e2118b61a1b5907170641c4859422ab5b586a`
- Public-use approval: **not approved**

This is not the Archon 0.1.0-alpha.1 release checkpoint, a general-purpose
model, a safety evaluation, or an iPhone 14 Plus device validation.

Reproduce into an empty run directory:

```sh
python -m archon.train \
  --config archon/configs/extended-cpu-pilot.json \
  --tokenizer-format utf8-bytes \
  --run-dir archon/checkpoints/utf8-byte-cpu-pilot-v2
```
