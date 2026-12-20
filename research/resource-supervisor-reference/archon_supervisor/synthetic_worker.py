"""Harmless synthetic workload for testing Archon Resource Supervisor v0.1.

Does NOT load models, datasets, or run AMC-001 training.
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

from archon_supervisor.checkpoints import save_atomic_checkpoint


def _emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else "normal"
    exp_id = os.environ["ARCHON_EXPERIMENT_ID"]
    reg_hash = os.environ["ARCHON_REGISTRATION_HASH"]
    initial_steps = int(os.environ.get("ARCHON_INITIAL_STEPS", "0"))
    ckpt_dir = Path(os.environ["ARCHON_CHECKPOINT_DIR"])
    start = time.monotonic()

    if mode == "normal":
        steps = 5
        for i in range(1, steps + 1):
            cur = initial_steps + i
            _emit({"event": "step_proposed", "cumulative_step": cur})
            time.sleep(0.01)
            _emit({"event": "step_committed", "cumulative_step": cur, "loss": 1.0 / cur})
        manifest = save_atomic_checkpoint(
            ckpt_dir,
            experiment_id=exp_id,
            registration_hash=reg_hash,
            state_payload={"step": initial_steps + steps, "synthetic": True},
            cumulative_optimizer_steps=initial_steps + steps,
            cumulative_elapsed_seconds=time.monotonic() - start,
            last_loss=1.0 / (initial_steps + steps),
        )
        _emit({"event": "checkpoint_saved", "checkpoint_file": manifest.checkpoint_file})
        return 0

    if mode == "timeout":
        _emit({"event": "step_committed", "cumulative_step": initial_steps + 1, "loss": 0.5})
        # Sleep well beyond test timeout
        time.sleep(30.0)
        return 0

    if mode == "memory_leak":
        # Allocate large chunks until kernel RLIMIT_AS raises MemoryError or OOM
        chunks = []
        try:
            for _ in range(1024):
                chunks.append(bytearray(32 * 1024 * 1024))  # 32 MiB per chunk
        except MemoryError:
            _emit({"event": "memory_error", "detail": "MemoryError raised under RLIMIT_AS"})
            return 137
        return 0

    if mode == "step_overrun":
        bad_step = int(sys.argv[2]) if len(sys.argv) > 2 else initial_steps + 999
        _emit({"event": "step_proposed", "cumulative_step": bad_step})
        time.sleep(0.5)
        return 0

    if mode == "nan_loss":
        _emit({"event": "non_finite_loss", "detail": "loss=NaN at step 1"})
        time.sleep(0.5)
        return 0

    if mode == "interrupt_after_ckpt":
        cur = initial_steps + 2
        _emit({"event": "step_committed", "cumulative_step": cur, "loss": 0.5})
        manifest = save_atomic_checkpoint(
            ckpt_dir,
            experiment_id=exp_id,
            registration_hash=reg_hash,
            state_payload={"step": cur, "synthetic": True},
            cumulative_optimizer_steps=cur,
            cumulative_elapsed_seconds=0.1,
            last_loss=0.5,
        )
        _emit({"event": "checkpoint_saved", "checkpoint_file": manifest.checkpoint_file})
        # Also write an incomplete .tmp file to prove it is never treated as valid
        (ckpt_dir / "ckpt_step_000003.json.tmp").write_text("{partial", encoding="utf-8")
        time.sleep(10.0)
        return 0

    if mode == "resume_check":
        steps = int(sys.argv[2]) if len(sys.argv) > 2 else 3
        for i in range(1, steps + 1):
            cur = initial_steps + i
            _emit({"event": "step_proposed", "cumulative_step": cur})
            time.sleep(0.01)
            _emit({"event": "step_committed", "cumulative_step": cur, "loss": 0.25})
        manifest = save_atomic_checkpoint(
            ckpt_dir,
            experiment_id=exp_id,
            registration_hash=reg_hash,
            state_payload={"step": initial_steps + steps, "synthetic": True},
            cumulative_optimizer_steps=initial_steps + steps,
            cumulative_elapsed_seconds=0.2,
            last_loss=0.25,
        )
        _emit({"event": "checkpoint_saved", "checkpoint_file": manifest.checkpoint_file})
        return 0

    print(f"Unknown synthetic mode: {mode}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
