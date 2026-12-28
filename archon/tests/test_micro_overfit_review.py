"""Isolated preregistration and overfit-score contracts; no model inference/training."""
from __future__ import annotations

import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import torch

from archon.micro_correctness import ROOT
from archon.micro_training_batch import OBJECTIVES, prepare_batch
from archon.micro_training_runner import (
    execution_authorization,
    execution_supervision_preflight,
    evaluate_overfit_split,
    load_frozen_overfit_rows,
    load_checkpoint,
    overfit_batch_rows,
    run_candidate,
    save_checkpoint,
    state_sha256,
    registration_digest,
    validate_single_overfit_preregistration,
)
from archon.tokenizer import Utf8ByteCodec


REGISTRATION_PATH = (
    ROOT / "docs/research/artifacts/2026-12-20-amc-001-overfit/registration.json"
)
CURRENT_DRAFT_PATH = ROOT / "archon/configs/amc-001-draft.json"


class _SyntheticModelState:
    def __init__(self) -> None:
        self.weight = torch.tensor([1.25], dtype=torch.float32)

    def state_dict(self) -> dict[str, torch.Tensor]:
        return {"weight": self.weight.clone()}

    def load_state_dict(self, state: dict[str, torch.Tensor], strict: bool = True) -> None:
        if strict and set(state) != {"weight"}:
            raise ValueError("synthetic state keys mismatch")
        self.weight.copy_(state["weight"])


class _SyntheticOptimizerState:
    def state_dict(self) -> dict[str, object]:
        return {"synthetic": True}

    def load_state_dict(self, state: dict[str, object]) -> None:
        if state != {"synthetic": True}:
            raise ValueError("synthetic optimizer state mismatch")


