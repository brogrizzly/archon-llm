"""Bounded paired BPE math-curriculum experiment; research-only, CPU only."""

from __future__ import annotations

import argparse
import copy
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import random
import re
import resource
import signal
import sys
import time
from typing import Any

import torch
from torch.nn import functional as F

from archon.config import ModelConfig
from archon.export_public_bpe_bundles import (
    EXPECTED_PARAMETER_COUNT,
    SOURCE_CHECKPOINT_SHA256,
    SOURCE_TOKENIZER_SHA256,
)
from archon.inference import InferenceFailure, generate_text
from archon.model import ArchonDecoder
from archon.tokenizer import load_text_codec
from archon.train import digest_texts, pack_texts
from archon.verify_public_bpe_bundles import (
    CASES,
    STANDARD_PROMPT_GROUPS,
    _answers_match,
    _expected_answer,
    _is_abstention,
    build_prompt,
)

ROOT = Path(__file__).resolve().parents[1]
PILOT_DIR = ROOT / "archon/checkpoints/pilot-smoke-test"
DEFAULT_CONFIG = ROOT / "archon/configs/bpe-correctness-pilot-2026-12-17.json"
DEFAULT_RUN_DIR = ROOT / "archon/runs/bpe-correctness-pilot-2026-12-17"
STEPS = (80, 300)
MAX_TOTAL_WALL_SECONDS = 30 * 60
MAX_TOTAL_OPTIMIZER_STEPS = 1_800
MAX_NEW_TOKENS = 16
NUMERIC_PATTERN = re.compile(r"(?<![\w])[-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?")
STOP_REQUESTED = False


def _request_stop(_signum: int, _frame: Any) -> None:
    global STOP_REQUESTED
    STOP_REQUESTED = True


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def canonical_sha256(value: Any) -> str:
    payload = json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    return sha256_bytes(payload)


def tensor_state_sha256(state: dict[str, torch.Tensor]) -> str:
    digest = hashlib.sha256()
    for name, tensor in sorted(state.items()):
        value = tensor.detach().cpu().contiguous().view(torch.uint8).reshape(-1)
        digest.update(name.encode("utf-8"))
        digest.update(b"\0")
        digest.update(str(tuple(tensor.shape)).encode("ascii"))
        digest.update(b"\0")
        digest.update(bytes(value.tolist()))
    return digest.hexdigest()


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def historical_cases() -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []
    for index, (horizontal, vertical) in enumerate(CASES, start=1):
        case_id = f"g4lo-{index:02d}"
        cases.append(
            {
                "id": case_id,
                "category": "g4lo-displacement",
                "prompt": build_prompt(horizontal, vertical),
                "expected": _expected_answer(
                    "g4lo-displacement",
                    case_id,
                    math.sqrt(horizontal**2 + vertical**2),
                ),
                "source": "unchanged-historical-diagnostic",
            }
        )
    for family, prompts in STANDARD_PROMPT_GROUPS.items():
        for index, prompt in enumerate(prompts, start=1):
            case_id = f"{family}-{index:02d}"
            cases.append(
                {
                    "id": case_id,
                    "category": family,
                    "prompt": prompt,
                    "expected": _expected_answer(family, case_id, None),
                    "source": "unchanged-historical-diagnostic",
                }
            )
    if len(cases) != 100:
        raise ValueError(f"Historical diagnostic expected 100 cases, got {len(cases)}.")
    if len({case["id"] for case in cases}) != 100:
        raise ValueError("Historical diagnostic contains duplicate IDs.")
    return cases


def load_original_prose_training_only() -> tuple[list[str], str, str]:
    """Rebuild only the frozen original training partition, not its eval metrics."""
    path = ROOT / "archon/data/pilot_corpus.txt"
    raw = path.read_bytes()
    records = [
        line.strip()
        for line in raw.decode("utf-8").splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]
    if len(records) < 10 or len(set(records)) != len(records):
        raise ValueError("Original prose corpus failed its source checks.")
    ordered = sorted(
        enumerate(records),
        key=lambda item: hashlib.sha256(
            f"7331:{item[0]}:{item[1]}".encode("utf-8")
        ).hexdigest(),
    )
    train_count = max(1, int(len(ordered) * 0.8))
    train_texts = [text for _, text in ordered[:train_count]]
    train_digest = digest_texts(train_texts)
    manifest = json.loads((PILOT_DIR / "manifest.json").read_text(encoding="utf-8"))
    expected = manifest["split_sha256"]["train"]
    if train_digest != expected or len(train_texts) != 50:
        raise ValueError("Original prose training partition differs from its frozen manifest.")
    return train_texts, sha256_bytes(raw), train_digest


