"""AMC-001 runner contract tests; no optimizer steps or model training."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import random
import signal
import tempfile
import unittest

import torch

from archon.micro_correctness import load_pinned_bpe
from archon.micro_training_runner import (
    DEV_SPLITS,
    MAX_STEPS_PER_RUN,
    candidate_run_directory,
    execution_authorization,
    initialize_fresh_model,
    load_checkpoint,
    make_codec,
    model_config,
    save_checkpoint,
    score_ood_outputs,
    state_sha256,
    stop_reason,
    validate_draft,
    validation_report,
    verify_frozen_artifacts,
)
from archon.tokenizer import Utf8ByteCodec

ROOT = Path(__file__).resolve().parents[1]


class MicroTrainingRunnerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.registration = json.loads(
            (ROOT / "configs/amc-001-draft.json").read_text(encoding="utf-8")
        )

    def test_pinned_codecs_and_exact_parameter_counts(self) -> None:
        bpe = make_codec("pinned-bpe-320")
        byte = make_codec("existing-utf8-byte-258")
        self.assertEqual(bpe.vocab_size, 320)
        self.assertEqual(byte.vocab_size, 258)
        self.assertEqual(model_config(bpe).parameter_count(), 94_528)
        self.assertEqual(model_config(byte).parameter_count(), 90_560)
        for codec in (bpe, byte):
            encoded = codec.encode("Q: 12 + 8 =\nA:")
            self.assertEqual(codec.decode(encoded), "Q: 12 + 8 =\nA:")
        self.assertEqual(
            candidate_run_directory(44, "pinned-bpe-320", "full-next-token"),
            candidate_run_directory(44, "pinned-bpe-320", "full-next-token"),
        )

    def test_same_seed_initialization_reproduces_and_different_seed_changes_state(self) -> None:
        first = initialize_fresh_model(44, load_pinned_bpe())
        repeat = initialize_fresh_model(44, load_pinned_bpe())
        other = initialize_fresh_model(55, load_pinned_bpe())
        first_hash = state_sha256(first.state_dict())
        self.assertEqual(first_hash, state_sha256(repeat.state_dict()))
        self.assertNotEqual(first_hash, state_sha256(other.state_dict()))

    def test_archon_decoder_is_causal_for_prefix_logits(self) -> None:
        model = initialize_fresh_model(44, load_pinned_bpe()).eval()
        prefix = torch.tensor([[256, 49, 50]], dtype=torch.long)
        first_future = torch.tensor([[256, 49, 50, 51, 257]], dtype=torch.long)
        second_future = torch.tensor([[256, 49, 50, 52, 257]], dtype=torch.long)
        with torch.inference_mode():
            a = model(first_future)[:, :3, :]
            b = model(second_future)[:, :3, :]
        torch.testing.assert_close(a, b, rtol=0, atol=0)

    def test_checkpoint_round_trip_preserves_state_and_rng_without_updates(self) -> None:
        codec = load_pinned_bpe()
        model = initialize_fresh_model(44, codec)
        optimizer = torch.optim.AdamW(model.parameters(), lr=0.001)
        first_parameter = next(model.parameters())
        optimizer.state[first_parameter] = {
            "step": torch.tensor(3.0),
            "exp_avg": torch.zeros_like(first_parameter),
            "exp_avg_sq": torch.zeros_like(first_parameter),
        }
        metadata = {
            "registration_sha256": "a" * 64,
            "seed": 44,
            "codec": "pinned-bpe-320",
            "objective": "answer-suffix-only-including-eos",
            "split": "overfit",
            "split_sha256": "b" * 64,
            "heldout_test_used": False,
            "final_holdout_accessed": False,
        }
        before_hash = state_sha256(model.state_dict())
        with tempfile.TemporaryDirectory() as directory:
            checkpoint = Path(directory) / "last.pt"
            saved_hash = save_checkpoint(checkpoint, model, optimizer, step=3, metadata=metadata)
            self.assertEqual(saved_hash, hashlib.sha256(checkpoint.read_bytes()).hexdigest())
            self.assertEqual(checkpoint.with_suffix(".pt.sha256").read_text().strip(), saved_hash)
            expected_python_random = random.random()
            expected_torch_random = torch.rand(3)
            restored = initialize_fresh_model(44, codec)
            restored_optimizer = torch.optim.AdamW(restored.parameters(), lr=0.001)
            step, loaded_state_hash = load_checkpoint(
                checkpoint, restored, restored_optimizer, expected_metadata=metadata
            )
        self.assertEqual(step, 3)
        self.assertEqual(len(saved_hash), 64)
        self.assertEqual(loaded_state_hash, before_hash)
        self.assertEqual(state_sha256(restored.state_dict()), before_hash)
        self.assertEqual(random.random(), expected_python_random)
        torch.testing.assert_close(torch.rand(3), expected_torch_random, rtol=0, atol=0)
        self.assertEqual(len(restored_optimizer.state), 1)
        self.assertEqual(
            float(next(iter(restored_optimizer.state.values()))["step"]),
            3.0,
        )

    def test_checkpoint_rejects_mismatched_provenance_and_tampered_state(self) -> None:
        model = initialize_fresh_model(44, load_pinned_bpe())
        optimizer = torch.optim.AdamW(model.parameters(), lr=0.001)
        metadata = {"registration_sha256": "c" * 64, "seed": 44}
        with tempfile.TemporaryDirectory() as directory:
            checkpoint = Path(directory) / "last.pt"
            save_checkpoint(checkpoint, model, optimizer, step=0, metadata=metadata)
            fresh = initialize_fresh_model(44, load_pinned_bpe())
            fresh_optimizer = torch.optim.AdamW(fresh.parameters(), lr=0.001)
            with self.assertRaisesRegex(ValueError, "provenance"):
                load_checkpoint(checkpoint, fresh, fresh_optimizer, expected_metadata={"seed": 55})
            payload = torch.load(checkpoint, map_location="cpu", weights_only=True)
            payload["model_state_sha256"] = "0" * 64
            torch.save(payload, checkpoint)
            with self.assertRaisesRegex(ValueError, "whole-file SHA-256"):
                load_checkpoint(checkpoint, fresh, fresh_optimizer, expected_metadata=metadata)
            checkpoint.with_suffix(".pt.sha256").write_text(
                hashlib.sha256(checkpoint.read_bytes()).hexdigest(),
            )
            with self.assertRaisesRegex(ValueError, "integrity"):
                load_checkpoint(checkpoint, fresh, fresh_optimizer, expected_metadata=metadata)

    def test_current_draft_fails_closed_and_has_no_training_or_inference(self) -> None:
        validate_draft(self.registration)
        with self.assertRaisesRegex(PermissionError, "not authorized"):
            from archon.micro_training_runner import execution_authorization
            execution_authorization(
                self.registration, seed=44, codec_name="pinned-bpe-320",
                objective="full-next-token", split="overfit", max_steps=1,
            )
        report = validation_report(self.registration)
        self.assertFalse(report["execution_authorized"])
        self.assertFalse(report["training_started"])
        self.assertEqual(report["optimizer_steps"], 0)
        self.assertEqual(report["inference_calls"], 0)
        self.assertFalse(report["heldout_test_used"])
        self.assertFalse(report["final_holdout_accessed"])

    def test_current_source_manifest_versions_refactor_without_rewriting_history(self) -> None:
        repo_root = ROOT.parent
        historical = json.loads(
            (
                repo_root
                / "docs/research/artifacts/2026-12-19-amc-001/sha256-manifest.json"
            )
            .read_text(encoding="utf-8")
        )
        current = json.loads(
            (
                repo_root
                / "docs/research/artifacts/2026-12-20-amc-001/current-source-manifest.v1.json"
            ).read_text(encoding="utf-8")
        )
        historical_source = next(
            entry for entry in historical["files"]
            if entry["path"] == "archon/micro_correctness.py"
        )
        current_source = next(
            entry for entry in current["files"]
            if entry["path"] == "archon/micro_correctness.py"
        )

        self.assertEqual(
            historical_source["sha256"],
            "ba4bf5748271db162a1a3b849389455cd8cc73aac5ee4c928a469b22e905c51f",
        )
        self.assertEqual(current["historical_source"], historical_source)
        self.assertEqual(
            current["source_revision"],
            "dc03cfdd0361c6cddee38fa99e1168bf637fa4de",
        )
        self.assertEqual(
            current_source["sha256"],
            "efd056609fffc84609b94bb5cdd33792bfaa8962ed261ca0ef1f2cb98ee892e9",
        )
        report = verify_frozen_artifacts()
        self.assertEqual(report["manifest_files_verified"], len(historical["files"]))
        self.assertEqual(report["current_source_files_verified"], 1)
        self.assertEqual(report["historical_source_sha256"], historical_source["sha256"])

    def test_draft_rejects_changed_cohorts_and_budget(self) -> None:
        for key, value in (
            ("seed_proposal", [44, 55, 66]),
            ("execution_authorized", True),
        ):
            edited = dict(self.registration)
            edited[key] = value
            with self.assertRaises(ValueError):
                validate_draft(edited)
        self.assertEqual(MAX_STEPS_PER_RUN, 500)
        with self.assertRaisesRegex(ValueError, "preregistered"):
            candidate_run_directory(101, "pinned-bpe-320", "full-next-token")
        with self.assertRaisesRegex(ValueError, "registered"):
            candidate_run_directory(44, "pinned-bpe-320", "unregistered-objective")

    def test_local_json_approval_never_authenticates_owner_identity(self) -> None:
        authorized = dict(self.registration)
        authorized.update(status="authorized", execution_authorized=True)
        authorized["training"] = {
            "optimizer": "AdamW",
            "batch_size": 2,
            "learning_rate": 0.001,
            "weight_decay": 0.0,
            "gradient_clip_norm": 1.0,
            "context_length": 64,
            "device": "cpu",
            "threads": 1,
        }
        candidate = {
            "seed": 77,
            "codec": "pinned-bpe-320",
            "objective": "full-next-token",
            "split": "train",
            "max_optimizer_steps": 1,
        }
        authorized["run_authorization"] = {
            "schema": "archon.amc-001.run-authorization.v1",
            "human_approved": True,
            "approval_reference": "synthetic-test-only",
            "approved_at_utc": "2026-12-19T00:00:00Z",
            "registration_sha256": "",
            "candidate": candidate,
        }
        from archon.micro_training_runner import registration_digest
        authorized["run_authorization"]["registration_sha256"] = registration_digest(authorized)
        with self.assertRaisesRegex(PermissionError, "trusted external owner-authorization"):
            execution_authorization(
                authorized, seed=77, codec_name="pinned-bpe-320",
                objective="full-next-token", split="train", max_steps=1,
            )
        authorized["run_authorization"]["replication_review"] = {
            "human_approved": True,
            "approval_reference": "synthetic-review-only",
            "approved_at_utc": "2026-12-19T00:00:00Z",
        }
        with self.assertRaisesRegex(PermissionError, "local JSON approval fields"):
            execution_authorization(
                authorized, seed=77, codec_name="pinned-bpe-320",
                objective="full-next-token", split="train", max_steps=1,
            )
        with self.assertRaisesRegex(ValueError, "between 1 and 500"):
            execution_authorization(
                authorized, seed=77, codec_name="pinned-bpe-320",
                objective="full-next-token", split="train", max_steps=501,
            )

    def test_interruption_precedes_any_next_optimizer_step(self) -> None:
        self.assertEqual(stop_reason(0, 500, True), "interrupted")
        self.assertEqual(stop_reason(500, 500, False), "step_budget_reached")
        self.assertIsNone(stop_reason(499, 500, False))
        import archon.micro_training_runner as runner
        runner.STOP_REQUESTED = False
        runner._request_stop(signal.SIGINT, None)
        self.assertTrue(runner.STOP_REQUESTED)
        runner.STOP_REQUESTED = False

    def test_ood_metrics_are_separate_and_do_not_return_raw_text(self) -> None:
        result = score_ood_outputs([
            {
                "raw_output": "3",
                "finish_reason": "eos",
                "expected_answer": "3",
                "expected_numeric": 3,
                "requires_json": False,
                "expected_abstention": False,
                "accepted_abstentions": ["unknown"],
            },
            {
                "raw_output": '{"answer": 4}',
                "finish_reason": "eos",
                "expected_answer": None,
                "expected_numeric": None,
                "requires_json": True,
                "expected_abstention": None,
            },
            {
                "raw_output": "4",
                "finish_reason": "length",
                "expected_answer": None,
                "expected_numeric": None,
                "requires_json": False,
                "expected_abstention": False,
                "accepted_abstentions": ["unknown"],
            },
            {
                "raw_output": "unknown",
                "finish_reason": "eos",
                "expected_answer": "unknown",
                "expected_numeric": None,
                "requires_json": False,
                "expected_abstention": True,
                "accepted_abstentions": ["unknown"],
            },
        ])
        self.assertEqual(result["raw_exact_answers"], {"correct": 2, "count": 2, "accuracy": 1.0})
        self.assertEqual(result["arithmetic"], {"correct": 1, "count": 1, "accuracy": 1.0})
        self.assertEqual(result["json_syntax"], {"valid": 1, "count": 1, "validity": 1.0})
        self.assertEqual(result["abstention"]["correct"], 2)
        self.assertEqual(result["abstention"]["count"], 3)
        self.assertNotIn("raw_output", result)
        self.assertFalse(result["mathcore_invoked"])

    def test_ood_evaluation_exposes_only_named_development_splits(self) -> None:
        self.assertEqual(DEV_SPLITS, ("dev_pair", "dev_template", "dev_length"))
        from archon.micro_training_runner import evaluate_dev_split
        model = initialize_fresh_model(44, Utf8ByteCodec())
        with self.assertRaisesRegex(ValueError, "development splits"):
            evaluate_dev_split(model, Utf8ByteCodec(), "test")


if __name__ == "__main__":
    unittest.main()
