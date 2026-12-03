"""Emit a non-persistent PyTorch generation reference for the frozen synthetic test split."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys

import torch

from archon.model import ArchonDecoder
from .prepare import render_split
from .train import CONFIG, predict

WORKSPACE = Path(__file__).resolve().parents[2]
RUN_DIR = WORKSPACE / "archon/runs/evidence-v1"
CHECKPOINT = RUN_DIR / "11/selected.pt"
RESULTS = RUN_DIR / "results.json"


def reference_outputs() -> dict[str, object]:
    if not CHECKPOINT.is_file() or not RESULTS.is_file():
        raise FileNotFoundError(
            "The local selected seed-11 checkpoint and selection results are required."
        )
    results = json.loads(RESULTS.read_text(encoding="utf-8"))
    digest = hashlib.sha256(CHECKPOINT.read_bytes()).hexdigest()
    if (
        results.get("preview_seed") != 11
        or results.get("codec") != "archon-utf8-bytes-v1"
        or results.get("seeds", {}).get("11", {}).get("selected", {}).get("digest")
        != digest
    ):
        raise ValueError("The local checkpoint is not the selected seed-11 model.")

    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    model = ArchonDecoder(CONFIG)
    model.load_state_dict(
        torch.load(CHECKPOINT, map_location="cpu", weights_only=True),
        strict=True,
    )
    model.eval()

    frozen_prompts = json.loads(
        (Path(__file__).with_name("offline-parity-prompts.json")).read_text(
            encoding="utf-8"
        )
    )
    cases = []
    for index, row in enumerate(render_split("test")):
        kind = "missing" if row["answer"] == "unknown" else "known"
        case_id = f"{row['pair']}-{kind}"
        if (
            index >= len(frozen_prompts)
            or frozen_prompts[index].get("id") != case_id
            or frozen_prompts[index].get("prompt") != row["prompt"]
        ):
            raise ValueError("Frozen browser parity prompts differ from the test split.")
        result = predict(model, row["prompt"])
        cases.append(
            {
                "id": case_id,
                "token_ids": result["tokens"],
                "finish_reason": result["finish"],
            }
        )
    if (
        len(cases) != 20
        or len(frozen_prompts) != 20
        or len({case["id"] for case in cases}) != 20
    ):
        raise ValueError("The frozen synthetic test split is not the expected 20 cases.")
    return {
        "torch_version": str(torch.__version__),
        "seed": 11,
        "source_checkpoint_sha256": digest,
        "cases": cases,
    }


if __name__ == "__main__":
    try:
        print(json.dumps(reference_outputs(), separators=(",", ":")))
    except Exception as error:
        print(
            f"PyTorch parity reference unavailable: {type(error).__name__}: {error}",
            file=sys.stderr,
        )
        raise SystemExit(1) from error
