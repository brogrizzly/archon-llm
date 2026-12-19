"""Compare AMC-001 training prompts with public historical diagnostics only.

Read the pinned source as syntax, not an executable module. No torch import,
target extraction, final holdout, optimizer, inference, or runtime authority.
"""
import ast
import json
from pathlib import Path

from .micro_correctness import ROOT, build_splits, sha256

SOURCE = ROOT / "archon/verify_public_bpe_bundles.py"
SOURCE_SHA256 = "fa06d1a4d7cf57d2750433e4e435a9583641654082085fd0f2780ce0899ca367"


def audit(path: Path = SOURCE) -> dict:
    raw = path.read_bytes()
    if sha256(raw) != SOURCE_SHA256:
        raise ValueError("Historical diagnostic source changed; review explicitly")
    tree = ast.parse(raw)
    assignments = {node.targets[0].id: node.value for node in tree.body
                   if isinstance(node, ast.Assign) and len(node.targets) == 1
                   and isinstance(node.targets[0], ast.Name)}
    cases = ast.literal_eval(assignments["CASES"])
    groups = assignments["STANDARD_PROMPT_GROUPS"]
    if not isinstance(groups, ast.Dict):
        raise ValueError("Unexpected prompt group structure")
    prompts = set()
    for key, value in zip(groups.keys, groups.values):
        name = ast.literal_eval(key)
        if name == "variable-length":
            # Pinned source defines exactly this comprehension. Do not execute it.
            prompts.update(("3 " * count) + "count?" for count in range(1, 21))
        else:
            prompts.update(ast.literal_eval(value))
    def coordinate(value):
        return f"{value:.6f}".rstrip("0").rstrip(".") or "0"
    prompts.update(f"G4LO x={coordinate(x)},y={coordinate(y)},t=0,d=0,a=0,e=0. denominator:"
                   for x, y in cases)
    if len(prompts) != 100:
        raise ValueError("Historical diagnostic prompt count changed")
    splits = build_splits()
    train = {r.prompt for name in ("overfit", "train") for r in splits[name]}
    unframed = {p.removeprefix("Q: ").removesuffix("\nA:") for p in train}
    overlap = len((train | unframed) & prompts)
    if overlap:
        raise ValueError("Historical diagnostic prompt overlap")
    return {"classification": "public historical diagnostic prompt exact-overlap check, not final holdout",
            "source_path": "archon/verify_public_bpe_bundles.py",
            "source_sha256": SOURCE_SHA256, "historical_prompts": len(prompts),
            "unique_training_prompts": len(train), "exact_framed_or_unframed_overlap": overlap,
            "target_values_inspected": False, "heldout_test_used": False}


if __name__ == "__main__":
    print(json.dumps(audit(), sort_keys=True, indent=2))
