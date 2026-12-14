"""Profile the checked-in public BPE pilot without printing its prompt or output."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import statistics
import sys

import torch

from .inference import generate_text, load_inference_model


ROOT = Path(__file__).resolve().parents[1]
RUN_DIRECTORY = ROOT / "archon/runs/pilot"
PUBLIC_MANIFEST = ROOT / "artifacts/archon-site/public/models/archon-bpe-manifest.json"
EVALUATION = ROOT / "docs/public-bpe-quantization-eval.json"
WARM_RUNS = 5


def median_stages(profiles: list[dict[str, float | int]]) -> dict[str, float]:
    return {
        key: float(statistics.median(float(profile[key]) for profile in profiles))
        for key in profiles[0]
        if isinstance(profiles[0][key], (int, float))
    }


def main() -> int:
    public_manifest = json.loads(PUBLIC_MANIFEST.read_text(encoding="utf-8"))
    evaluation = json.loads(EVALUATION.read_text(encoding="utf-8"))
    case = evaluation["comparison_cases"][0]
    prompt = case["prompt"]
    prompt_sha256 = hashlib.sha256(prompt.encode("utf-8")).hexdigest()
    checkpoint_path = RUN_DIRECTORY / "inference.pt"
    tokenizer_path = RUN_DIRECTORY / "tokenizer.json"
    source_checkpoint_sha256 = hashlib.sha256(checkpoint_path.read_bytes()).hexdigest()
    tokenizer_sha256 = hashlib.sha256(tokenizer_path.read_bytes()).hexdigest()
    if source_checkpoint_sha256 != public_manifest["source_checkpoint_sha256"]:
        raise SystemExit("The local Python checkpoint does not match the public source hash.")
    if tokenizer_sha256 != public_manifest["tokenizer_sha256"]:
        raise SystemExit("The local Python tokenizer does not match the public source hash.")

    load_profiles: list[dict[str, float | int]] = []
    model, tokenizer, model_digest = load_inference_model(
        RUN_DIRECTORY,
        on_profile=load_profiles.append,
    )

    def run_once() -> tuple[tuple[str, str], dict[str, float | int]]:
        profiles: list[dict[str, float | int]] = []
        result = generate_text(
            model,
            tokenizer,
            prompt,
            16,
            on_profile=profiles.append,
        )
        return result, profiles[0]

    cold_result, cold_profile = run_once()
    warm_results = [run_once() for _ in range(WARM_RUNS)]
    if any(result != cold_result for result, _ in warm_results):
        raise SystemExit("The fixed Python prompt did not produce repeatable greedy output.")

    print(
        json.dumps(
            {
                "scope": "Independent Python CPU inference on the public BPE checkpoint; one cold generation then five warm generations.",
                "runtime": {
                    "python": sys.version.split()[0],
                    "torch": torch.__version__,
                    "device": "cpu",
                    "torchThreads": torch.get_num_threads(),
                },
                "sourceCheckpointSha256": source_checkpoint_sha256,
                "tokenizerSha256": tokenizer_sha256,
                "loadedModelDigest": model_digest,
                "promptCaseId": case["id"],
                "promptSha256": prompt_sha256,
                "loadProfile": load_profiles[0],
                "cold": cold_profile,
                "warmRuns": WARM_RUNS,
                "warmStageMedianMs": median_stages(
                    [profile for _, profile in warm_results]
                ),
                "generatedTextSha256": hashlib.sha256(
                    cold_result[0].encode("utf-8")
                ).hexdigest(),
                "finishReason": cold_result[1],
                "limits": [
                    "No prompt or raw output is printed.",
                    "This is a host CPU profile, not a browser or iPhone measurement.",
                    "Model construction, state-dict copy, and finite checks are combined in one stage.",
                    "Sequence-growth bytes count new torch.cat output tensor sizes, not peak process memory.",
                    "This Python path recomputes the full context on each generated token; it has no KV cache.",
                    "No ragged segment reduction or dynamic patch payload is on this inference path.",
                ],
            },
            sort_keys=True,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