def validate_inputs(config: dict[str, Any]) -> dict[str, Any]:
    expected_keys = {
        "schema",
        "experiment_id",
        "revision",
        "status",
        "prior_registration",
        "resume",
        "seeds",
        "arms",
        "steps",
        "training",
        "model",
        "scoring",
        "resource_budget",
        "artifacts",
        "source_files",
        "evidence_result_path",
        "workspace_base_commit",
        "remote_main_at_registration",
        "authorization",
        "heldout_test_used",
    }
    if set(config) != expected_keys:
        raise ValueError(f"Config keys differ from frozen schema: {sorted(set(config) ^ expected_keys)}")
    if config["heldout_test_used"] is not False:
        raise ValueError("The pilot must explicitly keep heldout_test_used false.")
    if config["status"] != "registered" or config["revision"] != 2:
        raise ValueError("Only the frozen amended registration may run.")
    if config["schema"] != "archon.bpe-correctness-pilot-config.v1":
        raise ValueError("Pilot config schema differs from the preregistered contract.")
    if config["prior_registration"].get("config_sha256") != (
        "b4bdab80af9fb1d595de291f2393c81a2975fac3bf7c6d485e9bdac9c0a1a0e7"
    ):
        raise ValueError("Amendment does not link to the initial registration.")
    if (
        config["authorization"].get("explicit_user_request") is not True
        or config["authorization"].get("scope") != "bounded three-seed pilot only"
    ):
        raise ValueError("Authorization does not match the bounded pilot scope.")
    if config["evidence_result_path"] != (
        "docs/research/artifacts/2026-12-17-bpe-correctness-pilot-results-revision2.json"
    ):
        raise ValueError("Evidence output path differs from registration.")
    if config["seeds"] != [55, 44, 66] or config["steps"] != list(STEPS):
        raise ValueError("Seeds or step checkpoints differ from preregistration.")
    budget = config["resource_budget"]
    if budget.get("cpu_only") is not True:
        raise ValueError("CPU-only budget is required.")
    if budget.get("prior_optimizer_steps") != 300 or budget.get("remaining_optimizer_steps") != 1_500:
        raise ValueError("The amendment must account for the first 300 and only 1,500 remaining steps.")
    if budget["prior_optimizer_steps"] + budget["remaining_optimizer_steps"] != MAX_TOTAL_OPTIMIZER_STEPS:
        raise ValueError("Cumulative optimizer-step budget exceeds registration.")
    if budget.get("total_optimizer_steps_cap") != MAX_TOTAL_OPTIMIZER_STEPS:
        raise ValueError("Cumulative optimizer-step cap differs from the approved maximum.")
    if budget.get("prior_wall_seconds") != config["resume"].get("prior_wall_seconds"):
        raise ValueError("Prior wall time is not bound to the saved attempt.")
    if (
        budget["prior_wall_seconds"] + budget["remaining_wall_seconds"]
        > MAX_TOTAL_WALL_SECONDS
        or budget["total_wall_seconds_cap"] != MAX_TOTAL_WALL_SECONDS
        or budget["remaining_wall_seconds"] != 1_786
    ):
        raise ValueError("Remaining wall-time cap exceeds the cumulative 30-minute limit.")
    if config["arms"] != ["math_curriculum", "original_prose_control"]:
        raise ValueError("Training arms differ from preregistration.")
    if config["model"] != {
        "parameter_count": 94_528,
        "layers": 2,
        "hidden_size": 64,
        "intermediate_size": 128,
        "attention_heads": 4,
        "key_value_heads": 2,
        "head_dimension": 16,
        "context_length": 64,
        "vocabulary_size": 320,
        "initialization": "fresh random initialization; paired exact across arms per seed",
    }:
        raise ValueError("Model architecture or initialization differs from registration.")
    if config["scoring"] != {
        "historical_max_new_tokens": 16,
        "curriculum_max_new_tokens": 16,
        "decoding": "greedy argmax; temperature and sampling disabled",
        "answer_contract": "unchanged existing complete-completion scorer; NFKC, trim, casefold, boundary punctuation trim, whitespace collapse, exact Decimal numeric equality",
        "primary_benchmark": "unchanged historical 100-case diagnostic, confirmed non-held-out",
        "primary_goal": "unweighted three-seed mean >=25 exact answers per seed at step 300",
        "secondary_benchmark": "new 100-case development curriculum, 20 per category",
    }:
        raise ValueError("Scoring or success criterion differs from registration.")
    expected_training = {
        "optimizer": "AdamW",
        "learning_rate": 0.001,
        "weight_decay": 0.01,
        "gradient_clip_norm": 1.0,
        "batch_size": 8,
        "context_length": 64,
        "device": "cpu",
        "threads": 1,
    }
    if config["training"] != expected_training:
        raise ValueError("Training settings differ from preregistration.")
    memory_limit_path = Path("/sys/fs/cgroup/memory.max")
    observed_memory_limit = (
        int(memory_limit_path.read_text().strip())
        if memory_limit_path.is_file()
        and memory_limit_path.read_text().strip().isdigit()
        else None
    )
    if (
        observed_memory_limit
        != budget["cgroup_memory_max_bytes"]
    ):
        raise ValueError("Container memory cap differs from preregistration.")

    for source in config["source_files"]:
        source_path = ROOT / source["path"]
        if not source_path.is_file() or sha256_file(source_path) != source["sha256"]:
            raise ValueError(f"Source code differs from preregistration: {source['path']}.")

    data_artifacts = config["artifacts"]
    for key in ("curriculum_train", "curriculum_dev"):
        entry = data_artifacts[key]
        path = ROOT / entry["path"]
        if not path.is_file():
            raise FileNotFoundError(path)
        if sha256_file(path) != entry["sha256"]:
            raise ValueError(f"{key} hash differs from preregistration.")

    baseline_manifest_path = PILOT_DIR / "manifest.json"
    baseline_manifest = json.loads(baseline_manifest_path.read_text(encoding="utf-8"))
    tokenizer_path = PILOT_DIR / "tokenizer.json"
    inference_path = PILOT_DIR / "inference.pt"
    for path_key, file_path in (
        ("pinned_tokenizer_sha256", tokenizer_path),
        ("pinned_checkpoint_sha256", inference_path),
        ("baseline_manifest_sha256", baseline_manifest_path),
    ):
        if sha256_file(file_path) != config["artifacts"][path_key]:
            raise ValueError(f"Pinned input changed: {path_key}.")
    if (
        config["artifacts"]["pinned_checkpoint_sha256"] != SOURCE_CHECKPOINT_SHA256
        or config["artifacts"]["pinned_tokenizer_sha256"] != SOURCE_TOKENIZER_SHA256
        or EXPECTED_PARAMETER_COUNT != 94_528
    ):
        raise ValueError("Pinned public BPE source constants differ.")

    historical_artifact_path = ROOT / config["artifacts"]["historical_audit_artifact"]["path"]
    if sha256_file(historical_artifact_path) != config["artifacts"]["historical_audit_artifact"]["sha256"]:
        raise ValueError("Historical 100-case audit artifact hash differs.")
    historical_audit = json.loads(historical_artifact_path.read_text(encoding="utf-8"))
    if (
        historical_audit.get("heldout_test_used") is not False
        or historical_audit.get("case_count") != 100
        or historical_audit.get("evaluation_classification")
        != "diagnostic_validation_not_untouched_final_test"
        or historical_audit["independent_expected_answer_scoring"]["scores"]["float32"]
        != {"correct": 0, "incorrect": 100, "sample_count": 100}
    ):
        raise ValueError("Historical benchmark eligibility or 0/100 baseline changed.")

    prior_result_path = ROOT / config["resume"]["prior_attempt"]["path"]
    prior_checkpoint_path = ROOT / config["resume"]["checkpoint"]["path"]
    prior_step80_path = ROOT / config["resume"]["step80_checkpoint"]["path"]
    prior_registration_path = ROOT / config["prior_registration"]["registration_record"]["path"]
    if sha256_file(prior_registration_path) != config["prior_registration"]["registration_record"]["sha256"]:
        raise ValueError("Prior registration record hash differs.")
    if sha256_file(prior_result_path) != config["resume"]["prior_attempt"]["sha256"]:
        raise ValueError("Preserved first-attempt result hash differs.")
    if sha256_file(prior_checkpoint_path) != config["resume"]["checkpoint"]["sha256"]:
        raise ValueError("Preserved step-300 checkpoint hash differs.")
    if sha256_file(prior_step80_path) != config["resume"]["step80_checkpoint"]["sha256"]:
        raise ValueError("Preserved step-80 checkpoint hash differs.")
    prior_result = json.loads(prior_result_path.read_text(encoding="utf-8"))
    prior_arm = prior_result["arms"]["55:math_curriculum"]
    prior_checkpoint_record = prior_arm.get("checkpoints", {}).get("300", {})
    prior_step80_record = prior_arm.get("checkpoints", {}).get("80", {})
    checkpoint = torch.load(prior_checkpoint_path, map_location="cpu", weights_only=False)
    resume = config["resume"]
    if (
        prior_result.get("status") != "failed"
        or prior_result.get("heldout_test_used") is not False
        or prior_result.get("registration_sha256")
        != config["prior_registration"]["config_sha256"]
        or prior_result.get("elapsed_wall_seconds") != resume["prior_wall_seconds"]
        or prior_result.get("failure", {}).get("type") != "InferenceFailure"
        or prior_arm.get("optimizer_steps_completed") != 300
        or "80" not in prior_arm.get("evaluations", {})
        or prior_step80_record.get("sha256") != resume["step80_checkpoint"]["sha256"]
        or prior_checkpoint_record.get("sha256")
        != config["resume"]["checkpoint"]["sha256"]
        or checkpoint.get("global_step") != 300
        or checkpoint.get("seed") != 55
        or checkpoint.get("arm") != "math_curriculum"
        or checkpoint.get("training_digest") != prior_arm.get("training_digest")
        or checkpoint.get("tokenizer_sha256") != SOURCE_TOKENIZER_SHA256
        or checkpoint.get("model_config") != baseline_manifest.get("model_config")
    ):
        raise ValueError("First-attempt result or saved checkpoint fails resume checks.")

    historical = historical_cases()
    historical_prompts = {case["prompt"] for case in historical}
    historical_answers = {case["expected"] for case in historical}
    historical_hash = canonical_sha256(historical)
    if historical_hash != config["artifacts"]["historical_cases_sha256"]:
        raise ValueError("Historical 100-case diagnostic changed from preregistration.")

    dev = read_jsonl(ROOT / data_artifacts["curriculum_dev"]["path"])
    train = read_jsonl(ROOT / data_artifacts["curriculum_train"]["path"])
    if len(dev) != 100 or len(train) != 500:
        raise ValueError("Unexpected math curriculum partition counts.")
    expected_categories = {
        "addition",
        "subtraction",
        "multiplication",
        "geometry",
        "unknown",
    }
    if {row["category"] for row in dev} != expected_categories:
        raise ValueError("Development categories differ from preregistration.")
    if any(row["id"].startswith("train-") for row in dev):
        raise ValueError("Training record appears in development partition.")
    if {row["prompt"] for row in train} & {row["prompt"] for row in dev}:
        raise ValueError("Exact prompt leakage between training and development.")
    if {row["prompt"] for row in train} & historical_prompts:
        raise ValueError("Historical diagnostic prompt appears in training data.")
    if historical_answers & {row["target"] for row in train}:
        raise ValueError("Historical diagnostic answer appears as a training target.")

    prose, prose_hash, prose_train_hash = load_original_prose_training_only()
    if prose_hash != config["artifacts"]["original_prose_corpus_sha256"]:
        raise ValueError("Original prose corpus changed from preregistration.")
    if prose_train_hash != config["artifacts"]["original_prose_train_split_sha256"]:
        raise ValueError("Original prose training split changed from preregistration.")

    return {
        "baseline_manifest": baseline_manifest,
        "tokenizer_path": tokenizer_path,
        "historical_cases": historical,
        "curriculum_train": train,
        "curriculum_dev": dev,
        "prose_train": prose,
        "historical_cases_sha256": historical_hash,
        "prose_train_sha256": prose_train_hash,
        "prior_result": prior_result,
        "resume_checkpoint": checkpoint,
    }


