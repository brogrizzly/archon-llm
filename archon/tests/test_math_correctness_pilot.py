from __future__ import annotations

import json
from pathlib import Path
import time
import unittest
from unittest.mock import patch

import torch

from archon.run_math_correctness_pilot import (
    _answers_match,
    _evaluate,
    _is_abstention,
    canonical_sha256,
    historical_cases,
    read_jsonl,
    tensor_state_sha256,
)
from archon.inference import InferenceFailure
from archon.tokenizer import load_text_codec

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "docs/research/artifacts"


class MathCorrectnessPilotPreflightTests(unittest.TestCase):
    def test_existing_scorer_normalization_positive_and_negative_cases(self) -> None:
        cases = [
            ("3", "3", True),
            (" ３ ", "3", True),
            ("3.0", "3", True),
            ("3e0", "3", True),
            ("answer: 3", "3", False),
            ("4", "3", False),
            ("unknown", "3", False),
            ("unknown", "unknown", True),
            ("1e999", "3", False),
            ("NaN", "3", False),
        ]
        for actual, expected, result in cases:
            with self.subTest(actual=actual, expected=expected):
                self.assertIs(_answers_match(actual, expected), result)

    def test_historical_diagnostic_is_the_unchanged_100_case_development_set(self) -> None:
        cases = historical_cases()
        self.assertEqual(len(cases), 100)
        self.assertEqual(len({row["id"] for row in cases}), 100)
        self.assertEqual(
            {name: sum(row["category"] == name for row in cases) for name in {
                "g4lo-displacement",
                "short-count",
                "multilingual",
                "utf8-and-punctuation",
                "variable-length",
            }},
            {
                "g4lo-displacement": 20,
                "short-count": 20,
                "multilingual": 20,
                "utf8-and-punctuation": 20,
                "variable-length": 20,
            },
        )
        self.assertTrue(all(row["source"] == "unchanged-historical-diagnostic" for row in cases))
        self.assertEqual(len(canonical_sha256(cases)), 64)
        audit_path = (
            ROOT
            / "artifacts/archon-site/public/evidence/data/2026-12-16-int8-drift-audit.json"
        )
        audit = json.loads(audit_path.read_text(encoding="utf-8"))
        self.assertIs(audit["heldout_test_used"], False)
        self.assertEqual(audit["case_count"], 100)
        self.assertEqual(
            audit["evaluation_classification"],
            "diagnostic_validation_not_untouched_final_test",
        )
        self.assertEqual(
            audit["independent_expected_answer_scoring"]["scores"]["float32"],
            {"correct": 0, "incorrect": 100, "sample_count": 100},
        )

    def test_generated_math_train_and_dev_are_balanced_and_disjoint(self) -> None:
        train_path = DATA / "2026-12-17-bpe-math-curriculum-train.jsonl"
        dev_path = DATA / "2026-12-17-bpe-math-curriculum-dev.jsonl"
        self.assertTrue(train_path.is_file())
        self.assertTrue(dev_path.is_file())
        train, dev = read_jsonl(train_path), read_jsonl(dev_path)
        self.assertEqual(len(train), 500)
        self.assertEqual(len(dev), 100)
        categories = {"addition", "subtraction", "multiplication", "geometry", "unknown"}
        for split in (train, dev):
            self.assertEqual(
                {category: sum(row["category"] == category for row in split) for category in categories},
                {category: 100 if split is train else 20 for category in categories},
            )
        self.assertFalse({row["prompt"] for row in train} & {row["prompt"] for row in dev})
        self.assertEqual(len({row["prompt"] for row in train}), len(train))
        self.assertEqual(len({row["prompt"] for row in dev}), len(dev))
        train_operands = {
            value for row in train for value in row["operands"].values()
        }
        dev_operands = {value for row in dev for value in row["operands"].values()}
        self.assertFalse(train_operands & dev_operands)
        self.assertTrue(all(row["target"] == "unknown" for row in dev if row["category"] == "unknown"))
        self.assertTrue(all(row["source"] == "existing-triangle-mathcore-v1" for row in dev if row["category"] == "geometry"))

    def test_unknown_abstention_is_not_confused_with_a_numeric_unknown(self) -> None:
        self.assertTrue(_is_abstention("unknown"))
        self.assertTrue(_is_abstention("I do not know"))
        self.assertFalse(_is_abstention("42"))
        self.assertFalse(_is_abstention("answer: 6"))

    def test_historical_benchmark_answers_do_not_appear_in_math_training_targets(self) -> None:
        historical_numeric = {
            row["expected"] for row in historical_cases()
        }
        train_targets = {
            row["target"]
            for row in read_jsonl(DATA / "2026-12-17-bpe-math-curriculum-train.jsonl")
        }
        self.assertFalse(historical_numeric & train_targets)
        historical_prompts = {row["prompt"] for row in historical_cases()}
        train_prompts = {
            row["prompt"]
            for row in read_jsonl(DATA / "2026-12-17-bpe-math-curriculum-train.jsonl")
        }
        self.assertFalse(historical_prompts & train_prompts)

    def test_registered_generation_fits_pinned_context_and_preserves_16_token_cap(self) -> None:
        codec = load_text_codec(ROOT / "archon/checkpoints/pilot-smoke-test/tokenizer.json")
        dev = read_jsonl(DATA / "2026-12-17-bpe-math-curriculum-dev.jsonl")
        lengths = [
            len(codec.encode(f"Q: {row['prompt']}\nA:")[:-1])
            for row in dev
        ]
        self.assertLessEqual(max(lengths) + 16, 64)
        old_lengths = [
            len(codec.encode(row["prompt"])[:-1])
            for row in historical_cases()
        ]
        self.assertLessEqual(max(old_lengths), 64)

    def test_initial_state_hash_works_without_numpy(self) -> None:
        state = {"weight": torch.tensor([[1.0, 2.0]], dtype=torch.float32)}
        self.assertEqual(tensor_state_sha256(state), tensor_state_sha256(state))
        self.assertEqual(len(tensor_state_sha256(state)), 64)

    def test_invalid_utf8_completion_is_recorded_and_evaluation_continues(self) -> None:
        cases = [
            {
                "id": "invalid-utf8",
                "category": "addition",
                "prompt": "2 + 2 =",
                "expected": "4",
            },
            {
                "id": "following-case",
                "category": "addition",
                "prompt": "3 + 3 =",
                "expected": "6",
            },
        ]
        with patch(
            "archon.run_math_correctness_pilot.generate_text",
            side_effect=[
                InferenceFailure(
                    "INVALID_GENERATED_TEXT",
                    "Generated output is not valid complete UTF-8.",
                ),
                ("6", "eos"),
            ],
        ):
            result = _evaluate(
                object(),
                object(),
                cases,
                dataset="historical-diagnostic",
                step=300,
                deadline=time.monotonic() + 60,
            )
        first, second = result["outputs"]
        self.assertIsNone(first["raw_output"])
        self.assertEqual(first["generation_error"]["code"], "INVALID_GENERATED_TEXT")
        self.assertFalse(first["raw_exact_correct"])
        self.assertEqual(result["generation_failures"], 1)
        self.assertEqual(result["raw_exact_correct"], 1)
        self.assertEqual(second["raw_output"], "6")

    def test_mathcore_geometry_examples_are_exact_integers(self) -> None:
        dev = read_jsonl(DATA / "2026-12-17-bpe-math-curriculum-dev.jsonl")
        for row in dev:
            if row["category"] != "geometry":
                continue
            x = int(row["operands"]["x"])
            y = int(row["operands"]["y"])
            self.assertEqual(row["source"], "existing-triangle-mathcore-v1")
            self.assertEqual(int(row["target"]), x * y // 2)


if __name__ == "__main__":
    unittest.main()
