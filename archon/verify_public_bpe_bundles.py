"""Verify the exported public BPE bundles and compare their bounded outputs."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import sys
from typing import Any

import torch

from archon.config import ModelConfig
from archon.export_public_bpe_bundles import (
    DEFAULT_OUTPUT_DIR,
    EXPECTED_PARAMETER_COUNT,
    EXPORTS,
    MAX_BUNDLE_BYTES,
    SOURCE_CHECKPOINT_SHA256,
    SOURCE_DIR,
    SOURCE_TOKENIZER_SHA256,
    TIED_ALIASES,
)
from archon.inference import generate_text
from archon.model import ArchonDecoder

CASES = (
    (3.0, 4.0),
    (0.0, 0.0),
    (5.0, 0.0),
    (0.0, 12.0),
    (5.0, 12.0),
    (-3.0, 4.0),
    (3.0, -4.0),
    (-3.0, -4.0),
    (1.0, 1.0),
    (2.0, 2.0),
    (8.0, 15.0),
    (12.0, 5.0),
    (-5.0, 12.0),
    (0.5, 0.5),
    (0.0, -3.0),
    (-4.0, 0.0),
    (6.0, 8.0),
    (7.0, 24.0),
    (1.25, 2.5),
    (0.000001, 0.0),
)


def _format_coordinate(value: float) -> str:
    text = f"{value:.6f}".rstrip("0").rstrip(".")
    return text or "0"


def build_prompt(horizontal: float, vertical: float) -> str:
    return (
        f"G4LO x={_format_coordinate(horizontal)},"
        f"y={_format_coordinate(vertical)},t=0,d=0,a=0,e=0. denominator:"
    )


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _read_safetensors(path: Path) -> tuple[dict[str, Any], memoryview]:
    data = path.read_bytes()
    if len(data) < 8:
        raise ValueError(f"{path.name}: safetensors header prefix is truncated.")
    header_length = struct.unpack("<Q", data[:8])[0]
    if header_length <= 0 or header_length > min(len(data) - 8, 65_536):
        raise ValueError(f"{path.name}: safetensors header length is invalid.")
    start = 8
    end = start + header_length
    header = json.loads(data[start:end].decode("utf-8").rstrip(" "))
    if not isinstance(header, dict):
        raise ValueError(f"{path.name}: safetensors header is not an object.")
    return header, memoryview(data)[end:]


def _decode_tensor(payload: memoryview, entry: dict[str, Any]) -> torch.Tensor:
    dtype_name = entry.get("dtype")
    dtype = {"F32": torch.float32, "I8": torch.int8}.get(dtype_name)
    shape = entry.get("shape")
    offsets = entry.get("data_offsets")
    if (
        dtype is None
        or not isinstance(shape, list)
        or not shape
        or any(not isinstance(size, int) or size <= 0 for size in shape)
        or not isinstance(offsets, list)
        or len(offsets) != 2
        or any(not isinstance(offset, int) or offset < 0 for offset in offsets)
    ):
        raise ValueError("Tensor entry has invalid dtype, shape, or offsets.")
    start, end = offsets
    item_size = 4 if dtype is torch.float32 else 1
    expected_length = math.prod(shape) * item_size
    if end - start != expected_length or end > len(payload):
        raise ValueError("Tensor entry has an invalid byte range.")
    value = torch.frombuffer(bytearray(payload[start:end]), dtype=dtype)
    return value.reshape(shape).clone()


def _verify_bundle(
    path: Path,
    file_record: dict[str, Any],
    variant: str,
    source_state: dict[str, torch.Tensor],
    manifest: dict[str, Any],
) -> dict[str, torch.Tensor]:
    data = path.read_bytes()
    if len(data) != file_record.get("bytes") or len(data) > MAX_BUNDLE_BYTES:
        raise ValueError(f"{path.name}: file length does not match or exceeds the cap.")
    if hashlib.sha256(data).hexdigest() != file_record.get("sha256"):
        raise ValueError(f"{path.name}: SHA-256 does not match the manifest.")
    header, payload = _read_safetensors(path)
    metadata = header.get("__metadata__")
    expected_quantization = EXPORTS[variant]["quantization"]
    expected_metadata = {
        "archon_format": "archon-public-bpe-safetensors-v1",
        "archon_source_checkpoint_sha256": SOURCE_CHECKPOINT_SHA256,
        "archon_tokenizer_sha256": SOURCE_TOKENIZER_SHA256,
        "archon_parameter_count": str(EXPECTED_PARAMETER_COUNT),
        "archon_quantization": expected_quantization,
        "archon_license": "CC0-1.0",
        "archon_tied_aliases": json.dumps(TIED_ALIASES, sort_keys=True, separators=(",", ":")),
        "archon_tokenizer_json": (SOURCE_DIR / "tokenizer.json").read_text(encoding="utf-8"),
        "archon_model_config": json.dumps(
            manifest["architecture"], sort_keys=True, separators=(",", ":")
        ),
    }
    if not isinstance(metadata, dict) or any(
        metadata.get(key) != value for key, value in expected_metadata.items()
    ):
        raise ValueError(f"{path.name}: metadata does not match the pinned public pilot.")

    entries = {key: value for key, value in header.items() if key != "__metadata__"}
    intervals: list[tuple[int, int]] = []
    decoded: dict[str, torch.Tensor] = {}
    for name, entry in entries.items():
        if not isinstance(entry, dict):
            raise ValueError(f"{path.name}: invalid entry for {name}.")
        tensor = _decode_tensor(payload, entry)
        start, end = entry["data_offsets"]
        intervals.append((start, end))
        if tensor.dtype is torch.float32 and not torch.isfinite(tensor).all().item():
            raise ValueError(f"{path.name}: non-finite F32 data in {name}.")
        decoded[name] = tensor

    cursor = 0
    for start, end in sorted(intervals):
        if start != cursor:
            raise ValueError(f"{path.name}: tensor payload contains a gap or overlap.")
        cursor = end
    if cursor != len(payload):
        raise ValueError(f"{path.name}: unclaimed tensor payload bytes.")

    restored: dict[str, torch.Tensor] = {}
    if variant == "reference":
        expected_names = set(source_state) - set(TIED_ALIASES)
        if set(decoded) != expected_names:
            raise ValueError("F32 tensor names do not match the original checkpoint.")
        for name in sorted(expected_names):
            value = decoded[name]
            if value.dtype is not torch.float32 or tuple(value.shape) != tuple(source_state[name].shape):
                raise ValueError(f"F32 tensor shape or dtype mismatch for {name}.")
            if not torch.equal(value, source_state[name]):
                raise ValueError(f"F32 tensor failed exact round-trip for {name}.")
            restored[name] = value
    else:
        expected_names: set[str] = set()
        for name, original in source_state.items():
            if name in TIED_ALIASES:
                continue
            if original.ndim == 2:
                expected_names.update((name, f"{name}.scale"))
            else:
                expected_names.add(name)
        if set(decoded) != expected_names:
            raise ValueError("INT8 tensor names do not match the row-wise format.")
        for name, original in sorted(source_state.items()):
            if name in TIED_ALIASES:
                continue
            if original.ndim == 2:
                quantized = decoded[name]
                scales = decoded[f"{name}.scale"]
                if (
                    quantized.dtype is not torch.int8
                    or tuple(quantized.shape) != tuple(original.shape)
                    or scales.dtype is not torch.float32
                    or tuple(scales.shape) != (original.shape[0],)
                    or not (scales > 0).all().item()
                ):
                    raise ValueError(f"INT8 matrix or scale shape mismatch for {name}.")
                restored[name] = quantized.to(torch.float32) * scales[:, None]
                error = (restored[name] - original).abs()
                if (error > scales[:, None] / 2 + 1e-6).any().item():
                    raise ValueError(f"INT8 rounding error exceeds half-scale for {name}.")
            else:
                value = decoded[name]
                if value.dtype is not torch.float32 or tuple(value.shape) != tuple(original.shape):
                    raise ValueError(f"Unquantized tensor shape or dtype mismatch for {name}.")
                if not torch.equal(value, original):
                    raise ValueError(f"Unquantized tensor changed in {name}.")
                restored[name] = value
    for alias, target in TIED_ALIASES.items():
        restored[alias] = restored[target]
    return restored


def verify_and_compare(bundle_dir: Path = DEFAULT_OUTPUT_DIR) -> dict[str, Any]:
    manifest_path = bundle_dir / "archon-bpe-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if (
        manifest.get("format") != "archon-public-bpe-downloads-v1"
        or manifest.get("license") != "CC0-1.0"
        or manifest.get("parameter_count") != EXPECTED_PARAMETER_COUNT
        or manifest.get("source_checkpoint_sha256") != SOURCE_CHECKPOINT_SHA256
        or manifest.get("tokenizer_sha256") != SOURCE_TOKENIZER_SHA256
    ):
        raise ValueError("Public BPE manifest does not match the pinned checkpoint.")

    source = torch.load(
        SOURCE_DIR / "inference.pt",
        map_location="cpu",
        weights_only=True,
    )
    source_state = source["model_state"]
    if _sha256(SOURCE_DIR / "inference.pt") != SOURCE_CHECKPOINT_SHA256:
        raise ValueError("The public checkpoint file digest changed.")
    if _sha256(SOURCE_DIR / "tokenizer.json") != SOURCE_TOKENIZER_SHA256:
        raise ValueError("The public tokenizer file digest changed.")

    models: dict[str, ArchonDecoder] = {}
    bundle_info: dict[str, Any] = {}
    for variant in ("reference", "quantized"):
        record = manifest["files"][variant]
        path = bundle_dir / record["file"]
        restored = _verify_bundle(path, record, variant, source_state, manifest)
        config = ModelConfig(**manifest["architecture"])
        model = ArchonDecoder(config)
        model.load_state_dict(restored, strict=True)
        model.eval()
        models[variant] = model
        bundle_info[variant] = {
            "file": path.name,
            "bytes": path.stat().st_size,
            "sha256": _sha256(path),
            "quantization": record["quantization"],
        }

    tokenizer = SOURCE_DIR / "tokenizer.json"
    from archon.tokenizer import load_text_codec

    codec = load_text_codec(tokenizer)
    output_cases: list[dict[str, Any]] = []
    changed = 0
    for case_id, (horizontal, vertical) in enumerate(CASES, start=1):
        prompt = build_prompt(horizontal, vertical)
        expected_denominator = math.sqrt(horizontal**2 + vertical**2)
        float_output, float_finish = generate_text(models["reference"], codec, prompt, 16)
        quantized_output, quantized_finish = generate_text(models["quantized"], codec, prompt, 16)
        changed_case = (
            float_output != quantized_output or float_finish != quantized_finish
        )
        changed += int(changed_case)
        output_cases.append(
            {
                "id": f"g4lo-{case_id:02d}",
                "horizontal": horizontal,
                "vertical": vertical,
                "prompt": prompt,
                "fixture_denominator": expected_denominator,
                "float32_raw": float_output,
                "float32_finish": float_finish,
                "int8_raw": quantized_output,
                "int8_finish": quantized_finish,
                "completion_changed": changed_case,
            }
        )
    return {
        "status": "verified",
        "checkpoint": "public CC0 BPE smoke-test pilot",
        "source_checkpoint_sha256": SOURCE_CHECKPOINT_SHA256,
        "tokenizer_sha256": SOURCE_TOKENIZER_SHA256,
        "torch_version": torch.__version__,
        "parameter_count": EXPECTED_PARAMETER_COUNT,
        "case_count": len(output_cases),
        "changed_completion_count": changed,
        "unchanged_completion_count": len(output_cases) - changed,
        "bundles": bundle_info,
        "comparison_cases": output_cases,
        "scope": (
            "Host CPU verification of the exported downloadable data files; "
            "not physical iPhone execution, battery, thermal, or energy evidence."
        ),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--json-out", type=Path)
    args = parser.parse_args()
    report = verify_and_compare(args.bundle_dir)
    rendered = json.dumps(report, indent=2, sort_keys=True)
    if args.json_out:
        args.json_out.parent.mkdir(parents=True, exist_ok=True)
        args.json_out.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
