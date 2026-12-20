"""Archon Resource Supervisor v0.1.

Independent process-level resource monitoring, authorization verification,
cumulative budget enforcement, and atomic checkpoint validation aligned with
G4LO Watch / MathCore / ProofGate / Ledger responsibilities.
"""

from .contracts import (
    AMC_001_OF_001_CONTRACT,
    RESERVED_REPLICATION_SEEDS,
    AuthorizationToken,
    ContractError,
    compute_registration_hash,
    validate_registration_and_auth,
)
from .probe import EnforcementCapabilities, probe_environment
from .checkpoints import (
    CheckpointError,
    CheckpointManifest,
    load_verified_checkpoint,
    save_atomic_checkpoint,
)
from .supervisor import (
    RunOutcome,
    SupervisorConfig,
    run_supervised_workload,
)

__all__ = [
    "AMC_001_OF_001_CONTRACT",
    "RESERVED_REPLICATION_SEEDS",
    "AuthorizationToken",
    "ContractError",
    "compute_registration_hash",
    "validate_registration_and_auth",
    "EnforcementCapabilities",
    "probe_environment",
    "CheckpointError",
    "CheckpointManifest",
    "load_verified_checkpoint",
    "save_atomic_checkpoint",
    "RunOutcome",
    "SupervisorConfig",
    "run_supervised_workload",
]
