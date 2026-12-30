"""Narrow R2 proposal and fail-closed runner-entry checks; no model execution."""
from __future__ import annotations

import unittest
from unittest.mock import patch

from archon import micro_training_runner
from archon.r2_execution_readiness import (
    R2ProposalRejected,
    R2_PROPOSAL_PATH,
    R2_PROPOSAL_SHA256,
    strict_json_bytes,
    validate_r2_proposal_bytes,
)


class R2ProposalValidationTests(unittest.TestCase):
    def test_exact_pinned_seed55_proposal_is_accepted_as_unapproved(self) -> None:
        raw = R2_PROPOSAL_PATH.read_bytes()
        proposal = validate_r2_proposal_bytes(raw)
        self.assertEqual(len(raw), 4941)
        self.assertEqual(R2_PROPOSAL_SHA256, "43f5a40c396e216d05bd89f138c22d8d886745deaa4796c188091a9c4f6e2b8f")
        self.assertEqual(proposal["candidate"]["seed"], 55)
        self.assertIs(proposal["execution_authorized"], False)
        self.assertIsNone(proposal["owner_approval"])
        self.assertEqual(proposal["budget"]["max_optimizer_steps"], 500)
        self.assertEqual(proposal["budget"]["max_inference_calls"], 96)
        self.assertIsNone(proposal["results"]["accuracy"])

    def test_duplicate_keys_are_rejected_even_when_nested(self) -> None:
        with self.assertRaisesRegex(R2ProposalRejected, "Duplicate JSON key"):
            strict_json_bytes(b'{"outer":{"seed":55,"seed":44}}')

    def test_changed_proposal_bytes_are_rejected_by_pin(self) -> None:
        raw = R2_PROPOSAL_PATH.read_bytes()
        mutated = raw[:-1] + bytes([raw[-1] ^ 1])
        with self.assertRaisesRegex(R2ProposalRejected, "SHA-256"):
            validate_r2_proposal_bytes(mutated)

    def test_wrong_encoding_is_rejected(self) -> None:
        with self.assertRaises(R2ProposalRejected):
            strict_json_bytes(b"\xff")


class R2RunnerGateTests(unittest.TestCase):
    def test_general_gate_runs_before_proposal_read(self) -> None:
        with (
            patch.object(
                micro_training_runner,
                "require_execution_supervision",
                side_effect=PermissionError("synthetic gate denial"),
            ) as gate,
            patch.object(
                micro_training_runner,
                "load_r2_proposal",
                side_effect=AssertionError("proposal read before gate"),
            ) as proposal_loader,
        ):
            with self.assertRaisesRegex(PermissionError, "synthetic gate denial"):
                micro_training_runner.run_r2_candidate()
        gate.assert_called_once_with()
        proposal_loader.assert_not_called()

    def test_r2_specific_adapter_still_denies_after_general_gate(self) -> None:
        with (
            patch.object(micro_training_runner, "require_execution_supervision") as gate,
            patch.object(
                micro_training_runner,
                "load_r2_proposal",
                return_value={"execution_authorized": False},
            ) as proposal_loader,
            patch.object(
                micro_training_runner,
                "initialize_fresh_model",
                side_effect=AssertionError("model initialized"),
            ) as model_initializer,
            patch.object(
                micro_training_runner,
                "load_frozen_overfit_rows",
                side_effect=AssertionError("dataset opened"),
            ) as dataset_loader,
        ):
            with self.assertRaisesRegex(
                PermissionError, "trusted one-shot budget reservation"
            ):
                micro_training_runner.run_r2_candidate()
        gate.assert_called_once_with()
        proposal_loader.assert_called_once_with()
        model_initializer.assert_not_called()
        dataset_loader.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
