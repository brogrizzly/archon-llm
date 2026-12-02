"""Export the selected seed-11 evidence weights as a bounded Safetensors file.

The output is deliberately written outside all served assets and is ignored by
Git and deployment. It contains tensors and string metadata only: no pickle,
Python code, tokenizer vocabulary, or user prompts.
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import struct
import sys
from typing import Any

import torch

from archon.model import ArchonDecoder
from evals.evidence.codec import Utf8ByteCodec
from evals.evidence.train import CONFIG

WORKSPACE = Path(__file__).resolve().parents[1]
RUN_DIR = WORKSPACE / "archon/runs/evidence-v1"
SOURCE = RUN_DIR / "11/selected.pt"
RESULTS = RUN_DIR / "results.json"
OUT_DIR = WORKSPACE / "archon/private-install"
OUT_FILE = OUT_DIR / "archon-seed11.safetensors"
MANIFEST_FILE = OUT_DIR / "archon-seed11.manifest.json"
MAX_BUNDLE_BYTES = 1_048_576
EXPECTED_CODEC = "archon-utf8-bytes-v1"
EXPECTED_PARAMETER_COUNT = 54_096
EXPECTED_SEED = 11
TIED_ALIASES = {"output_projection.weight": "token_embedding.weight"}


def _canonical_json(value: Any) -> bytes:
    return json.dumps(
        value,
        ensure_ascii=True,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")


def _tensor_bytes(tensor: torch.Tensor) -> bytes:
    value = tensor.detach().cpu().contiguous()
    if value.dtype is not torch.float32:
        raise ValueError(f"Unexpected tensor dtype {value.dtype}.")
    storage = value.untyped_storage()
    raw = bytes(storage)
    if len(raw) != value.numel() * value.element_size():
        raise ValueError("Tensor storage length does not match its shape.")
    return raw


def export() -> dict[str, Any]:
    if not SOURCE.is_file() or not RESULTS.is_file():
        raise FileNotFoundError(
            "The selected seed-11 weights or their selection report are missing."
        )
    results = json.loads(RESULTS.read_text(encoding="utf-8"))
    if (
        results.get("preview_seed") != EXPECTED_SEED
        or results.get("codec") != EXPECTED_CODEC
        or results.get("config") != CONFIG.__dict__
    ):
        raise ValueError("The saved model selection or configuration changed.")

    source_digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    if source_digest != results["seeds"]["11"]["selected"]["digest"]:
        raise ValueError("Seed-11 source weights do not match the evaluation digest.")

    state = torch.load(SOURCE, map_location="cpu", weights_only=True)
    if not isinstance(state, dict):
        raise TypeError("Selected checkpoint is not a tensor state dictionary.")
    model = ArchonDecoder(CONFIG)
    model.load_state_dict(state, strict=True)
    if model.parameter_count() != EXPECTED_PARAMETER_COUNT:
        raise ValueError("The selected model parameter count changed.")

    tensors: dict[str, torch.Tensor] = {}
    tensor_header: dict[str, dict[str, Any]] = {}
    payloads: list[bytes] = []
    cursor = 0
    for name in sorted(state):
        value = state[name]
        if not isinstance(name, str) or not isinstance(value, torch.Tensor):
            raise TypeError("Checkpoint contains non-tensor state.")
        if name in TIED_ALIASES:
            target = TIED_ALIASES[name]
            if target not in state or not torch.equal(value, state[target]):
                raise ValueError(f"Tied tensor alias {name} does not match {target}.")
            continue
        raw = _tensor_bytes(value)
        end = cursor + len(raw)
        tensors[name] = value
        tensor_header[name] = {
            "dtype": "F32",
            "shape": list(value.shape),
            "data_offsets": [cursor, end],
        }
        payloads.append(raw)
        cursor = end

    metadata = {
        "archon_format": "archon-private-evidence-safetensors-v1",
        "archon_seed": str(EXPECTED_SEED),
        "archon_codec": EXPECTED_CODEC,
        "archon_parameter_count": str(EXPECTED_PARAMETER_COUNT),
        "archon_source_checkpoint_sha256": source_digest,
        "archon_context_length": str(CONFIG.context_length),
        "archon_generation_cap_bytes": "8",
        "archon_tied_aliases": _canonical_json(TIED_ALIASES).decode("ascii"),
    }
    header = {"__metadata__": metadata, **tensor_header}
    encoded_header = _canonical_json(header)
    encoded_header += b" " * ((-len(encoded_header)) % 8)
    bundle = struct.pack("<Q", len(encoded_header)) + encoded_header + b"".join(payloads)
    if len(bundle) > MAX_BUNDLE_BYTES:
        raise ValueError("Safetensors bundle exceeds the one-MiB hard bound.")

    manifest = {
        "bundle_file": OUT_FILE.name,
        "bundle_bytes": len(bundle),
        "bundle_sha256": hashlib.sha256(bundle).hexdigest(),
        "bundle_format": metadata["archon_format"],
        "source_checkpoint_sha256": source_digest,
        "codec": EXPECTED_CODEC,
        "seed": EXPECTED_SEED,
        "parameter_count": model.parameter_count(),
        "architecture": {
            "layers": CONFIG.layers,
            "hidden_size": CONFIG.hidden_size,
            "intermediate_size": CONFIG.intermediate_size,
            "attention_heads": CONFIG.attention_heads,
            "key_value_heads": CONFIG.key_value_heads,
            "head_dimension": CONFIG.head_dimension,
            "vocabulary_size": CONFIG.vocabulary_size,
            "context_length": CONFIG.context_length,
            "rope_base": CONFIG.rope_base,
            "rms_norm_eps": CONFIG.rms_norm_eps,
        },
        "context_length": CONFIG.context_length,
        "generation_cap_bytes": 8,
        "tensors": {
            name: {"dtype": "F32", "shape": list(tensor.shape)}
            for name, tensor in tensors.items()
        },
        "tied_aliases": TIED_ALIASES,
        "tensor_data_bytes": cursor,
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    temporary = OUT_FILE.with_suffix(".safetensors.tmp")
    temporary.write_bytes(bundle)
    os.chmod(temporary, 0o600)
    temporary.replace(OUT_FILE)
    MANIFEST_FILE.write_bytes(_canonical_json(manifest) + b"\n")
    os.chmod(MANIFEST_FILE, 0o600)
    return manifest


if __name__ == "__main__":
    try:
        print(json.dumps(export(), indent=2, sort_keys=True))
    except Exception as error:
        print(f"Bundle export failed: {type(error).__name__}: {error}", file=sys.stderr)
        raise SystemExit(1) from error
