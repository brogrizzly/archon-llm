"""Research registration contracts and ProofGate/MathCore validation checks.

Alignment (architectural responsibility, not claims of completed integration
with the separate G4LO repository):
  - MathCore: validates declared quantitative constraints and bounds.
  - ProofGate: enforces eligibility, exact hash binding, and human authorization.
"""

from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass, field
from typing import Any, Mapping

RESERVED_REPLICATION_SEEDS = frozenset({77, 88, 99})

AMC_001_OF_001_CONTRACT: dict[str, Any] = {
    "experiment_id": "AMC-001-OF-001",
    "development_seed": 44,
    "reserved_replication_seeds": [77, 88, 99],
    "model_param_count": 90_560,
    "model_encoding": "direct-utf8",
    "objective": "answer-only-causal-learning",
    "dataset_id": "frozen-16-example-overfit-fixture",
    "dataset_example_count": 16,
    "max_optimizer_steps": 500,
    "max_elapsed_seconds": 600.0,
    "max_memory_bytes": 2_147_483_648,  # 2 GiB exact
    "device": "cpu",
    "max_training_threads": 1,
    "allow_dataset_expansion": False,
    "allow_subprocess_escape": False,
    "allow_auto_continuation": False,
}


class ContractError(ValueError):
    """Raised when registration constraints or authorization fail ProofGate."""


def canonical_json(data: Mapping[str, Any]) -> str:
    """Serialize mapping deterministically for SHA-256 hashing."""
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


def compute_registration_hash(registration: Mapping[str, Any]) -> str:
    """Return lowercase hex SHA-256 of canonical experiment registration JSON."""
    return hashlib.sha256(canonical_json(registration).encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class AuthorizationToken:
    """Synthetic fixture token only; not authenticated owner approval."""

    experiment_id: str
    registration_hash: str
    max_optimizer_steps: int
    max_elapsed_seconds: float
    max_memory_bytes: int
    approved_by: str
    approved_at_utc: str
    status: str = "APPROVED"
    notes: str = field(default="")


def validate_registration_constraints(registration: Mapping[str, Any]) -> None:
    """MathCore responsibility: validate declared resource bounds and lock rules."""
    required_keys = {
        "experiment_id",
        "development_seed",
        "model_param_count",
        "model_encoding",
        "objective",
        "dataset_id",
        "dataset_example_count",
        "max_optimizer_steps",
        "max_elapsed_seconds",
        "max_memory_bytes",
        "device",
        "max_training_threads",
        "allow_dataset_expansion",
        "allow_subprocess_escape",
        "allow_auto_continuation",
    }
    missing = sorted(required_keys - set(registration.keys()))
    if missing:
        raise ContractError(f"REGISTRATION_MISSING_FIELDS: {missing}")

    seed = registration["development_seed"]
    if seed in RESERVED_REPLICATION_SEEDS:
        raise ContractError(
            f"RESERVED_SEED_FORBIDDEN: seed {seed} is reserved for replication"
        )

    if type(registration["max_optimizer_steps"]) is not int or registration["max_optimizer_steps"] <= 0:
        raise ContractError("INVALID_STEP_LIMIT: must be > 0")
    if type(registration["max_elapsed_seconds"]) not in (int, float) or not math.isfinite(registration["max_elapsed_seconds"]) or registration["max_elapsed_seconds"] <= 0:
        raise ContractError("INVALID_TIME_LIMIT: must be > 0")
    if type(registration["max_memory_bytes"]) is not int or registration["max_memory_bytes"] <= 0:
        raise ContractError("INVALID_MEMORY_LIMIT: must be > 0")
    if registration["device"] != "cpu":
        raise ContractError(
            f"DEVICE_POLICY_VIOLATION: expected 'cpu', got {registration['device']!r}"
        )
    if registration["max_training_threads"] != 1:
        raise ContractError(
            f"THREAD_POLICY_VIOLATION: expected 1 thread, got {registration['max_training_threads']}"
        )
    if registration["allow_dataset_expansion"]:
        raise ContractError("DATASET_EXPANSION_FORBIDDEN")
    if registration["allow_subprocess_escape"]:
        raise ContractError("SUBPROCESS_ESCAPE_FORBIDDEN")
    if registration["allow_auto_continuation"]:
        raise ContractError("AUTO_CONTINUATION_FORBIDDEN")


def validate_registration_and_auth(
    registration: Mapping[str, Any],
    authorization: AuthorizationToken | None,
    expected_registration: Mapping[str, Any] | None = None,
) -> str:
    """ProofGate responsibility: bind execution strictly to frozen registration & auth.

    Returns the verified canonical registration SHA-256 hash.
    """
    validate_registration_constraints(registration)
    reg_hash = compute_registration_hash(registration)

    if expected_registration is not None:
        expected_hash = compute_registration_hash(expected_registration)
        if reg_hash != expected_hash:
            raise ContractError(
                f"REGISTRATION_MODIFIED: got {reg_hash[:12]}..., expected {expected_hash[:12]}..."
            )

    if authorization is None:
        raise ContractError("AUTHORIZATION_MISSING: execution requires explicit human approval")

    if authorization.status != "APPROVED":
        raise ContractError(
            f"AUTHORIZATION_INVALID_STATUS: expected 'APPROVED', got {authorization.status!r}"
        )

    if not authorization.approved_by or not authorization.approved_by.strip():
        raise ContractError("AUTHORIZATION_MISSING_APPROVER")

    if authorization.experiment_id != registration["experiment_id"]:
        raise ContractError(
            f"AUTHORIZATION_EXPERIMENT_MISMATCH: token={authorization.experiment_id!r}, "
            f"reg={registration['experiment_id']!r}"
        )

    if authorization.registration_hash != reg_hash:
        raise ContractError(
            f"AUTHORIZATION_HASH_MISMATCH: token={authorization.registration_hash[:12]}..., "
            f"reg={reg_hash[:12]}..."
        )

    if (
        authorization.max_optimizer_steps != registration["max_optimizer_steps"]
        or authorization.max_elapsed_seconds != registration["max_elapsed_seconds"]
        or authorization.max_memory_bytes != registration["max_memory_bytes"]
    ):
        raise ContractError("AUTHORIZATION_LIMIT_MISMATCH: token bounds differ from registration")

    return reg_hash
