"""Read-only inference from the validation-selected evidence-pilot checkpoint."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
from typing import Any

import torch

from archon.model import ArchonDecoder
from .codec import Utf8ByteCodec
from .train import CAP, CONFIG, SEEDS, predict

MAX_REQUEST_BYTES = 16_384
MAX_PROMPT_BYTES = CONFIG.context_length - CAP - 1 - len("\nA:".encode("utf-8"))


class EvidenceInferenceFailure(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_selected_model(run_directory: Path) -> tuple[ArchonDecoder, dict[str, Any]]:
    results_path = run_directory / "results.json"
    if not results_path.is_file():
        raise EvidenceInferenceFailure(
            "CHECKPOINT_UNAVAILABLE",
            "The evidence pilot has no completed selection report.",
        )
    try:
        report = json.loads(results_path.read_text(encoding="utf-8"))
        seed = report["preview_seed"]
        if seed not in SEEDS or report["codec"] != Utf8ByteCodec.format:
            raise ValueError("Selection metadata does not match this pilot.")
        if report["config"] != CONFIG.__dict__:
            expected_config = {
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
            }
            if report["config"] != expected_config:
                raise ValueError("Selected model configuration does not match.")
        seed_report = report["seeds"][str(seed)]["selected"]
        selection = json.loads(
            (run_directory / str(seed) / "selection.json").read_text(
                encoding="utf-8"
            )
        )
        checkpoint_path = run_directory / str(seed) / "selected.pt"
        if not checkpoint_path.is_file():
            raise FileNotFoundError("Selected checkpoint file is missing.")
        checkpoint_digest = _sha256(checkpoint_path)
        if checkpoint_digest != seed_report["digest"]:
            raise ValueError("Selected checkpoint digest does not match the report.")
        state = torch.load(
            checkpoint_path,
            map_location="cpu",
            weights_only=True,
        )
        model = ArchonDecoder(CONFIG)
        model.load_state_dict(state, strict=True)
        if any(not torch.isfinite(parameter).all().item() for parameter in model.parameters()):
            raise ValueError("Selected checkpoint contains non-finite weights.")
        model.eval()
        metadata = {
            "selected_seed": seed,
            "selection_step": selection["step"],
            "validation_answer_token_loss": selection["loss"],
            "checkpoint_digest": checkpoint_digest,
        }
        return model, metadata
    except EvidenceInferenceFailure:
        raise
    except Exception as error:
        raise EvidenceInferenceFailure(
            "CHECKPOINT_MISMATCH",
            "The saved selection, checkpoint, or configuration is invalid.",
        ) from error


def run_request(run_directory: Path, request: Any) -> dict[str, Any]:
    if (
        not isinstance(request, dict)
        or set(request) != {"prompt"}
        or not isinstance(request.get("prompt"), str)
        or not request["prompt"].strip()
    ):
        raise EvidenceInferenceFailure(
            "INVALID_REQUEST",
            "Send exactly one non-empty prompt field.",
        )
    try:
        prompt_bytes = request["prompt"].encode("utf-8", errors="strict")
    except UnicodeEncodeError as error:
        raise EvidenceInferenceFailure(
            "INVALID_REQUEST",
            "Prompt must contain valid UTF-8 text.",
        ) from error
    if len(prompt_bytes) > MAX_PROMPT_BYTES:
        raise EvidenceInferenceFailure(
            "PROMPT_TOO_LARGE",
            f"Prompt exceeds the {MAX_PROMPT_BYTES}-byte input limit.",
        )

    model, metadata = load_selected_model(run_directory)
    result = predict(model, request["prompt"])
    return {
        "ok": True,
        "result": {
            "raw_answer": result["answer"],
            "finish_status": result["finish"],
            "selected_seed": metadata["selected_seed"],
            "selection_step": metadata["selection_step"],
            "validation_answer_token_loss": metadata[
                "validation_answer_token_loss"
            ],
            "checkpoint_digest": metadata["checkpoint_digest"],
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-dir", required=True)
    arguments = parser.parse_args()
    raw_request = sys.stdin.buffer.read(MAX_REQUEST_BYTES + 1)
    if len(raw_request) > MAX_REQUEST_BYTES:
        response = {
            "ok": False,
            "error": {
                "code": "REQUEST_TOO_LARGE",
                "message": "Inference request exceeds the byte limit.",
            },
        }
        print(json.dumps(response, separators=(",", ":")))
        return 2

    try:
        torch.set_num_threads(1)
        request = json.loads(raw_request.decode("utf-8"))
        response = run_request(Path(arguments.run_dir), request)
    except EvidenceInferenceFailure as error:
        response = {
            "ok": False,
            "error": {"code": error.code, "message": str(error)},
        }
        print(json.dumps(response, separators=(",", ":")))
        return 2
    except (UnicodeDecodeError, json.JSONDecodeError):
        response = {
            "ok": False,
            "error": {
                "code": "INVALID_REQUEST",
                "message": "Inference request is not valid UTF-8 JSON.",
            },
        }
        print(json.dumps(response, separators=(",", ":")))
        return 2
    except Exception:
        response = {
            "ok": False,
            "error": {
                "code": "INFERENCE_FAILED",
                "message": "The selected evidence pilot could not complete this request.",
            },
        }
        print(json.dumps(response, separators=(",", ":")))
        return 2

    print(json.dumps(response, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
