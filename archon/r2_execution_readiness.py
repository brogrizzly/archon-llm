"""Strict read-only validation for the unapproved AMC-001 R2 proposal."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

R2_PROPOSAL_SHA256 = (
    "43f5a40c396e216d05bd89f138c22d8d886745deaa4796c188091a9c4f6e2b8f"
)
R2_PROPOSAL_BYTES = 4941
R2_REGISTRATION_ID = "AMC-001-OF-001-R2"
R2_EVALUATION_STEPS = (0, 25, 50, 100, 250, 500)
R2_MAX_OPTIMIZER_STEPS = 500
R2_MAX_INFERENCE_CALLS = 96
R2_MAX_WALL_SECONDS = 600
R2_MAX_AGGREGATE_MEMORY_BYTES = 2_147_483_648
R2_PROPOSAL_PATH = (
    Path(__file__).resolve().parents[1]
    / "docs/research/artifacts/2026-12-30-amc-001-seed55-proposal/"
    / "registration-proposal.json"
)


class R2ProposalRejected(ValueError):
    """The pinned R2 proposal is malformed, changed, or outside its scope."""


def _strict_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise R2ProposalRejected(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def strict_json_bytes(raw: bytes) -> dict[str, Any]:
    """Decode strict UTF-8 JSON and reject duplicate keys at every object level."""
    if not isinstance(raw, bytes):
        raise R2ProposalRejected("Proposal content must be raw bytes.")
    try:
        value = json.loads(raw.decode("utf-8", errors="strict"), object_pairs_hook=_strict_object)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise R2ProposalRejected("Proposal is not strict UTF-8 JSON.") from exc
    if not isinstance(value, dict):
        raise R2ProposalRejected("Proposal root must be a JSON object.")
    return value


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise R2ProposalRejected(message)


def validate_r2_proposal_bytes(raw: bytes) -> dict[str, Any]:
    """Verify exact proposal bytes and the safety-critical R2 boundary fields."""
    if not isinstance(raw, bytes):
        raise R2ProposalRejected("Proposal content must be raw bytes.")
    if len(raw) != R2_PROPOSAL_BYTES:
        raise R2ProposalRejected("R2 proposal byte length differs from its pin.")
    if hashlib.sha256(raw).hexdigest() != R2_PROPOSAL_SHA256:
        raise R2ProposalRejected("R2 proposal SHA-256 differs from its pin.")
    proposal = strict_json_bytes(raw)

    _require(
        proposal.get("schema") == "archon.amc-001-overfit-preregistration.v2-proposal"
        and proposal.get("registration_id") == R2_REGISTRATION_ID,
        "Unexpected R2 proposal identity.",
    )
    _require(
        proposal.get("status") == "proposed_seed55_first_unapproved"
        and proposal.get("execution_authorized") is False
        and proposal.get("owner_approval") is None,
        "R2 proposal must remain unapproved and non-executable.",
    )
    candidate = proposal.get("candidate")
    _require(
        isinstance(candidate, dict)
        and candidate.get("id") == R2_REGISTRATION_ID
        and candidate.get("seed") == 55
        and candidate.get("cohort") == "development"
        and candidate.get("codec") == "existing-utf8-byte-258"
        and candidate.get("objective") == "answer-suffix-only-including-eos"
        and candidate.get("split") == "overfit"
        and candidate.get("parameter_count") == 90560
        and candidate.get("fresh_initialization") is True,
        "R2 candidate fields differ from the seed-55 proposal.",
    )
    model = proposal.get("model_config")
    _require(
        isinstance(model, dict)
        and model.get("vocabulary_size") == 258
        and model.get("context_tokens") == 64
        and model.get("parameter_count") == 90560,
        "R2 model dimensions differ from the proposal.",
    )
    dataset = proposal.get("dataset")
    _require(
        isinstance(dataset, dict)
        and dataset.get("examples") == 16
        and dataset.get("sha256")
        == "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c"
        and dataset.get("use_all_rows_every_step") is True
        and dataset.get("development_splits_accessed") is False
        and dataset.get("heldout_test_used") is False,
        "R2 dataset scope differs from the frozen 16-row proposal.",
    )
    training = proposal.get("training")
    _require(
        isinstance(training, dict)
        and training.get("optimizer") == "AdamW"
        and training.get("batch_size") == 16
        and training.get("learning_rate") == 0.001
        and training.get("weight_decay") == 0
        and training.get("gradient_clip_norm") == 1
        and training.get("device") == "cpu"
        and training.get("threads") == 1
        and training.get("python_seed") == 55
        and training.get("torch_seed") == 55
        and training.get("deterministic_algorithms") is True,
        "R2 training configuration differs from its fixed proposal.",
    )
    budget = proposal.get("budget")
    _require(
        isinstance(budget, dict)
        and budget.get("max_optimizer_steps") == R2_MAX_OPTIMIZER_STEPS
        and isinstance(budget.get("evaluation_steps"), list)
        and tuple(budget.get("evaluation_steps", ())) == R2_EVALUATION_STEPS
        and budget.get("max_wall_seconds") == R2_MAX_WALL_SECONDS
        and budget.get("max_rss_bytes") == R2_MAX_AGGREGATE_MEMORY_BYTES
        and budget.get("max_inference_calls") == R2_MAX_INFERENCE_CALLS
        and budget.get("stop_on_first_16_of_16") is True,
        "R2 budget or scheduled evaluation points differ from the proposal.",
    )
    evaluation = proposal.get("evaluation")
    _require(
        isinstance(evaluation, dict)
        and evaluation.get("expected_answer_passed_to_generator") is False
        and evaluation.get("mathcore_answer_injection") is False
        and evaluation.get("raw_outputs_persisted") is False
        and evaluation.get("eos_required") is True,
        "R2 evaluation boundary differs from the proposal.",
    )
    _require(
        proposal.get("resource_limit_enforcement")
        == "blocked_not_verified_for_revision",
        "R2 proposal must retain its unverified resource-limit status.",
    )
    _require(
        proposal.get("heldout_test_used") is False
        and proposal.get("development_splits_accessed") is False
        and proposal.get("final_holdout")
        == {"generated": False, "access_authorized": False},
        "R2 proposal must keep development and final-holdout access disabled.",
    )
    results = proposal.get("results")
    _require(
        isinstance(results, dict)
        and results.get("optimizer_steps") == 0
        and results.get("inference_calls") == 0
        and results.get("accuracy") is None
        and results.get("checkpoint_sha256") is None
        and results.get("energy_joules") is None,
        "R2 proposal must not claim execution results.",
    )
    amendment = proposal.get("amends")
    _require(
        isinstance(amendment, dict)
        and amendment.get("registration_id") == "AMC-001-OF-001"
        and amendment.get("sha256")
        == "64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa"
        and amendment.get("preserved_unchanged") is True,
        "R2 proposal does not bind the unchanged original registration.",
    )
    seed_order = proposal.get("seed_order")
    _require(
        isinstance(seed_order, dict)
        and seed_order.get("first") == 55
        and seed_order.get("development_comparisons") == [44, 66]
        and seed_order.get("replication_locked") == [77, 88, 99]
        and seed_order.get("replication_authorized") is False,
        "R2 seed-order boundaries differ from the proposal.",
    )
    return proposal


def load_r2_proposal() -> dict[str, Any]:
    """Read only the pinned proposal file; never opens a dataset."""
    try:
        raw = R2_PROPOSAL_PATH.read_bytes()
    except OSError as exc:
        raise R2ProposalRejected("Pinned R2 proposal file is unavailable.") from exc
    return validate_r2_proposal_bytes(raw)
