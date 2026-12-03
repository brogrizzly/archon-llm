"""Manually export the public BPE pilot as data-only F32 and row-wise INT8.

Generated bundles are placed in the Archon site's local download directory.
They are intentionally not added to Git or the app's offline precache.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import struct
from typing import Any

import torch

from archon.config import ModelConfig
from archon.model import ArchonDecoder

WORKSPACE = Path(__file__).resolve().parents[1]
SOURCE_DIR = WORKSPACE / "archon/checkpoints/pilot-smoke-test"
DEFAULT_OUTPUT_DIR = (
    WORKSPACE / "artifacts/archon-site/public/models"
)
SOURCE_CHECKPOINT_SHA256 = (
    "34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593"
)
SOURCE_TOKENIZER_SHA256 = (
    "46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137"
)
EXPECTED_PARAMETER_COUNT = 94_528
MAX_BUNDLE_BYTES = 1_048_576
TIED_ALIASES = {"output_projection.weight": "token_embedding.weight"}
EXPORTS = {
    "reference": {
        "file": "archon-bpe-reference-f32.safetensors",
        "quantization": "float32-reference",
        "label": "Original F32 reference",
    },
    "quantized": {
        "file": "archon-bpe-experimental-int8-rowwise.safetensors",
        "quantization": "symmetric-rowwise-int8-weight-only-v1",
        "label": "Experimental 8-bit row-wise weights",
    },
}


def _canonical_json(value: Any) -> bytes:
    return json.dumps(
        value,
        ensure_ascii=True,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")


def _tensor_bytes(tensor: torch.Tensor, dtype: str) -> bytes:
    value = tensor.detach().cpu().contiguous()
    expected_dtype = {"F32": torch.float32, "I8": torch.int8}[dtype]
    if value.dtype is not expected_dtype:
        raise ValueError(f"Unexpected {dtype} tensor dtype {value.dtype}.")
    raw = bytes(value.untyped_storage())
    if len(raw) != value.numel() * value.element_size():
        raise ValueError("Tensor storage length does not match its shape.")
    return raw


def _rowwise_int8(tensor: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
    if tensor.ndim != 2:
        raise ValueError("Only two-dimensional weight matrices can be quantized.")
    value = tensor.detach().cpu().to(torch.float32).contiguous()
    row_max = value.abs().amax(dim=1)
    scales = torch.where(row_max > 0, row_max / 127.0, torch.ones_like(row_max))
    quantized = torch.round(value / scales[:, None]).clamp(-127, 127).to(torch.int8)
    return quantized.contiguous(), scales.contiguous()


def _pack_safetensors(
    tensors: dict[str, tuple[torch.Tensor, str]],
    metadata: dict[str, str],
) -> bytes:
    header: dict[str, Any] = {"__metadata__": metadata}
    payloads: list[bytes] = []
    cursor = 0
    for name in sorted(tensors):
        tensor, dtype = tensors[name]
        raw = _tensor_bytes(tensor, dtype)
        end = cursor + len(raw)
        header[name] = {
            "dtype": dtype,
            "shape": list(tensor.shape),
            "data_offsets": [cursor, end],
        }
        payloads.append(raw)
        cursor = end
    encoded_header = _canonical_json(header)
    encoded_header += b" " * ((-len(encoded_header)) % 8)
    return struct.pack("<Q", len(encoded_header)) + encoded_header + b"".join(payloads)


def export_bundles(
    output_dir: Path = DEFAULT_OUTPUT_DIR,
    source_dir: Path = SOURCE_DIR,
) -> dict[str, Any]:
    checkpoint_path = source_dir / "inference.pt"
    tokenizer_path = source_dir / "tokenizer.json"
    manifest_path = source_dir / "manifest.json"
    if not all(path.is_file() for path in (checkpoint_path, tokenizer_path, manifest_path)):
        raise FileNotFoundError("The public checkpoint, tokenizer, or manifest is missing.")

    checkpoint_bytes = checkpoint_path.read_bytes()
    tokenizer_bytes = tokenizer_path.read_bytes()
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    source_digest = hashlib.sha256(checkpoint_bytes).hexdigest()
    tokenizer_digest = hashlib.sha256(tokenizer_bytes).hexdigest()
    if source_digest != SOURCE_CHECKPOINT_SHA256:
        raise ValueError("The public source checkpoint digest changed.")
    if tokenizer_digest != SOURCE_TOKENIZER_SHA256:
        raise ValueError("The public BPE tokenizer digest changed.")
    if (
        manifest.get("seed") != 7331
        or manifest.get("parameter_count") != EXPECTED_PARAMETER_COUNT
        or manifest.get("tokenizer", {}).get("format") != "archon-byte-bpe-v1"
    ):
        raise ValueError("The public checkpoint identity does not match the approved pilot.")

    checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
    if not isinstance(checkpoint, dict) or checkpoint.get("format") != "archon-pilot-inference-v1":
        raise ValueError("Unsupported public checkpoint format.")
    config_data = checkpoint.get("model_config")
    if not isinstance(config_data, dict):
        raise ValueError("Checkpoint architecture metadata is missing.")
    config = ModelConfig(**config_data)
    config.validate()
    model = ArchonDecoder(config)
    model.load_state_dict(checkpoint["model_state"], strict=True)
    model.eval()
    if model.parameter_count() != EXPECTED_PARAMETER_COUNT:
        raise ValueError("The model parameter count changed.")
    state = checkpoint["model_state"]
    for alias, target in TIED_ALIASES.items():
        if alias not in state or target not in state or not torch.equal(state[alias], state[target]):
            raise ValueError(f"Tied weights do not match for {alias}.")

    base_metadata = {
        "archon_format": "archon-public-bpe-safetensors-v1",
        "archon_source_checkpoint_sha256": source_digest,
        "archon_tokenizer_sha256": tokenizer_digest,
        "archon_tokenizer_json": tokenizer_bytes.decode("utf-8"),
        "archon_model_config": _canonical_json(config_data).decode("ascii"),
        "archon_parameter_count": str(EXPECTED_PARAMETER_COUNT),
        "archon_seed": str(manifest["seed"]),
        "archon_license": "CC0-1.0",
        "archon_tied_aliases": _canonical_json(TIED_ALIASES).decode("ascii"),
    }

    tensors_by_variant: dict[str, dict[str, tuple[torch.Tensor, str]]] = {
        "reference": {},
        "quantized": {},
    }
    source_state = {name: value.detach().cpu().contiguous() for name, value in state.items()}
    for name in sorted(source_state):
        tensor = source_state[name]
        if name in TIED_ALIASES:
            continue
        if tensor.dtype is not torch.float32 or not torch.isfinite(tensor).all().item():
            raise ValueError(f"Source tensor {name} must contain finite F32 values.")
        tensors_by_variant["reference"][name] = (tensor, "F32")
        if tensor.ndim == 2:
            quantized, scales = _rowwise_int8(tensor)
            tensors_by_variant["quantized"][name] = (quantized, "I8")
            tensors_by_variant["quantized"][f"{name}.scale"] = (scales, "F32")
        else:
            tensors_by_variant["quantized"][name] = (tensor, "F32")

    output_dir.mkdir(parents=True, exist_ok=True)
    bundle_manifest: dict[str, Any] = {
        "format": "archon-public-bpe-downloads-v1",
        "license": "CC0-1.0",
        "parameter_count": EXPECTED_PARAMETER_COUNT,
        "seed": manifest["seed"],
        "source_checkpoint_sha256": source_digest,
        "tokenizer_sha256": tokenizer_digest,
        "architecture": config_data,
        "files": {},
    }
    for variant, details in EXPORTS.items():
        metadata = {
            **base_metadata,
            "archon_quantization": details["quantization"],
        }
        bundle = _pack_safetensors(tensors_by_variant[variant], metadata)
        if len(bundle) > MAX_BUNDLE_BYTES:
            raise ValueError(f"{details['label']} exceeds the one-MiB safety bound.")
        digest = hashlib.sha256(bundle).hexdigest()
        path = output_dir / details["file"]
        path.write_bytes(bundle)
        bundle_manifest["files"][variant] = {
            **details,
            "bytes": len(bundle),
            "sha256": digest,
        }
    manifest_output = output_dir / "archon-bpe-manifest.json"
    manifest_output.write_text(
        json.dumps(bundle_manifest, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    return bundle_manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--source-dir", type=Path, default=SOURCE_DIR)
    args = parser.parse_args()
    result = export_bundles(args.output_dir, args.source_dir)
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
