"""Preregistered, validation-only extension of the direct UTF-8 counting pilot."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
import platform
from pathlib import Path
import re
import subprocess
import sys
import time

import torch

from . import investigation, train
from .prepare import render_split
from archon.model import ArchonDecoder

ROOT = Path(__file__).resolve().parents[2]
PREREG_PATH = ROOT / "evals/evidence/direct-utf8-11-seed-preregistration.json"
OLD_ARTIFACT_MANIFEST = ROOT / "evals/evidence/seed-extension-44-55-66-artifacts.json"
DEFAULT_SEED55_REPRO = ROOT / "archon/runs/direct-utf8-seed55-reproduction-2026-12-12"
DEFAULT_NEW_RUN = ROOT / "archon/runs/direct-utf8-seeds-77-88-99-110-121-2026-12-12"
DEFAULT_VALIDATION_REPORT = DEFAULT_NEW_RUN / "validation-11-seed-results.json"
DEFAULT_RESULTS_MANIFEST = ROOT / "evals/evidence/direct-utf8-11-seed-results-manifest.json"
TOOL_PATHS = (
    "evals/evidence/eleven_seed_study.py",
    "scripts/evidence/run-eleven-seed-study.sh",
    "archon/tests/test_eleven_seed_study.py",
)

NEW_SEEDS = (77, 88, 99, 110, 121)
ALL_SEEDS = (11, 22, 33, 44, 55, 66, *NEW_SEEDS)
HISTORICAL_TRAIN_SECONDS = {44: 13.914027, 55: 13.272008, 66: 13.235190}


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git_revision() -> str | None:
    result = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )
    return result.stdout.strip() if result.returncode == 0 else None


def file_record(path: Path) -> dict[str, int | str]:
    return {"bytes": path.stat().st_size, "sha256": sha256_file(path)}


def preregistration() -> dict:
    return json.loads(PREREG_PATH.read_text(encoding="utf-8"))


def validate_protocol() -> dict:
    plan = preregistration()
    if plan.get("format") != "archon-direct-utf8-11-seed-preregistration-v1":
        raise ValueError("Unexpected preregistration format.")
    if tuple(plan["seed_order"]["total_seeds"]) != ALL_SEEDS:
        raise ValueError("Preregistered total seed list changed.")
    if tuple(plan["seed_order"]["new_training_seeds"]) != NEW_SEEDS:
        raise ValueError("Preregistered new-seed order changed.")
    if plan["seed_order"]["first_reproduction"] != 55:
        raise ValueError("Seed 55 must be reproduced before new seeds.")
    if plan["seed_order"]["seed_55_role"] != "investigative baseline regardless of results":
        raise ValueError("Seed 55 baseline role changed.")

    expected_runtime = plan["protocol"]["environment"]
    if platform.python_version() != expected_runtime["python"]:
        raise RuntimeError(
            f"Expected Python {expected_runtime['python']}; found {platform.python_version()}."
        )
    if str(torch.__version__) != expected_runtime["pytorch"]:
        raise RuntimeError(
            f"Expected PyTorch {expected_runtime['pytorch']}; found {torch.__version__}."
        )

    actual_sources = {}
    for name, expected_hash in plan["source_sha256"].items():
        path = ROOT / name
        actual_hash = sha256_file(path)
        actual_sources[name] = actual_hash
        if actual_hash != expected_hash:
            raise RuntimeError(f"Preregistered source hash mismatch: {name}")

    config = train.CONFIG.__dict__
    expected_config = plan["protocol"]["architecture"]
    if config != expected_config:
        raise RuntimeError("Training architecture differs from the preregistered configuration.")
    if train.CONFIG.parameter_count() != plan["protocol"]["parameter_count"]:
        raise RuntimeError("Model parameter count differs from preregistration.")
    if train.CODEC.format != plan["protocol"]["codec"]:
        raise RuntimeError("Training codec differs from preregistration.")
    if train.STEPS != plan["protocol"]["steps"]:
        raise RuntimeError("Training step budget differs from preregistration.")
    if train.BATCH != plan["protocol"]["batch_size"]:
        raise RuntimeError("Training batch size differs from preregistration.")
    if train.CAP != plan["protocol"]["generation_cap_bytes"]:
        raise RuntimeError("Generation cap differs from preregistration.")

    # Deliberately do not call prepare.verify(), which opens the held-out split.
    verified_splits = investigation.verify_splits(("train", "validation"))
    for split in ("train", "validation"):
        # Compare count and digest; the preregistration's `use` label is
        # explanatory metadata, not a property of the split.
        expected = plan["splits"][split]
        if (
            verified_splits[split]["records"] != expected["records"]
            or verified_splits[split]["sha256"] != expected["sha256"]
        ):
            raise RuntimeError(f"Preregistered {split} split changed.")

    baseline_path = ROOT / "archon/checkpoints/pilot-smoke-test/inference.pt"
    if sha256_file(baseline_path) != plan["baseline_bpe_checkpoint_sha256"]:
        raise RuntimeError("The BPE baseline checkpoint hash changed.")

    torch.set_num_threads(expected_runtime["torch_threads"])
    torch.use_deterministic_algorithms(expected_runtime["deterministic_algorithms"])
    if torch.get_num_threads() != expected_runtime["torch_threads"]:
        raise RuntimeError("Could not apply the preregistered PyTorch thread count.")
    if (
        torch.are_deterministic_algorithms_enabled()
        != expected_runtime["deterministic_algorithms"]
    ):
        raise RuntimeError("Could not apply deterministic algorithms.")

    return {
        "plan": plan,
        "source_sha256": actual_sources,
        "verified_splits": verified_splits,
        "baseline_bpe_sha256": sha256_file(baseline_path),
    }


def _historical_checkpoint_path(seed: int) -> Path:
    if seed in (11, 22, 33):
        return ROOT / "archon/runs/evidence-v1" / str(seed)
    if seed in (44, 55, 66):
        return ROOT / "archon/runs/evidence-v1-seeds-44-55-66" / str(seed)
    raise ValueError(f"Seed {seed} is not one of the six historical seeds.")


def _historical_expected_hash(seed: int, filename: str) -> str:
    manifest = json.loads(OLD_ARTIFACT_MANIFEST.read_text(encoding="utf-8"))
    path = _historical_checkpoint_path(seed) / filename
    key = path.relative_to(ROOT).as_posix()
    try:
        return manifest["run_files"][key]["sha256"]
    except KeyError as error:
        raise RuntimeError(f"No historical hash is pinned for {key}") from error


def compare_seed55_reproduction(repro_dir_value: str | Path) -> dict:
    repro_dir = investigation.require_runs_path(repro_dir_value, must_exist=True)
    old_dir = _historical_checkpoint_path(55)
    comparisons = {}
    for filename in ("start.pt", "selected.pt", "selection.json"):
        old_path = old_dir / filename
        new_path = repro_dir / "55" / filename
        if not old_path.is_file() or not new_path.is_file():
            raise FileNotFoundError(f"Seed 55 comparison requires {filename} in both runs.")
        old_hash = sha256_file(old_path)
        expected_hash = _historical_expected_hash(55, filename)
        if old_hash != expected_hash:
            raise RuntimeError(f"Historical seed-55 artifact no longer matches manifest: {filename}")
        new_hash = sha256_file(new_path)
        comparisons[filename] = {
            "historical_sha256": old_hash,
            "reproduction_sha256": new_hash,
            "bytes": new_path.stat().st_size,
            "match": old_hash == new_hash,
        }
    old_selection = json.loads((old_dir / "selection.json").read_text())
    new_selection = json.loads((repro_dir / "55/selection.json").read_text())
    if old_selection != new_selection:
        raise RuntimeError("Seed-55 selected step/loss differs from historical selection.")
    if not all(value["match"] for value in comparisons.values()):
        raise RuntimeError("Seed-55 model or selection hashes differ from historical artifacts.")
    result = {
        "status": "exact_model_artifact_match",
        "seed": 55,
        "role": "investigative baseline only",
        "artifacts": comparisons,
        "selection": new_selection,
        "historical_training_seconds": HISTORICAL_TRAIN_SECONDS[55],
        "reproduction_training_seconds": json.loads(
            (repro_dir / "55/investigation-metadata.json").read_text()
        )["elapsed_seconds"],
        "expected_provenance_difference": (
            "Run manifests and execution metadata contain new timestamps and a new "
            "git revision; model tensors and selection record are compared byte-for-byte."
        ),
        "heldout_test_used": False,
    }
    comparison_path = repro_dir / "seed55-reproduction-comparison-preregistered.json"
    if comparison_path.exists():
        existing = json.loads(comparison_path.read_text())
        if existing != result:
            raise RuntimeError("Stored seed-55 comparison differs from the current hash check.")
    else:
        comparison_path.write_text(json.dumps(result, indent=2) + "\n")
    return result


def run_new_seeds(run_dir_value: str | Path, seed55_repro_value: str | Path) -> dict:
    context = validate_protocol()
    comparison = compare_seed55_reproduction(seed55_repro_value)
    run_dir = investigation.require_runs_path(run_dir_value)
    if run_dir.exists():
        raise FileExistsError(f"Refusing to reuse a run directory: {run_dir}")
    run_dir.mkdir(parents=True, exist_ok=False)
    manifest_path = run_dir / "run-manifest.json"
    run_manifest = {
        "format": "archon-direct-utf8-eleven-seed-run-v1",
        "status": "in_progress",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "git_revision": git_revision(),
        "preregistration_sha256": sha256_file(PREREG_PATH),
        "seed55_reproduction": comparison,
        "new_seed_order": list(NEW_SEEDS),
        "protocol_source_sha256": context["source_sha256"],
        "verified_train_validation_splits": context["verified_splits"],
        "runtime": {
            "python": sys.version,
            "pytorch": str(torch.__version__),
            "platform": platform.platform(),
            "logical_cpu_count": os.cpu_count(),
            "torch_threads": torch.get_num_threads(),
            "deterministic_algorithms": torch.are_deterministic_algorithms_enabled(),
            "device": "cpu",
        },
        "baseline_bpe_sha256": context["baseline_bpe_sha256"],
        "heldout_test_used": False,
        "completed_seeds": {},
    }
    manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")

    for seed in NEW_SEEDS:
        seed_dir = run_dir / str(seed)
        seed_dir.mkdir()
        started_at = datetime.now(timezone.utc).isoformat()
        started = time.perf_counter()
        try:
            # Original train.train reads train and validation only.
            train.train(seed, seed_dir)
            selection = json.loads((seed_dir / "selection.json").read_text())
            if selection["step"] < 1 or selection["step"] > train.STEPS or selection["step"] % 50:
                raise RuntimeError(f"Seed {seed} selected a step outside the frozen validation schedule.")
            if not math.isfinite(selection["loss"]):
                raise RuntimeError(f"Seed {seed} selected a nonfinite validation loss.")
        except BaseException as error:
            failure = {
                "seed": seed,
                "status": "failed",
                "error_type": type(error).__name__,
                "error": str(error),
                "started_at_utc": started_at,
                "elapsed_seconds": round(time.perf_counter() - started, 6),
                "heldout_test_used": False,
            }
            (seed_dir / "run-status.json").write_text(json.dumps(failure, indent=2) + "\n")
            run_manifest["status"] = "failed"
            run_manifest["failure"] = failure
            manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")
            raise

        metadata = {
            "seed": seed,
            "role": "preregistered extension replicate",
            "status": "completed",
            "started_at_utc": started_at,
            "finished_at_utc": datetime.now(timezone.utc).isoformat(),
            "training_elapsed_seconds": round(time.perf_counter() - started, 6),
            "selected_step": selection["step"],
            "selected_validation_answer_token_loss": selection["loss"],
            "protocol_source_sha256": context["source_sha256"],
            "verified_train_validation_splits": context["verified_splits"],
            "runtime": run_manifest["runtime"],
            "bpe_baseline_sha256": context["baseline_bpe_sha256"],
            "artifacts": {
                name: file_record(seed_dir / name)
                for name in ("start.pt", "selected.pt", "selection.json")
            },
            "heldout_test_used": False,
        }
        metadata_path = seed_dir / "investigation-metadata.json"
        metadata_path.write_text(json.dumps(metadata, indent=2) + "\n")
        run_manifest["completed_seeds"][str(seed)] = {
            "selected_step": selection["step"],
            "selected_validation_answer_token_loss": selection["loss"],
            "training_elapsed_seconds": metadata["training_elapsed_seconds"],
            "artifact_sha256": {
                name: file_record(seed_dir / name)
                for name in ("start.pt", "selected.pt", "selection.json", "investigation-metadata.json")
            },
        }
        run_manifest["updated_at_utc"] = metadata["finished_at_utc"]
        manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")

    run_manifest["status"] = "completed"
    run_manifest["finished_at_utc"] = datetime.now(timezone.utc).isoformat()
    manifest_path.write_text(json.dumps(run_manifest, indent=2) + "\n")
    print(json.dumps({
        "status": run_manifest["status"],
        "run_dir": run_dir.relative_to(ROOT).as_posix(),
        "seeds": {
            seed: run_manifest["completed_seeds"][str(seed)]
            for seed in NEW_SEEDS
        },
        "heldout_test_used": False,
    }, indent=2))
    return run_manifest


def _checkpoint_dir(
    seed: int,
    seed55_repro: Path,
    new_run_dir: Path,
) -> Path:
    if seed in (11, 22, 33, 44, 66):
        return _historical_checkpoint_path(seed)
    if seed == 55:
        return seed55_repro / "55"
    if seed in NEW_SEEDS:
        return new_run_dir / str(seed)
    raise ValueError(f"Unexpected preregistered seed: {seed}")


def _verify_seed_artifacts(seed: int, directory: Path) -> dict:
    records = {}
    for filename in ("start.pt", "selected.pt", "selection.json"):
        path = directory / filename
        if not path.is_file():
            raise FileNotFoundError(f"Missing seed {seed} artifact: {path}")
        digest = sha256_file(path)
        if seed in (11, 22, 33, 44, 55, 66):
            expected = _historical_expected_hash(seed, filename)
            if digest != expected:
                raise RuntimeError(f"Historical seed {seed} hash mismatch: {filename}")
        records[filename] = file_record(path)
    return records


def _evaluate_seed(seed: int, directory: Path, rows: list[dict]) -> dict:
    artifact_records = _verify_seed_artifacts(seed, directory)
    selection = json.loads((directory / "selection.json").read_text())
    model = ArchonDecoder(train.CONFIG)
    started = time.perf_counter()
    model.load_state_dict(
        torch.load(directory / "selected.pt", map_location="cpu", weights_only=True)
    )
    model.eval()
    examples = [train.example(row) for row in rows]
    with torch.no_grad():
        validation_loss = float(train.loss(model, examples).item())

    pair_results: dict[str, list[bool]] = {}
    failures = []
    missing_errors = []
    correct_answers = 0
    with torch.inference_mode():
        for row in rows:
            prediction = train.predict(model, row["prompt"])
            actual = prediction["answer"]
            correct = actual is not None and actual.strip() == row["answer"]
            correct_answers += int(correct)
            pair_results.setdefault(row["pair"], []).append(correct)
            case = {
                "pair": row["pair"],
                "prompt": row["prompt"],
                "expected": row["answer"],
                "raw_output": actual,
                "tokens": prediction["tokens"],
                "finish": prediction["finish"],
            }
            if not correct:
                failures.append(case)
            if row["answer"] == "unknown" and re.search(r"\d", actual or ""):
                missing_errors.append(case)
    elapsed = round(time.perf_counter() - started, 6)
    if not math.isfinite(validation_loss):
        raise RuntimeError(f"Seed {seed} produced nonfinite validation loss.")

    if seed == 55:
        training_seconds = json.loads(
            (directory / "investigation-metadata.json").read_text()
        )["elapsed_seconds"]
        training_seconds_source = "fresh exact reproduction in this extension"
    elif seed in NEW_SEEDS:
        metadata = json.loads((directory / "investigation-metadata.json").read_text())
        training_seconds = metadata["training_elapsed_seconds"]
        training_seconds_source = "fresh preregistered run"
    elif seed in HISTORICAL_TRAIN_SECONDS:
        training_seconds = None
        training_seconds_source = "prior run report; not retrained in this extension"
    else:
        training_seconds = None
        training_seconds_source = "not recorded for this historical run"

    return {
        "seed": seed,
        "role": (
            "investigative baseline only"
            if seed == 55
            else "preregistered extension replicate"
            if seed in NEW_SEEDS
            else "historical seed; included for common validation comparison"
        ),
        "selected_step": selection["step"],
        "selection_validation_answer_token_loss": selection["loss"],
        "recomputed_validation_answer_token_loss": validation_loss,
        "exact_answers_correct": correct_answers,
        "exact_answers_total": len(rows),
        "complete_pairs_correct": sum(all(values) for values in pair_results.values()),
        "complete_pairs_total": len(pair_results),
        "missing_value_numeric_errors": len(missing_errors),
        "training_elapsed_seconds_this_extension": training_seconds,
        "training_elapsed_source": training_seconds_source,
        "historical_training_elapsed_seconds": HISTORICAL_TRAIN_SECONDS.get(seed),
        "validation_evaluation_elapsed_seconds": elapsed,
        "checkpoint_artifact_hashes": artifact_records,
        "failures": failures,
        "missing_value_numeric_error_cases": missing_errors,
    }


def evaluate_all(
    new_run_value: str | Path,
    seed55_repro_value: str | Path,
    output_value: str | Path,
) -> dict:
    context = validate_protocol()
    new_run_dir = investigation.require_runs_path(new_run_value, must_exist=True)
    seed55_repro = investigation.require_runs_path(seed55_repro_value, must_exist=True)
    run_manifest = json.loads((new_run_dir / "run-manifest.json").read_text())
    if run_manifest.get("status") != "completed":
        raise RuntimeError("Five-seed training run is not complete; refusing comparison.")
    if tuple(map(int, run_manifest.get("completed_seeds", {}).keys())) != NEW_SEEDS:
        raise RuntimeError("Completed run does not contain exactly the preregistered five seeds.")
    seed55_comparison = compare_seed55_reproduction(seed55_repro)

    rows = render_split("validation")
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    started = time.perf_counter()
    per_seed = {}
    for seed in ALL_SEEDS:
        directory = _checkpoint_dir(seed, seed55_repro, new_run_dir)
        per_seed[str(seed)] = _evaluate_seed(seed, directory, rows)
    total_correct = sum(value["exact_answers_correct"] for value in per_seed.values())
    total_pairs = sum(value["complete_pairs_correct"] for value in per_seed.values())
    total_missing_errors = sum(value["missing_value_numeric_errors"] for value in per_seed.values())
    report = {
        "format": "archon-direct-utf8-eleven-seed-validation-results-v1",
        "status": "completed",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "git_revision": git_revision(),
        "preregistration_sha256": sha256_file(PREREG_PATH),
        "seed55_reproduction_comparison": seed55_comparison,
        "split": "validation",
        "evidence_class": "development only; all values from the frozen validation split",
        "validation_split": context["verified_splits"]["validation"],
        "per_seed": per_seed,
        "descriptive_validation_aggregate": {
            "seed_count": len(ALL_SEEDS),
            "exact_answers_correct": total_correct,
            "exact_answers_total": len(ALL_SEEDS) * len(rows),
            "complete_pairs_correct": total_pairs,
            "complete_pairs_total": len(ALL_SEEDS) * (len(rows) // 2),
            "missing_value_numeric_errors": total_missing_errors,
            "not_a_final_test_or_generalization_claim": True,
        },
        "historical_test_metrics_included": False,
        "heldout_test_used": False,
        "elapsed_seconds_all_seeds": round(time.perf_counter() - started, 6),
        "runtime": {
            "python": sys.version,
            "pytorch": str(torch.__version__),
            "platform": platform.platform(),
            "torch_threads": torch.get_num_threads(),
            "deterministic_algorithms": torch.are_deterministic_algorithms_enabled(),
            "device": "cpu",
        },
    }
    output = investigation.require_runs_path(output_value)
    if output.exists():
        raise FileExistsError(f"Refusing to overwrite validation report: {output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    run_manifest["validation_report"] = {
        "path": output.relative_to(ROOT).as_posix(),
        **file_record(output),
    }
    run_manifest["validation_evaluated_seeds"] = list(ALL_SEEDS)
    run_manifest["heldout_test_used"] = False
    (new_run_dir / "run-manifest.json").write_text(json.dumps(run_manifest, indent=2) + "\n")
    print(json.dumps({
        "status": report["status"],
        "report": output.relative_to(ROOT).as_posix(),
        "split": "validation",
        "heldout_test_used": False,
        "aggregate": report["descriptive_validation_aggregate"],
        "per_seed": {
            seed: {
                "validation_loss": values["recomputed_validation_answer_token_loss"],
                "exact": f'{values["exact_answers_correct"]}/{values["exact_answers_total"]}',
                "pairs": f'{values["complete_pairs_correct"]}/{values["complete_pairs_total"]}',
                "missing_numeric_errors": values["missing_value_numeric_errors"],
                "train_seconds_this_extension": values["training_elapsed_seconds_this_extension"],
                "validation_eval_seconds": values["validation_evaluation_elapsed_seconds"],
            }
            for seed, values in per_seed.items()
        },
    }, indent=2))
    return report


def write_results_manifest(
    new_run_value: str | Path,
    seed55_repro_value: str | Path,
    validation_report_value: str | Path,
    output_value: str | Path = DEFAULT_RESULTS_MANIFEST,
) -> dict:
    context = validate_protocol()
    new_run_dir = investigation.require_runs_path(new_run_value, must_exist=True)
    seed55_repro = investigation.require_runs_path(seed55_repro_value, must_exist=True)
    validation_report = investigation.require_runs_path(validation_report_value, must_exist=True)
    report = json.loads(validation_report.read_text())
    if report.get("split") != "validation" or report.get("heldout_test_used") is not False:
        raise ValueError("Results manifest accepts only validation-only reports.")
    files: dict[str, dict] = {}
    for seed in ALL_SEEDS:
        directory = _checkpoint_dir(seed, seed55_repro, new_run_dir)
        for filename in ("start.pt", "selected.pt", "selection.json"):
            path = directory / filename
            files[path.relative_to(ROOT).as_posix()] = file_record(path)
        metadata_path = directory / "investigation-metadata.json"
        if metadata_path.is_file():
            files[metadata_path.relative_to(ROOT).as_posix()] = file_record(metadata_path)
    for seed in (11, 22, 33, 44, 55, 66):
        historical_dir = _historical_checkpoint_path(seed)
        for filename in ("start.pt", "selected.pt", "selection.json"):
            path = historical_dir / filename
            files[path.relative_to(ROOT).as_posix()] = file_record(path)
    for path in (
        seed55_repro / "investigation-manifest.json",
        seed55_repro / "55/investigation-metadata.json",
        seed55_repro / "seed55-reproduction-comparison-preregistered.json",
        new_run_dir / "run-manifest.json",
        validation_report,
    ):
        if path.is_file():
            files[path.relative_to(ROOT).as_posix()] = file_record(path)
    manifest = {
        "format": "archon-direct-utf8-eleven-seed-results-manifest-v1",
        "preregistration_sha256": sha256_file(PREREG_PATH),
        "source_sha256": context["source_sha256"],
        "tool_sha256": {
            name: sha256_file(ROOT / name)
            for name in TOOL_PATHS
        },
        "verified_train_validation_splits": context["verified_splits"],
        "split_scored": "validation",
        "heldout_test_used": False,
        "historical_test_metrics_included": False,
        "artifact_storage": "workspace-only ignored archon/runs; checksums only in Git",
        "run_files": files,
    }
    output = ROOT / Path(output_value)
    if not output.is_absolute():
        output = (ROOT / output).resolve()
    if not investigation.path_within(output, ROOT):
        raise ValueError("Results manifest must be inside the repository.")
    if output.exists():
        raise FileExistsError(f"Refusing to overwrite results manifest: {output}")
    output.write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps({
        "manifest": output.relative_to(ROOT).as_posix(),
        "artifact_count": len(files),
        "heldout_test_used": False,
    }, indent=2))
    return manifest


def verify_results_manifest(manifest_value: str | Path = DEFAULT_RESULTS_MANIFEST) -> dict:
    manifest_path = ROOT / Path(manifest_value)
    if not manifest_path.is_absolute():
        manifest_path = (ROOT / manifest_path).resolve()
    if not investigation.path_within(manifest_path, ROOT):
        raise ValueError("Results manifest must be inside the repository.")
    manifest = json.loads(manifest_path.read_text())
    if manifest.get("format") != "archon-direct-utf8-eleven-seed-results-manifest-v1":
        raise ValueError("Unexpected results manifest format.")
    if manifest.get("heldout_test_used") is not False:
        raise ValueError("Manifest does not certify validation-only use.")
    context = validate_protocol()
    if manifest.get("preregistration_sha256") != sha256_file(PREREG_PATH):
        raise RuntimeError("Preregistration hash mismatch.")
    if manifest.get("source_sha256") != context["source_sha256"]:
        raise RuntimeError("Protocol source hash mismatch.")
    expected_tools = {
        name: sha256_file(ROOT / name)
        for name in TOOL_PATHS
    }
    if manifest.get("tool_sha256") != expected_tools:
        raise RuntimeError("Study tooling hash mismatch.")
    if manifest.get("verified_train_validation_splits") != context["verified_splits"]:
        raise RuntimeError("Train/validation split hash mismatch.")
    errors = []
    for relative, expected in manifest["run_files"].items():
        path = investigation.require_runs_path(relative, must_exist=True)
        if path.stat().st_size != expected["bytes"] or sha256_file(path) != expected["sha256"]:
            errors.append(relative)
    if errors:
        raise RuntimeError("Artifact hash mismatches: " + ", ".join(errors))
    return {
        "status": "verified",
        "artifact_count": len(manifest["run_files"]),
        "heldout_test_used": False,
        "split_scored": manifest["split_scored"],
        "storage": manifest["artifact_storage"],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check", help="verify preregistration, sources, runtime, train and validation only")
    run = commands.add_parser("run-new", help="run exactly the five preregistered new seeds")
    run.add_argument("--run-dir", type=Path, default=DEFAULT_NEW_RUN)
    run.add_argument("--seed55-reproduction-dir", type=Path, default=DEFAULT_SEED55_REPRO)
    evaluate = commands.add_parser("evaluate-all", help="evaluate all eleven selected checkpoints on validation only")
    evaluate.add_argument("--new-run-dir", type=Path, default=DEFAULT_NEW_RUN)
    evaluate.add_argument("--seed55-reproduction-dir", type=Path, default=DEFAULT_SEED55_REPRO)
    evaluate.add_argument("--output", type=Path, default=DEFAULT_VALIDATION_REPORT)
    write_manifest = commands.add_parser("write-manifest", help="pin run artifact hashes without copying artifacts into Git")
    write_manifest.add_argument("--new-run-dir", type=Path, default=DEFAULT_NEW_RUN)
    write_manifest.add_argument("--seed55-reproduction-dir", type=Path, default=DEFAULT_SEED55_REPRO)
    write_manifest.add_argument("--validation-report", type=Path, default=DEFAULT_VALIDATION_REPORT)
    write_manifest.add_argument("--output", type=Path, default=DEFAULT_RESULTS_MANIFEST)
    verify = commands.add_parser("verify-manifest", help="verify the pinned new-study artifacts")
    verify.add_argument("--manifest", type=Path, default=DEFAULT_RESULTS_MANIFEST)
    args = parser.parse_args()
    if args.command == "check":
        context = validate_protocol()
        print(json.dumps({
            "status": "ready",
            "total_seeds": list(ALL_SEEDS),
            "new_seed_order": list(NEW_SEEDS),
            "verified_splits": context["verified_splits"],
            "heldout_test_used": False,
        }, indent=2))
    elif args.command == "run-new":
        run_new_seeds(args.run_dir, args.seed55_reproduction_dir)
    elif args.command == "evaluate-all":
        evaluate_all(args.new_run_dir, args.seed55_reproduction_dir, args.output)
    elif args.command == "write-manifest":
        write_results_manifest(
            args.new_run_dir,
            args.seed55_reproduction_dir,
            args.validation_report,
            args.output,
        )
    elif args.command == "verify-manifest":
        print(json.dumps(verify_results_manifest(args.manifest), indent=2))


if __name__ == "__main__":
    main()
