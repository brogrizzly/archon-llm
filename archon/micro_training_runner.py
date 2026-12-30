"""Single-candidate AMC-001 CPU runner, fail-closed until separately approved.

The default registration is a draft. Validation and synthetic mechanics tests
do not train, run inference, inspect the final holdout, or change public weights.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import random
import re
import signal
from typing import Any, Callable, Sequence

import torch
from torch.nn import functional as F

from .config import ModelConfig
from .inference import generate_text
from .micro_correctness import (
    CONTEXT,
    Fixture,
    MAX_NEW_TOKENS,
    ROOT,
    build_splits,
    fixture_bytes,
    load_pinned_bpe,
    score_completed,
    sha256,
)
from .micro_training_batch import IGNORE_INDEX, OBJECTIVES, prepare_batch
from .model import ArchonDecoder
from .r2_execution_readiness import load_r2_proposal
from .tokenizer import ByteBPE, TextCodec, Utf8ByteCodec

REPO_ROOT = ROOT
REGISTRATION = ROOT / "archon/configs/amc-001-draft.json"
ARTIFACTS = ROOT / "docs/research/artifacts/2026-12-19-amc-001"
CURRENT_SOURCE_MANIFEST = (
    ROOT / "docs/research/artifacts/2026-12-20-amc-001/current-source-manifest.v1.json"
)
RUNS_ROOT = ROOT / "archon/runs/amc-001"
MAX_STEPS_PER_RUN = 500
MAX_CAMPAIGN_STEPS = 12_000
CODECS = ("pinned-bpe-320", "existing-utf8-byte-258")
SPLITS = ("overfit", "train")
DEV_SPLITS = ("dev_pair", "dev_template", "dev_length")
STOP_REQUESTED = False


def candidate_run_directory(
    seed: int, codec_name: str, objective: str,
) -> Path:
    """Give each of the 24 preregistered candidates exactly one ignored output path."""
    if type(seed) is not int or seed not in (44, 55, 66, 77, 88, 99):
        raise ValueError("Seed must be one of the six preregistered AMC-001 seeds.")
    if codec_name not in CODECS or objective not in OBJECTIVES:
        raise ValueError("Candidate arms are outside the registered campaign.")
    return RUNS_ROOT / f"seed-{seed}" / codec_name / objective


def canonical_sha256(value: Any) -> str:
    raw = json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
        allow_nan=False,
    ).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def registration_digest(registration: dict[str, Any]) -> str:
    """Digest the complete registration except its detached approval record."""
    payload = dict(registration)
    payload.pop("run_authorization", None)
    return canonical_sha256(payload)


def validate_draft(registration: dict[str, Any]) -> None:
    """Check frozen cohort/budget boundaries for the current no-run draft."""
    validate_registration(registration)
    if registration.get("status") != "draft" or registration.get("execution_authorized") is not False:
        raise ValueError("This validation path accepts only the unapproved draft.")


def validate_registration(registration: dict[str, Any]) -> None:
    """Check the immutable campaign shape for either draft or future authorized state."""
    if registration.get("schema") != "archon.amc-001.draft.v1":
        raise ValueError("Unsupported AMC-001 registration schema.")
    if registration.get("experiment_id") != "AMC-001":
        raise ValueError("Unexpected experiment identity.")
    if registration.get("heldout_test_used", False) is not False:
        raise ValueError("The final holdout must remain explicitly unused.")
    if registration.get("final_holdout") != {
        "generated": False,
        "access_authorized": False,
    }:
        raise ValueError("Final holdout generation and access must remain disabled.")
    if registration.get("seed_proposal") != [44, 55, 66, 77, 88, 99]:
        raise ValueError("AMC-001 seed cohorts differ from the reviewed plan.")
    if registration.get("seed_cohorts") != {
        "development": [44, 55, 66],
        "replication": [77, 88, 99],
    }:
        raise ValueError("Development and replication cohorts must stay distinct.")
    campaign = registration.get("proposed_campaign")
    if campaign != {
        "arms_per_seed": 4,
        "development_runs": 12,
        "replication_runs": 12,
        "total_runs": 24,
        "max_optimizer_steps_per_run": MAX_STEPS_PER_RUN,
        "total_proposed_optimizer_step_ceiling": MAX_CAMPAIGN_STEPS,
        "replication_requires_separate_human_review": True,
    }:
        raise ValueError("The 24-run proposed ceiling or separate replication gate changed.")
    status = registration.get("status")
    authorized = registration.get("execution_authorized")
    if status not in {"draft", "authorized"} or type(authorized) is not bool:
        raise ValueError("Registration status or execution authority is invalid.")
    if (status == "draft") != (authorized is False):
        raise ValueError("Draft and execution-authority labels conflict.")


def verify_frozen_artifacts() -> dict[str, Any]:
    """Verify frozen data plus the separately versioned current source snapshot."""
    manifest_path = ARTIFACTS / "sha256-manifest.json"
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes)
    current_source_manifest_bytes = CURRENT_SOURCE_MANIFEST.read_bytes()
    current_source_manifest = json.loads(current_source_manifest_bytes)
    current_source_path = "archon/micro_correctness.py"
    historical_entries = [
        entry for entry in manifest.get("files", [])
        if entry.get("path") == current_source_path
    ]
    historical_source = current_source_manifest.get("historical_source")
    current_source_entries = current_source_manifest.get("files")
    if (
        current_source_manifest.get("schema")
        != "archon.amc-001.current-source-manifest.v1"
        or current_source_manifest.get("experiment_id") != "AMC-001"
        or current_source_manifest.get("historical_manifest_path")
        != manifest_path.relative_to(REPO_ROOT).as_posix()
        or current_source_manifest.get("historical_manifest_sha256")
        != sha256(manifest_bytes)
        or len(historical_entries) != 1
        or historical_source != historical_entries[0]
        or not isinstance(current_source_entries, list)
        or len(current_source_entries) != 1
        or current_source_entries[0].get("path") != current_source_path
        or not re.fullmatch(
            r"[0-9a-f]{40}",
            str(current_source_manifest.get("source_revision", "")),
        )
    ):
        raise ValueError("The versioned AMC current-source manifest is invalid.")

    failures: list[str] = []
    for entry in manifest["files"]:
        # Keep the Dec 19 hash as an immutable historical snapshot. The Dec 20
        # source refactor is verified against its own explicitly linked manifest.
        if entry["path"] == current_source_path:
            continue
        path = REPO_ROOT / entry["path"]
        if (
            not path.is_file()
            or path.stat().st_size != entry["bytes"]
            or sha256(path.read_bytes()) != entry["sha256"]
        ):
            failures.append(entry["path"])
    if failures:
        raise ValueError(f"Frozen AMC-001 artifact hash mismatch: {failures}")

    current_source_failures: list[str] = []
    for entry in current_source_entries:
        path = REPO_ROOT / entry["path"]
        if (
            not path.is_file()
            or path.stat().st_size != entry["bytes"]
            or sha256(path.read_bytes()) != entry["sha256"]
        ):
            current_source_failures.append(entry["path"])
    if current_source_failures:
        raise ValueError(
            f"Versioned AMC current-source hash mismatch: {current_source_failures}"
        )

    generated = build_splits()
    split_hashes: dict[str, str] = {}
    for split_name, rows in generated.items():
        path = ARTIFACTS / f"{split_name}.jsonl"
        expected = fixture_bytes(rows)
        if path.read_bytes() != expected:
            raise ValueError(f"Generated {split_name} split differs from its frozen bytes.")
        split_hashes[split_name] = sha256(expected)
    if len(generated["overfit"]) != 16:
        raise ValueError("Overfit sanity fixture must contain exactly 16 examples.")
    return {
        "manifest_path": manifest_path.relative_to(REPO_ROOT).as_posix(),
        "manifest_base_commit": manifest["base_commit"],
        "manifest_files_verified": len(manifest["files"]),
        "historical_source_sha256": historical_source["sha256"],
        "current_source_manifest_path": CURRENT_SOURCE_MANIFEST.relative_to(
            REPO_ROOT
        ).as_posix(),
        "current_source_manifest_sha256": sha256(current_source_manifest_bytes),
        "current_source_revision": current_source_manifest["source_revision"],
        "current_source_files_verified": len(current_source_entries),
        "split_counts": {name: len(rows) for name, rows in generated.items()},
        "split_sha256": split_hashes,
        "heldout_test_used": False,
        "final_holdout_accessed": False,
    }


def load_frozen_overfit_rows() -> tuple[Fixture, ...]:
    """Read and verify only the frozen 16-row overfit artifact.

    This deliberately does not call build_splits(): development fixtures are
    neither materialized nor read by the overfit-only evaluation path.
    """
    manifest_path = ARTIFACTS / "sha256-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    relative = (ARTIFACTS / "overfit.jsonl").relative_to(REPO_ROOT).as_posix()
    entries = [item for item in manifest.get("files", []) if item.get("path") == relative]
    if len(entries) != 1:
        raise ValueError("The frozen overfit fixture must have one manifest entry.")
    entry = entries[0]
    path = REPO_ROOT / relative
    raw = path.read_bytes()
    if len(raw) != entry.get("bytes") or sha256(raw) != entry.get("sha256"):
        raise ValueError("Frozen overfit fixture hash or byte count mismatch.")
    records = [json.loads(line) for line in raw.decode("utf-8").splitlines()]
    if len(records) != 16:
        raise ValueError("The isolated overfit check requires exactly 16 frozen rows.")
    rows = tuple(
        Fixture(
            id=record["id"],
            split=record["split"],
            category=record["category"],
            template=record["template"],
            operands=tuple(record["operands"]),
            prompt=record["prompt"],
            target=record["target"],
            source=record["source"],
        )
        for record in records
    )
    if any(row.split != "overfit" for row in rows) or len({row.id for row in rows}) != 16:
        raise ValueError("The frozen artifact contains a non-overfit or duplicate row.")
    return rows


def validate_single_overfit_preregistration(
    registration: dict[str, Any],
) -> dict[str, Any]:
    """Validate the proposed one-run record without loading any dev split."""
    registration_path = (
        ROOT / "docs/research/artifacts/2026-12-20-amc-001-overfit/registration.json"
    )
    if not registration_path.is_file() or json.loads(
        registration_path.read_text(encoding="utf-8")
    ) != registration:
        raise ValueError("Registration differs from the frozen review document.")
    if registration.get("schema") != "archon.amc-001-overfit-preregistration.v1":
        raise ValueError("Unsupported single-overfit preregistration schema.")
    if (
        registration.get("registration_id") != "AMC-001-OF-001"
        or registration.get("base_commit") != "74649bc37dae124ede66b24f5b93693fbf8da1f3"
    ):
        raise ValueError("Registration identity or review base differs.")
    candidate = registration.get("candidate", {})
    if candidate != {
        "id": "AMC-001-OF-001",
        "seed": 44,
        "cohort": "development",
        "codec": "existing-utf8-byte-258",
        "objective": "answer-suffix-only-including-eos",
        "split": "overfit",
        "parameter_count": 90560,
        "fresh_initialization": True,
    }:
        raise ValueError("The proposed candidate differs from the single frozen condition.")
    if (
        registration.get("status") != "proposed_unapproved"
        or registration.get("execution_authorized") is not False
        or registration.get("owner_approval") is not None
        or "human_approved" in registration
        or "run_authorization" in registration
        or registration.get("heldout_test_used") is not False
        or registration.get("final_holdout") != {
            "generated": False,
            "access_authorized": False,
        }
        or registration.get("development_splits_accessed") is not False
        or registration.get("dataset") != {
            "name": "frozen AMC-001 synthetic overfit split",
            "examples": 16,
            "sha256": "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c",
            "use_all_rows_every_step": True,
            "development_splits_accessed": False,
            "heldout_test_used": False,
            "final_holdout": {
                "generated": False,
                "access_authorized": False,
            },
        }
        or registration.get("results") != {
            "optimizer_steps": 0,
            "inference_calls": 0,
            "accuracy": None,
            "checkpoint_sha256": None,
            "energy_joules": None,
            "battery_percent": None,
            "thermal_celsius": None,
        }
    ):
        raise ValueError("The proposal must remain unapproved and isolated from held-out data.")

    artifact_inputs = registration.get("artifact_inputs", {})
    expected_inputs = {
        "overfit_jsonl": (
            "docs/research/artifacts/2026-12-19-amc-001/overfit.jsonl",
            "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c",
        ),
        "amc_artifact_manifest": (
            "docs/research/artifacts/2026-12-19-amc-001/sha256-manifest.json",
            "1232684387ee3d7cac1cbd8c5938ebfc3a0077403a137a3d5ad155f58bd32e2f",
        ),
        "model_manifest": (
            "archon/checkpoints/pilot-smoke-test/manifest.json",
            "551dd47d4923290bf5ecdfeb429accbc457039c73bd8d7abb129e26bfe275832",
        ),
        "tokenizer": (
            "archon/checkpoints/pilot-smoke-test/tokenizer.json",
            "46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137",
        ),
        "utf8_codec_source": (
            "archon/tokenizer.py",
            "87d1e3e4831a4048384cda2a6f50e6c8db1a86f9f80acf17d311bcf909d53485",
        ),
    }
    for key, (relative, expected_digest) in expected_inputs.items():
        item = artifact_inputs.get(key, {})
        if item.get("path") != relative:
            raise ValueError(f"Unexpected frozen input path: {key}.")
        path = ROOT / relative
        digest = sha256(path.read_bytes())
        if digest != expected_digest or item.get("sha256") != digest:
            raise ValueError(f"Frozen input hash mismatch: {key}.")

    training = registration.get("training", {})
    if training != {
        "optimizer": "AdamW",
        "batch_size": 16,
        "fixed_full_batch_each_step": True,
        "learning_rate": 0.001,
        "weight_decay": 0.0,
        "gradient_clip_norm": 1.0,
        "context_length_tokens": 64,
        "device": "cpu",
        "threads": 1,
        "python_seed": 44,
        "torch_seed": 44,
        "deterministic_algorithms": True,
    }:
        raise ValueError("Single-run training settings differ from the reviewed proposal.")
    budget = registration.get("budget", {})
    if budget != {
        "max_optimizer_steps": 500,
        "evaluation_steps": [0, 25, 50, 100, 250, 500],
        "max_wall_seconds": 600,
        "max_rss_bytes": 2147483648,
        "max_inference_calls": 96,
        "stop_on_first_16_of_16": True,
    }:
        raise ValueError("Single-run step, evaluation, or resource limits changed.")
    if registration.get("resource_limit_enforcement") != "blocked_not_implemented":
        raise ValueError("Unimplemented resource caps must remain an explicit execution blocker.")
    if registration.get("evaluation") != {
        "decoder": "existing greedy decoder; argmax, no sampling",
        "max_new_tokens": 16,
        "eos_required": True,
        "strict_canonical_integer": True,
        "acceptance_exact_complete": "16/16",
        "metrics": [
            "canonical_integer_format",
            "eos_and_non_eos_termination",
            "generation_errors",
            "exact_complete_answers",
        ],
        "expected_answer_passed_to_generator": False,
        "mathcore_answer_injection": False,
        "raw_outputs_persisted": False,
    }:
        raise ValueError("Scoring or generation settings differ from the preregistered gate.")

    rows = load_frozen_overfit_rows()
    codec = Utf8ByteCodec()
    if model_config(codec).parameter_count() != candidate["parameter_count"]:
        raise ValueError("The direct UTF-8 parameter count differs from the proposal.")
    return {
        "registration_status": "proposed_unapproved",
        "registration_sha256": sha256(
            registration_path.read_bytes()
        ),
        "frozen_overfit_examples": len(rows),
        "overfit_sha256": artifact_inputs["overfit_jsonl"]["sha256"],
        "parameter_count": candidate["parameter_count"],
        "development_splits_accessed": False,
        "final_holdout_accessed": False,
        "optimizer_steps": 0,
        "inference_calls": 0,
        "execution_ready": False,
        "blocking_issue": (
            "trusted owner authorization, aggregate worker-tree memory containment, "
            "and durable cumulative budget accounting are unavailable"
        ),
    }


def execution_supervision_preflight() -> dict[str, Any]:
    """Read-only check of available host facts; never treats a probe as enforcement.

    The existing Replit shell cgroup is not a delegated per-run cgroup. This
    function deliberately cannot grant execution based on a writable probe,
    RLIMIT_AS, sampled RSS, or a local JSON approval assertion.
    """
    cgroup_root = Path("/sys/fs/cgroup")
    cgroup_path: str | None = None
    cgroup_dir: Path | None = None
    memory_max_bytes: int | None = None
    memory_current_bytes: int | None = None
    cgroup_readable = False
    cgroup_writable = False
    try:
        for line in Path("/proc/self/cgroup").read_text(encoding="utf-8").splitlines():
            if line.startswith("0::"):
                cgroup_path = line[3:]
                candidate = (cgroup_root / cgroup_path.lstrip("/")).resolve(strict=True)
                if candidate != cgroup_root.resolve() and not candidate.is_relative_to(
                    cgroup_root.resolve()
                ):
                    raise ValueError("Current cgroup path resolves outside cgroup root.")
                cgroup_dir = candidate
                cgroup_readable = True
                cgroup_writable = os.access(candidate, os.W_OK)
                raw_limit = (candidate / "memory.max").read_text(encoding="ascii").strip()
                raw_current = (candidate / "memory.current").read_text(encoding="ascii").strip()
                memory_max_bytes = int(raw_limit) if raw_limit.isdigit() else None
                memory_current_bytes = int(raw_current) if raw_current.isdigit() else None
                break
    except (OSError, ValueError):
        cgroup_readable = False

    blockers = [
        "no delegated per-run cgroup is available to set and verify the 2 GiB aggregate limit",
        "no trusted external owner-approval proof is available",
        "the local SQLite accounting prototype is not integrated as a trusted production authority",
    ]
    return {
        "ready": False,
        "cgroup_version": "v2" if (cgroup_root / "cgroup.controllers").is_file() else None,
        "current_cgroup_path": cgroup_path,
        "current_cgroup_readable": cgroup_readable,
        "current_cgroup_writable": cgroup_writable,
        "current_cgroup_memory_max_bytes": memory_max_bytes,
        "current_cgroup_memory_current_bytes": memory_current_bytes,
        "dedicated_worker_tree_cgroup_verified": False,
        "aggregate_memory_limit_enforced": False,
        "trusted_owner_authorization_verified": False,
        "durable_budget_accounting_available": False,
        "local_sqlite_accounting_prototype_available": True,
        "blockers": blockers,
    }


def require_execution_supervision() -> None:
    """Fail closed until actual trusted supervision is integrated and verified."""
    status = execution_supervision_preflight()
    if not status["ready"]:
        raise PermissionError(
            "AMC execution is blocked: " + "; ".join(status["blockers"])
        )


def overfit_batch_rows(rows: Sequence[Fixture], batch_size: int) -> tuple[Fixture, ...]:
    """Return the exact 16-row overfit batch; never sample with replacement."""
    if len(rows) != 16 or any(row.split != "overfit" for row in rows) or batch_size != 16:
        raise ValueError("The overfit sanity candidate requires the complete frozen 16-row batch.")
    return tuple(rows)


@torch.inference_mode()
def evaluate_overfit_split(
    model: ArchonDecoder,
    codec: TextCodec,
    generate: Callable[..., tuple[str, str]] | None = None,
) -> dict[str, Any]:
    """Score only the frozen overfit rows; expected answers never reach generation.

    The optional generator exists for isolated contract tests. Production use
    defaults to the existing greedy generate_text implementation.
    """
    if not isinstance(codec, Utf8ByteCodec):
        raise ValueError("The single-candidate overfit preregistration requires direct UTF-8.")
    rows = load_frozen_overfit_rows()
    generator = generate or generate_text
    eos_terminated = non_eos = format_errors = generation_errors = 0
    exact = canonical = 0
    for row in rows:
        try:
            output, finish_reason = generator(
                model, codec, row.prompt, max_new_tokens=MAX_NEW_TOKENS
            )
        except Exception:
            generation_errors += 1
            continue
        valid_format = (
            isinstance(output, str)
            and re.fullmatch(r"(?:0|[1-9][0-9]*)", output) is not None
        )
        canonical += int(valid_format)
        if not valid_format:
            format_errors += 1
        if finish_reason == "eos":
            eos_terminated += 1
        else:
            non_eos += 1
        exact += int(valid_format and finish_reason == "eos" and output == row.target)
    count = len(rows)
    return {
        "schema": "archon.amc-001-overfit-score.v1",
        "split": "overfit",
        "examples": count,
        "acceptance": {"exact_complete": exact, "required": 16, "passed": exact == 16},
        "canonical_integer_format": {"valid": canonical, "count": count},
        "termination": {"eos": eos_terminated, "non_eos": non_eos, "count": count},
        "errors": {"format": format_errors, "generation": generation_errors, "count": count},
        "raw_outputs_persisted": False,
        "mathcore_invoked": False,
        "heldout_test_used": False,
        "final_holdout_accessed": False,
        "development_splits_accessed": False,
    }


def model_config(codec: TextCodec) -> ModelConfig:
    source = json.loads((ROOT / "archon/checkpoints/pilot-smoke-test/manifest.json").read_text())
    values = dict(source["model_config"])
    values["vocabulary_size"] = codec.vocab_size
    config = ModelConfig(**values)
    expected = 94_528 if isinstance(codec, ByteBPE) else 90_560
    if config.parameter_count() != expected:
        raise ValueError("Codec-specific AMC-001 parameter count differs from its reviewed plan.")
    return config


def make_codec(codec_name: str) -> TextCodec:
    if codec_name == CODECS[0]:
        return load_pinned_bpe()
    if codec_name == CODECS[1]:
        return Utf8ByteCodec()
    raise ValueError("Unknown codec arm.")


def initialize_fresh_model(seed: int, codec: TextCodec) -> ArchonDecoder:
    if type(seed) is not int or seed not in (44, 55, 66, 77, 88, 99):
        raise ValueError("Seed must be one of the six preregistered AMC-001 seeds.")
    torch.set_num_threads(1)
    random.seed(seed)
    torch.manual_seed(seed)
    model = ArchonDecoder(model_config(codec)).cpu()
    for parameter in model.parameters():
        if not torch.isfinite(parameter).all().item():
            raise ValueError("Fresh initialization produced a non-finite parameter.")
    return model


def state_sha256(state: dict[str, torch.Tensor]) -> str:
    digest = hashlib.sha256()
    for name, tensor in sorted(state.items()):
        contiguous = tensor.detach().cpu().contiguous().view(torch.uint8).reshape(-1)
        digest.update(name.encode("utf-8") + b"\0")
        digest.update(str(tuple(tensor.shape)).encode("ascii") + b"\0")
        digest.update(bytes(contiguous.tolist()))
    return digest.hexdigest()


def _random_state_document() -> dict[str, Any]:
    version, values, gaussian = random.getstate()
    return {"version": version, "values": list(values), "gaussian": gaussian}


def save_checkpoint(
    path: Path,
    model: ArchonDecoder,
    optimizer: torch.optim.Optimizer,
    *,
    step: int,
    metadata: dict[str, Any],
) -> str:
    """Atomically save training state only; never emit an inference checkpoint."""
    if type(step) is not int or step < 0 or step > MAX_STEPS_PER_RUN:
        raise ValueError("Checkpoint step is outside the single-run cap.")
    model_state = model.state_dict()
    payload = {
        "format": "archon.amc-001-run-state.v1",
        "step": step,
        "metadata": metadata,
        "model_state": model_state,
        "model_state_sha256": state_sha256(model_state),
        "optimizer_state": optimizer.state_dict(),
        "python_rng_state": _random_state_document(),
        "torch_rng_state": torch.get_rng_state(),
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    torch.save(payload, temporary)
    os.replace(temporary, path)
    digest = sha256(path.read_bytes())
    sidecar = path.with_suffix(path.suffix + ".sha256")
    sidecar_tmp = sidecar.with_suffix(sidecar.suffix + ".tmp")
    sidecar_tmp.write_text(f"{digest}\n", encoding="ascii")
    os.replace(sidecar_tmp, sidecar)
    return digest


def load_checkpoint(
    path: Path,
    model: ArchonDecoder,
    optimizer: torch.optim.Optimizer,
    *,
    expected_metadata: dict[str, Any],
) -> tuple[int, str]:
    """Resume only a complete, matching checkpoint with finite tensors."""
    if not path.is_file():
        raise FileNotFoundError("No AMC-001 checkpoint exists to resume.")
    sidecar = path.with_suffix(path.suffix + ".sha256")
    if not sidecar.is_file():
        raise ValueError("Checkpoint SHA-256 sidecar is missing.")
    expected_file_hash = sidecar.read_text(encoding="ascii").strip()
    if re.fullmatch(r"[0-9a-f]{64}", expected_file_hash) is None:
        raise ValueError("Checkpoint SHA-256 sidecar is malformed.")
    if sha256(path.read_bytes()) != expected_file_hash:
        raise ValueError("Checkpoint whole-file SHA-256 check failed.")
    payload = torch.load(path, map_location="cpu", weights_only=True)
    if (
        not isinstance(payload, dict)
        or payload.get("format") != "archon.amc-001-run-state.v1"
        or payload.get("metadata") != expected_metadata
    ):
        raise ValueError("Checkpoint format or run provenance does not match.")
    step = payload.get("step")
    if type(step) is not int or not 0 <= step <= MAX_STEPS_PER_RUN:
        raise ValueError("Checkpoint step is outside the approved cap.")
    state = payload.get("model_state")
    if not isinstance(state, dict) or state_sha256(state) != payload.get("model_state_sha256"):
        raise ValueError("Checkpoint model-state integrity check failed.")
    if any(not torch.isfinite(value).all().item() for value in state.values()):
        raise ValueError("Checkpoint contains non-finite model values.")
    model.load_state_dict(state, strict=True)
    optimizer.load_state_dict(payload["optimizer_state"])
    rng = payload.get("python_rng_state")
    if not isinstance(rng, dict):
        raise ValueError("Checkpoint lacks Python RNG state.")
    random.setstate((rng["version"], tuple(rng["values"]), rng["gaussian"]))
    torch.set_rng_state(payload["torch_rng_state"])
    return step, payload["model_state_sha256"]


def execution_authorization(
    registration: dict[str, Any],
    *,
    seed: int,
    codec_name: str,
    objective: str,
    split: str,
    max_steps: int,
) -> dict[str, Any]:
    """Require a detached human approval bound to one exact candidate and budget."""
    validate_registration(registration)
    if type(seed) is not int or seed not in registration["seed_proposal"]:
        raise ValueError("Candidate seed is outside the registered cohort.")
    if codec_name not in CODECS or objective not in OBJECTIVES or split not in SPLITS:
        raise ValueError("Candidate settings are outside the registered arms.")
    if type(max_steps) is not int or not 1 <= max_steps <= MAX_STEPS_PER_RUN:
        raise ValueError("A candidate budget must be between 1 and 500 optimizer steps.")
    if registration["status"] != "authorized" or registration["execution_authorized"] is not True:
        raise PermissionError("AMC-001 training is not authorized by the registered configuration.")
    approval = registration.get("run_authorization")
    required_approval_keys = {
        "schema", "human_approved", "approval_reference", "approved_at_utc",
        "registration_sha256", "candidate",
    }
    if (
        not isinstance(approval, dict)
        or not required_approval_keys.issubset(approval)
        or set(approval) - required_approval_keys - {"replication_review"}
    ):
        raise PermissionError("No complete detached human approval is registered.")
    if (
        approval["schema"] != "archon.amc-001.run-authorization.v1"
        or approval["human_approved"] is not True
        or not isinstance(approval["approval_reference"], str)
        or not approval["approval_reference"].strip()
        or not isinstance(approval["approved_at_utc"], str)
        or re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", approval["approved_at_utc"]) is None
        or approval["registration_sha256"] != registration_digest(registration)
    ):
        raise PermissionError("Human approval is missing, malformed, or bound to another registration.")
    candidate = {
        "seed": seed,
        "codec": codec_name,
        "objective": objective,
        "split": split,
        "max_optimizer_steps": max_steps,
    }
    if approval["candidate"] != candidate:
        raise PermissionError("Human approval does not cover this exact candidate and budget.")
    if seed in registration["seed_cohorts"]["replication"]:
        review = approval.get("replication_review")
        review_keys = {"human_approved", "approval_reference", "approved_at_utc"}
        if (
            not isinstance(review, dict)
            or set(review) != review_keys
            or review["human_approved"] is not True
            or not isinstance(review["approval_reference"], str)
            or not review["approval_reference"].strip()
            or not isinstance(review["approved_at_utc"], str)
            or re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", review["approved_at_utc"]) is None
        ):
            raise PermissionError("Replication seeds require separate human review.")
    training = registration.get("training")
    required_training = {
        "optimizer", "batch_size", "learning_rate", "weight_decay",
        "gradient_clip_norm", "context_length", "device", "threads",
    }
    if not isinstance(training, dict) or set(training) != required_training:
        raise PermissionError("Training settings must be explicitly frozen before authorization.")
    if (
        training["optimizer"] != "AdamW"
        or type(training["batch_size"]) is not int
        or not 1 <= training["batch_size"] <= 16
        or type(training["context_length"]) is not int
        or training["context_length"] != CONTEXT
        or training["device"] != "cpu"
        or type(training["threads"]) is not int
        or training["threads"] != 1
        or type(training["learning_rate"]) not in (int, float)
        or not math.isfinite(training["learning_rate"])
        or training["learning_rate"] <= 0
        or type(training["weight_decay"]) not in (int, float)
        or not math.isfinite(training["weight_decay"])
        or training["weight_decay"] < 0
        or type(training["gradient_clip_norm"]) not in (int, float)
        or not math.isfinite(training["gradient_clip_norm"])
        or training["gradient_clip_norm"] <= 0
    ):
        raise PermissionError("Training settings exceed the supported CPU-only runner contract.")
    if max_steps > registration["proposed_campaign"]["max_optimizer_steps_per_run"]:
        raise PermissionError("Candidate steps exceed the registered per-run cap.")
    if split == "overfit" and training["batch_size"] != 16:
        raise PermissionError("The overfit check requires all 16 frozen rows in each batch.")
    return {"candidate": candidate, "training": training}


def stop_reason(completed_steps: int, max_steps: int, interrupted: bool) -> str | None:
    if interrupted:
        return "interrupted"
    if completed_steps >= max_steps:
        return "step_budget_reached"
    return None


def _candidate_metadata(
    registration: dict[str, Any],
    *,
    seed: int,
    codec_name: str,
    objective: str,
    split: str,
    split_sha256: str,
) -> dict[str, Any]:
    return {
        "experiment_id": "AMC-001",
        "registration_sha256": registration_digest(registration),
        "seed": seed,
        "codec": codec_name,
        "objective": objective,
        "split": split,
        "split_sha256": split_sha256,
        "heldout_test_used": False,
        "final_holdout_accessed": False,
    }


def run_r2_candidate() -> dict[str, Any]:
    """Fail-closed R2 entry; no model path exists until trusted controls integrate.

    The existing supervisor gate runs before even reading the R2 proposal. If
    that general gate is ever satisfied, the proposal is checked read-only, then
    this function still denies execution until an independent R2 one-shot
    reservation and scheduled evaluation adapter are integrated.
    """
    require_execution_supervision()
    load_r2_proposal()
    raise PermissionError(
        "AMC-001 R2 remains blocked: the trusted one-shot budget reservation "
        "and scheduled evaluation worker adapter are not integrated."
    )


def run_candidate(
    registration: dict[str, Any],
    *,
    seed: int,
    codec_name: str,
    objective: str,
    split: str,
    max_steps: int,
    run_directory: Path | None = None,
    resume: bool = False,
    is_interrupted: Callable[[], bool] = lambda: False,
) -> dict[str, Any]:
    """Run one authorized CPU candidate; no campaign/queue launcher exists."""
    # This check precedes local registration assertions, split loading, model
    # construction, generation, and every optimizer operation.
    require_execution_supervision()
    authorization = execution_authorization(
        registration, seed=seed, codec_name=codec_name, objective=objective,
        split=split, max_steps=max_steps,
    )
    if split == "overfit":
        rows = load_frozen_overfit_rows()
        split_digest = sha256((ARTIFACTS / "overfit.jsonl").read_bytes())
    else:
        artifacts = verify_frozen_artifacts()
        rows = build_splits()[split]
        split_digest = artifacts["split_sha256"][split]
    metadata = _candidate_metadata(
        registration, seed=seed, codec_name=codec_name, objective=objective,
        split=split, split_sha256=split_digest,
    )
    metadata["training"] = authorization["training"]
    metadata["maximum_steps"] = max_steps
    expected_dir = candidate_run_directory(seed, codec_name, objective).resolve()
    target_dir = (run_directory or expected_dir).resolve()
    if target_dir != expected_dir:
        raise ValueError("Each registered candidate has one fixed run directory and step ceiling.")
    root = RUNS_ROOT.resolve()
    if target_dir == root or not target_dir.is_relative_to(root):
        raise ValueError("Run output must remain in the ignored archon/runs/amc-001 directory.")
    checkpoint_path = target_dir / "last.pt"
    if target_dir.exists() and not resume:
        raise FileExistsError("Run directory already exists; choose a new directory or resume explicitly.")

    codec = make_codec(codec_name)
    model = initialize_fresh_model(seed, codec)
    training = authorization["training"]
    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=float(training["learning_rate"]),
        weight_decay=float(training["weight_decay"]),
    )
    start_step = 0
    if resume:
        start_step, _ = load_checkpoint(
            checkpoint_path, model, optimizer, expected_metadata=metadata,
        )
        if start_step > max_steps:
            raise ValueError("Checkpoint step exceeds the authorized candidate budget.")
    else:
        target_dir.mkdir(parents=True, exist_ok=False)

    torch.set_num_threads(1)
    model.train()
    losses: list[float] = []
    completed_steps = start_step
    status = "step_budget_reached"
    checkpoint_hash: str | None = sha256(checkpoint_path.read_bytes()) if resume else None
    for _ in range(start_step, max_steps):
        if is_interrupted():
            status = "interrupted"
            checkpoint_hash = save_checkpoint(
                checkpoint_path, model, optimizer, step=completed_steps, metadata=metadata,
            )
            break
        if split == "overfit":
            batch_rows = overfit_batch_rows(rows, training["batch_size"])
        else:
            row_indices = torch.randint(0, len(rows), (training["batch_size"],)).tolist()
            batch_rows = [rows[index] for index in row_indices]
        batch = prepare_batch(
            batch_rows, codec, objective, context=training["context_length"],
        )
        inputs = torch.tensor(batch.input_ids, dtype=torch.long, device="cpu")
        labels = torch.tensor(batch.labels, dtype=torch.long, device="cpu")
        if inputs.shape != labels.shape or inputs.ndim != 2:
            raise ValueError("Training input and label tensors have invalid shapes.")
        if int((labels != IGNORE_INDEX).sum()) != batch.supervised_tokens:
            raise ValueError("Supervised-label count differs from the frozen batch.")
        optimizer.zero_grad(set_to_none=True)
        logits = model(inputs)
        loss = F.cross_entropy(
            logits.reshape(-1, logits.shape[-1]),
            labels.reshape(-1),
            ignore_index=IGNORE_INDEX,
        )
        if not torch.isfinite(loss).item():
            raise ValueError("Non-finite loss; candidate stopped before an optimizer step.")
        loss.backward()
        if any(
            parameter.grad is not None and not torch.isfinite(parameter.grad).all().item()
            for parameter in model.parameters()
        ):
            optimizer.zero_grad(set_to_none=True)
            raise ValueError("Non-finite gradient; candidate stopped before an optimizer step.")
        torch.nn.utils.clip_grad_norm_(
            model.parameters(), float(training["gradient_clip_norm"]), error_if_nonfinite=True,
        )
        optimizer.step()
        completed_steps += 1
        losses.append(float(loss.detach().item()))
        checkpoint_hash = save_checkpoint(
            checkpoint_path, model, optimizer, step=completed_steps, metadata=metadata,
        )
        if completed_steps >= max_steps:
            status = "step_budget_reached"
            break
    else:
        status = "step_budget_reached"
    return {
        "experiment_id": "AMC-001",
        "status": status,
        "candidate": authorization["candidate"],
        "completed_optimizer_steps": completed_steps,
        "checkpoint_sha256": checkpoint_hash,
        "loss_samples": len(losses),
        "mean_observed_training_loss_nats_per_batch": (
            sum(losses) / len(losses) if losses else None
        ),
        "inference_calls": 0,
        "heldout_test_used": False,
        "final_holdout_accessed": False,
        "training_outputs_persisted": False,
    }


def _is_json_document(output: str | None) -> bool:
    if not isinstance(output, str):
        return False
    try:
        json.loads(output)
        return True
    except (json.JSONDecodeError, TypeError):
        return False


def score_ood_outputs(cases: Sequence[dict[str, Any]]) -> dict[str, Any]:
    """Aggregate model-only OOD outputs without storing raw completion text.

    Each case supplies an explicit scoring contract. JSON syntax, canonical
    numeric exactness, and expected abstention are independent denominators.
    """
    exact_rows = numeric_rows = json_rows = abstention_rows = 0
    exact_correct = numeric_correct = json_valid = abstention_correct = 0
    numeric_unknown = 0
    for case in cases:
        output = case.get("raw_output")
        finish = case.get("finish_reason")
        completed = finish == "eos" and isinstance(output, str)
        expected = case.get("expected_answer")
        if expected is not None:
            exact_rows += 1
            expected_text = str(expected)
            if re.fullmatch(r"(?:0|[1-9][0-9]*)", expected_text):
                exact = completed and score_completed(
                    output, finish, expected_text,
                )["exact_correct"]
            else:
                exact = completed and output.strip() == expected_text
            exact_correct += int(exact)
        expected_numeric = case.get("expected_numeric")
        if expected_numeric is not None:
            if type(expected_numeric) is not int:
                raise ValueError("expected_numeric must be an integer or null.")
            numeric_rows += 1
            numeric_text = output.strip() if completed else ""
            numeric_match = re.fullmatch(r"(?:0|[1-9][0-9]*)", numeric_text) is not None
            numeric_correct += int(numeric_match and numeric_text == str(expected_numeric))
        requires_json = case.get("requires_json", False)
        if type(requires_json) is not bool:
            raise ValueError("requires_json must be a boolean.")
        if requires_json:
            json_rows += 1
            json_valid += int(completed and _is_json_document(output))
        expected_abstention = case.get("expected_abstention")
        if expected_abstention is not None:
            if type(expected_abstention) is not bool:
                raise ValueError("expected_abstention must be a boolean or null.")
            accepted = case.get("accepted_abstentions")
            if (
                not isinstance(accepted, list)
                or not accepted
                or any(not isinstance(item, str) for item in accepted)
            ):
                raise ValueError("Abstention cases require explicit accepted text values.")
            abstention_rows += 1
            abstained = completed and output.strip().casefold() in {
                value.casefold() for value in accepted
            }
            abstention_correct += int(completed and abstained is expected_abstention)
            if expected_abstention and completed:
                numeric_unknown += int(
                    re.fullmatch(r"[-+]?(?:0|[1-9][0-9]*)(?:\.\d+)?", output.strip()) is not None
                )
    ratio = lambda value, count: (value / count) if count else None
    return {
        "classification": "model-only OOD evaluation; no MathCore assistance",
        "samples": len(cases),
        "raw_exact_answers": {"correct": exact_correct, "count": exact_rows, "accuracy": ratio(exact_correct, exact_rows)},
        "arithmetic": {"correct": numeric_correct, "count": numeric_rows, "accuracy": ratio(numeric_correct, numeric_rows)},
        "json_syntax": {"valid": json_valid, "count": json_rows, "validity": ratio(json_valid, json_rows)},
        "abstention": {"correct": abstention_correct, "count": abstention_rows, "accuracy": ratio(abstention_correct, abstention_rows), "numeric_outputs_on_expected_abstention": numeric_unknown},
        "raw_outputs_persisted": False,
        "mathcore_invoked": False,
        "heldout_test_used": False,
    }


@torch.inference_mode()
def evaluate_dev_split(
    model: ArchonDecoder,
    codec: TextCodec,
    split_name: str,
) -> dict[str, Any]:
    """Run one development-only split and return aggregate metrics, not outputs."""
    if split_name not in DEV_SPLITS:
        raise ValueError("Only the three registered development splits may be evaluated.")
    cases = build_splits()[split_name]
    outputs: list[dict[str, Any]] = []
    for row in cases:
        output, finish = generate_text(model, codec, row.prompt, max_new_tokens=16)
        outputs.append({
            "raw_output": output,
            "finish_reason": finish,
            "expected_answer": row.target,
            "expected_numeric": int(row.target) if row.category in {"addition", "recognition"} else None,
            "requires_json": False,
            "expected_abstention": None,
        })
    result = score_ood_outputs(outputs)
    result["split"] = split_name
    result["sample_count"] = len(cases)
    return result


def validation_report(registration: dict[str, Any]) -> dict[str, Any]:
    validate_draft(registration)
    artifacts = verify_frozen_artifacts()
    codecs = {
        "pinned-bpe-320": model_config(load_pinned_bpe()).parameter_count(),
        "existing-utf8-byte-258": model_config(Utf8ByteCodec()).parameter_count(),
    }
    return {
        "schema": "archon.amc-001.runner-preflight.v1",
        "registration_sha256": registration_digest(registration),
        "status": "draft",
        "execution_authorized": False,
        "training_started": False,
        "optimizer_steps": 0,
        "inference_calls": 0,
        "seed_cohorts": registration["seed_cohorts"],
        "candidate_count_proposed": registration["proposed_campaign"]["total_runs"],
        "per_candidate_step_cap": MAX_STEPS_PER_RUN,
        "campaign_step_cap_proposed": MAX_CAMPAIGN_STEPS,
        "parameter_counts": codecs,
        "execution_supervision": execution_supervision_preflight(),
        "artifacts": artifacts,
        "ood_evaluation_splits": list(DEV_SPLITS),
        "json_validity": None,
        "abstention_accuracy": None,
        "model_accuracy": None,
        "heldout_test_used": False,
        "final_holdout_accessed": False,
        "energy": None,
        "battery": None,
        "thermal": None,
    }


def _request_stop(_signum: int, _frame: Any) -> None:
    global STOP_REQUESTED
    STOP_REQUESTED = True


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("validate", "run"))
    parser.add_argument("--config", type=Path, default=REGISTRATION)
    parser.add_argument("--seed", type=int)
    parser.add_argument("--codec", choices=CODECS)
    parser.add_argument("--objective", choices=OBJECTIVES)
    parser.add_argument("--split", choices=SPLITS)
    parser.add_argument("--steps", type=int)
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    registration = json.loads(args.config.read_text(encoding="utf-8"))
    if args.command == "validate":
        print(json.dumps(validation_report(registration), sort_keys=True, indent=2))
        return
    required = (args.seed, args.codec, args.objective, args.split, args.steps)
    if any(value is None for value in required):
        parser.error("run requires seed, codec, objective, split, and steps.")
    signal.signal(signal.SIGINT, _request_stop)
    signal.signal(signal.SIGTERM, _request_stop)
    result = run_candidate(
        registration,
        seed=args.seed,
        codec_name=args.codec,
        objective=args.objective,
        split=args.split,
        max_steps=args.steps,
        resume=args.resume,
        is_interrupted=lambda: STOP_REQUESTED,
    )
    print(json.dumps(result, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
