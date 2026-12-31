#!/usr/bin/env python3
"""Read-only check of dated research manifests and frozen digests (never rewrites).

A listed file passes if the working copy matches its recorded SHA-256. If a later
commit legitimately changed it, the recorded bytes must still exist in Git history;
that is reported as "historical", not as a current match. Anything else fails.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FROZEN = {
    "registration-r2": "43f5a40c396e216d05bd89f138c22d8d886745deaa4796c188091a9c4f6e2b8f",
    "registration-original": "64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa",
    "overfit-fixture": "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c",
}


PRIVATE_R3_WEIGHTS = "023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96"


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, check=True).stdout


def entries(value: object):
    if isinstance(value, dict):
        if isinstance(value.get("path"), str) and isinstance(value.get("sha256"), str):
            yield value["path"], value["sha256"]
        for child in value.values():
            yield from entries(child)
    elif isinstance(value, list):
        for child in value:
            yield from entries(child)


def in_history(path: str, expected: str) -> bool:
    for commit in git("log", "--all", "--format=%H", "--", path).decode().split():
        shown = subprocess.run(["git", "show", f"{commit}:{path}"], cwd=ROOT, capture_output=True)
        if shown.returncode == 0 and digest(shown.stdout) == expected:
            return True
    return False


def main() -> int:
    current, historical, generated, failed = 0, [], [], []
    manifests = sorted((ROOT / "docs/research/artifacts").glob("2026-12-30-*/*manifest*.json"))
    for manifest in manifests:
        for path, expected in entries(json.loads(manifest.read_text(encoding="utf-8"))):
            file = ROOT / path
            if "/dist/" in path:
                generated.append(path)  # build output is not a stable pin
                continue
            if file.is_file() and digest(file.read_bytes()) == expected:
                current += 1
            elif in_history(path, expected):
                historical.append(path)
            else:
                failed.append(f"{manifest.name}: {path}")
    tracked = git("ls-files", "docs/research", "evals").decode().split()
    found = {digest((ROOT / name).read_bytes()) for name in tracked if (ROOT / name).is_file()}
    for name, expected in FROZEN.items():
        if expected not in found:
            failed.append(f"frozen digest not found: {name}")
    private = [p for p in (ROOT / "archon/runs").rglob("*r3*/**/*") if p.is_file()]
    r3_weights = any(digest(p.read_bytes()) == PRIVATE_R3_WEIGHTS for p in private)
    print(json.dumps({
        "private_r3_weights": "present, unchanged" if r3_weights else "not found (private, not required)",
        "manifests": len(manifests), "current_matches": current,
        "historical_matches": len(historical), "historical_paths": sorted(set(historical)),
        "generated_not_checked": generated,
        "frozen_digests_checked": len(FROZEN), "failed": failed,
    }, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