class MicroOverfitReviewTests(unittest.TestCase):
    def setUp(self) -> None:
        self.registration = json.loads(REGISTRATION_PATH.read_text(encoding="utf-8"))
        self.current_draft = json.loads(CURRENT_DRAFT_PATH.read_text(encoding="utf-8"))

    def test_preregistration_is_exactly_one_unapproved_seed_44_condition(self) -> None:
        with patch(
            "archon.micro_training_runner.build_splits",
            side_effect=AssertionError("development splits must not be built"),
        ):
            report = validate_single_overfit_preregistration(self.registration)
        self.assertEqual(report["registration_status"], "proposed_unapproved")
        self.assertEqual(report["frozen_overfit_examples"], 16)
        self.assertEqual(report["parameter_count"], 90_560)
        self.assertFalse(report["development_splits_accessed"])
        self.assertFalse(report["final_holdout_accessed"])
        self.assertEqual(report["optimizer_steps"], 0)
        self.assertEqual(report["inference_calls"], 0)
        self.assertFalse(report["execution_ready"])

    def test_draft_rejects_authority_fields_and_resource_cap_changes(self) -> None:
        for edit in (
            {"execution_authorized": True},
            {"owner_approval": {"human_approved": True}},
            {"budget": {**self.registration["budget"], "max_optimizer_steps": 501}},
            {"resource_limit_enforcement": "implemented"},
        ):
            changed = copy.deepcopy(self.registration)
            changed.update(edit)
            with self.assertRaises(ValueError):
                validate_single_overfit_preregistration(changed)

    def test_current_runner_denies_execution_without_owner_authorization(self) -> None:
        with self.assertRaisesRegex(PermissionError, "not authorized"):
            execution_authorization(
                self.current_draft,
                seed=44,
                codec_name="existing-utf8-byte-258",
                objective=OBJECTIVES[1],
                split="overfit",
                max_steps=500,
            )
        # The new review document is deliberately not accepted as an executable
        # campaign registration.
        with self.assertRaisesRegex(ValueError, "Unsupported AMC-001 registration"):
            execution_authorization(
                self.registration,
                seed=44,
                codec_name="existing-utf8-byte-258",
                objective=OBJECTIVES[1],
                split="overfit",
                max_steps=500,
            )

    def test_forged_local_approval_stays_denied_even_if_host_probe_is_mocked_ready(self) -> None:
        authorized = copy.deepcopy(self.current_draft)
        authorized.update(status="authorized", execution_authorized=True)
        authorized["training"] = {
            "optimizer": "AdamW",
            "batch_size": 16,
            "learning_rate": 0.001,
            "weight_decay": 0.0,
            "gradient_clip_norm": 1.0,
            "context_length": 64,
            "device": "cpu",
            "threads": 1,
        }
        authorized["run_authorization"] = {
            "schema": "archon.amc-001.run-authorization.v1",
            "human_approved": True,
            "approval_reference": "editable-local-claim",
            "approved_at_utc": "2026-12-28T00:00:00Z",
            "registration_sha256": "",
            "candidate": {
                "seed": 44,
                "codec": "existing-utf8-byte-258",
                "objective": OBJECTIVES[1],
                "split": "overfit",
                "max_optimizer_steps": 500,
            },
        }
        authorized["run_authorization"]["registration_sha256"] = registration_digest(authorized)
        ready = {
            "ready": True,
            "dedicated_worker_tree_cgroup_verified": True,
            "aggregate_memory_limit_enforced": True,
            "trusted_owner_authorization_verified": True,
            "durable_budget_accounting_available": True,
            "blockers": [],
        }
        with (
            patch("archon.micro_training_runner.execution_supervision_preflight", return_value=ready),
            patch(
                "archon.micro_training_runner.initialize_fresh_model",
                side_effect=AssertionError("denied calls must not construct a model"),
            ) as initialize,
        ):
            with self.assertRaisesRegex(PermissionError, "local JSON approval fields"):
                run_candidate(
                    authorized,
                    seed=44,
                    codec_name="existing-utf8-byte-258",
                    objective=OBJECTIVES[1],
                    split="overfit",
                    max_steps=500,
                )
        initialize.assert_not_called()

    def test_live_candidate_path_fails_closed_before_authorization_or_model_setup(self) -> None:
        with (
            patch(
                "archon.micro_training_runner.execution_authorization",
                side_effect=AssertionError("local JSON must not authorize a real run"),
            ) as authorization,
            patch(
                "archon.micro_training_runner.initialize_fresh_model",
                side_effect=AssertionError("model construction must not begin"),
            ) as initialize,
        ):
            with self.assertRaisesRegex(
                PermissionError, "aggregate limit"
            ):
                run_candidate(
                    self.current_draft,
                    seed=44,
                    codec_name="existing-utf8-byte-258",
                    objective=OBJECTIVES[1],
                    split="overfit",
                    max_steps=500,
                )
        authorization.assert_not_called()
        initialize.assert_not_called()

    def test_environment_probe_does_not_mistake_observation_for_enforcement(self) -> None:
        status = execution_supervision_preflight()
        self.assertFalse(status["ready"])
        self.assertFalse(status["aggregate_memory_limit_enforced"])
        self.assertFalse(status["dedicated_worker_tree_cgroup_verified"])
        self.assertFalse(status["trusted_owner_authorization_verified"])
        self.assertFalse(status["durable_budget_accounting_available"])
        self.assertTrue(status["blockers"])

    def test_overfit_rows_and_answer_only_batch_do_not_materialize_dev_splits(self) -> None:
        rows = load_frozen_overfit_rows()
        with patch(
            "archon.micro_training_batch.build_splits",
            side_effect=AssertionError("development splits must not be built"),
        ):
            batch = prepare_batch(rows, Utf8ByteCodec(), OBJECTIVES[1])
        self.assertEqual(len(overfit_batch_rows(rows, 16)), 16)
        self.assertEqual(len(batch.input_ids), 16)
        self.assertTrue(all(len(tokens) == 64 for tokens in batch.input_ids))
        self.assertEqual(batch.supervised_tokens, 48)
        self.assertEqual(batch.answer_suffix_tokens, 48)
        with self.assertRaisesRegex(ValueError, "complete frozen 16-row batch"):
            overfit_batch_rows(rows[:-1], 16)
        with self.assertRaisesRegex(ValueError, "complete frozen 16-row batch"):
            overfit_batch_rows(rows, 8)

    def test_overfit_scorer_receives_prompts_only_and_separates_failure_counts(self) -> None:
        generated: list[str] = []

        def fake_generate(model, codec, prompt, *, max_new_tokens):
            self.assertIsNone(model)
            self.assertIsInstance(codec, Utf8ByteCodec)
            self.assertIsInstance(prompt, str)
            self.assertEqual(max_new_tokens, 16)
            generated.append(prompt)
            index = len(generated) - 1
            if index == 1:
                return "01", "eos"
            if index == 2:
                return "3", "max_new_tokens"
            if index == 3:
                raise RuntimeError("synthetic generation failure")
            return "0", "eos"

        with patch(
            "archon.micro_training_runner.build_splits",
            side_effect=AssertionError("development splits must not be built"),
        ):
            report = evaluate_overfit_split(None, Utf8ByteCodec(), fake_generate)
        self.assertEqual(len(generated), 16)
        self.assertEqual(report["examples"], 16)
        self.assertEqual(report["canonical_integer_format"], {"valid": 14, "count": 16})
        self.assertEqual(report["termination"], {"eos": 14, "non_eos": 1, "count": 16})
        self.assertEqual(report["errors"], {"format": 1, "generation": 1, "count": 16})
        self.assertFalse(report["acceptance"]["passed"])
        self.assertFalse(report["raw_outputs_persisted"])
        self.assertFalse(report["mathcore_invoked"])
        self.assertFalse(report["development_splits_accessed"])
        self.assertFalse(report["final_holdout_accessed"])

    def test_synthetic_checkpoint_provenance_rejects_other_registration(self) -> None:
        model = _SyntheticModelState()
        optimizer = _SyntheticOptimizerState()
        metadata = {
            "registration_sha256": "a" * 64,
            "seed": 44,
            "codec": "existing-utf8-byte-258",
            "objective": OBJECTIVES[1],
            "split": "overfit",
            "split_sha256": self.registration["dataset"]["sha256"],
            "heldout_test_used": False,
            "final_holdout_accessed": False,
        }
        with tempfile.TemporaryDirectory() as directory:
            checkpoint = Path(directory) / "mock.pt"
            file_digest = save_checkpoint(
                checkpoint, model, optimizer, step=0, metadata=metadata
            )
            self.assertEqual(len(file_digest), 64)
            with self.assertRaisesRegex(ValueError, "provenance"):
                load_checkpoint(
                    checkpoint,
                    _SyntheticModelState(),
                    _SyntheticOptimizerState(),
                    expected_metadata={**metadata, "registration_sha256": "b" * 64},
                )
            restored = _SyntheticModelState()
            step, state_digest = load_checkpoint(
                checkpoint,
                restored,
                _SyntheticOptimizerState(),
                expected_metadata=metadata,
            )
        self.assertEqual(step, 0)
        self.assertEqual(state_digest, state_sha256(model.state_dict()))
        torch.testing.assert_close(restored.weight, model.weight, rtol=0, atol=0)


if __name__ == "__main__":
    unittest.main()
