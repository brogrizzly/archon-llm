"""Create bounded, reproducible traces for ten failing public-BPE prompts.

This is inference over the pinned public checkpoint and fixed diagnostic
prompts. It does not read training/validation/test splits or train weights.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re
from typing import Any

import torch

from archon.config import ModelConfig
from archon.export_public_bpe_bundles import (
    DEFAULT_OUTPUT_DIR,
    SOURCE_CHECKPOINT_SHA256,
    SOURCE_DIR,
    SOURCE_TOKENIZER_SHA256,
)
from archon.inference import generate_text
from archon.model import ArchonDecoder
from archon.tokenizer import load_text_codec
from archon.verify_public_bpe_bundles import (
    _answers_match,
    _verify_bundle,
)


WORKSPACE = Path(__file__).resolve().parents[1]
SOURCE_REPORT = WORKSPACE / "docs/research/artifacts/2026-12-16-int8-drift-audit.json"
OUTPUT_REPORT = (
    WORKSPACE / "docs/research/artifacts/2026-12-16-ten-case-correctness-trace.json"
)
TRACE_IDS = (
    "g4lo-01",
    "short-count-01",
    "short-count-11",
    "multilingual-01",
    "multilingual-11",
    "utf8-and-punctuation-01",
    "utf8-and-punctuation-10",
    "variable-length-01",
    "variable-length-10",
    "variable-length-20",
)
NUMBER_PATTERN = re.compile(r"(?<![\w.])[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?![\w.])")


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def _token_text(codec: Any, token_id: int) -> str:
    if token_id == codec.eos_id:
        return "<EOS>"
    if token_id == codec.bos_id:
        return "<BOS>"
    try:
        return codec.decode([codec.bos_id, token_id, codec.eos_id])
    except (UnicodeDecodeError, ValueError):
        return f"<token:{token_id}>"


def _top_logits(logits: torch.Tensor, chosen_id: int, codec: Any) -> dict[str, Any]:
    flat = logits.detach().float().flatten()
    values, indices = torch.topk(flat, min(3, flat.numel()))
    top = [
        {
            "token_id": int(token_id),
            "token_text": _token_text(codec, int(token_id)),
            "logit": float(logit),
        }
        for logit, token_id in zip(values.tolist(), indices.tolist(), strict=True)
    ]
    return {
        "chosen_token_id": chosen_id,
        "chosen_token_text": _token_text(codec, chosen_id),
        "top_three": top,
        "top1_top2_margin": (
            float(values[0].item() - values[1].item())
            if values.numel() > 1
            else None
        ),
    }


def _load_models() -> tuple[dict[str, ArchonDecoder], Any, dict[str, Any]]:
    manifest_path = DEFAULT_OUTPUT_DIR / "archon-bpe-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    source_path = SOURCE_DIR / "inference.pt"
    source_manifest_path = SOURCE_DIR / "manifest.json"
    tokenizer_path = SOURCE_DIR / "tokenizer.json"
    source_bytes = source_path.read_bytes()
    source_manifest_bytes = source_manifest_path.read_bytes()
    source_manifest = json.loads(source_manifest_bytes)
    tokenizer_bytes = tokenizer_path.read_bytes()
    if sha256_bytes(source_bytes) != SOURCE_CHECKPOINT_SHA256:
        raise ValueError("Pinned source checkpoint SHA-256 mismatch.")
    if sha256_bytes(tokenizer_bytes) != SOURCE_TOKENIZER_SHA256:
        raise ValueError("Pinned tokenizer SHA-256 mismatch.")
    if manifest.get("source_checkpoint_sha256") != SOURCE_CHECKPOINT_SHA256:
        raise ValueError("Public manifest source checkpoint pin mismatch.")
    if manifest.get("tokenizer_sha256") != SOURCE_TOKENIZER_SHA256:
        raise ValueError("Public manifest tokenizer pin mismatch.")
    if (
        source_manifest.get("seed") != manifest.get("seed")
        or source_manifest.get("parameter_count") != manifest.get("parameter_count")
        or source_manifest.get("model_config") != manifest.get("architecture")
    ):
        raise ValueError("Training manifest does not match the pinned public model.")

    source = torch.load(source_path, map_location="cpu", weights_only=True)
    source_state = source["model_state"]
    models: dict[str, ArchonDecoder] = {}
    bundle_evidence: dict[str, Any] = {}
    for variant in ("reference", "quantized"):
        record = manifest["files"][variant]
        bundle_path = DEFAULT_OUTPUT_DIR / record["file"]
        restored = _verify_bundle(
            bundle_path, record, variant, source_state, manifest
        )
        model = ArchonDecoder(ModelConfig(**manifest["architecture"]))
        model.load_state_dict(restored, strict=True)
        model.eval()
        models[variant] = model
        bundle_evidence[variant] = {
            "file": bundle_path.name,
            "bytes": bundle_path.stat().st_size,
            "sha256": sha256_bytes(bundle_path.read_bytes()),
            "quantization": record["quantization"],
        }
    codec = load_text_codec(tokenizer_path)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    return models, codec, {
        "source_checkpoint_sha256": SOURCE_CHECKPOINT_SHA256,
        "tokenizer_sha256": SOURCE_TOKENIZER_SHA256,
        "training_manifest_sha256": sha256_bytes(source_manifest_bytes),
        "training_digest": source.get("training_digest"),
        "bundles": bundle_evidence,
        "model_parameter_count": manifest["parameter_count"],
        "seed": manifest["seed"],
        "training_config": source_manifest["training_config"],
        "training_corpus_sha256": source_manifest["corpus_sha256"],
        "training_train_split_sha256": source_manifest["split_sha256"]["train"],
        "training_train_documents": source_manifest["split_counts"]["train_documents"],
        "training_train_tokens": source_manifest["split_counts"]["train_tokens"],
    }


def _trace_model(
    model: ArchonDecoder,
    codec: Any,
    prompt: str,
) -> dict[str, Any]:
    steps: list[dict[str, Any]] = []

    def observe(logits: torch.Tensor, token_id: int, context: torch.Tensor) -> None:
        steps.append(
            {
                "step_zero_based": len(steps),
                "context_token_count_before_generation": int(context.numel()),
                **_top_logits(logits, token_id, codec),
            }
        )

    output, finish_reason = generate_text(
        model,
        codec,
        prompt,
        16,
        on_step=observe,
    )
    token_ids = [step["chosen_token_id"] for step in steps]
    return {
        "raw_completion": output,
        "finish_reason": finish_reason,
        "generated_token_ids": token_ids,
        "generated_token_text_pieces": [
            _token_text(codec, token_id) for token_id in token_ids
        ],
        "generation_steps": steps,
    }


def build_trace() -> dict[str, Any]:
    source_report_bytes = SOURCE_REPORT.read_bytes()
    source_report = json.loads(source_report_bytes)
    source_cases = {case["id"]: case for case in source_report["comparison_cases"]}
    missing = sorted(set(TRACE_IDS) - source_cases.keys())
    if missing:
        raise ValueError(f"Trace IDs are absent from the fixed comparison report: {missing}")

    models, codec, provenance = _load_models()
    traces: list[dict[str, Any]] = []
    for case_id in TRACE_IDS:
        case = source_cases[case_id]
        prompt = case["prompt"]
        prompt_bytes = prompt.encode("utf-8", errors="strict")
        encoded = codec.encode(prompt)
        input_ids = encoded[:-1]
        expected = case["independent_expected_answer"]
        model_traces = {
            "float32": _trace_model(models["reference"], codec, prompt),
            "int8_stored_fp32_compute": _trace_model(
                models["quantized"], codec, prompt
            ),
        }
        for variant, report_key in (
            ("float32", "float32_raw"),
            ("int8_stored_fp32_compute", "int8_raw"),
        ):
            if model_traces[variant]["raw_completion"] != case[report_key]:
                raise ValueError(
                    f"{case_id} {variant} trace did not reproduce the frozen report."
                )
        completion = model_traces["float32"]["raw_completion"]
        numeric_matches = [
            {
                "text": match.group(0),
                "start": match.start(),
                "end": match.end(),
            }
            for match in NUMBER_PATTERN.finditer(completion)
        ]
        traces.append(
            {
                "id": case_id,
                "prompt_family": case["family"],
                "input": {
                    "prompt_utf8": prompt,
                    "utf8_byte_length": len(prompt_bytes),
                    "utf8_bytes_hex": prompt_bytes.hex(),
                    "utf8_sha256": sha256_bytes(prompt_bytes),
                    "bpe_token_ids_with_bos_and_eos": encoded,
                    "model_input_token_ids_bos_kept_eos_removed": input_ids,
                },
                "expected_answer": {
                    "value": expected,
                    "source": case["expected_answer_source"],
                    "fixture_denominator": case.get("fixture_denominator"),
                },
                "model_traces": model_traces,
                "answer_assessment": {
                    "numeric_candidate_spans_in_f32_completion": numeric_matches,
                    "original_scoring_rule": (
                        "NFKC-normalize, trim boundary punctuation/whitespace, "
                        "then compare the entire completion to the expected numeric "
                        "value using Decimal; no answer-span extraction."
                    ),
                    "full_completion_exact_match": _answers_match(
                        completion, expected
                    ),
                    "int8_full_completion_exact_match": _answers_match(
                        model_traces["int8_stored_fp32_compute"]["raw_completion"],
                        expected,
                    ),
                },
                "mathcore_disposition": {
                    "status": "not_invoked",
                    "value": None,
                    "reason": (
                        "The host comparison calls no MathCore or ProofGate. "
                        "Its independent fixture scorer is not a runtime validator."
                    ),
                },
            }
        )

    return {
        "schema": "archon-bpe-ten-case-correctness-trace.v1",
        "date": "2026-12-16",
        "status": "diagnostic_failure_traces",
        "scope": (
            "Ten fixed diagnostic prompts selected from the existing 100-prompt "
            "host comparison. This is not a new held-out test or a model-quality study."
        ),
        "heldout_test_used": False,
        "training_performed": False,
        "source_report": {
            "path": "docs/research/artifacts/2026-12-16-int8-drift-audit.json",
            "sha256": sha256_bytes(source_report_bytes),
        },
        "provenance": provenance,
        "generation": {
            "algorithm": "greedy argmax",
            "max_new_tokens": 16,
            "sampling": False,
            "temperature": None,
            "top_k": None,
            "top_p": None,
            "input_framing": (
                "ByteBPE.encode returns BOS + prompt token IDs + EOS; inference "
                "removes the trailing EOS and retains BOS as the model prefix."
            ),
            "output_decode": (
                "The streaming BPE decoder receives generated token IDs until EOS "
                "or the 16-token cap; max-token completion is decoded without EOS."
            ),
        },
        "answer_path_finding": (
            "No separate answer extraction or MathCore disposition exists in this "
            "host verifier. The evaluator compares the full normalized completion."
        ),
        "cases": traces,
    }


def main() -> None:
    result = build_trace()
    OUTPUT_REPORT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_REPORT.write_text(
        json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    digest = sha256_bytes(OUTPUT_REPORT.read_bytes())
    print(
        json.dumps(
            {
                "output": str(OUTPUT_REPORT.relative_to(WORKSPACE)),
                "sha256": digest,
                "cases": len(result["cases"]),
                "float32_exact": sum(
                    case["answer_assessment"]["full_completion_exact_match"]
                    for case in result["cases"]
                ),
                "int8_exact": sum(
                    case["answer_assessment"]["int8_full_completion_exact_match"]
                    for case in result["cases"]
                ),
                "mathcore_invocations": 0,
                "heldout_test_used": False,
            },
            sort_keys=True,
        )
    )


if __name__ == "__main__":
    main()
