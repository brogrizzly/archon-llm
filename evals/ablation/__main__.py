"""Small JSON CLI for validating the local ablation registry."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from .engine import validate_registry


ROOT = Path(__file__).resolve().parents[2]
REGISTRY_PATH = Path(__file__).with_name("registry.json")
BASELINE_PATH = (
    ROOT
    / "artifacts/archon-site/public/evidence/data/"
    / "2026-12-13-eleven-seed-validation-results.json"
)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("validate",), help="validate schema, hashes, and invariants")
    parser.add_argument("--registry", type=Path, default=REGISTRY_PATH)
    parser.add_argument("--baseline", type=Path, default=BASELINE_PATH)
    args = parser.parse_args()
    try:
        registry = json.loads(args.registry.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        print(json.dumps({"valid": False, "errors": [str(error)]}, indent=2))
        return 1
    errors = validate_registry(registry, baseline_path=str(args.baseline))
    print(json.dumps({"valid": not errors, "errors": errors}, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
