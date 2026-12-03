# Owner-authorized Archon pilot evidence release

**Release date:** 3 December 2026  
**Data and derived weights:** CC0 1.0 Universal; see the
[official legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode).  
**Project source code:** remains under the repository's MIT license.

The owner confirmed that public redistribution rights are cleared for the
included source materials and derived weights, and authorized their release
under CC0 1.0 on the date above. This records the owner's statement; it is not
an independent legal review.

The downloadable archive is
[`owner-authorized-pilot-2026-12-03.zip`](https://github.com/brogrizzly/archon-llm/releases/download/owner-authorized-pilot-2026-12-03/owner-authorized-pilot-2026-12-03.zip).
Its `SHA256SUMS.txt` lists the digest of every contained file except the
checksum list itself; the archive SHA-256 is recorded in the GitHub Release
notes.

The archive contains:

- the supplied 49-record input package, split JSONL files, and manifest;
- the 2,000-step extended BPE pilot and the original single-run and three-seed
  BPE training outputs, including
  step-zero/final checkpoints, tokenizers, logs, per-entry evaluations, and
  run manifests;
- the separate project-authored synthetic evidence pilot outputs;
- the separate seed-11 direct-UTF-8 Safetensors bundle and manifest.

These are small research and pipeline artifacts, not a general-purpose model,
production checkpoint, or iOS runtime. The website and deployment do not serve
these files.

The archive contains PyTorch `.pt` checkpoint files. Treat them as data from an
external repository: do not load them with unrestricted pickle-based
deserialization. The seed-11 bundle is Safetensors, but it is not an inference
runtime.

## Reproduction pointers

- [BPE pilot report](https://github.com/brogrizzly/archon-llm/blob/workspace-sync-2026-12-03/docs/i-chin-ching-corpus-pilot.md)
  describes the experiment and its measured limits.
- [Synthetic direct-UTF-8 report](https://github.com/brogrizzly/archon-llm/blob/workspace-sync-2026-12-03/docs/evidence-pilot-evaluation.md)
  describes the separate evidence experiment.
- [Seed-11 export report](https://github.com/brogrizzly/archon-llm/blob/workspace-sync-2026-12-03/docs/private-offline-milestone.md)
  records integrity verification and what remains unimplemented.
- [Offline-device paper](https://github.com/brogrizzly/archon-llm/blob/workspace-sync-2026-12-03/docs/three-seed-pilot-and-offline-device-paper.md)
  lays out the measured roadmap.

Copies of these reports are also in the archive's `documentation/` directory.