def _batch_from_fractions(
    tokens: torch.Tensor,
    fractions: list[float],
    context_length: int,
    device: torch.device,
) -> tuple[torch.Tensor, torch.Tensor]:
    maximum_start = len(tokens) - context_length - 1
    if maximum_start < 0:
        raise ValueError("Training stream is shorter than context_length + 1.")
    starts = [min(maximum_start, int(value * (maximum_start + 1))) for value in fractions]
    inputs = torch.stack([tokens[start : start + context_length] for start in starts])
    targets = torch.stack(
        [tokens[start + 1 : start + context_length + 1] for start in starts]
    )
    return inputs.to(device), targets.to(device)


def _evaluate(
    model: ArchonDecoder,
    tokenizer: Any,
    cases: list[dict[str, Any]],
    *,
    dataset: str,
    step: int,
    deadline: float,
) -> dict[str, Any]:
    outputs: list[dict[str, Any]] = []
    for case in cases:
        if STOP_REQUESTED or time.monotonic() >= deadline:
            raise TimeoutError("Wall-clock budget reached during evaluation.")
        prompt = case["prompt"]
        if dataset == "curriculum-dev":
            prompt = f"Q: {prompt}\nA:"
        generation_error: dict[str, str] | None = None
        try:
            with torch.inference_mode():
                raw_output, finish_reason = generate_text(
                    model,
                    tokenizer,
                    prompt,
                    MAX_NEW_TOKENS,
                )
        except InferenceFailure as error:
            raw_output = None
            finish_reason = "inference_failure"
            generation_error = {"code": error.code, "message": str(error)}
        expected = case["expected"] if dataset == "historical-diagnostic" else case["target"]
        correct = _answers_match(raw_output, expected) if isinstance(raw_output, str) else False
        abstention = _is_abstention(raw_output) if isinstance(raw_output, str) else False
        numeric_unknown = (
            case["category"] == "unknown"
            and isinstance(raw_output, str)
            and NUMERIC_PATTERN.search(raw_output) is not None
        )
        if case["category"] == "unknown":
            reference_disposition = "ABSTAIN" if abstention and not numeric_unknown else "REJECT"
        else:
            reference_disposition = "PASS" if correct else "REJECT"
        outputs.append(
            {
                "id": case["id"],
                "category": case["category"],
                "prompt": prompt,
                "expected": expected,
                "raw_output": raw_output,
                "generation_error": generation_error,
                "output_valid": generation_error is None,
                "finish_reason": finish_reason,
                "raw_exact_correct": correct,
                "model_abstained": abstention,
                "numeric_unknown_output": numeric_unknown,
                "posthoc_reference_disposition": reference_disposition,
                "production_mathcore_invoked": False,
            }
        )
    category_metrics: dict[str, dict[str, int]] = {}
    for row in outputs:
        metric = category_metrics.setdefault(
            row["category"],
            {
                "cases": 0,
                "raw_exact_correct": 0,
                "generation_failures": 0,
                "abstentions": 0,
                "numeric_unknown_outputs": 0,
                "reference_pass": 0,
                "reference_reject": 0,
                "reference_abstain": 0,
            },
        )
        metric["cases"] += 1
        metric["raw_exact_correct"] += int(row["raw_exact_correct"])
        metric["generation_failures"] += int(row["generation_error"] is not None)
        metric["abstentions"] += int(row["model_abstained"])
        metric["numeric_unknown_outputs"] += int(row["numeric_unknown_output"])
        metric[f"reference_{row['posthoc_reference_disposition'].lower()}"] += 1
    return {
        "dataset": dataset,
        "step": step,
        "case_count": len(outputs),
        "raw_exact_correct": sum(row["raw_exact_correct"] for row in outputs),
        "generation_failures": sum(row["generation_error"] is not None for row in outputs),
        "raw_exact_rate": sum(row["raw_exact_correct"] for row in outputs) / len(outputs),
        "abstentions": sum(row["model_abstained"] for row in outputs),
        "numeric_unknown_outputs": sum(row["numeric_unknown_output"] for row in outputs),
        "posthoc_reference_dispositions": {
            key: sum(row["posthoc_reference_disposition"] == key for row in outputs)
            for key in ("PASS", "REJECT", "ABSTAIN")
        },
        "category_metrics": category_metrics,
        "mathcore_runtime_gate": "not invoked; raw generation had no validator input",
        "outputs": outputs,
    }


