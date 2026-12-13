"""Safe, development-only tools for the direct UTF-8 seed investigation."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import time

import torch

from archon.model import ArchonDecoder
from . import train
from .prepare import render_split, split_bytes

ROOT = Path(__file__).resolve().parents[2]
RUNS_ROOT = ROOT / "archon" / "runs"
ARTIFACT_MANIFEST = ROOT / "evals" / "evidence" / "seed-extension-44-55-66-artifacts.json"
ALLOWED_SEEDS = (44, 55, 66)
SEED_ROLES = {
    44: "missing-value control",
    55: "investigative baseline only",
    66: "validation-loss comparison against seed 55",
}
EXPECTED_PYTHON = "3.13.11"
EXPECTED_TORCH = "2.15.0+cpu"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def workspace_path(value: str | Path) -> Path:
    path = Path(value)
    return (ROOT / path).resolve() if not path.is_absolute() else path.resolve()


def path_within(path: Path, root: Path) -> bool:
    try:
        path.relative_to(root.resolve())
        return True
    except ValueError:
        return False


def repo_relative_path(value: str | Path) -> Path:
    candidate = Path(value)
    if candidate.is_absolute():
        raise ValueError(f"Manifest paths must be repository-relative: {value}")
    path = (ROOT / candidate).resolve()
    if not path_within(path, ROOT):
        raise ValueError(f"Manifest path escapes the repository: {value}")
    return path


def require_runs_path(value: str | Path, *, must_exist: bool = False) -> Path:
    path = workspace_path(value)
    if not path_within(path, RUNS_ROOT):
        raise ValueError(f"Path must stay inside ignored {RUNS_ROOT.relative_to(ROOT)}/: {path}")
    if must_exist and not path.exists():
        raise FileNotFoundError(path)
    relative = path.relative_to(ROOT)
    ignored = subprocess.run(
        ["git", "check-ignore", "--quiet", "--", relative.as_posix()],
        cwd=ROOT,
        check=False,
    )
    if ignored.returncode != 0:
        raise ValueError(f"Refusing to use a run path that is not Git-ignored: {relative}")
    return path


def verify_splits(names: tuple[str, ...]) -> dict[str, dict[str, str | int]]:
    freeze = json.loads((ROOT / "evals/evidence/freeze.json").read_text())
    verified = {}
    for name in names:
        if name not in ("train", "validation", "test"):
            raise ValueError(f"Unsupported split: {name}")
        expected = freeze[name]
        actual_bytes = split_bytes(name)
        actual_hash = hashlib.sha256(actual_bytes).hexdigest()
        actual_rows = len(render_split(name))
        if actual_rows != expected["records"] or actual_hash != expected["sha256"]:
            raise ValueError(f"Frozen {name} split mismatch; expected digest and count were not found.")
        verified[name] = {
            "records": actual_rows,
            "sha256": actual_hash,
        }
    return verified


def source_hashes() -> dict[str, str]:
    files = (
        "evals/evidence/train.py",
        "evals/evidence/codec.py",
        "evals/evidence/prepare.py",
        "archon/model.py",
        "archon/config.py",
        "archon/tokenizer.py",
        "evals/evidence/freeze.json",
        "evals/evidence/investigation.py",
        "archon/tests/test_evidence_investigation.py",
        "scripts/evidence/reproduce-investigation-seed.sh",
        "scripts/evidence/evaluate-development.sh",
        "scripts/evidence/verify-evidence-hashes.sh",
        "scripts/evidence/analyze-development-failures.sh",
    )
    return {name: sha256_file(ROOT / name) for name in files}


def verify_source_hashes() -> dict[str, str]:
    manifest = json.loads(ARTIFACT_MANIFEST.read_text())
    actual = source_hashes()
    mismatches = [
        name
        for name, expected in manifest["source_sha256"].items()
        if actual.get(name) != expected
    ]
    if mismatches:
        raise RuntimeError(
            "Source-code fingerprint mismatch; refusing to call this the same protocol: "
            + ", ".join(mismatches)
        )
    return actual


def git_revision() -> str | None:
    result = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )
    return result.stdout.strip() if result.returncode == 0 else None


def runtime_metadata() -> dict:
    return {
        "python": sys.version,
        "torch": str(torch.__version__),
        "platform": platform.platform(),
        "logical_cpu_count": os.cpu_count(),
        "torch_threads": torch.get_num_threads(),
        "deterministic_algorithms": torch.are_deterministic_algorithms_enabled(),
        "device": "cpu",
    }


def validate_exact_runtime() -> None:
    python_version = platform.python_version()
    torch_version = str(torch.__version__)
    if python_version != EXPECTED_PYTHON or torch_version != EXPECTED_TORCH:
        raise RuntimeError(
            f"Exact-protocol runtime required: Python {EXPECTED_PYTHON}, "
            f"PyTorch {EXPECTED_TORCH}; found Python {python_version}, "
            f"PyTorch {torch_version}."
        )


def seed_role(seed: int) -> str:
    if seed not in SEED_ROLES:
        raise ValueError(f"Seed must be one of {ALLOWED_SEEDS}; got {seed}.")
    return SEED_ROLES[seed]


def check_prerequisites(seed: int) -> dict:
    seed_role(seed)
    validate_exact_runtime()
    sources = verify_source_hashes()
    splits = verify_splits(("train", "validation"))
    return {
        "status": "ready",
        "seed": seed,
        "role": seed_role(seed),
        "python": platform.python_version(),
        "torch": str(torch.__version__),
        "device": "cpu",
        "train_and_validation_splits": splits,
        "source_sha256": sources,
        "heldout_test_used": False,
    }


def _artifact_record(path: Path) -> dict[str, int | str]:
    return {
        "bytes": path.stat().st_size,
        "sha256": sha256_file(path),
    }


def reproduce_seed(seed: int, run_dir_value: str | Path) -> dict:
    role = seed_role(seed)
    validate_exact_runtime()
    sources = verify_source_hashes()
    splits = verify_splits(("train", "validation"))
    run_dir = require_runs_path(run_dir_value)
    if run_dir.exists() and not run_dir.is_dir():
        raise ValueError(f"Run destination is not a directory: {run_dir}")
    seed_dir = run_dir / str(seed)
    if seed_dir.exists():
        raise FileExistsError(f"Refusing to overwrite existing seed artifacts: {seed_dir}")

    run_manifest_path = run_dir / "investigation-manifest.json"
    if run_dir.exists():
        if not run_manifest_path.is_file():
            raise ValueError(
                "Existing run directory has no investigation-manifest.json; "
                "refusing to mix files into it."
            )
        run_manifest = json.loads(run_manifest_path.read_text())
        if run_manifest.get("format") != "archon-direct-utf8-investigation-run-v1":
            raise ValueError(f"Unexpected run manifest format in {run_manifest_path}")
        if run_manifest.get("source_sha256") != sources:
            raise ValueError("Existing run directory uses different source fingerprints.")
        if run_manifest.get("development_splits") != splits:
            raise ValueError("Existing run directory uses different development split hashes.")
    else:
        run_dir.mkdir(parents=True, exist_ok=False)
        run_manifest = {
            "format": "archon-direct-utf8-investigation-run-v1",
            "status": "in_progress",
            "purpose": "Development investigation only; no held-out scoring.",
            "created_at_utc": datetime.now(timezone.utc).isoformat(),
            "git_revision": git_revision(),
            "source_sha256": sources,
            "development_splits": splits,
            "config": train.CONFIG.__dict__,
            "steps": train.STEPS,
            "batch_size": train.BATCH,
            "generation_cap_bytes": train.CAP,
            "codec": train.CODEC.format,
            "seeds": {},
            "heldout_test_used": False,
        }
        run_manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")
    seed_dir.mkdir()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    started_at = datetime.now(timezone.utc).isoformat()
    started = time.perf_counter()
    try:
        # This original function reads only train and validation rows.
        train.train(seed, seed_dir)
    except BaseException as error:
        failure = {
            "status": "failed",
            "seed": seed,
            "role": role,
            "started_at_utc": started_at,
            "elapsed_seconds": round(time.perf_counter() - started, 6),
            "error_type": type(error).__name__,
            "error": str(error),
            "heldout_test_used": False,
        }
        (seed_dir / "run-status.json").write_text(json.dumps(failure, indent=2) + "\n")
        run_manifest["status"] = "failed"
        run_manifest["failure"] = failure
        run_manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")
        raise

    selection_path = seed_dir / "selection.json"
    selection = json.loads(selection_path.read_text())
    artifacts = {
        name: _artifact_record(seed_dir / name)
        for name in ("start.pt", "selected.pt", "selection.json")
    }
    result = {
        "status": "completed",
        "seed": seed,
        "role": role,
        "started_at_utc": started_at,
        "finished_at_utc": datetime.now(timezone.utc).isoformat(),
        "elapsed_seconds": round(time.perf_counter() - started, 6),
        "selected_step": selection["step"],
        "selected_validation_answer_token_loss": selection["loss"],
        "config": train.CONFIG.__dict__,
        "steps": train.STEPS,
        "batch_size": train.BATCH,
        "generation_cap_bytes": train.CAP,
        "codec": train.CODEC.format,
        "verified_development_splits": splits,
        "source_sha256": sources,
        "git_revision": git_revision(),
        "runtime": runtime_metadata(),
        "bpe_baseline_sha256": sha256_file(
            ROOT / "archon/checkpoints/pilot-smoke-test/inference.pt"
        ),
        "artifacts": artifacts,
        "heldout_test_used": False,
        "selection_uses_validation": True,
    }
    (seed_dir / "investigation-metadata.json").write_text(
        json.dumps(result, indent=2) + "\n"
    )
    run_manifest["seeds"][str(seed)] = {
        "role": role,
        "selected_step": selection["step"],
        "selected_validation_answer_token_loss": selection["loss"],
        "elapsed_seconds": result["elapsed_seconds"],
        "artifacts": {
            name: _artifact_record(seed_dir / name)
            for name in ("start.pt", "selected.pt", "selection.json", "investigation-metadata.json")
        },
    }
    run_manifest["status"] = "completed"
    run_manifest["updated_at_utc"] = result["finished_at_utc"]
    run_manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")
    print(json.dumps(result, indent=2))
    return result


def _development_result(run_dir: Path, seed: int) -> dict:
    role = seed_role(seed)
    seed_dir = run_dir / str(seed)
    checkpoint = seed_dir / "selected.pt"
    selection_path = seed_dir / "selection.json"
    if not checkpoint.is_file() or not selection_path.is_file():
        raise FileNotFoundError(
            f"Seed {seed} needs selected.pt and selection.json in {seed_dir}"
        )

    model = ArchonDecoder(train.CONFIG)
    model.load_state_dict(
        torch.load(checkpoint, map_location="cpu", weights_only=True)
    )
    model.eval()
    rows = render_split("validation")
    examples = [train.example(row) for row in rows]
    with torch.no_grad():
        development_loss = float(train.loss(model, examples).item())

    cases = []
    pairs: dict[str, list[bool]] = {}
    missing_numeric_errors = []
    for row in rows:
        prediction = train.predict(model, row["prompt"])
        answer = prediction["answer"]
        correct = answer is not None and answer.strip() == row["answer"]
        pairs.setdefault(row["pair"], []).append(correct)
        case = {
            "pair": row["pair"],
            "prompt": row["prompt"],
            "expected": row["answer"],
            "raw_output": answer,
            "tokens": prediction["tokens"],
            "finish": prediction["finish"],
            "correct": correct,
        }
        cases.append(case)
        if row["answer"] == "unknown" and re.search(r"\d", answer or ""):
            missing_numeric_errors.append(case)

    selection = json.loads(selection_path.read_text())
    return {
        "seed": seed,
        "role": role,
        "checkpoint_sha256": sha256_file(checkpoint),
        "selected_step": selection["step"],
        "selection_validation_loss": selection["loss"],
        "recomputed_validation_loss": development_loss,
        "exact_answers_correct": sum(case["correct"] for case in cases),
        "exact_answers_total": len(cases),
        "complete_pairs_correct": sum(all(values) for values in pairs.values()),
        "complete_pairs_total": len(pairs),
        "empty_outputs": sum(case["raw_output"] == "" for case in cases),
        "invented_numeric_on_missing": len(missing_numeric_errors),
        "missing_value_numeric_errors": missing_numeric_errors,
        "failures": [case for case in cases if not case["correct"]],
        "cases": cases,
    }


def evaluate_development(run_dir_value: str | Path, seeds: list[int], output_value: str | Path) -> dict:
    validate_exact_runtime()
    verified = verify_splits(("validation",))
    run_dir = require_runs_path(run_dir_value, must_exist=True)
    if not run_dir.is_dir():
        raise ValueError(f"Run directory is not a directory: {run_dir}")
    if not seeds or len(seeds) != len(set(seeds)):
        raise ValueError("Provide a nonempty, duplicate-free seed list.")
    for seed in seeds:
        seed_role(seed)

    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    started = time.perf_counter()
    per_seed = {str(seed): _development_result(run_dir, seed) for seed in seeds}
    loss_comparison = None
    if "55" in per_seed and "66" in per_seed:
        loss_comparison = {
            "comparison": "seed 66 validation loss minus seed 55 validation loss",
            "delta": (
                per_seed["66"]["recomputed_validation_loss"]
                - per_seed["55"]["recomputed_validation_loss"]
            ),
            "lower_loss_seed": (
                66
                if per_seed["66"]["recomputed_validation_loss"]
                < per_seed["55"]["recomputed_validation_loss"]
                else 55
            ),
            "interpretation": "Exploratory development comparison only; both selected checkpoints were selected using this validation split.",
        }

    report = {
        "format": "archon-direct-utf8-development-investigation-v1",
        "status": "completed",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "git_revision": git_revision(),
        "split": "validation",
        "evidence_class": "development; not an untouched final test",
        "heldout_test_used": False,
        "validation_split": verified["validation"],
        "roles": {str(seed): seed_role(seed) for seed in seeds},
        "per_seed": per_seed,
        "seed_66_vs_55_loss_comparison": loss_comparison,
        "elapsed_seconds": round(time.perf_counter() - started, 6),
        "runtime": runtime_metadata(),
    }
    output_path = require_runs_path(output_value)
    if output_path.exists():
        raise FileExistsError(f"Refusing to overwrite development report: {output_path}")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({
        "report": output_path.relative_to(ROOT).as_posix(),
        "split": report["split"],
        "heldout_test_used": False,
        "seed_66_vs_55_loss_comparison": loss_comparison,
        "per_seed": {
            seed: {
                "role": values["role"],
                "recomputed_validation_loss": values["recomputed_validation_loss"],
                "exact_answers": f"{values['exact_answers_correct']}/{values['exact_answers_total']}",
                "complete_pairs": f"{values['complete_pairs_correct']}/{values['complete_pairs_total']}",
                "missing_value_numeric_errors": values["invented_numeric_on_missing"],
            }
            for seed, values in per_seed.items()
        },
    }, indent=2))
    return report


def analyze_development_failures(input_value: str | Path) -> dict:
    input_path = require_runs_path(input_value, must_exist=True)
    report = json.loads(input_path.read_text())
    if report.get("split") != "validation" or report.get("heldout_test_used") is not False:
        raise ValueError("Failure analysis accepts validation-only reports; held-out test data is forbidden.")
    summary = {
        "source": str(input_path.relative_to(ROOT)) if path_within(input_path, ROOT) else str(input_path),
        "split": "validation",
        "heldout_test_used": False,
        "per_seed": {},
    }
    for seed, result in report.get("per_seed", {}).items():
        failures = result.get("failures")
        if not isinstance(failures, list):
            raise ValueError(f"Seed {seed} report has no failures list.")
        missing_errors = result.get(
            "missing_value_numeric_error_cases",
            result.get("missing_value_numeric_errors", []),
        )
        if isinstance(missing_errors, int):
            missing_error_count = missing_errors
        elif isinstance(missing_errors, list):
            missing_error_count = len(missing_errors)
        else:
            raise ValueError(f"Seed {seed} has an invalid missing-value error count.")
        summary["per_seed"][seed] = {
            "role": result.get("role"),
            "failure_count": len(failures),
            "failure_prompts": [
                {
                    "prompt": case.get("prompt"),
                    "expected": case.get("expected"),
                    "raw_output": case.get("raw_output"),
                }
                for case in failures
            ],
            "numeric_answers_for_missing_value_count": missing_error_count,
        }
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return summary


def verify_artifacts(manifest_value: str | Path = ARTIFACT_MANIFEST) -> dict:
    manifest_path = workspace_path(manifest_value)
    if not path_within(manifest_path, ROOT):
        raise ValueError("Evidence manifest must be inside the repository.")
    manifest = json.loads(manifest_path.read_text())
    failures = []

    for name, expected in manifest["split_sha256"].items():
        try:
            actual = verify_splits((name,))[name]
            if actual["records"] != expected["records"] or actual["sha256"] != expected["sha256"]:
                failures.append(f"split digest mismatch: {name}")
        except Exception as error:
            failures.append(f"split verification failed: {name}: {error}")

    for name, expected_hash in manifest["source_sha256"].items():
        path = repo_relative_path(name)
        if not path.is_file():
            failures.append(f"source file missing: {name}")
        elif sha256_file(path) != expected_hash:
            failures.append(f"source hash mismatch: {name}")

    for name, expected in manifest["run_files"].items():
        path = repo_relative_path(name)
        if not path.is_file():
            failures.append(f"run artifact missing: {name}")
            continue
        if path.stat().st_size != expected["bytes"]:
            failures.append(f"run artifact size mismatch: {name}")
        if sha256_file(path) != expected["sha256"]:
            failures.append(f"run artifact SHA-256 mismatch: {name}")

    if failures:
        raise RuntimeError("Evidence verification failed:\n- " + "\n- ".join(failures))
    print(json.dumps({
        "status": "verified",
        "manifest": manifest_path.relative_to(ROOT).as_posix(),
        "artifact_count": len(manifest["run_files"]),
        "source_count": len(manifest["source_sha256"]),
        "split_count": len(manifest["split_sha256"]),
        "heldout": "digest-verified only; no scoring or failure analysis performed",
    }, indent=2))
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)

    check = subparsers.add_parser("check", help="check prerequisites and train/validation hashes only")
    check.add_argument("--seed", type=int, default=55, choices=ALLOWED_SEEDS)

    reproduce = subparsers.add_parser("reproduce", help="reproduce a requested investigation seed using train/validation only")
    reproduce.add_argument("--seed", type=int, default=55, choices=ALLOWED_SEEDS)
    reproduce.add_argument("--run-dir", required=True, type=Path)

    evaluate = subparsers.add_parser("evaluate-development", help="evaluate selected checkpoints on validation only")
    evaluate.add_argument("--run-dir", required=True, type=Path)
    evaluate.add_argument("--seeds", default="55,66,44")
    evaluate.add_argument("--output", required=True, type=Path)

    analyze = subparsers.add_parser("analyze-development-failures", help="analyze a validation-only evaluation JSON")
    analyze.add_argument("--input", required=True, type=Path)

    verify = subparsers.add_parser("verify-hashes", help="verify frozen split digests and pinned run artifacts")
    verify.add_argument("--manifest", type=Path, default=ARTIFACT_MANIFEST)

    args = parser.parse_args()
    if args.command == "check":
        print(json.dumps(check_prerequisites(args.seed), indent=2))
    elif args.command == "reproduce":
        reproduce_seed(args.seed, args.run_dir)
    elif args.command == "evaluate-development":
        seeds = [int(item) for item in args.seeds.split(",") if item]
        evaluate_development(args.run_dir, seeds, args.output)
    elif args.command == "analyze-development-failures":
        analyze_development_failures(args.input)
    elif args.command == "verify-hashes":
        verify_artifacts(args.manifest)


if __name__ == "__main__":
    main()
