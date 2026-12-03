from __future__ import annotations

from pathlib import Path
import unittest
from unittest.mock import patch

import torch

from evals.evidence.inference import EvidenceInferenceFailure
from evals.evidence.prompt_sensitivity import (
    evaluate_prompt_sensitivity,
    load_cases,
)
from evals.evidence.train import CAP, CODEC, predict


class ScriptedEvidenceModel:
    def __init__(self, token_ids: list[int]) -> None:
        self._token_ids = iter(token_ids)

    def __call__(self, input_ids: torch.Tensor) -> torch.Tensor:
        token_id = next(self._token_ids)
        logits = torch.full((1, input_ids.shape[1], CODEC.vocab_size), float("-inf"))
        logits[0, -1, token_id] = 0
        return logits


class PromptSensitivityTests(unittest.TestCase):
    def test_evidence_generation_distinguishes_eos_from_output_cap(self) -> None:
        ended = predict(
            ScriptedEvidenceModel([ord("3"), CODEC.eos_id]),
            "synthetic prompt",
        )
        capped = predict(
            ScriptedEvidenceModel([ord(character) for character in "12345678"]),
            "synthetic prompt",
        )

        self.assertEqual(ended["answer"], "3")
        self.assertEqual(ended["finish"], "eos")
        self.assertEqual(len(capped["tokens"]), CAP)
        self.assertEqual(capped["finish"], "cap")

    def test_frozen_prompts_change_only_the_apple_count(self) -> None:
        cases = load_cases()

        self.assertEqual(
            [case["id"] for case in cases],
            ["known-count", "zero-count", "missing-count"],
        )
        self.assertEqual(
            [case["expected"] for case in cases],
            ["3", "0", "unknown"],
        )
        self.assertEqual(
            cases[0]["prompt"].replace("3 ", "", 1),
            cases[2]["prompt"],
        )
        self.assertEqual(
            cases[1]["prompt"].replace("0 ", "", 1),
            cases[2]["prompt"],
        )
        self.assertTrue(all("box 8" in case["prompt"] for case in cases))

    @patch("evals.evidence.prompt_sensitivity.run_request")
    def test_report_keeps_raw_outputs_finish_reasons_and_exact_scores(
        self, run_request
    ) -> None:
        run_request.side_effect = [
            {
                "result": {
                    "raw_answer": " 3\n",
                    "finish_status": "eos",
                    "selected_seed": 11,
                    "checkpoint_digest": "a" * 64,
                }
            },
            {
                "result": {
                    "raw_answer": "8",
                    "finish_status": "cap",
                    "selected_seed": 11,
                    "checkpoint_digest": "a" * 64,
                }
            },
            {
                "result": {
                    "raw_answer": "0",
                    "finish_status": "eos",
                    "selected_seed": 11,
                    "checkpoint_digest": "a" * 64,
                }
            },
        ]

        report = evaluate_prompt_sensitivity(Path("synthetic-run"))

        self.assertEqual(
            report["totals"],
            {"correct": 1, "incorrect": 2, "context_limited": 0, "errors": 0},
        )
        self.assertEqual(
            [case["actual"] for case in report["cases"]],
            [" 3\n", "8", "0"],
        )
        self.assertEqual(
            [case["finish_reason"] for case in report["cases"]],
            ["eos", "cap", "eos"],
        )
        self.assertEqual(report["selected_seed"], 11)
        self.assertEqual(report["checkpoint_digest"], "a" * 64)

    @patch("evals.evidence.prompt_sensitivity.run_request")
    def test_context_limits_and_inference_errors_are_not_scored_as_answers(
        self, run_request
    ) -> None:
        run_request.side_effect = [
            {
                "result": {
                    "raw_answer": "",
                    "finish_status": "context_limit",
                    "selected_seed": 11,
                    "checkpoint_digest": "b" * 64,
                }
            },
            EvidenceInferenceFailure(
                "CHECKPOINT_UNAVAILABLE",
                "The selected checkpoint is unavailable.",
            ),
            EvidenceInferenceFailure(
                "CHECKPOINT_UNAVAILABLE",
                "The selected checkpoint is unavailable.",
            ),
        ]

        report = evaluate_prompt_sensitivity(Path("missing-run"))

        self.assertEqual(
            report["totals"],
            {"correct": 0, "incorrect": 0, "context_limited": 1, "errors": 2},
        )
        self.assertEqual(
            [case["status"] for case in report["cases"]],
            ["context_limited", "error", "error"],
        )
        self.assertEqual(
            report["cases"][1]["error_code"],
            "CHECKPOINT_UNAVAILABLE",
        )


if __name__ == "__main__":
    unittest.main()