def _save_checkpoint(
    path: Path,
    model: ArchonDecoder,
    optimizer: torch.optim.Optimizer,
    *,
    seed: int,
    arm: str,
    step: int,
    training_digest: str,
    model_config: ModelConfig,
    tokenizer_hash: str,
) -> str:
    payload = {
        "format": "archon-bpe-correctness-pilot-v1",
        "seed": seed,
        "arm": arm,
        "global_step": step,
        "training_digest": training_digest,
        "model_config": model_config.__dict__,
        "tokenizer_sha256": tokenizer_hash,
        "model_state": model.state_dict(),
        "optimizer_state": optimizer.state_dict(),
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    torch.save(payload, temporary)
    os.replace(temporary, path)
    return sha256_file(path)


def _write_json(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(
        json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    os.replace(temporary, path)


def _aggregate_results(result: dict[str, Any], seeds: list[int]) -> dict[str, Any]:
    aggregates: dict[str, Any] = {}
    for step in STEPS:
        for dataset in ("historical_diagnostic", "curriculum_dev"):
            dataset_summary: dict[str, Any] = {"arms": {}, "paired_control_delta": {}}
            for arm in ("math_curriculum", "original_prose_control"):
                per_seed: dict[str, Any] = {}
                categories: dict[str, dict[str, int]] = {}
                totals = {
                    "cases": 0,
                    "raw_exact_correct": 0,
                    "generation_failures": 0,
                    "abstentions": 0,
                    "numeric_unknown_outputs": 0,
                }
                for seed in seeds:
                    evaluation = (
                        result.get("arms", {})
                        .get(f"{seed}:{arm}", {})
                        .get("evaluations", {})
                        .get(str(step), {})
                        .get(dataset)
                    )
                    if not evaluation:
                        per_seed[str(seed)] = None
                        continue
                    per_seed[str(seed)] = {
                        "correct": evaluation["raw_exact_correct"],
                        "cases": evaluation["case_count"],
                        "rate": evaluation["raw_exact_rate"],
                        "generation_failures": evaluation.get("generation_failures", 0),
                        "numeric_unknown_outputs": evaluation["numeric_unknown_outputs"],
                    }
                    for key in totals:
                        totals[key] += int(evaluation.get(key, 0))
                    for category, metrics in evaluation["category_metrics"].items():
                        target = categories.setdefault(
                            category,
                            {
                                "cases": 0,
                                "raw_exact_correct": 0,
                                "generation_failures": 0,
                                "abstentions": 0,
                                "numeric_unknown_outputs": 0,
                            },
                        )
                        for key in target:
                            target[key] += int(metrics.get(key, 0))
                totals["raw_exact_rate"] = (
                    totals["raw_exact_correct"] / totals["cases"]
                    if totals["cases"]
                    else None
                )
                dataset_summary["arms"][arm] = {
                    "per_seed": per_seed,
                    "pooled": totals,
                    "category_metrics": categories,
                }
            paired: dict[str, int | None] = {}
            deltas: list[int] = []
            for seed in seeds:
                math_row = dataset_summary["arms"]["math_curriculum"]["per_seed"].get(str(seed))
                prose_row = dataset_summary["arms"]["original_prose_control"]["per_seed"].get(str(seed))
                delta = (
                    math_row["correct"] - prose_row["correct"]
                    if math_row is not None and prose_row is not None
                    else None
                )
                paired[str(seed)] = delta
                if delta is not None:
                    deltas.append(delta)
            dataset_summary["paired_control_delta"] = {
                "math_minus_prose_correct_count_per_seed": paired,
                "mean_correct_count_delta": (
                    sum(deltas) / len(deltas) if len(deltas) == len(seeds) else None
                ),
                "complete_seed_pairs": len(deltas),
            }
            aggregates[f"step_{step}:{dataset}"] = dataset_summary

    primary = aggregates.get(f"step_300:historical_diagnostic", {})
    primary_math = primary.get("arms", {}).get("math_curriculum", {})
    per_seed = primary_math.get("per_seed", {})
    available = [row for row in per_seed.values() if row is not None]
    mean_correct = (
        sum(row["correct"] for row in available) / len(available)
        if available
        else None
    )
    aggregates["primary_success_criterion"] = {
        "dataset": "unchanged historical diagnostic; confirmed non-held-out",
        "step": 300,
        "metric": "unweighted mean exact answers per seed out of 100",
        "threshold": 25,
        "per_seed": per_seed,
        "mean_correct_per_seed": mean_correct,
        "target_met": (
            mean_correct >= 25 and len(available) == len(seeds)
            if mean_correct is not None
            else None
        ),
    }
    return aggregates


def run(config_path: Path, run_dir: Path) -> dict[str, Any]:
    wall_start = time.monotonic()
    config_bytes = config_path.read_bytes()
    config = json.loads(config_bytes)
    registration_hash = sha256_bytes(config_bytes)
    prepared = validate_inputs(config)
    prior_wall_seconds = float(config["resume"]["prior_wall_seconds"])
    prior_optimizer_steps = int(config["resource_budget"]["prior_optimizer_steps"])
    remaining_wall_seconds = int(config["resource_budget"]["remaining_wall_seconds"])
    remaining_optimizer_steps = int(config["resource_budget"]["remaining_optimizer_steps"])
    deadline = wall_start + remaining_wall_seconds
    baseline = prepared["baseline_manifest"]
    tokenizer = load_text_codec(prepared["tokenizer_path"])
    model_config = ModelConfig(**baseline["model_config"])
    if model_config.parameter_count() != EXPECTED_PARAMETER_COUNT:
        raise ValueError("Pinned architecture is not the 94,528-parameter pilot.")
    if tokenizer.vocab_size != 320 or tokenizer.format != "archon-byte-bpe-v1":
        raise ValueError("Pinned BPE codec differs from the frozen pilot.")
    for case in prepared["curriculum_dev"]:
        prompt = f"Q: {case['prompt']}\nA:"
        input_tokens = len(tokenizer.encode(prompt)[:-1])
        if input_tokens + MAX_NEW_TOKENS > model_config.context_length:
            raise ValueError(
                f"Development prompt leaves fewer than {MAX_NEW_TOKENS} generation tokens: {case['id']}."
            )
    for case in prepared["historical_cases"]:
        input_tokens = len(tokenizer.encode(case["prompt"])[:-1])
        if input_tokens > model_config.context_length:
            raise ValueError(f"Historical prompt exceeds context: {case['id']}.")

    math_texts = [
        f"Q: {row['prompt']}\nA: {row['target']}"
        for row in prepared["curriculum_train"]
    ]
    prose_texts = prepared["prose_train"]
    math_tokens = pack_texts(math_texts, tokenizer)
    prose_tokens = pack_texts(prose_texts, tokenizer)
    batch_size = int(config["training"]["batch_size"])
    context_length = model_config.context_length
    if batch_size != 8 or context_length != 64:
        raise ValueError("Batch size or context length differs from registration.")
    target_tokens_per_step = batch_size * context_length
    if len(math_tokens) <= context_length + 1 or len(prose_tokens) <= context_length + 1:
        raise ValueError("An arm has too few encoded training tokens.")

    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    device = torch.device("cpu")
    run_dir.mkdir(parents=True, exist_ok=False)
    prior_arms = copy.deepcopy(prepared["prior_result"]["arms"])
    for arm_row in prior_arms.values():
        for evaluation in arm_row.get("evaluations", {}).values():
            for dataset_name in ("historical_diagnostic", "curriculum_dev"):
                dataset_result = evaluation.get(dataset_name)
                if dataset_result is None:
                    continue
                dataset_result.setdefault("generation_failures", 0)
                for output in dataset_result.get("outputs", []):
                    output.setdefault("generation_error", None)
                    output.setdefault("output_valid", True)
    result: dict[str, Any] = {
        "schema": "archon.bpe-correctness-pilot-results.v2",
        "experiment_id": config["experiment_id"],
        "registration_sha256": registration_hash,
        "status": "running",
        "started_at_utc": datetime.now(timezone.utc).isoformat(),
        "heldout_test_used": False,
        "prior_attempt": {
            "registration_sha256": config["prior_registration"]["config_sha256"],
            "result_path": config["resume"]["prior_attempt"]["path"],
            "result_sha256": config["resume"]["prior_attempt"]["sha256"],
            "checkpoint_path": config["resume"]["checkpoint"]["path"],
            "checkpoint_sha256": config["resume"]["checkpoint"]["sha256"],
            "optimizer_steps": prior_optimizer_steps,
            "elapsed_wall_seconds": prior_wall_seconds,
            "failure": prepared["prior_result"].get("failure"),
        },
        "optimizer_steps_completed_prior": prior_optimizer_steps,
        "optimizer_steps_completed_this_run": 0,
        "optimizer_steps_completed_total": prior_optimizer_steps,
        "wall_seconds_prior": prior_wall_seconds,
        "wall_seconds_this_run": None,
        "wall_seconds_total": None,
        "device": "cpu",
        "torch_version": torch.__version__,
        "python_version": platform.python_version(),
        "cpu_machine": platform.machine(),
        "logical_cpu_count": os.cpu_count(),
        "torch_threads": torch.get_num_threads(),
        "cgroup_memory_max_bytes": (
            int(Path("/sys/fs/cgroup/memory.max").read_text().strip())
            if Path("/sys/fs/cgroup/memory.max").is_file()
            and Path("/sys/fs/cgroup/memory.max").read_text().strip().isdigit()
            else None
        ),
        "resource_max_rss_platform_units": None,
        "target_tokens_per_step": target_tokens_per_step,
        "arms": prior_arms,
        "limitations": [
            "The historical 100 prompts are diagnostic development cases, not untouched final-test data.",
            "The new curriculum set is a synthetic development fixture and does not establish generalization.",
            "Post-hoc reference dispositions are independent scoring only, not a production MathCore/ProofGate.",
            "The existing MathCore is used for triangle-area labels; exact integer formulas and unknown labels are research fixture references.",
            "INT8, energy, battery, thermal, iPhone, WebGPU and held-out evaluations are not part of this run.",
        ],
    }
    _write_json(run_dir / "results.partial.json", result)

    curriculum_dev = prepared["curriculum_dev"]
    historical = prepared["historical_cases"]
    seed_rows: list[dict[str, Any]] = []
    try:
        for seed in config["seeds"]:
            if STOP_REQUESTED or time.monotonic() >= deadline:
                raise TimeoutError("Wall-clock budget reached before seed start.")
            random.seed(seed)
            torch.manual_seed(seed)
            initial_model = ArchonDecoder(model_config).to(device)
            initial_state = {
                key: value.detach().clone()
                for key, value in initial_model.state_dict().items()
            }
            initial_state_hash = tensor_state_sha256(initial_state)
            del initial_model
            schedule_rng = random.Random(seed + 1_000_003)
            batch_schedule = [
                [schedule_rng.random() for _ in range(batch_size)]
                for _ in range(max(config["steps"]))
            ]
            for arm_name, tokens in (
                ("math_curriculum", math_tokens),
                ("original_prose_control", prose_tokens),
            ):
                if STOP_REQUESTED or time.monotonic() >= deadline:
                    raise TimeoutError("Wall-clock budget reached before arm start.")
                arm_key = f"{seed}:{arm_name}"
                model = ArchonDecoder(model_config).to(device)
                if arm_key == config["resume"]["arm_key"]:
                    prior_arm = result["arms"].get(arm_key)
                    if (
                        prior_arm is None
                        or prior_arm.get("initial_state_sha256") != initial_state_hash
                    ):
                        raise ValueError("Resumed arm initial state does not match its pair.")
                    model.load_state_dict(
                        prepared["resume_checkpoint"]["model_state"],
                        strict=True,
                    )
                    arm_result = copy.deepcopy(prior_arm)
                    model.eval()
                    eval_started = time.monotonic()
                    arm_result["evaluations"]["300"] = {
                        "historical_diagnostic": _evaluate(
                            model,
                            tokenizer,
                            historical,
                            dataset="historical-diagnostic",
                            step=300,
                            deadline=deadline,
                        ),
                        "curriculum_dev": _evaluate(
                            model,
                            tokenizer,
                            curriculum_dev,
                            dataset="curriculum-dev",
                            step=300,
                            deadline=deadline,
                        ),
                    }
                    arm_result["evaluations"]["300"]["elapsed_seconds"] = (
                        time.monotonic() - eval_started
                    )
                    result["arms"][arm_key] = arm_result
                    _write_json(run_dir / "results.partial.json", result)
                    del model
                    continue
                model.load_state_dict(copy.deepcopy(initial_state), strict=True)
                model.train()
                optimizer = torch.optim.AdamW(
                    model.parameters(),
                    lr=float(config["training"]["learning_rate"]),
                    weight_decay=float(config["training"]["weight_decay"]),
                )
                arm_digest = canonical_sha256(
                    {
                        "registration_sha256": registration_hash,
                        "seed": seed,
                        "arm": arm_name,
                        "corpus_sha256": (
                            config["artifacts"]["curriculum_train"]["sha256"]
                            if arm_name == "math_curriculum"
                            else config["artifacts"]["original_prose_corpus_sha256"]
                        ),
                        "tokenizer_sha256": config["artifacts"]["pinned_tokenizer_sha256"],
                        "model_config": model_config.__dict__,
                        "training": config["training"],
                        "steps": config["steps"],
                    }
                )
                arm_result = {
                    "seed": seed,
                    "arm": arm_name,
                    "initialization_seed": seed,
                    "initial_state_sha256": tensor_state_sha256(initial_state),
                    "training_digest": arm_digest,
                    "training_data_sha256": (
                        config["artifacts"]["curriculum_train"]["sha256"]
                        if arm_name == "math_curriculum"
                        else config["artifacts"]["original_prose_train_split_sha256"]
                    ),
                    "training_token_stream_length": len(tokens),
                    "target_tokens_seen_at_steps": {
                        str(step): step * target_tokens_per_step for step in STEPS
                    },
                    "optimizer_steps_completed": 0,
                    "checkpoints": {},
                    "evaluations": {},
                    "training_loss_last_20_steps": {},
                }
                run_dir.mkdir(parents=True, exist_ok=True)
                loss_window: list[float] = []
                for step in range(1, max(config["steps"]) + 1):
                    if STOP_REQUESTED or time.monotonic() >= deadline:
                        raise TimeoutError("Wall-clock budget reached during training.")
                    if (
                        result["optimizer_steps_completed_this_run"]
                        >= remaining_optimizer_steps
                    ):
                        raise TimeoutError("Remaining optimizer-step budget reached.")
                    inputs, targets = _batch_from_fractions(
                        tokens,
                        batch_schedule[step - 1],
                        context_length,
                        device,
                    )
                    logits = model(inputs)
                    loss = F.cross_entropy(
                        logits.reshape(-1, tokenizer.vocab_size),
                        targets.reshape(-1),
                    )
                    optimizer.zero_grad(set_to_none=True)
                    loss.backward()
                    torch.nn.utils.clip_grad_norm_(
                        model.parameters(),
                        max_norm=float(config["training"]["gradient_clip_norm"]),
                    )
                    optimizer.step()
                    result["optimizer_steps_completed_this_run"] += 1
                    result["optimizer_steps_completed_total"] = (
                        prior_optimizer_steps
                        + result["optimizer_steps_completed_this_run"]
                    )
                    loss_window.append(float(loss.item()))
                    arm_result["optimizer_steps_completed"] = step
                    result["arms"][f"{seed}:{arm_name}"] = arm_result
                    if step in STEPS:
                        arm_result["training_loss_last_20_steps"][str(step)] = (
                            sum(loss_window[-20:]) / len(loss_window[-20:])
                        )
                        checkpoint_path = (
                            run_dir
                            / f"seed-{seed}"
                            / arm_name
                            / f"step-{step}.pt"
                        )
                        checkpoint_hash = _save_checkpoint(
                            checkpoint_path,
                            model,
                            optimizer,
                            seed=seed,
                            arm=arm_name,
                            step=step,
                            training_digest=arm_digest,
                            model_config=model_config,
                            tokenizer_hash=config["artifacts"]["pinned_tokenizer_sha256"],
                        )
                        arm_result["checkpoints"][str(step)] = {
                            "path": checkpoint_path.relative_to(ROOT).as_posix(),
                            "sha256": checkpoint_hash,
                            "bytes": checkpoint_path.stat().st_size,
                        }
                        model.eval()
                        eval_started = time.monotonic()
                        arm_result["evaluations"][str(step)] = {
                            "historical_diagnostic": _evaluate(
                                model,
                                tokenizer,
                                historical,
                                dataset="historical-diagnostic",
                                step=step,
                                deadline=deadline,
                            ),
                            "curriculum_dev": _evaluate(
                                model,
                                tokenizer,
                                curriculum_dev,
                                dataset="curriculum-dev",
                                step=step,
                                deadline=deadline,
                            ),
                        }
                        arm_result["evaluations"][str(step)]["elapsed_seconds"] = (
                            time.monotonic() - eval_started
                        )
                        model.train()
                        result["arms"][f"{seed}:{arm_name}"] = arm_result
                        _write_json(run_dir / "results.partial.json", result)
                seed_rows.append(arm_result)
                del optimizer, model
        result["status"] = "completed"
    except TimeoutError as error:
        result["status"] = "stopped_budget"
        result["stop_reason"] = str(error)
    except Exception as error:
        result["status"] = "failed"
        result["failure"] = {
            "type": type(error).__name__,
            "message": str(error),
        }
        raise
    finally:
        elapsed_wall_seconds = time.monotonic() - wall_start
        result["elapsed_wall_seconds"] = elapsed_wall_seconds
        result["wall_seconds_this_run"] = elapsed_wall_seconds
        result["wall_seconds_total"] = prior_wall_seconds + elapsed_wall_seconds
        usage = resource.getrusage(resource.RUSAGE_SELF)
        result["resource_max_rss_platform_units"] = usage.ru_maxrss
        result["completed_at_utc"] = datetime.now(timezone.utc).isoformat()
        result["arms"] = {
            **result["arms"],
            **{
                f"{row['seed']}:{row['arm']}": row
                for row in seed_rows
                if f"{row['seed']}:{row['arm']}" not in result["arms"]
            },
        }
        if (
            result["wall_seconds_total"] > MAX_TOTAL_WALL_SECONDS
            or result["optimizer_steps_completed_total"] > MAX_TOTAL_OPTIMIZER_STEPS
        ):
            result["status"] = "invalid_over_budget"
        result["aggregates"] = _aggregate_results(result, config["seeds"])
        _write_json(run_dir / "results.json", result)
        _write_json(ROOT / config["evidence_result_path"], result)
        (run_dir / "results.partial.json").unlink(missing_ok=True)
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--run-dir", type=Path, default=DEFAULT_RUN_DIR)
    arguments = parser.parse_args()
    signal.signal(signal.SIGTERM, _request_stop)
    signal.signal(signal.SIGINT, _request_stop)
    config_path = arguments.config if arguments.config.is_absolute() else ROOT / arguments.config
    run_dir = arguments.run_dir if arguments.run_dir.is_absolute() else ROOT / arguments.run_dir
    result = run(config_path, run_dir)
    print(
        json.dumps(
            {
                "status": result["status"],
                "elapsed_wall_seconds": result.get("elapsed_wall_seconds"),
                "completed_arms": len(result["arms"]),
                "results_path": (run_dir / "results.json").as_posix(),
            },
            sort_keys=True,
        )
    )
    return 0 if result["status"] == "completed" else 2


if __name__ == "__main__":
    raise SystemExit(main())
