"""Model-free tests for the fixed paired-prompt R4 adapter core."""
from __future__ import annotations

import json
from pathlib import Path
import sys
import unittest

from archon.amca_r4_adapter import (
    AttemptReservationError,
    R4ExecutionBlocked,
    TerminalGenerationFailure,
    run_after_normal_gate,
    run_prompt_only_adapter,
)
from archon.workflow_gate import preflight


ROOT = Path(__file__).resolve().parents[4]
FIXTURE = (
    ROOT
    / "docs/research/artifacts/2026-12-19-amc-001/overfit.jsonl"
)


def fake_generated(text: str, finish_reason: str) -> tuple[str, str, tuple[int, ...]]:
    byte_ids = tuple(text.encode("utf-8"))
    token_ids = byte_ids + ((257,) if finish_reason == "eos" else ())
    return text, finish_reason, token_ids


class AMCAR4AdapterTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.fixture_bytes = FIXTURE.read_bytes()

    def test_adapter_import_does_not_import_torch_or_model(self) -> None:
        self.assertNotIn("torch", sys.modules)
        self.assertNotIn("archon.model", sys.modules)

    def test_exact_32_prompt_only_calls_keep_pair_order_and_denominators(self) -> None:
        calls = []
        reservations = []
        settlements = []
        events = []

        def generate(
            prompt: str,
            *,
            max_new_tokens: int,
        ) -> tuple[str, str, tuple[int, ...]]:
            calls.append((prompt, max_new_tokens))
            events.append(("generate", prompt))
            return fake_generated("not-a-target", "eos")

        report = run_prompt_only_adapter(
            self.fixture_bytes,
            generate,
            runtime_tag="test-cpu-fp32",
            reserve_attempt=lambda ordinal, attempt_id, case_id, arm: (
                reservations.append((ordinal, attempt_id, case_id, arm)),
                events.append(("reserve", ordinal)),
            ),
            settle_attempt=lambda record: (
                settlements.append(record),
                events.append(("settle", record["ordinal"])),
            ),
        )

        self.assertEqual(len(calls), 32)
        self.assertEqual([item[0] for item in reservations], list(range(1, 33)))
        self.assertEqual(
            [item[1] for item in reservations],
            [f"r4-attempt-{ordinal:02d}" for ordinal in range(1, 33)],
        )
        self.assertEqual(len(settlements), 32)
        for index in range(0, len(events), 3):
            self.assertEqual(
                [event[0] for event in events[index : index + 3]],
                ["reserve", "generate", "settle"],
            )
        self.assertEqual(
            [arm for _, _, _, arm in reservations[:4]],
            ["original", "single_ascii_space"] * 2,
        )
        for index in range(0, 32, 2):
            self.assertEqual(calls[index + 1][0], calls[index][0] + " ")
        self.assertTrue(all(budget == 16 for _, budget in calls))
        self.assertEqual(report["outcome_count"], 32)
        self.assertEqual(report["attempts_reserved_and_scored"], 32)
        self.assertEqual(report["arms"]["original"]["denominator"], 16)
        self.assertEqual(report["arms"]["single_ascii_space"]["denominator"], 16)
        self.assertEqual(report["attempt_errors"], [])
        self.assertFalse(report["raw_outputs_exposed"])
        self.assertNotIn("not-a-target", json.dumps(report))
        self.assertNotIn("not-a-target", json.dumps(settlements))

    def test_generation_error_is_metadata_only_and_stays_in_denominator(self) -> None:
        calls = 0

        def generate(
            prompt: str,
            *,
            max_new_tokens: int,
        ) -> tuple[str, str, tuple[int, ...]]:
            nonlocal calls
            calls += 1
            if calls == 1:
                raise RuntimeError("raw output must not be copied")
            return fake_generated("0", "eos")

        report = run_prompt_only_adapter(
            self.fixture_bytes,
            generate,
            runtime_tag="test-cpu-fp32",
        )

        self.assertEqual(calls, 32)
        self.assertEqual(report["arms"]["original"]["denominator"], 16)
        self.assertEqual(report["arms"]["original"]["generation_error"], 1)
        self.assertEqual(report["attempt_errors"][0]["ordinal"], 1)
        self.assertEqual(report["attempt_errors"][0]["error_type"], "RuntimeError")
        self.assertNotIn("raw output must not be copied", json.dumps(report))

    def test_output_is_not_trimmed_or_normalized(self) -> None:
        report = run_prompt_only_adapter(
            self.fixture_bytes,
            lambda prompt, *, max_new_tokens: fake_generated(" 0 ", "eos"),
            runtime_tag="test-cpu-fp32",
        )

        self.assertEqual(report["arms"]["original"]["raw_text_exact"], 0)
        self.assertEqual(report["arms"]["original"]["strict_exact"], 0)
        self.assertEqual(report["arms"]["original"]["separator_inclusive_exact"], 0)

    def test_eos_is_required_from_the_token_trace_not_inferred_from_status(self) -> None:
        report = run_prompt_only_adapter(
            self.fixture_bytes,
            lambda prompt, *, max_new_tokens: ("0", "eos", (ord("0"),)),
            runtime_tag="test-cpu-fp32",
        )

        self.assertEqual(report["arms"]["original"]["generation_error"], 16)
        self.assertEqual(report["attempt_errors"][0]["error_type"], "AdapterError")

    def test_terminal_process_error_is_recorded_then_stops_without_retry(self) -> None:
        calls = 0
        reservations = []
        settlements = []

        def generate(prompt: str, *, max_new_tokens: int):
            nonlocal calls
            calls += 1
            if calls == 2:
                raise TimeoutError("terminal; do not retry")
            return fake_generated("0", "eos")

        with self.assertRaises(TerminalGenerationFailure) as raised:
            run_prompt_only_adapter(
                self.fixture_bytes,
                generate,
                runtime_tag="test-cpu-fp32",
                reserve_attempt=lambda ordinal, attempt_id, case_id, arm: (
                    reservations.append((ordinal, attempt_id))
                ),
                settle_attempt=lambda record: settlements.append(record),
            )

        self.assertEqual(calls, 2)
        self.assertEqual(len(reservations), 2)
        self.assertEqual(len(settlements), 2)
        self.assertEqual(raised.exception.record["ordinal"], 2)
        self.assertEqual(raised.exception.record["error_type"], "TimeoutError")
        self.assertNotIn("terminal; do not retry", str(raised.exception))

    def test_reservation_failure_stops_before_unreserved_generation(self) -> None:
        seen_prompts = []

        def reserve(ordinal: int, attempt_id: str, case_id: str, arm: str) -> None:
            if ordinal == 3:
                raise OSError("authority unavailable")

        with self.assertRaises(AttemptReservationError):
            run_prompt_only_adapter(
                self.fixture_bytes,
                lambda prompt, *, max_new_tokens: (
                    seen_prompts.append(prompt) or fake_generated("0", "eos")
                ),
                runtime_tag="test-cpu-fp32",
                reserve_attempt=reserve,
            )
        self.assertEqual(len(seen_prompts), 2)

    def test_settlement_failure_stops_the_remaining_schedule(self) -> None:
        seen_prompts = []

        def settle(record: dict[str, object]) -> None:
            if record["ordinal"] == 2:
                raise OSError("authority unavailable")

        with self.assertRaises(AttemptReservationError):
            run_prompt_only_adapter(
                self.fixture_bytes,
                lambda prompt, *, max_new_tokens: (
                    seen_prompts.append(prompt) or fake_generated("0", "eos")
                ),
                runtime_tag="test-cpu-fp32",
                settle_attempt=settle,
            )
        self.assertEqual(len(seen_prompts), 2)

    def test_normal_model_gate_reports_blockers_without_model_activity(self) -> None:
        report = preflight("model-evaluation")

        self.assertEqual(report["disposition"], "blocked")
        self.assertFalse(report["r4_readiness"]["weights_opened"])
        self.assertFalse(report["r4_readiness"]["model_imported"])
        self.assertEqual(report["r4_readiness"]["inference_calls"], 0)
        self.assertEqual(report["activity"]["inference_calls"], 0)

    def test_blocked_gate_does_not_import_model_or_open_weights(self) -> None:
        accounting_calls = []
        with self.assertRaises(R4ExecutionBlocked):
            run_after_normal_gate(
                self.fixture_bytes,
                {},
                b"",
                b"",
                runtime_tag="test-cpu-fp32",
                consume_authorization=lambda registration_sha256, approval_id: (
                    accounting_calls.append("consume")
                ),
                reserve_attempt=lambda ordinal, attempt_id, case_id, arm: (
                    accounting_calls.append("reserve")
                ),
                settle_attempt=lambda record: accounting_calls.append("settle"),
            )

        self.assertEqual(accounting_calls, [])
        self.assertNotIn("torch", sys.modules)
        self.assertNotIn("archon.model", sys.modules)


if __name__ == "__main__":
    unittest.main()
