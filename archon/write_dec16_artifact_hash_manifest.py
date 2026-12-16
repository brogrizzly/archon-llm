"""Write the external hash manifest for the December 16 research artifacts."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

WORKSPACE = Path(__file__).resolve().parents[1]
OUTPUT = WORKSPACE / "docs/research/artifacts/2026-12-16-artifact-hashes.json"

FILES = (
    "docs/research/artifacts/2026-12-16-int8-drift-audit.json",
    "docs/research/artifacts/2026-12-16-abl-0001-canary.json",
    "docs/public-bpe-quantization-eval.json",
    "docs/public-bpe-quantization-pilot.md",
    "artifacts/archon-site/public/evidence/data/2026-12-13-eleven-seed-validation-results.json",
    "artifacts/archon-site/public/evidence/data/2026-12-13-seed55-reproduction-comparison.json",
    "evals/ablation/registry.json",
)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    files = {}
    for relative in FILES:
        path = WORKSPACE / relative
        files[relative] = {
            "bytes": path.stat().st_size,
            "sha256": sha256(path),
        }
    files["artifacts/archon-site/public/evidence/data/2026-12-16-int8-drift-audit.json"] = files[
        "docs/research/artifacts/2026-12-16-int8-drift-audit.json"
    ]
    files["artifacts/archon-site/public/evidence/data/2026-12-16-abl-0001-canary.json"] = files[
        "docs/research/artifacts/2026-12-16-abl-0001-canary.json"
    ]
    report = {
        "schema": "archon-research-artifact-hashes.v1",
        "date": "2026-12-16",
        "self_hash_omitted": True,
        "historical_artifacts_mutated": False,
        "heldout_test_used": False,
        "files": files,
    }
    OUTPUT.write_text(
        json.dumps(report, ensure_ascii=True, sort_keys=True, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({"output": str(OUTPUT), "sha256": sha256(OUTPUT)}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
