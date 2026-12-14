"""Local greedy inference for an explicitly trained Archon pilot checkpoint."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys
from time import perf_counter
from typing import Any, Callable

import torch

from .config import ModelConfig
from .model import ArchonDecoder
from .tokenizer import (
    TextCodec,
    Utf8ByteCodec,
    codec_metadata,
    load_text_codec,
)


MAX_REQUEST_BYTES = 16_384
MAX_PROMPT_BYTES = 8_192
MAX_NEW_TOKENS = 256


class InferenceFailure(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_inference_model(
    run_directory: Path,
    on_profile: Callable[[dict[str, float | int]], None] | None = None,
) -> tuple[ArchonDecoder, TextCodec, str]:
    profile_clock = perf_counter if on_profile is not None else None
    profile_started = profile_clock() if profile_clock else 0.0
    checkpoint_path = run_directory / "inference.pt"
    tokenizer_path = run_directory / "tokenizer.json"
    manifest_path = run_directory / "manifest.json"
    if not all(path.is_file() for path in (checkpoint_path, tokenizer_path, manifest_path)):
        raise InferenceFailure(
            "CHECKPOINT_UNAVAILABLE",
            "No complete inference-ready checkpoint is available for this run.",
        )

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        tokenizer_bytes = tokenizer_path.read_bytes()
        tokenizer = load_text_codec(tokenizer_path)
        checkpoint: Any = torch.load(
            checkpoint_path,
            map_location="cpu",
            weights_only=True,
        )
    except Exception as error:
        raise InferenceFailure(
            "INVALID_CHECKPOINT",
            "The local checkpoint, tokenizer, or manifest could not be loaded safely.",
        ) from error
    artifact_read_parse_ms = (
        (profile_clock() - profile_started) * 1000 if profile_clock else 0.0
    )
    validation_started = profile_clock() if profile_clock else 0.0

    if (
        not isinstance(manifest, dict)
        or not isinstance(checkpoint, dict)
        or checkpoint.get("format") != "archon-pilot-inference-v1"
    ):
        raise InferenceFailure(
            "INVALID_CHECKPOINT",
            "The local inference checkpoint format is unsupported.",
        )

    tokenizer_digest = hashlib.sha256(tokenizer_bytes).hexdigest()
    expected_codec_metadata = codec_metadata(tokenizer)
    manifest_codec_metadata = manifest.get("text_codec")
    checkpoint_codec_metadata = checkpoint.get("text_codec")
    codec_is_required = isinstance(tokenizer, Utf8ByteCodec)
    if (
        not isinstance(manifest.get("training_digest"), str)
        or checkpoint.get("training_digest") != manifest["training_digest"]
        or checkpoint.get("tokenizer_sha256") != tokenizer_digest
        or manifest.get("tokenizer") != tokenizer.to_dict()
        or checkpoint.get("model_config") != manifest.get("model_config")
        or not isinstance(checkpoint.get("global_step"), int)
        or checkpoint["global_step"] < 1
        or (
            codec_is_required
            and (
                manifest_codec_metadata != expected_codec_metadata
                or checkpoint_codec_metadata != expected_codec_metadata
            )
        )
        or (
            not codec_is_required
            and (
                (manifest_codec_metadata is None) != (checkpoint_codec_metadata is None)
                or (
                    manifest_codec_metadata is not None
                    and (
                        manifest_codec_metadata != expected_codec_metadata
                        or checkpoint_codec_metadata != expected_codec_metadata
                    )
                )
            )
        )
    ):
        raise InferenceFailure(
            "CHECKPOINT_MISMATCH",
            "Checkpoint, tokenizer, and manifest provenance do not match.",
        )
    provenance_validation_ms = (
        (profile_clock() - validation_started) * 1000 if profile_clock else 0.0
    )

    materialization_started = profile_clock() if profile_clock else 0.0
    try:
        model_config = ModelConfig(**checkpoint["model_config"])
        model_config.validate()
        if (
            model_config.vocabulary_size != tokenizer.vocab_size
            or manifest.get("parameter_count") != model_config.parameter_count()
        ):
            raise ValueError("Checkpoint model dimensions do not match its tokenizer.")
        model = ArchonDecoder(model_config)
        model.load_state_dict(checkpoint["model_state"], strict=True)
        for parameter in model.parameters():
            if not torch.isfinite(parameter).all().item():
                raise ValueError("Checkpoint contains non-finite model weights.")
    except Exception as error:
        raise InferenceFailure(
            "INVALID_CHECKPOINT",
            "Checkpoint weights do not match the declared Archon architecture.",
        ) from error

    model.eval()
    model_materialization_and_finite_check_ms = (
        (profile_clock() - materialization_started) * 1000
        if profile_clock
        else 0.0
    )
    checkpoint_hash_started = profile_clock() if profile_clock else 0.0
    model_digest = sha256_file(checkpoint_path)
    checkpoint_hash_ms = (
        (profile_clock() - checkpoint_hash_started) * 1000
        if profile_clock
        else 0.0
    )
    if on_profile is not None:
        parameter_bytes = sum(
            parameter.numel() * parameter.element_size()
            for parameter in model.parameters()
        )
        on_profile(
            {
                "artifact_read_parse_torch_load_ms": artifact_read_parse_ms,
                "provenance_validation_ms": provenance_validation_ms,
                "model_materialization_and_finite_check_ms": (
                    model_materialization_and_finite_check_ms
                ),
                "checkpoint_hash_ms": checkpoint_hash_ms,
                "checkpoint_file_bytes": checkpoint_path.stat().st_size,
                "tokenizer_file_bytes": tokenizer_path.stat().st_size,
                "model_parameter_array_bytes": parameter_bytes,
            }
        )
    return model, tokenizer, model_digest


def generate_text(
    model: ArchonDecoder,
    tokenizer: TextCodec,
    prompt: str,
    max_new_tokens: int,
    on_step: Callable[[torch.Tensor, int, torch.Tensor], None] | None = None,
    on_profile: Callable[[dict[str, float | int]], None] | None = None,
) -> tuple[str, str]:
    profile_clock = perf_counter if on_profile is not None else lambda: 0.0
    generation_started = profile_clock()
    validation_started = generation_started
    if not isinstance(prompt, str) or not prompt.strip():
        raise InferenceFailure("INVALID_REQUEST", "Prompt must be non-empty text.")
    if len(prompt.encode("utf-8")) > MAX_PROMPT_BYTES:
        raise InferenceFailure("PROMPT_TOO_LARGE", "Prompt exceeds the byte limit.")
    if not isinstance(max_new_tokens, int) or not 1 <= max_new_tokens <= MAX_NEW_TOKENS:
        raise InferenceFailure(
            "INVALID_REQUEST",
            f"max_new_tokens must be between 1 and {MAX_NEW_TOKENS}.",
        )

    input_tokens = tokenizer.encode(prompt)[:-1]
    if len(input_tokens) > model.config.context_length:
        raise InferenceFailure(
            "PROMPT_TOO_LONG",
            "Prompt exceeds the checkpoint context length; it was not truncated.",
        )
    if len(input_tokens) == model.config.context_length:
        raise InferenceFailure(
            "NO_GENERATION_CAPACITY",
            "Prompt fills the checkpoint context; no tokens are available to generate.",
        )

    input_validation_ms = (profile_clock() - validation_started) * 1000
    tokenization_started = profile_clock()
    input_tokens = tokenizer.encode(prompt)[:-1]
    prompt_tokenization_ms = (profile_clock() - tokenization_started) * 1000
    tensor_initialization_started = profile_clock()
    token_ids = torch.tensor([input_tokens], dtype=torch.long)
    byte_decoder = tokenizer.stream_decoder()
    eos_id = tokenizer.eos_id
    decoded_parts: list[str] = []
    tensor_initialization_ms = (
        profile_clock() - tensor_initialization_started
    ) * 1000
    output_validation_utf8_ms = 0.0
    model_forward_ms = 0.0
    argmax_ms = 0.0
    step_callback_ms = 0.0
    sequence_growth_ms = 0.0
    sequence_growth_output_bytes = 0
    generated_steps = 0
    initial_output_decode_started = profile_clock()
    byte_decoder.feed([tokenizer.bos_id])
    output_validation_utf8_ms += (
        profile_clock() - initial_output_decode_started
    ) * 1000
    finish_reason = "max_new_tokens"
    with torch.inference_mode():
        for _ in range(max_new_tokens):
            if token_ids.shape[1] >= model.config.context_length:
                finish_reason = "context_limit"
                break
            model_started = profile_clock()
            logits = model(token_ids)[:, -1, :]
            model_forward_ms += (profile_clock() - model_started) * 1000
            argmax_started = profile_clock()
            next_token = int(logits.argmax(dim=-1).item())
            argmax_ms += (profile_clock() - argmax_started) * 1000
            generated_steps += 1
            if on_step is not None:
                callback_started = profile_clock()
                on_step(logits[0].detach(), next_token, token_ids[0].detach())
                step_callback_ms += (
                    profile_clock() - callback_started
                ) * 1000
            if next_token == eos_id:
                finish_reason = "eos"
                try:
                    decode_started = profile_clock()
                    decoded_parts.append(byte_decoder.feed([next_token]))
                    output_validation_utf8_ms += (
                        profile_clock() - decode_started
                    ) * 1000
                except (UnicodeDecodeError, ValueError) as error:
                    raise InferenceFailure(
                        "INVALID_GENERATED_TEXT",
                        "Generated output is not valid complete UTF-8.",
                    ) from error
                break
            try:
                decode_started = profile_clock()
                decoded_parts.append(byte_decoder.feed([next_token]))
                output_validation_utf8_ms += (
                    profile_clock() - decode_started
                ) * 1000
            except (UnicodeDecodeError, ValueError) as error:
                raise InferenceFailure(
                    "INVALID_GENERATED_TEXT",
                    "Generated output is not valid complete UTF-8.",
                ) from error
            sequence_growth_started = profile_clock()
            sequence_growth_output_bytes += (
                token_ids.shape[1] + 1
            ) * token_ids.element_size()
            token_ids = torch.cat(
                (token_ids, torch.tensor([[next_token]], dtype=torch.long)),
                dim=1,
            )
            sequence_growth_ms += (
                profile_clock() - sequence_growth_started
            ) * 1000
    try:
        finish_decode_started = profile_clock()
        byte_decoder.finish(require_eos=False)
        output_validation_utf8_ms += (
            profile_clock() - finish_decode_started
        ) * 1000
    except (UnicodeDecodeError, ValueError) as error:
        raise InferenceFailure(
            "INVALID_GENERATED_TEXT",
            "Generated output is not valid complete UTF-8.",
        ) from error
    text = "".join(decoded_parts)
    if on_profile is not None:
        generation_total_ms = (
            profile_clock() - generation_started
        ) * 1000
        measured_stages_ms = (
            input_validation_ms
            + prompt_tokenization_ms
            + tensor_initialization_ms
            + output_validation_utf8_ms
            + model_forward_ms
            + argmax_ms
            + step_callback_ms
            + sequence_growth_ms
        )
        on_profile(
            {
                "input_validation_ms": input_validation_ms,
                "prompt_tokenization_ms": prompt_tokenization_ms,
                "input_tensor_initialization_ms": tensor_initialization_ms,
                "model_forward_ms": model_forward_ms,
                "argmax_and_item_sync_ms": argmax_ms,
                "optional_step_callback_ms": step_callback_ms,
                "sequence_growth_ms": sequence_growth_ms,
                "sequence_growth_output_tensor_bytes": sequence_growth_output_bytes,
                "output_validation_and_utf8_decode_ms": output_validation_utf8_ms,
                "remaining_orchestration_and_string_join_ms": max(
                    0.0, generation_total_ms - measured_stages_ms
                ),
                "generation_total_ms": generation_total_ms,
                "input_token_count": len(input_tokens),
                "generated_model_steps_including_eos": generated_steps,
            }
        )
    return text, finish_reason


def run_request(run_directory: Path, request: Any) -> dict[str, Any]:
    if (
        not isinstance(request, dict)
        or set(request) != {"prompt", "max_new_tokens"}
        or not isinstance(request.get("prompt"), str)
        or not isinstance(request.get("max_new_tokens"), int)
    ):
        raise InferenceFailure(
            "INVALID_REQUEST",
            "Request must contain exactly prompt and max_new_tokens.",
        )
    model, tokenizer, model_digest = load_inference_model(run_directory)
    text, finish_reason = generate_text(
        model,
        tokenizer,
        request["prompt"],
        request["max_new_tokens"],
    )
    return {
        "ok": True,
        "result": {
            "text": text,
            "model_digest": model_digest,
            "finish_reason": finish_reason,
            "text_format": tokenizer.format,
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
        request = json.loads(raw_request.decode("utf-8"))
        response = run_request(Path(arguments.run_dir), request)
    except InferenceFailure as error:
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

    print(json.dumps(response, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
