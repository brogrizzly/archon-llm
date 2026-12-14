from __future__ import annotations

from contextlib import redirect_stdout
import io
import json
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import torch

from archon import inference
from archon.inference import InferenceFailure, generate_text
from archon.tokenizer import ByteBPE, Utf8ByteCodec


class ScriptedModel:
    def __init__(
        self,
        generated_ids: list[int],
        *,
        context_length: int = 128,
        vocabulary_size: int = 258,
    ) -> None:
        self.config = SimpleNamespace(context_length=context_length)
        self._generated_ids = iter(generated_ids)
        self._vocabulary_size = vocabulary_size

    def __call__(self, token_ids: torch.Tensor) -> torch.Tensor:
        next_id = next(self._generated_ids)
        logits = torch.full(
            (1, token_ids.shape[1], self._vocabulary_size), float("-inf")
        )
        logits[0, -1, next_id] = 0
        return logits


class ByteInferenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.codec = Utf8ByteCodec()

    def test_opt_in_profile_preserves_output_and_reports_separate_stages(self) -> None:
        without_profile = ScriptedModel([ord("A"), self.codec.eos_id])
        with_profile = ScriptedModel([ord("A"), self.codec.eos_id])
        profiles: list[dict[str, float | int]] = []

        ordinary = generate_text(without_profile, self.codec, "prompt", 2)
        profiled = generate_text(
            with_profile,
            self.codec,
            "prompt",
            2,
            on_profile=profiles.append,
        )

        self.assertEqual(profiled, ordinary)
        self.assertEqual(len(profiles), 1)
        profile = profiles[0]
        self.assertGreater(profile["input_validation_ms"], 0)
        self.assertGreaterEqual(profile["prompt_tokenization_ms"], 0)
        self.assertGreaterEqual(profile["model_forward_ms"], 0)
        self.assertGreaterEqual(profile["argmax_and_item_sync_ms"], 0)
        self.assertGreaterEqual(
            profile["output_validation_and_utf8_decode_ms"], 0
        )
        self.assertGreater(profile["sequence_growth_output_tensor_bytes"], 0)
        self.assertEqual(profile["generated_model_steps_including_eos"], 2)
        self.assertEqual(
            profile["input_token_count"],
            len(self.codec.encode("prompt")[:-1]),
        )

    def test_valid_multibyte_character_can_span_generated_ids(self) -> None:
        model = ScriptedModel([0xE2, 0x82, 0xAC, self.codec.eos_id])

        text, finish_reason = generate_text(model, self.codec, "prompt", 4)

        self.assertEqual(text, "€")
        self.assertEqual(finish_reason, "eos")

    def test_step_observer_receives_greedy_tokens_and_prefixed_logits(self) -> None:
        model = ScriptedModel([ord("A"), self.codec.eos_id])
        trace: list[tuple[int, torch.Tensor, torch.Tensor]] = []

        text, finish_reason = generate_text(
            model,
            self.codec,
            "prompt",
            2,
            on_step=lambda logits, token_id, context: trace.append(
                (token_id, logits.clone(), context.clone())
            ),
        )

        self.assertEqual((text, finish_reason), ("A", "eos"))
        self.assertEqual([token_id for token_id, _, _ in trace], [ord("A"), self.codec.eos_id])
        self.assertEqual(len(trace[0][2]), len(self.codec.encode("prompt")) - 1)
        self.assertEqual(len(trace[1][2]), len(self.codec.encode("prompt")))
        self.assertEqual(int(trace[0][1].argmax().item()), ord("A"))

    def test_malformed_generated_bytes_are_rejected(self) -> None:
        model = ScriptedModel([0xE2, ord("("), 0xA1, self.codec.eos_id])

        with self.assertRaisesRegex(InferenceFailure, "valid complete UTF-8"):
            generate_text(model, self.codec, "prompt", 4)

    def test_eos_rejects_an_unfinished_character(self) -> None:
        model = ScriptedModel([0xE2, 0x82, self.codec.eos_id])

        with self.assertRaisesRegex(InferenceFailure, "valid complete UTF-8"):
            generate_text(model, self.codec, "prompt", 3)

    def test_output_limit_rejects_an_unfinished_character(self) -> None:
        model = ScriptedModel([0xE2, 0x82])

        with self.assertRaisesRegex(InferenceFailure, "valid complete UTF-8"):
            generate_text(model, self.codec, "prompt", 2)

    def test_output_limit_returns_valid_complete_text_without_eos(self) -> None:
        model = ScriptedModel([ord("A")])

        text, finish_reason = generate_text(model, self.codec, "prompt", 1)

        self.assertEqual(text, "A")
        self.assertEqual(finish_reason, "max_new_tokens")

    def test_prompt_filling_context_has_no_generation_capacity(self) -> None:
        prompt_token_count = len(self.codec.encode("prompt")[:-1])
        model = ScriptedModel([], context_length=prompt_token_count)

        with self.assertRaises(InferenceFailure) as raised:
            generate_text(model, self.codec, "prompt", 1)

        self.assertEqual(raised.exception.code, "NO_GENERATION_CAPACITY")
        self.assertEqual(
            str(raised.exception),
            "Prompt fills the checkpoint context; no tokens are available to generate.",
        )

    def test_context_limit_rejects_an_unfinished_character(self) -> None:
        prompt_token_count = len(self.codec.encode("prompt")[:-1])
        model = ScriptedModel(
            [0xE2, 0x82],
            context_length=prompt_token_count + 2,
        )

        with self.assertRaisesRegex(InferenceFailure, "valid complete UTF-8"):
            generate_text(model, self.codec, "prompt", 4)

    def test_context_limit_returns_a_complete_character(self) -> None:
        prompt_token_count = len(self.codec.encode("prompt")[:-1])
        model = ScriptedModel(
            [0xE2, 0x82, 0xAC],
            context_length=prompt_token_count + 3,
        )

        text, finish_reason = generate_text(model, self.codec, "prompt", 4)

        self.assertEqual(text, "€")
        self.assertEqual(finish_reason, "context_limit")

    def test_bpe_valid_multibyte_character_can_span_generated_ids(self) -> None:
        tokenizer = ByteBPE.train(["seed", "seed"], vocab_size=258)
        model = ScriptedModel([0xE2, 0x82, 0xAC, tokenizer.eos_id])

        text, finish_reason = generate_text(model, tokenizer, "prompt", 4)

        self.assertEqual(text, "€")
        self.assertEqual(finish_reason, "eos")

    def test_bpe_merged_piece_can_end_mid_character(self) -> None:
        tokenizer = ByteBPE.train(["€€", "€€"], vocab_size=259)
        merged_id = tokenizer.merges[0][2]
        self.assertEqual(tokenizer.token_bytes[merged_id], b"\x82\xAC")
        model = ScriptedModel(
            [0xE2, merged_id, tokenizer.eos_id],
            vocabulary_size=tokenizer.vocab_size,
        )

        text, finish_reason = generate_text(model, tokenizer, "prompt", 3)

        self.assertEqual(text, "€")
        self.assertEqual(finish_reason, "eos")

    def test_bpe_malformed_generated_bytes_are_rejected(self) -> None:
        tokenizer = ByteBPE.train(["seed", "seed"], vocab_size=258)
        model = ScriptedModel([0x80, tokenizer.eos_id])

        with self.assertRaisesRegex(InferenceFailure, "valid complete UTF-8"):
            generate_text(model, tokenizer, "prompt", 2)

    def test_bpe_context_limit_rejects_an_unfinished_character(self) -> None:
        tokenizer = ByteBPE.train(["seed", "seed"], vocab_size=258)
        prompt_token_count = len(tokenizer.encode("prompt")[:-1])
        model = ScriptedModel(
            [0xE2, 0x82],
            context_length=prompt_token_count + 2,
            vocabulary_size=tokenizer.vocab_size,
        )

        with self.assertRaisesRegex(InferenceFailure, "valid complete UTF-8"):
            generate_text(model, tokenizer, "prompt", 4)

    def test_bpe_context_limit_returns_a_complete_character(self) -> None:
        tokenizer = ByteBPE.train(["seed", "seed"], vocab_size=258)
        prompt_token_count = len(tokenizer.encode("prompt")[:-1])
        model = ScriptedModel(
            [0xE2, 0x82, 0xAC],
            context_length=prompt_token_count + 3,
            vocabulary_size=tokenizer.vocab_size,
        )

        text, finish_reason = generate_text(model, tokenizer, "prompt", 4)

        self.assertEqual(text, "€")
        self.assertEqual(finish_reason, "context_limit")

    def test_cli_returns_structured_error_for_malformed_bpe_output(self) -> None:
        tokenizer = ByteBPE.train(["seed", "seed"], vocab_size=258)
        model = ScriptedModel([0x80, tokenizer.eos_id])
        stdin = io.TextIOWrapper(
            io.BytesIO(b'{"prompt":"prompt","max_new_tokens":2}'),
            encoding="utf-8",
        )
        stdout = io.StringIO()

        with (
            patch("sys.argv", ["archon.inference", "--run-dir", "unused"]),
            patch("sys.stdin", stdin),
            patch(
                "archon.inference.load_inference_model",
                return_value=(model, tokenizer, "model-digest"),
            ),
            redirect_stdout(stdout),
        ):
            exit_code = inference.main()

        response_text = stdout.getvalue()
        response = json.loads(response_text)
        self.assertEqual(exit_code, 2)
        self.assertEqual(
            response,
            {
                "ok": False,
                "error": {
                    "code": "INVALID_GENERATED_TEXT",
                    "message": "Generated output is not valid complete UTF-8.",
                },
            },
        )
        self.assertNotIn("\uFFFD", response_text)

    def test_cli_returns_structured_error_when_prompt_fills_context(self) -> None:
        prompt = "prompt"
        prompt_token_count = len(self.codec.encode(prompt)[:-1])
        model = ScriptedModel([], context_length=prompt_token_count)
        stdin = io.TextIOWrapper(
            io.BytesIO(
                json.dumps({"prompt": prompt, "max_new_tokens": 1}).encode("utf-8")
            ),
            encoding="utf-8",
        )
        stdout = io.StringIO()

        with (
            patch("sys.argv", ["archon.inference", "--run-dir", "unused"]),
            patch("sys.stdin", stdin),
            patch(
                "archon.inference.load_inference_model",
                return_value=(model, self.codec, "model-digest"),
            ),
            redirect_stdout(stdout),
        ):
            exit_code = inference.main()

        self.assertEqual(exit_code, 2)
        self.assertEqual(
            json.loads(stdout.getvalue()),
            {
                "ok": False,
                "error": {
                    "code": "NO_GENERATION_CAPACITY",
                    "message": (
                        "Prompt fills the checkpoint context; no tokens are "
                        "available to generate."
                    ),
                },
            },
        )

    def test_bpe_eos_and_cutoff_reject_unfinished_characters(self) -> None:
        tokenizer = ByteBPE.train(["seed", "seed"], vocab_size=258)
        for generated_ids, limit in (
            ([0xE2, 0x82, tokenizer.eos_id], 3),
            ([0xE2, 0x82], 2),
        ):
            with self.subTest(generated_ids=generated_ids):
                model = ScriptedModel(generated_ids)
                with self.assertRaisesRegex(
                    InferenceFailure, "valid complete UTF-8"
                ):
                    generate_text(model, tokenizer, "prompt", limit)


if __name__ == "__main__":
    unittest.main()
