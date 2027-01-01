"""Exact-scope AMCA R4 registration and GitHub SSH approval verification.

This module never imports a model, launches a worker, or authorizes model
execution. Its signed registration is a proposed control; the existing workflow
gate remains blocked until an independently reviewed runtime integrates it.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
from typing import Any
from urllib.error import URLError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
SPEC_PATH = ROOT / "docs/research/artifacts/2027-01-01-amca-r4/r4-experiment-spec.v1.json"
OWNER = "brogrizzly"
RESEARCH_BRANCH = "research/amca-r4-readiness-sprint"
SIGNATURE_NAMESPACE = "archon-amca-r4-approval-v1"
MAX_APPROVAL_LIFETIME = timedelta(hours=24)
_SHA256 = re.compile(r"[0-9a-f]{64}\Z")
_COMMIT = re.compile(r"[0-9a-f]{40}\Z")
_EXPECTED_DATASET_SHA = "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c"
_EXPECTED_WEIGHT_SHA = "023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96"
REGISTERED_SOURCE_FILES = (
    "archon/amca_r4_registration.py",
    "archon/amca_r4_ledger.py",
    "archon/amca_r4_supervisor.py",
    "archon/amca_r4_canary_worker.py",
    "archon/amca_r4_adapter.py",
    "archon/workflow_gate.py",
    "archon/config.py",
    "archon/inference.py",
    "archon/model.py",
    "archon/tokenizer.py",
    "docs/research/artifacts/2026-12-30-amca-v01/amca_v01_harness.py",
)
_ALLOWED_KEY_TYPES = {
    "ssh-ed25519",
    "ecdsa-sha2-nistp256",
    "ecdsa-sha2-nistp384",
    "ecdsa-sha2-nistp521",
    "ssh-rsa",
}


class RegistrationError(ValueError):
    """An exact registration is missing, malformed, or inconsistent."""


class ApprovalError(PermissionError):
    """The owner approval is missing, invalid, expired, or not verifiable."""


def canonical_json_bytes(value: dict[str, Any]) -> bytes:
    return json.dumps(
        value,
        ensure_ascii=True,
        allow_nan=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("ascii")


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise RegistrationError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def load_strict_json(raw: bytes) -> dict[str, Any]:
    try:
        value = json.loads(raw.decode("utf-8"), object_pairs_hook=_reject_duplicate_keys)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise RegistrationError("Input must be valid UTF-8 JSON.") from exc
    if not isinstance(value, dict):
        raise RegistrationError("Top-level JSON value must be an object.")
    return value


def sha256_bytes(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def sha256_file(path: Path) -> str:
    """Hash raw file bytes only; this does not deserialize model artifacts."""
    digest = hashlib.sha256()
    with Path(path).open("rb") as source:
        for chunk in iter(lambda: source.read(65_536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def runtime_fingerprint() -> dict[str, Any]:
    """Capture runtime metadata without importing torch or any model module."""
    try:
        torch_version = importlib.metadata.version("torch")
    except importlib.metadata.PackageNotFoundError:
        torch_version = None
    try:
        affinity = sorted(os.sched_getaffinity(0))
    except (AttributeError, OSError):
        affinity = None
    fingerprint = {
        "python_implementation": platform.python_implementation(),
        "python_version": platform.python_version(),
        "torch_distribution_version_without_import": torch_version,
        "system": platform.system(),
        "release": platform.release(),
        "machine": platform.machine(),
        "cpu_affinity": affinity,
        "thread_environment": {
            key: os.environ.get(key)
            for key in (
                "OMP_NUM_THREADS",
                "MKL_NUM_THREADS",
                "OPENBLAS_NUM_THREADS",
                "NUMEXPR_NUM_THREADS",
                "TOKENIZERS_PARALLELISM",
            )
        },
    }
    return {
        **fingerprint,
        "sha256": sha256_bytes(canonical_json_bytes(fingerprint)),
    }


def source_identity(root: Path = ROOT) -> dict[str, Any]:
    """Require a full, committed, clean source revision before signing."""
    root = Path(root).resolve()
    commit_result = subprocess.run(
        ["git", "-C", str(root), "rev-parse", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    )
    tree_result = subprocess.run(
        ["git", "-C", str(root), "rev-parse", "HEAD^{tree}"],
        check=True,
        capture_output=True,
        text=True,
    )
    branch_result = subprocess.run(
        ["git", "-C", str(root), "symbolic-ref", "--short", "-q", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    )
    status_result = subprocess.run(
        ["git", "-C", str(root), "status", "--porcelain", "--untracked-files=all"],
        check=True,
        capture_output=True,
        text=True,
    )
    commit = commit_result.stdout.strip()
    tree = tree_result.stdout.strip()
    branch = branch_result.stdout.strip()
    if _COMMIT.fullmatch(commit) is None:
        raise RegistrationError("Source revision is not a full Git commit SHA.")
    if re.fullmatch(r"[0-9a-f]{40,64}", tree) is None:
        raise RegistrationError("Source tree identity is malformed.")
    if status_result.stdout:
        raise RegistrationError("A clean worktree is required for registration.")
    if branch != RESEARCH_BRANCH:
        raise RegistrationError("Registration must be made on the dedicated R4 research branch.")
    return {
        "branch": branch,
        "commit": commit,
        "tree": tree,
        "clean_worktree": True,
    }


def load_spec(path: Path = SPEC_PATH) -> tuple[dict[str, Any], str]:
    raw = Path(path).read_bytes()
    spec = load_strict_json(raw)
    if spec.get("schema") != "archon.amca-r4-experiment-spec.v1":
        raise RegistrationError("Unsupported R4 experiment specification.")
    if spec.get("status") != "proposed_not_authorized":
        raise RegistrationError("The versioned R4 specification must remain proposed.")
    if spec.get("schedule") != {
        "order": "fixture_order_then_original_then_single_ascii_space",
        "max_attempts": 32,
        "max_retries": 0,
        "duplicate_execution": False,
    }:
        raise RegistrationError("R4 attempt schedule differs from the pinned contract.")
    if spec.get("model", {}).get("weight_mutation_permitted") is not False:
        raise RegistrationError("R4 registration cannot permit weight mutation.")
    if spec.get("prohibitions", {}).get("heldout_access") is not True:
        raise RegistrationError("R4 registration must prohibit held-out access.")
    if (
        spec.get("dataset", {}).get("sha256") != _EXPECTED_DATASET_SHA
        or spec.get("dataset", {}).get("bytes") != 3192
        or spec.get("dataset", {}).get("rows") != 16
        or spec.get("dataset", {}).get("scope") != "frozen_overfit_only"
        or spec.get("model", {}).get("seed") != 55
        or spec.get("model", {}).get("parameters") != 90560
        or spec.get("model", {}).get("weights_sha256") != _EXPECTED_WEIGHT_SHA
    ):
        raise RegistrationError("R4 model or dataset scope differs from its frozen pins.")
    budget = spec.get("resource_budget", {})
    if (
        budget.get("memory_max_bytes") != 2_147_483_648
        or budget.get("memory_swap_max_bytes") != 0
        or budget.get("cpu_quota") != "100000 100000"
        or budget.get("max_processes") != 8
        or budget.get("wall_timeout_seconds") != 600
    ):
        raise RegistrationError("R4 resource budget differs from its exact approved limits.")
    return spec, sha256_bytes(raw)


def make_registration(
    *,
    source: dict[str, Any],
    runtime: dict[str, Any] | None = None,
    spec_path: Path = SPEC_PATH,
    source_file_paths: tuple[str, ...] = REGISTERED_SOURCE_FILES,
) -> dict[str, Any]:
    """Build the exact signed payload; no approval is created or written."""
    if source_file_paths != REGISTERED_SOURCE_FILES:
        raise RegistrationError("The registered source-file set is fixed by the R4 contract.")
    spec, spec_sha = load_spec(spec_path)
    commit = source.get("commit")
    tree = source.get("tree")
    if (
        source.get("clean_worktree") is not True
        or not isinstance(commit, str)
        or _COMMIT.fullmatch(commit) is None
        or not isinstance(tree, str)
        or re.fullmatch(r"[0-9a-f]{40,64}", tree) is None
    ):
        raise RegistrationError("A clean, exact Git commit and tree are required.")
    source_files: dict[str, str] = {}
    for relative in source_file_paths:
        path = (ROOT / relative).resolve()
        if ROOT not in path.parents or not path.is_file():
            raise RegistrationError(f"Required source file is unavailable: {relative}")
        source_files[relative] = sha256_file(path)
    fixture_path = ROOT / spec["dataset"]["path"]
    if (
        fixture_path.stat().st_size != spec["dataset"]["bytes"]
        or sha256_file(fixture_path) != spec["dataset"]["sha256"]
    ):
        raise RegistrationError("The frozen R4 fixture does not match its pin.")
    runtime_value = runtime or runtime_fingerprint()
    runtime_digest = runtime_value.get("sha256")
    if not isinstance(runtime_digest, str) or _SHA256.fullmatch(runtime_digest) is None:
        raise RegistrationError("A SHA-256 runtime fingerprint is required.")
    payload = {
        "schema": "archon.amca-r4-registration.v1",
        "experiment_id": spec["experiment_id"],
        "spec_sha256": spec_sha,
        "source": {
            **source,
            "files_sha256": source_files,
        },
        "dataset": dict(spec["dataset"]),
        "model": dict(spec["model"]),
        "arms": list(spec["arms"]),
        "schedule": dict(spec["schedule"]),
        "inference": dict(spec["inference"]),
        "scorer": dict(spec["scorer"]),
        "runtime_fingerprint": runtime_value,
        "resource_budget": dict(spec["resource_budget"]),
        "authorization": dict(spec["authorization"]),
        "activity_ceiling": {
            "max_attempts": 32,
            "max_retries": 0,
            "optimizer_steps": 0,
            "heldout_reads": 0,
            "weight_mutations": 0,
        },
    }
    payload["registration_sha256"] = sha256_bytes(canonical_json_bytes(payload))
    return payload


def registration_digest(registration: dict[str, Any]) -> str:
    if not isinstance(registration, dict):
        raise RegistrationError("Registration must be an object.")
    payload = dict(registration)
    claimed = payload.pop("registration_sha256", None)
    actual = sha256_bytes(canonical_json_bytes(payload))
    if claimed != actual:
        raise RegistrationError("Registration digest does not match its contents.")
    return actual


def validate_registration(registration: dict[str, Any]) -> str:
    """Check the complete payload against the versioned R4 scope."""
    digest = registration_digest(registration)
    spec, spec_sha = load_spec()
    if (
        registration.get("schema") != "archon.amca-r4-registration.v1"
        or registration.get("experiment_id") != spec["experiment_id"]
        or registration.get("spec_sha256") != spec_sha
        or registration.get("dataset") != spec["dataset"]
        or registration.get("model") != spec["model"]
        or registration.get("arms") != spec["arms"]
        or registration.get("schedule") != spec["schedule"]
        or registration.get("inference") != spec["inference"]
        or registration.get("scorer") != spec["scorer"]
        or registration.get("resource_budget") != spec["resource_budget"]
        or registration.get("authorization") != spec["authorization"]
        or registration.get("activity_ceiling") != {
            "max_attempts": 32,
            "max_retries": 0,
            "optimizer_steps": 0,
            "heldout_reads": 0,
            "weight_mutations": 0,
        }
    ):
        raise RegistrationError("Registration differs from the exact versioned R4 scope.")
    source = registration.get("source")
    if (
        not isinstance(source, dict)
        or source.get("clean_worktree") is not True
        or source.get("branch") != RESEARCH_BRANCH
        or not isinstance(source.get("commit"), str)
        or _COMMIT.fullmatch(source["commit"]) is None
        or not isinstance(source.get("tree"), str)
        or re.fullmatch(r"[0-9a-f]{40,64}", source["tree"]) is None
        or not isinstance(source.get("files_sha256"), dict)
        or set(source["files_sha256"]) != set(REGISTERED_SOURCE_FILES)
        or any(
            not isinstance(path, str)
            or not isinstance(value, str)
            or _SHA256.fullmatch(value) is None
            for path, value in source["files_sha256"].items()
        )
    ):
        raise RegistrationError("Registration source revision or source hashes are invalid.")
    runtime = registration.get("runtime_fingerprint")
    if not isinstance(runtime, dict) or not isinstance(runtime.get("sha256"), str):
        raise RegistrationError("Registration runtime fingerprint is unavailable.")
    runtime_body = dict(runtime)
    runtime_sha = runtime_body.pop("sha256")
    if _SHA256.fullmatch(runtime_sha) is None or sha256_bytes(
        canonical_json_bytes(runtime_body)
    ) != runtime_sha:
        raise RegistrationError("Registration runtime fingerprint hash is invalid.")
    if runtime != runtime_fingerprint():
        raise RegistrationError("Current runtime differs from the signed registration.")
    return digest


def verify_current_source(
    registration: dict[str, Any],
    *,
    root: Path = ROOT,
) -> None:
    """Require the signed source revision and file hashes to match this clean checkout."""
    source = registration.get("source")
    if not isinstance(source, dict):
        raise RegistrationError("Registration source identity is missing.")
    actual = source_identity(root)
    if any(
        source.get(key) != actual.get(key)
        for key in ("branch", "commit", "tree", "clean_worktree")
    ):
        raise RegistrationError("Current checkout differs from the signed source revision.")
    root = Path(root).resolve()
    if set(source.get("files_sha256", {})) != set(REGISTERED_SOURCE_FILES):
        raise RegistrationError("Registration does not hash the complete fixed source set.")
    for relative, expected in source["files_sha256"].items():
        path = (root / relative).resolve()
        if root not in path.parents or not path.is_file():
            raise RegistrationError("A registered source file is missing or escapes the checkout.")
        if sha256_file(path) != expected:
            raise RegistrationError(f"Registered source file changed: {relative}")


def verify_registered_weight_file(path: Path, registration: dict[str, Any]) -> str:
    """Hash-only check against the frozen R3 weights pin; never deserialize."""
    validate_registration(registration)
    expected = registration["model"]["weights_sha256"]
    actual = sha256_file(Path(path))
    if actual != expected:
        raise RegistrationError("Frozen R3 weight bytes do not match the R4 registration.")
    return actual


def make_approval_payload(
    registration: dict[str, Any],
    *,
    approval_id: str,
    issued_at: datetime,
    expires_at: datetime,
) -> bytes:
    """Create canonical bytes for the owner to sign outside the workspace."""
    digest = validate_registration(registration)
    verify_current_source(registration)
    if not isinstance(approval_id, str) or not re.fullmatch(
        r"[A-Za-z0-9_-]{16,96}", approval_id
    ):
        raise ApprovalError("Approval identifier is malformed.")
    for name, value in (("issued_at", issued_at), ("expires_at", expires_at)):
        if (
            not isinstance(value, datetime)
            or value.tzinfo is None
            or value.utcoffset() != timedelta(0)
            or value.microsecond != 0
        ):
            raise ApprovalError(f"{name} must be a whole-second UTC timestamp.")
    now = datetime.now(timezone.utc).replace(microsecond=0)
    if (
        issued_at > now + timedelta(minutes=5)
        or expires_at <= now
        or expires_at <= issued_at
        or expires_at - issued_at > MAX_APPROVAL_LIFETIME
    ):
        raise ApprovalError("Approval issue/expiry interval is invalid.")
    source = registration["source"]
    return canonical_json_bytes(
        {
            "schema": "archon.amca-r4-approval.v1",
            "principal": OWNER,
            "approval_id": approval_id,
            "registration_sha256": digest,
            "source_commit": source["commit"],
            "source_tree": source["tree"],
            "issued_at_utc": issued_at.isoformat().replace("+00:00", "Z"),
            "expires_at_utc": expires_at.isoformat().replace("+00:00", "Z"),
            "max_attempts": 32,
            "max_retries": 0,
            "optimizer_steps": 0,
            "heldout_reads": 0,
        }
    )


def fetch_github_signing_keys(login: str = OWNER, *, timeout: float = 5.0) -> list[dict[str, Any]]:
    """Read only the public GitHub SSH signing keys for the pinned owner."""
    if login != OWNER:
        raise ApprovalError("Only the repository owner principal is permitted.")
    request = Request(
        f"https://api.github.com/users/{OWNER}/ssh_signing_keys",
        headers={
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "archon-amca-r4-approval-verifier",
        },
        method="GET",
    )
    try:
        with urlopen(request, timeout=timeout) as response:
            raw = response.read(256_001)
    except (OSError, URLError) as exc:
        raise ApprovalError("GitHub signing-key registry is unavailable.") from exc
    if len(raw) > 256_000:
        raise ApprovalError("GitHub signing-key response exceeded its bound.")
    value = load_strict_json_array(raw)
    if not value:
        raise ApprovalError("The GitHub owner account has no registered SSH signing key.")
    return value


def load_strict_json_array(raw: bytes) -> list[dict[str, Any]]:
    try:
        value = json.loads(raw.decode("utf-8"), object_pairs_hook=_reject_duplicate_keys)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ApprovalError("GitHub returned an invalid signing-key response.") from exc
    if not isinstance(value, list) or any(not isinstance(item, dict) for item in value):
        raise ApprovalError("GitHub signing-key response has an unexpected shape.")
    return value


def _approval_timestamp(value: Any, field_name: str) -> datetime:
    if not isinstance(value, str) or not value.endswith("Z"):
        raise ApprovalError(f"{field_name} must be a UTC timestamp ending in Z.")
    try:
        parsed = datetime.fromisoformat(value[:-1] + "+00:00")
    except ValueError as exc:
        raise ApprovalError(f"{field_name} is malformed.") from exc
    if parsed.utcoffset() != timedelta(0):
        raise ApprovalError(f"{field_name} must be UTC.")
    return parsed


def verify_signed_approval(
    registration: dict[str, Any],
    approval_raw: bytes,
    signature_raw: bytes,
    *,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Verify a detached GitHub-registered SSH signature for one exact R4 scope."""
    digest = validate_registration(registration)
    verify_current_source(registration)
    approval = load_strict_json(approval_raw)
    expected_keys = {
        "schema",
        "principal",
        "approval_id",
        "registration_sha256",
        "source_commit",
        "source_tree",
        "issued_at_utc",
        "expires_at_utc",
        "max_attempts",
        "max_retries",
        "optimizer_steps",
        "heldout_reads",
    }
    if set(approval) != expected_keys:
        raise ApprovalError("Approval fields differ from the exact schema.")
    source = registration["source"]
    if (
        approval.get("schema") != "archon.amca-r4-approval.v1"
        or approval.get("principal") != OWNER
        or approval.get("registration_sha256") != digest
        or approval.get("source_commit") != source.get("commit")
        or approval.get("source_tree") != source.get("tree")
        or approval.get("max_attempts") != 32
        or approval.get("max_retries") != 0
        or approval.get("optimizer_steps") != 0
        or approval.get("heldout_reads") != 0
        or not isinstance(approval.get("approval_id"), str)
        or not re.fullmatch(r"[A-Za-z0-9_-]{16,96}", approval["approval_id"])
    ):
        raise ApprovalError("Approval does not bind the exact registered R4 scope.")
    current_time = now or datetime.now(timezone.utc)
    if current_time.tzinfo is None or current_time.utcoffset() != timedelta(0):
        raise ApprovalError("Verifier clock must be timezone-aware UTC.")
    issued = _approval_timestamp(approval["issued_at_utc"], "issued_at_utc")
    expires = _approval_timestamp(approval["expires_at_utc"], "expires_at_utc")
    if (
        issued > current_time + timedelta(minutes=5)
        or expires <= current_time
        or expires <= issued
        or expires - issued > MAX_APPROVAL_LIFETIME
    ):
        raise ApprovalError("Approval is expired, not yet valid, or too long-lived.")
    if not isinstance(approval_raw, bytes) or len(approval_raw) > 16_384:
        raise ApprovalError("Approval payload exceeds its size limit.")
    if approval_raw != canonical_json_bytes(approval):
        raise ApprovalError("Approval payload must use the canonical signed JSON encoding.")
    if not isinstance(signature_raw, bytes) or not (
        1 <= len(signature_raw) <= 64_000
    ):
        raise ApprovalError("Detached signature is missing or exceeds its size limit.")

    records = fetch_github_signing_keys()
    allowed_lines: list[str] = []
    for record in records:
        key = record.get("key") if isinstance(record, dict) else None
        if not isinstance(key, str):
            continue
        parts = key.strip().split()
        if len(parts) >= 2 and parts[0] in _ALLOWED_KEY_TYPES:
            allowed_lines.append(f"{OWNER} {parts[0]} {parts[1]}")
    if not allowed_lines:
        raise ApprovalError("No supported GitHub SSH signing key is registered.")
    ssh_keygen = shutil.which("ssh-keygen")
    if ssh_keygen is None:
        raise ApprovalError("OpenSSH ssh-keygen is unavailable.")

    with tempfile.TemporaryDirectory(prefix="archon-r4-approval-") as temporary:
        directory = Path(temporary)
        os.chmod(directory, 0o700)
        allowed_signers = directory / "allowed_signers"
        signature_path = directory / "approval.sig"
        allowed_signers.write_text("\n".join(allowed_lines) + "\n", encoding="utf-8")
        os.chmod(allowed_signers, 0o600)
        signature_path.write_bytes(signature_raw)
        os.chmod(signature_path, 0o600)
        result = subprocess.run(
            [
                ssh_keygen,
                "-Y",
                "verify",
                "-n",
                SIGNATURE_NAMESPACE,
                "-f",
                str(allowed_signers),
                "-I",
                OWNER,
                "-s",
                str(signature_path),
            ],
            input=approval_raw,
            capture_output=True,
            timeout=5,
            check=False,
        )
        if result.returncode != 0:
            raise ApprovalError("GitHub SSH signature verification failed.")
    return {
        "approval_id": approval["approval_id"],
        "principal": OWNER,
        "registration_sha256": digest,
        "expires_at_utc": approval["expires_at_utc"],
        "signature_namespace": SIGNATURE_NAMESPACE,
        "verification": "pass",
        "execution_authorized": False,
    }
