"""Atomic checkpoint persistence, SHA-256 verification, and cumulative budgets.

Ledger alignment: incomplete checkpoints are NEVER labeled valid. Resume refuses
corrupted manifests, payload hash mismatches, or registration hash drift.
"""

from __future__ import annotations

import hashlib
import json
import os
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


class CheckpointError(ValueError):
    """Raised when a checkpoint is missing, incomplete, corrupted, or mismatched."""


@dataclass(frozen=True)
class CheckpointManifest:
    """Verified metadata companion written strictly after atomic payload commit."""

    experiment_id: str
    registration_hash: str
    checkpoint_file: str
    payload_sha256: str
    payload_size_bytes: int
    cumulative_optimizer_steps: int
    cumulative_elapsed_seconds: float
    last_loss: float | None
    status: str  # Only "VALID" is accepted on resume
    created_at_utc: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _atomic_write_bytes(target: Path, data: bytes) -> None:
    tmp = target.with_suffix(target.suffix + ".tmp")
    with tmp.open("wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, target)


def save_atomic_checkpoint(
    checkpoint_dir: Path,
    *,
    experiment_id: str,
    registration_hash: str,
    state_payload: dict[str, Any],
    cumulative_optimizer_steps: int,
    cumulative_elapsed_seconds: float,
    last_loss: float | None = None,
) -> CheckpointManifest:
    """Atomically write checkpoint payload and then companion VALID manifest."""
    checkpoint_dir.mkdir(parents=True, exist_ok=True)
    ckpt_name = f"ckpt_step_{cumulative_optimizer_steps:06d}.json"
    ckpt_path = checkpoint_dir / ckpt_name
    manifest_path = checkpoint_dir / "latest.manifest.json"

    payload_bytes = json.dumps(
        state_payload, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    _atomic_write_bytes(ckpt_path, payload_bytes)
    payload_hash = hashlib.sha256(payload_bytes).hexdigest()

    manifest = CheckpointManifest(
        experiment_id=experiment_id,
        registration_hash=registration_hash,
        checkpoint_file=ckpt_name,
        payload_sha256=payload_hash,
        payload_size_bytes=len(payload_bytes),
        cumulative_optimizer_steps=cumulative_optimizer_steps,
        cumulative_elapsed_seconds=round(cumulative_elapsed_seconds, 6),
        last_loss=last_loss,
        status="VALID",
        created_at_utc=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    )
    manifest_bytes = json.dumps(
        manifest.to_dict(), sort_keys=True, indent=2
    ).encode("utf-8")
    _atomic_write_bytes(manifest_path, manifest_bytes)
    return manifest


def load_verified_checkpoint(
    checkpoint_dir: Path,
    *,
    expected_experiment_id: str,
    expected_registration_hash: str,
) -> tuple[CheckpointManifest, dict[str, Any]]:
    """Verify manifest integrity, payload SHA-256, and registration hash binding."""
    manifest_path = checkpoint_dir / "latest.manifest.json"
    if not manifest_path.exists():
        raise CheckpointError(f"CHECKPOINT_MANIFEST_MISSING: {manifest_path}")

    try:
        raw_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest = CheckpointManifest(**raw_manifest)
    except Exception as exc:
        raise CheckpointError(f"CHECKPOINT_MANIFEST_CORRUPT: {exc}") from exc

    if manifest.status != "VALID":
        raise CheckpointError(
            f"CHECKPOINT_NOT_VALID: status={manifest.status!r}"
        )

    if manifest.experiment_id != expected_experiment_id:
        raise CheckpointError(
            f"CHECKPOINT_EXPERIMENT_MISMATCH: {manifest.experiment_id!r} != {expected_experiment_id!r}"
        )

    if manifest.registration_hash != expected_registration_hash:
        raise CheckpointError(
            "CHECKPOINT_REGISTRATION_HASH_MISMATCH: cannot resume across modified registration"
        )

    if manifest.cumulative_optimizer_steps < 0 or manifest.cumulative_elapsed_seconds < 0:
        raise CheckpointError("CHECKPOINT_NEGATIVE_BUDGET_COUNTERS")

    payload_path = checkpoint_dir / manifest.checkpoint_file
    if not payload_path.exists():
        raise CheckpointError(f"CHECKPOINT_PAYLOAD_MISSING: {payload_path}")

    actual_size = payload_path.stat().st_size
    if actual_size != manifest.payload_size_bytes:
        raise CheckpointError(
            f"CHECKPOINT_SIZE_MISMATCH: expected {manifest.payload_size_bytes}, got {actual_size}"
        )

    actual_hash = _sha256_file(payload_path)
    if actual_hash != manifest.payload_sha256:
        raise CheckpointError(
            f"CHECKPOINT_HASH_MISMATCH: expected {manifest.payload_sha256[:12]}..., "
            f"got {actual_hash[:12]}..."
        )

    try:
        payload = json.loads(payload_path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise CheckpointError(f"CHECKPOINT_PAYLOAD_CORRUPT_JSON: {exc}") from exc

    return manifest, payload
