"""Verify the private seed-11 Safetensors bundle against its source checkpoint."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import struct
import sys
from typing import Any

import torch

from archon.export_private_bundle import (
    EXPECTED_CODEC,
    EXPECTED_PARAMETER_COUNT,
    EXPECTED_SEED,
    MANIFEST_FILE,
    MAX_BUNDLE_BYTES,
    OUT_FILE,
    RESULTS,
    RUN_DIR,
    SOURCE,
    TIED_ALIASES,
)


def _fail(message: str) -> None:
    raise ValueError(message)


def verify_bundle(bundle_path: Path = OUT_FILE) -> dict[str, Any]:
    if not MANIFEST_FILE.is_file() or not SOURCE.is_file() or not RESULTS.is_file():
        raise FileNotFoundError("Private bundle verification inputs are incomplete.")
    manifest = json.loads(MANIFEST_FILE.read_text(encoding="utf-8"))
    bundle = bundle_path.read_bytes()

    if len(bundle) != manifest.get("bundle_bytes"):
        _fail("Bundle byte length does not match its manifest.")
    if len(bundle) > MAX_BUNDLE_BYTES:
        _fail("Bundle exceeds the one-MiB cap.")
    bundle_digest = hashlib.sha256(bundle).hexdigest()
    if bundle_digest != manifest.get("bundle_sha256"):
        _fail("Bundle SHA-256 does not match its manifest.")
    source_digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    if source_digest != manifest.get("source_checkpoint_sha256"):
        _fail("Source checkpoint SHA-256 does not match the bundle manifest.")

    report = json.loads(RESULTS.read_text(encoding="utf-8"))
    if (
        report.get("preview_seed") != EXPECTED_SEED
        or report.get("codec") != EXPECTED_CODEC
        or report.get("seeds", {}).get(str(EXPECTED_SEED), {})
        .get("selected", {})
        .get("digest")
        != source_digest
    ):
        _fail("The source checkpoint is not the measured seed-11 selection.")
    if (
        manifest.get("seed") != EXPECTED_SEED
        or manifest.get("codec") != EXPECTED_CODEC
        or manifest.get("parameter_count") != EXPECTED_PARAMETER_COUNT
        or manifest.get("bundle_format") != "archon-private-evidence-safetensors-v1"
        or manifest.get("tied_aliases") != TIED_ALIASES
    ):
        _fail("Bundle model identity, codec, or tied-weight metadata is invalid.")

    if len(bundle) < 8:
        _fail("Safetensors header prefix is truncated.")
    header_length = struct.unpack("<Q", bundle[:8])[0]
    if header_length <= 0 or header_length > min(len(bundle) - 8, 65_536):
        _fail("Safetensors header length is invalid.")
    header_start = 8
    data_start = header_start + header_length
    try:
        header = json.loads(bundle[header_start:data_start].decode("utf-8").rstrip(" "))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError("Safetensors header is invalid JSON.") from error
    if not isinstance(header, dict):
        _fail("Safetensors header must be an object.")

    metadata = header.get("__metadata__")
    if not isinstance(metadata, dict):
        _fail("Safetensors metadata is missing.")
    if (
        metadata.get("archon_format") != "archon-private-evidence-safetensors-v1"
        or metadata.get("archon_seed") != str(EXPECTED_SEED)
        or metadata.get("archon_codec") != EXPECTED_CODEC
        or metadata.get("archon_parameter_count") != str(EXPECTED_PARAMETER_COUNT)
        or metadata.get("archon_source_checkpoint_sha256") != source_digest
        or metadata.get("archon_tied_aliases")
        != json.dumps(TIED_ALIASES, sort_keys=True, separators=(",", ":"))
    ):
        _fail("Safetensors model metadata does not match the selected model.")

    state = torch.load(SOURCE, map_location="cpu", weights_only=True)
    tensor_entries = {key: value for key, value in header.items() if key != "__metadata__"}
    expected_stored_keys = set(state) - set(TIED_ALIASES)
    if set(tensor_entries) != expected_stored_keys:
        _fail("Safetensors tensor names do not match the source state dictionary.")
    if manifest.get("tensors") != {
        key: {"dtype": "F32", "shape": list(state[key].shape)}
        for key in sorted(expected_stored_keys)
    }:
        _fail("Tensor dimensions do not match the manifest.")

    intervals: list[tuple[int, int, str]] = []
    verified_names: set[str] = set()
    for name, entry in tensor_entries.items():
        if not isinstance(entry, dict) or entry.get("dtype") != "F32":
            _fail(f"Tensor {name} must be declared F32.")
        shape = entry.get("shape")
        offsets = entry.get("data_offsets")
        if (
            not isinstance(shape, list)
            or not shape
            or any(not isinstance(dim, int) or dim <= 0 for dim in shape)
            or not isinstance(offsets, list)
            or len(offsets) != 2
            or any(not isinstance(offset, int) or offset < 0 for offset in offsets)
        ):
            _fail(f"Tensor {name} has invalid dimensions or offsets.")
        start, end = offsets
        expected_bytes = 4
        for dimension in shape:
            expected_bytes *= dimension
        if end - start != expected_bytes or end > len(bundle) - data_start:
            _fail(f"Tensor {name} has an invalid byte range.")
        if list(state[name].shape) != shape:
            _fail(f"Tensor {name} dimensions differ from the source checkpoint.")
        raw = bytearray(bundle[data_start + start : data_start + end])
        decoded = torch.frombuffer(raw, dtype=torch.float32).reshape(shape)
        if not torch.equal(decoded, state[name].detach().cpu().contiguous()):
            _fail(f"Tensor {name} failed exact value round-trip.")
        if not torch.isfinite(decoded).all().item():
            _fail(f"Tensor {name} contains a non-finite value.")
        intervals.append((start, end, name))
        verified_names.add(name)

    cursor = 0
    for start, end, name in sorted(intervals):
        if start != cursor:
            _fail(f"Tensor data has a gap or overlap before {name}.")
        cursor = end
    if cursor != len(bundle) - data_start or cursor != manifest.get("tensor_data_bytes"):
        _fail("Tensor payload length does not match the manifest.")

    for alias, target in TIED_ALIASES.items():
        if alias not in state or target not in state or not torch.equal(state[alias], state[target]):
            _fail(f"Tied source weights do not match for {alias}.")
    if sum(tensor.numel() for tensor in state.values()) < EXPECTED_PARAMETER_COUNT:
        _fail("Source parameter count is smaller than the declared architecture.")

    return {
        "ok": True,
        "bundle_path": str(bundle_path),
        "bundle_bytes": len(bundle),
        "bundle_sha256": bundle_digest,
        "source_checkpoint_sha256": source_digest,
        "codec": EXPECTED_CODEC,
        "seed": EXPECTED_SEED,
        "parameter_count": EXPECTED_PARAMETER_COUNT,
        "stored_tensor_count": len(verified_names),
        "source_state_tensor_count_including_tied_alias": len(state),
        "round_tripped_tensor_values": sum(
            tensor.numel() for tensor in state.values()
        ),
        "tensor_payload_bytes": cursor,
        "tied_aliases": TIED_ALIASES,
    }


if __name__ == "__main__":
    try:
        target = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT_FILE
        print(json.dumps(verify_bundle(target), indent=2, sort_keys=True))
    except Exception as error:
        print(f"Bundle verification rejected: {type(error).__name__}: {error}", file=sys.stderr)
        raise SystemExit(1) from error
