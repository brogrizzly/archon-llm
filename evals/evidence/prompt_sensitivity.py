"""Score a tiny, frozen synthetic prompt-variation probe.

This is a narrow count-extraction check, not a language-quality benchmark.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from .inference import EvidenceInferenceFailure, run_request


ROOT = Path(__file__).resolve().parents[2]
CASES_PATH = Path(__file__).with_name("prompt_sensitivity.jsonl")
FREEZE_PATH = Path(__file__).with_name("freeze.json")
EXPECTED_IDS = ("known-count", "zero-count", "missing-count")
CONTEXT_LIMIT_CODES = {
    "CONTEXT_LIMIT",
    "NO_GENERATION_CAPACITY",
    "PROMPT_TOO_LARGE",
    "PROMPT_TOO_LONG",
}


def load_cases() -> list[dict[str, Any]]:
    raw = CASES_PATH.read_bytes()
    freeze = json.loads(FREEZE_PATH.read_text(encoding="utf-8"))
    manifest = freeze.get("prompt_sensitivity")
    if not isinstance(manifest, dict):
        raise ValueError("Prompt-sensitivity suite is not recorded in freeze.json.")
    if manifest.get("records") != len(EXPECTED_IDS):
        raise ValueError("Prompt-sensitivity record count does not match.")
    if hashlib.sha256(raw).hexdigest() != manifest.get("sha256"):
        raise ValueError("Prompt-sensitivity fixture digest does not match.")

    rows = [json.loads(line) for line in raw.decode("utf-8").splitlines()]
    if tuple(row.get("id") for row in rows) != EXPECTED_IDS:
        raise ValueError("Prompt-sensitivity case IDs or order do not match.")
    if tuple(row.get("expected") for row in rows) != ("3", "0", "unknown"):
        raise ValueError("Prompt-sensitivity expected answers do not match.")
    prompts = [row.get("prompt") for row in rows]
    if any(not isinstance(prompt, str) or "box 8" not in prompt for prompt in prompts):
        raise ValueError("Every prompt must retain the unrelated box number.")
    known, zero, missing = prompts
    if known.replace("3 ", "", 1) != missing:
        raise ValueError("The missing-count prompt must remove only the count.")
    if zero.replace("0 ", "", 1) != missing:
        raise ValueError("The zero-count prompt must remove only the count.")
    return rows


def evaluate_prompt_sensitivity(
    run_directory: Path,
    request_runner=None,
) -> dict[str, Any]:
    """Return raw synthetic cases and narrow exact-answer totals."""
    if request_runner is None:
        request_runner = run_request
    cases = load_cases()
    scored: list[dict[str, Any]] = []
    totals = {
        "correct": 0,
        "incorrect": 0,
        "context_limited": 0,
        "errors": 0,
    }
    checkpoint_digests: set[str] = set()
    selected_seeds: set[int] = set()

    for case in cases:
        result: dict[str, Any] = {
            "id": case["id"],
            "prompt": case["prompt"],
            "expected": case["expected"],
            "actual": None,
            "finish_reason": None,
        }
        try:
            response = request_runner(run_directory, {"prompt": case["prompt"]})
            output = response["result"]
            actual = output.get("raw_answer")
            finish_reason = output.get("finish_status")
            result["actual"] = actual
            result["finish_reason"] = finish_reason

            digest = output.get("checkpoint_digest")
            if isinstance(digest, str):
                checkpoint_digests.add(digest)
            seed = output.get("selected_seed")
            if isinstance(seed, int):
                selected_seeds.add(seed)

            if finish_reason == "context_limit":
                result["status"] = "context_limited"
            elif actual is None or not isinstance(actual, str):
                result["status"] = "error"
                result["error_code"] = "INVALID_OUTPUT"
            elif actual.strip() == case["expected"]:
                result["status"] = "correct"
            else:
                result["status"] = "incorrect"
        except EvidenceInferenceFailure as error:
            result["status"] = (
                "context_limited"
                if error.code in CONTEXT_LIMIT_CODES
                else "error"
            )
            result["error_code"] = error.code
        except Exception:
            result["status"] = "error"
            result["error_code"] = "UNEXPECTED_ERROR"

        total_key = "errors" if result["status"] == "error" else result["status"]
        totals[total_key] += 1
        scored.append(result)

    if len(checkpoint_digests) > 1 or len(selected_seeds) > 1:
        raise ValueError("A single probe run returned inconsistent checkpoint metadata.")

    return {
        "suite": "archon-count-prompt-sensitivity-v1",
        "scope": "three synthetic count prompts; not a general language benchmark",
        "checkpoint_digest": next(iter(checkpoint_digests), None),
        "selected_seed": next(iter(selected_seeds), None),
        "totals": totals,
        "cases": scored,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-dir", required=True, type=Path)
    arguments = parser.parse_args()

    import torch

    torch.set_num_threads(1)
    report = evaluate_prompt_sensitivity(arguments.run_dir)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
