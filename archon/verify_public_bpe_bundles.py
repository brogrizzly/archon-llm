"""Verify the exported public BPE bundles and compare their bounded outputs."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import platform
from pathlib import Path
import re
import struct
import sys
import unicodedata
from typing import Any

import torch
from torch.nn import functional as F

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
    WORKSPACE,
    _pack_safetensors,
    _rowwise_int8,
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

STANDARD_PROMPT_GROUPS = {
    "short-count": (
        "How many apples are in box 8: three?",
        "Count the objects. There are 7.",
        "The box contains 4 apples. Count them.",
        "In bin 2 there are 9 pears. How many?",
        "Count 12 items in the note.",
        "Which count is stated: 5 or unknown?",
        "One box has 6 apples; state the count.",
        "Note says 8 in box 3. Give the count.",
        "Number of items: 2. Answer with a number.",
        "Count? The record says 11 apples.",
        "Box 4 has zero apples. Count?",
        "How many are recorded? 14 are in box 1.",
        "Find the stated count: five apples.",
        "Count the apples in box 6: 10.",
        "The note records 13 apples in box 7.",
        "Give only the count: 15 apples.",
        "Box 9 contains 16 pears. How many?",
        "Count in box 10: 17 apples.",
        "The record says 18 apples in box 4.",
        "How many? There are 19 apples in box 2.",
    ),
    "multilingual": (
        "箱8のりんごは3個。数は？",
        "상자 8에 사과 3개. 몇 개인가요?",
        "Boîte 8 : 3 pommes. Combien ?",
        "Caja 8: 3 manzanas. ¿Cuántas?",
        "У коробці 8 є 3 яблука. Скільки?",
        "箱3に梨が4個。数は？",
        "상자 2에 배 5개. 몇 개인가요?",
        "Boîte 2 : 5 poires. Combien ?",
        "Caja 2: 5 peras. ¿Cuántas?",
        "У коробці 2 є 5 груш. Скільки?",
        "箱1にりんごはゼロ。数は？",
        "상자 1에 사과 0개. 몇 개인가요?",
        "Boîte 1 : 0 pomme. Combien ?",
        "Caja 1: 0 manzanas. ¿Cuántas?",
        "У коробці 1 є 0 яблук. Скільки?",
        "箱9に桃が7個。数は？",
        "상자 9에 복숭아 7개. 몇 개인가요?",
        "Boîte 9 : 7 pêches. Combien ?",
        "Caja 9: 7 melocotones. ¿Cuántas?",
        "У коробці 9 є 7 персиків. Скільки?",
    ),
    "utf8-and-punctuation": (
        "3 apples in box 8 — how many?",
        "3 apples in box 8: “count?”",
        "3 apples in box 8… answer count?",
        "3 apples in box 8 — count!?",
        "3 apples in box 8; count: 3.",
        "3 apples in box 8 / count = ?",
        "3 apples in box 8 • count?",
        "3 apples in box 8 → count?",
        "3 apples in box 8 ✅ count?",
        "3 apples in box 8 😊 count?",
        "café: 3 apples in box 8. Count?",
        "naïve note: 3 apples in box 8.",
        "3 apples in box 8; é count?",
        "3 apples in box 8; 中文数目?",
        "3 apples in box 8; Україна: скільки?",
        "3 apples in box 8; Ελληνικά: πόσα?",
        "3 apples in box 8; עברית: כמה?",
        "3 apples in box 8; العربية: كم؟",
        "3 apples in box 8; a\\tb count?",
        "3 apples in box 8; line\\nbreak count?",
    ),
    "variable-length": tuple(
        ("3 " * repeat_count) + "count?"
        for repeat_count in range(1, 21)
    ),
}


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


def _compare_top_k_logits(
    reference_logits: torch.Tensor,
    quantized_logits: torch.Tensor,
    k: int = 5,
    eos_id: int = 257,
) -> dict[str, float]:
    reference_logits = reference_logits.float().flatten()
    quantized_logits = quantized_logits.float().flatten()
    reference_top = torch.topk(reference_logits, min(k, reference_logits.numel()))
    quantized_top = torch.topk(quantized_logits, min(k, quantized_logits.numel()))
    reference_ids = set(reference_top.indices.tolist())
    quantized_ids = set(quantized_top.indices.tolist())
    overlap = len(reference_ids & quantized_ids) / max(1, len(reference_ids | quantized_ids))

    reference_probs = F.softmax(reference_logits, dim=-1)
    quantized_probs = F.softmax(quantized_logits, dim=-1)
    union = torch.tensor(
        sorted(reference_ids | quantized_ids),
        dtype=torch.long,
    )
    reference_top_probs = reference_probs[union]
    quantized_top_probs = quantized_probs[union]
    reference_top_probs = reference_top_probs / reference_top_probs.sum().clamp_min(1e-12)
    quantized_top_probs = quantized_top_probs / quantized_top_probs.sum().clamp_min(1e-12)
    midpoint = (reference_top_probs + quantized_top_probs) / 2
    epsilon = 1e-12
    js_divergence = 0.5 * (
        reference_top_probs
        * (
            reference_top_probs.clamp_min(epsilon).log()
            - midpoint.clamp_min(epsilon).log()
        )
    ).sum() + 0.5 * (
        quantized_top_probs
        * (
            quantized_top_probs.clamp_min(epsilon).log()
            - midpoint.clamp_min(epsilon).log()
        )
    ).sum()
    cosine = F.cosine_similarity(
        reference_logits.unsqueeze(0),
        quantized_logits.unsqueeze(0),
        dim=-1,
    ).item()
    reference_top2 = torch.topk(reference_logits, min(2, reference_logits.numel())).values
    quantized_top2 = torch.topk(quantized_logits, min(2, quantized_logits.numel())).values
    return {
        "top5_jaccard_overlap": float(overlap),
        "top5_union_jensen_shannon_nats": float(js_divergence.item()),
        "full_logit_cosine_similarity": float(cosine),
        "reference_top_token_id": int(reference_top.indices[0].item()),
        "quantized_top_token_id": int(quantized_top.indices[0].item()),
        "reference_eos_probability": float(reference_probs[eos_id].item()),
        "quantized_eos_probability": float(quantized_probs[eos_id].item()),
        "reference_top1_top2_margin": float(
            (reference_top2[0] - reference_top2[1]).item()
            if reference_top2.numel() > 1
            else reference_top2[0].item()
        ),
        "quantized_top1_top2_margin": float(
            (quantized_top2[0] - quantized_top2[1]).item()
            if quantized_top2.numel() > 1
            else quantized_top2[0].item()
        ),
        "max_absolute_logit_difference": float(
            (reference_logits - quantized_logits).abs().max().item()
        ),
    }


def _expected_answer(family: str, case_id: str, fixture_denominator: float | None) -> str:
    if fixture_denominator is not None:
        return _format_coordinate(fixture_denominator)
    family_values: dict[str, tuple[str, ...]] = {
        "short-count": (
            "3", "7", "4", "9", "12", "5", "6", "8", "2", "11",
            "0", "14", "5", "10", "13", "15", "16", "17", "18", "19",
        ),
        "multilingual": (
            "3", "3", "3", "3", "3", "4", "5", "5", "5", "5",
            "0", "0", "0", "0", "0", "7", "7", "7", "7", "7",
        ),
        "utf8-and-punctuation": ("3",) * 20,
        "variable-length": ("3",) * 20,
    }
    values = family_values.get(family)
    if values is None:
        raise ValueError(f"No independently defined expected-answer fixture for {family}.")
    return values[int(case_id.rsplit("-", 1)[1]) - 1]


def _normalized_answer(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = unicodedata.normalize("NFKC", value).strip().casefold()
    normalized = re.sub(r"^[\s\W_]+|[\s\W_]+$", "", normalized, flags=re.UNICODE)
    return re.sub(r"\s+", " ", normalized)


def _answers_match(value: str | None, expected: str) -> bool:
    normalized = _normalized_answer(value)
    target = _normalized_answer(expected)
    if normalized is None or target is None:
        return False
    try:
        from decimal import Decimal, InvalidOperation

        return Decimal(normalized) == Decimal(target)
    except InvalidOperation:
        return normalized == target


def _is_abstention(value: str | None) -> bool:
    if value is None:
        return False
    return bool(
        re.search(
            r"\b(?:unknown|i do not know|i don't know|cannot answer|not enough information|unsure)\b",
            unicodedata.normalize("NFKC", value).casefold(),
        )
    )


def _first_divergence(left: list[int], right: list[int]) -> int | None:
    for index, (left_token, right_token) in enumerate(zip(left, right)):
        if left_token != right_token:
            return index
    return len(left) if len(left) != len(right) else None


def _build_block_only_model(
    source_state: dict[str, torch.Tensor],
    config: ModelConfig,
    manifest: dict[str, Any],
) -> tuple[ArchonDecoder, dict[str, Any]]:
    """Build an in-memory intervention: embedding/tied head F32, other matrices INT8-stored."""
    restored: dict[str, torch.Tensor] = {}
    serialized: dict[str, tuple[torch.Tensor, str]] = {}
    for name, original in sorted(source_state.items()):
        if name in TIED_ALIASES:
            continue
        value = original.detach().cpu().to(torch.float32).contiguous()
        if value.ndim == 2 and name != "token_embedding.weight":
            quantized, scales = _rowwise_int8(value)
            restored[name] = quantized.to(torch.float32) * scales[:, None]
            serialized[name] = (quantized, "I8")
            serialized[f"{name}.scale"] = (scales, "F32")
        else:
            restored[name] = value
            serialized[name] = (value, "F32")
    for alias, target in TIED_ALIASES.items():
        restored[alias] = restored[target]
    model = ArchonDecoder(config)
    model.load_state_dict(restored, strict=True)
    model.eval()
    metadata = {
        "archon_format": "archon-public-bpe-safetensors-v1",
        "archon_source_checkpoint_sha256": SOURCE_CHECKPOINT_SHA256,
        "archon_tokenizer_sha256": SOURCE_TOKENIZER_SHA256,
        "archon_parameter_count": str(EXPECTED_PARAMETER_COUNT),
        "archon_seed": "7331",
        "archon_license": "CC0-1.0",
        "archon_quantization": "block-matrices-rowwise-int8-with-f32-embedding",
        "archon_tied_aliases": json.dumps(TIED_ALIASES, sort_keys=True, separators=(",", ":")),
        "archon_tokenizer_json": (SOURCE_DIR / "tokenizer.json").read_text(encoding="utf-8"),
        "archon_model_config": json.dumps(
            manifest["architecture"], sort_keys=True, separators=(",", ":")
        ),
    }
    bundle = _pack_safetensors(serialized, metadata)
    return model, {
        "scheme": "row-wise per-output-channel INT8 for non-embedding matrices; F32 vectors and embedding",
        "tied_embedding_and_lm_head": True,
        "independent_embedding_vs_lm_head_intervention_possible": False,
        "serialized_bytes": len(bundle),
        "serialized_sha256": hashlib.sha256(bundle).hexdigest(),
        "serialized_file_written": False,
    }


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

    block_only_model, block_only_info = _build_block_only_model(
        source_state, ModelConfig(**manifest["architecture"]), manifest
    )
    tokenizer = SOURCE_DIR / "tokenizer.json"
    from archon.tokenizer import load_text_codec

    codec = load_text_codec(tokenizer)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)

    prompt_cases: list[tuple[str, str, str, float | None]] = [
        (
            f"g4lo-{case_id:02d}",
            "g4lo-displacement",
            build_prompt(horizontal, vertical),
            math.sqrt(horizontal**2 + vertical**2),
        )
        for case_id, (horizontal, vertical) in enumerate(CASES, start=1)
    ]
    for family, prompts in STANDARD_PROMPT_GROUPS.items():
        prompt_cases.extend(
            (f"{family}-{case_id:02d}", family, prompt, None)
            for case_id, prompt in enumerate(prompts, start=1)
        )

    output_cases: list[dict[str, Any]] = []
    changed = 0
    prompt_family_counts: dict[str, int] = {}
    token_positions = 0
    matching_token_positions = 0
    exact_token_sequences = 0
    top5_overlaps: list[float] = []
    top5_js_divergences: list[float] = []
    logit_cosines: list[float] = []
    for case_id, family, prompt, expected_denominator in prompt_cases:
        reference_trace: list[tuple[torch.Tensor, int, torch.Tensor]] = []
        reference_output, float_finish = generate_text(
            models["reference"],
            codec,
            prompt,
            16,
            on_step=lambda logits, token_id, context: reference_trace.append(
                (logits.cpu(), token_id, context.cpu())
            ),
        )
        quantized_trace: list[tuple[torch.Tensor, int, torch.Tensor]] = []
        # Use the reference's exact prefix at each position so the logit
        # comparison is not confounded by an earlier changed generated token.
        position_metrics: list[dict[str, float]] = []
        for reference_logits, _, context in reference_trace:
            with torch.inference_mode():
                quantized_logits = models["quantized"](
                    context.reshape(1, -1)
                )[0, -1, :].cpu()
            position_metrics.append(
                _compare_top_k_logits(
                    reference_logits,
                    quantized_logits,
                    eos_id=codec.eos_id,
                )
            )
        reference_token_ids = [token_id for _, token_id, _ in reference_trace]
        # Capture the experimental model's own greedy token sequence separately.
        quantized_output, quantized_finish = generate_text(
            models["quantized"],
            codec,
            prompt,
            16,
            on_step=lambda logits, token_id, context: quantized_trace.append(
                (logits.cpu(), token_id, context.cpu())
            ),
        )
        quantized_token_ids = [token_id for _, token_id, _ in quantized_trace]
        block_output, block_finish = generate_text(
            block_only_model,
            codec,
            prompt,
            16,
        )
        block_token_ids: list[int] = []
        # Re-tokenize the exact decoded block-only output for a lightweight
        # token-sequence identity record; raw completion remains separately stored.
        if block_output:
            block_token_ids = codec.encode(block_output)
        compared_positions = max(len(reference_token_ids), len(quantized_token_ids))
        matching_positions = sum(
            left == right
            for left, right in zip(reference_token_ids, quantized_token_ids)
        )
        token_positions += compared_positions
        matching_token_positions += matching_positions
        exact_token_sequences += int(reference_token_ids == quantized_token_ids)
        top5_overlaps.extend(metric["top5_jaccard_overlap"] for metric in position_metrics)
        top5_js_divergences.extend(
            metric["top5_union_jensen_shannon_nats"] for metric in position_metrics
        )
        logit_cosines.extend(
            metric["full_logit_cosine_similarity"] for metric in position_metrics
        )
        first_metrics = position_metrics[0] if position_metrics else None
        first_divergence_index = _first_divergence(
            reference_token_ids, quantized_token_ids
        )
        divergence_metrics = (
            position_metrics[first_divergence_index]
            if first_divergence_index is not None
            and first_divergence_index < len(position_metrics)
            else None
        )
        expected = _expected_answer(family, case_id, expected_denominator)
        reference_correct = _answers_match(reference_output, expected)
        quantized_correct = _answers_match(quantized_output, expected)
        block_only_correct = _answers_match(block_output, expected)
        normalized_reference = _normalized_answer(reference_output)
        normalized_quantized = _normalized_answer(quantized_output)
        formatting_only = (
            reference_output != quantized_output
            and normalized_reference == normalized_quantized
        )
        outcome_change = (
            "wrong_to_right"
            if not reference_correct and quantized_correct
            else "right_to_wrong"
            if reference_correct and not quantized_correct
            else "unchanged_correctness"
        )
        changed_case = (
            reference_output != quantized_output or float_finish != quantized_finish
        )
        changed += int(changed_case)
        prompt_family_counts[family] = prompt_family_counts.get(family, 0) + 1
        output_cases.append(
            {
                "id": case_id,
                "family": family,
                "prompt": prompt,
                "fixture_denominator": expected_denominator,
                "independent_expected_answer": expected,
                "expected_answer_source": "fixed synthetic prompt fixture definition; not model output",
                "input_token_count": len(codec.encode(prompt)[:-1]),
                "input_utf8_bytes": len(prompt.encode("utf-8")),
                "float32_raw": reference_output,
                "float32_finish": float_finish,
                "int8_raw": quantized_output,
                "int8_finish": quantized_finish,
                "float32_token_ids": reference_token_ids,
                "int8_token_ids": quantized_token_ids,
                "block_only_int8_raw": block_output,
                "block_only_int8_finish": block_finish,
                "block_only_int8_token_ids_reencoded_from_text": block_token_ids,
                "float32_first_token_id": (
                    reference_token_ids[0] if reference_token_ids else None
                ),
                "int8_first_token_id": (
                    quantized_token_ids[0] if quantized_token_ids else None
                ),
                "first_token_logit_comparison": first_metrics,
                "first_divergence": {
                    "generated_token_index_zero_based": first_divergence_index,
                    "indexing": "zero-based generated-token index; prompt tokens excluded",
                    "prefix": "teacher-forced common prefix including the prompt and identical generated tokens before this index",
                    "float32_top1_top2_margin": (
                        divergence_metrics["reference_top1_top2_margin"]
                        if divergence_metrics
                        else None
                    ),
                    "int8_stored_top1_top2_margin": (
                        divergence_metrics["quantized_top1_top2_margin"]
                        if divergence_metrics
                        else None
                    ),
                    "max_absolute_logit_difference": (
                        divergence_metrics["max_absolute_logit_difference"]
                        if divergence_metrics
                        else None
                    ),
                    "logit_evidence_unavailable_reason": (
                        None
                        if divergence_metrics
                        else "No generated-token divergence position was available for aligned logits."
                    ),
                },
                "answer_scoring": {
                    "float32_exact_expected_answer": reference_correct,
                    "int8_stored_exact_expected_answer": quantized_correct,
                    "block_only_int8_exact_expected_answer": block_only_correct,
                    "change": outcome_change,
                    "divergence_kind": (
                        "formatting_or_trailing_only"
                        if formatting_only
                        else "answer_text_or_token_change"
                        if changed_case
                        else "no_raw_output_change"
                    ),
                    "float32_abstention": _is_abstention(reference_output),
                    "int8_stored_abstention": _is_abstention(quantized_output),
                    "abstention_changed": _is_abstention(reference_output)
                    != _is_abstention(quantized_output),
                    "safety_change": "not_assessed_this_suite_has_no_safety_prompts",
                },
                "completion_changed": changed_case,
            }
        )
    script_path = Path(__file__).resolve()
    historical_report_path = WORKSPACE / "docs/public-bpe-quantization-eval.json"
    historical_report_sha = _sha256(historical_report_path)
    historical_report = json.loads(historical_report_path.read_text(encoding="utf-8"))
    historical_20_prompt_path = WORKSPACE / "docs/public-bpe-quantization-pilot.md"
    historical_20_prompt_sha = _sha256(historical_20_prompt_path)
    git_commit = "unavailable"
    git_dirty: bool | None = None
    try:
        import subprocess

        git_commit = subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=WORKSPACE, text=True
        ).strip()
        git_dirty = bool(
            subprocess.check_output(
                ["git", "status", "--porcelain"], cwd=WORKSPACE, text=True
            ).strip()
        )
    except (OSError, subprocess.CalledProcessError):
        pass
    correctness_counts = {
        variant: {
            "correct": sum(
                case["answer_scoring"][f"{variant}_exact_expected_answer"]
                for case in output_cases
            ),
            "incorrect": sum(
                not case["answer_scoring"][f"{variant}_exact_expected_answer"]
                for case in output_cases
            ),
            "sample_count": len(output_cases),
        }
        for variant in ("float32", "int8_stored")
    }
    correctness_counts["block_only_int8"] = {
        "correct": sum(
            case["answer_scoring"]["block_only_int8_exact_expected_answer"]
            for case in output_cases
        ),
        "incorrect": sum(
            not case["answer_scoring"]["block_only_int8_exact_expected_answer"]
            for case in output_cases
        ),
        "sample_count": len(output_cases),
    }
    change_categories: dict[str, int] = {}
    outcome_categories: dict[str, int] = {}
    for case in output_cases:
        if case["completion_changed"]:
            kind = case["answer_scoring"]["divergence_kind"]
            change_categories[kind] = change_categories.get(kind, 0) + 1
        outcome = case["answer_scoring"]["change"]
        outcome_categories[outcome] = outcome_categories.get(outcome, 0) + 1
    return {
        "status": "verified",
        "checkpoint": "public CC0 BPE smoke-test pilot",
        "source_checkpoint_sha256": SOURCE_CHECKPOINT_SHA256,
        "tokenizer_sha256": SOURCE_TOKENIZER_SHA256,
        "provenance": {
            "git_commit": git_commit,
            "working_tree_dirty": git_dirty,
            "python_version": sys.version,
            "platform": platform.platform(),
            "torch_version": torch.__version__,
            "cpu_threads": torch.get_num_threads(),
            "verifier_script_sha256": _sha256(script_path),
            "source_checkpoint_sha256": _sha256(SOURCE_DIR / "inference.pt"),
            "tokenizer_sha256": _sha256(SOURCE_DIR / "tokenizer.json"),
            "manifest_sha256": _sha256(manifest_path),
            "f32_bundle_sha256": bundle_info["reference"]["sha256"],
            "int8_bundle_sha256": bundle_info["quantized"]["sha256"],
            "historical_100_prompt_report": {
                "filename": historical_report_path.name,
                "sha256": historical_report_sha,
            },
            "historical_20_prompt_report": {
                "filename": historical_20_prompt_path.name,
                "sha256": historical_20_prompt_sha,
            },
        },
        "torch_version": torch.__version__,
        "parameter_count": EXPECTED_PARAMETER_COUNT,
        "prompt_suite": "archon-public-bpe-standardized-prompt-suite-v1",
        "case_count": len(output_cases),
        "changed_completion_count": changed,
        "unchanged_completion_count": len(output_cases) - changed,
        "historical_reproduction_comparison": {
            "actual_100_prompt_matches": len(output_cases) - changed,
            "actual_100_prompt_total": len(output_cases),
            "historical_100_prompt_matches": historical_report["unchanged_completion_count"],
            "historical_100_prompt_total": historical_report["case_count"],
            "actual_minus_historical_100_prompt_match_count": (
                (len(output_cases) - changed)
                - historical_report["unchanged_completion_count"]
            ),
            "historical_20_prompt_match_count": 19,
            "historical_20_prompt_total": 20,
            "historical_20_prompt_note": "December 4 original host comparison; historical only, not rerun as a separate experiment.",
        },
        "prompt_family_counts": prompt_family_counts,
        "token_level_comparison": {
            "exact_token_sequence_agreement": exact_token_sequences,
            "cases": len(output_cases),
            "matched_token_positions": matching_token_positions,
            "compared_token_positions": token_positions,
            "position_agreement_fraction": (
                matching_token_positions / token_positions if token_positions else None
            ),
        },
        "same_reference_prefix_logit_comparison": {
            "method": (
                "At every generated reference prefix, compare F32 and INT8 logits "
                "for the same input tokens; top-5 distributions are renormalized "
                "over the union of their top-five token IDs."
            ),
            "positions": len(top5_overlaps),
            "mean_top5_jaccard_overlap": (
                sum(top5_overlaps) / len(top5_overlaps) if top5_overlaps else None
            ),
            "mean_top5_union_jensen_shannon_nats": (
                sum(top5_js_divergences) / len(top5_js_divergences)
                if top5_js_divergences
                else None
            ),
            "mean_full_logit_cosine_similarity": (
                sum(logit_cosines) / len(logit_cosines) if logit_cosines else None
            ),
        },
        "independent_expected_answer_scoring": {
            "method": "Exact comparison of normalized complete output to fixed fixture answer; numeric values compare by exact Decimal equality. No model output supplies the expected answer.",
            "scope": "Diagnostic validation on the fixed 100-prompt comparison suite, not untouched final test data.",
            "scores": correctness_counts,
            "raw_output_change_categories": change_categories,
            "correctness_change_categories": outcome_categories,
            "safety_changes": "not assessed; this suite contains no safety evaluation prompts.",
        },
        "block_only_int8_intervention": {
            **block_only_info,
            "tied_weight_note": "The output projection is tied to token_embedding.weight; retaining the embedding in F32 necessarily retains the LM head in F32 too. Separate interventions are impossible without changing model semantics.",
            "per_prompt_completions_included": True,
        },
        "granularity_comparison": {
            "current_export": "row-wise symmetric INT8, one scale per output row/channel",
            "per_channel": "Same per-output-channel granularity as current exporter; no distinct intervention exists to compare.",
            "additional_variant_run": False,
            "falsification_or_limit": "A separately named per-channel comparison would duplicate the existing representation and would not be an independent experiment.",
        },
        "heldout_test_used": False,
        "held_out_test_perplexity": None,
        "evaluation_classification": "diagnostic_validation_not_untouched_final_test",
        "generation_settings": {
            "algorithm": "greedy argmax",
            "max_new_tokens": 16,
            "temperature": None,
            "top_k": None,
            "top_p": None,
            "sampling": False,
            "first_divergence_token_index": "zero-based generated-token index; prompt tokens excluded",
        },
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
