#!/usr/bin/env python3
"""Stdlib mutation check: plant one small bug at a time and see if a test notices.

Mutants are written only to temporary copies. Private run directories and weights
are never copied. Python tests run with PyTorch import blocked.
A "survivor" is a mutant every listed test still passed: either a test gap or an
equivalent change. Survivors are reported, never counted as passes.
"""
from __future__ import annotations

import argparse
import ast
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PY_TARGETS = {
    "archon/micro_correctness.py": ["micro_correctness", "micro_training_batch", "hardening_december"],
    "archon/tokenizer.py": [
        "tokenizer_boundaries", "tokenizer_contract", "tokenizer_stream_protocol",
        "utf8_byte_codec", "hardening_december",
    ],
    "archon/hybrid_patch_reference.py": ["hybrid_patch_reference", "hardening_december"],
}
TS_PACKAGE = "lib/archon-inference"
TS_TARGETS = {
    "src/resource-gate.ts": ["test/resource-gate.test.ts", "test/guarded-inference.test.ts",
                             "test/hardening-boundaries.test.ts"],
    "src/dynamic-patching.ts": ["test/dynamic-patching.test.ts",
                                "test/hardening-boundaries.test.ts"],
}
# Minimum mutants caught per target, as measured on 31 December 2026. Raise when
# tests improve; a drop means lost test strength.
FLOOR = {
    "archon/micro_correctness.py": 90, "archon/tokenizer.py": 119,
    "archon/hybrid_patch_reference.py": 56, "src/resource-gate.ts": 42,
    "src/dynamic-patching.ts": 54,
}
NO_TORCH = (
    "import sys,unittest; sys.modules['torch']=None; "
    "unittest.main(module=None, argv=['x','-f',*sys.argv[1:]])"
)
COMPARE_SWAPS = {
    ast.Eq: ast.NotEq, ast.NotEq: ast.Eq, ast.Lt: ast.LtE, ast.LtE: ast.Lt,
    ast.Gt: ast.GtE, ast.GtE: ast.Gt, ast.Is: ast.IsNot, ast.IsNot: ast.Is,
    ast.In: ast.NotIn, ast.NotIn: ast.In,
}
BINARY_SWAPS = {ast.Add: ast.Sub, ast.Sub: ast.Add}
TS_SWAPS = [
    (" === ", " !== "), (" !== ", " === "), (" && ", " || "), (" || ", " && "),
    (" > ", " >= "), (" >= ", " > "), (" < ", " <= "), (" <= ", " < "),
]


def mutate_node(node: ast.AST) -> str | None:
    """Apply one mutation to node in place; return its description."""
    if isinstance(node, ast.Compare) and type(node.ops[0]) in COMPARE_SWAPS:
        old = type(node.ops[0])
        node.ops[0] = COMPARE_SWAPS[old]()
        return f"{old.__name__}->{COMPARE_SWAPS[old].__name__}"
    if isinstance(node, ast.BoolOp):
        old = type(node.op).__name__
        node.op = ast.Or() if isinstance(node.op, ast.And) else ast.And()
        return f"{old} swapped"
    if isinstance(node, ast.BinOp) and type(node.op) in BINARY_SWAPS:
        old = type(node.op)
        node.op = BINARY_SWAPS[old]()
        return f"{old.__name__}->{BINARY_SWAPS[old].__name__}"
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
        node.op = ast.UAdd()  # replaced below with the bare operand
        return "not removed"
    if isinstance(node, ast.Constant) and type(node.value) is int:
        node.value += 1
        return "integer+1"
    if isinstance(node, ast.Constant) and type(node.value) is bool:
        node.value = not node.value
        return "boolean flipped"
    return None


class DropPlaceholder(ast.NodeTransformer):
    def visit_UnaryOp(self, node: ast.UnaryOp):
        self.generic_visit(node)
        return node.operand if isinstance(node.op, ast.UAdd) else node


def python_mutants(source: str):
    count = len(list(ast.walk(ast.parse(source))))
    for index in range(count):
        tree = ast.parse(source)
        node = list(ast.walk(tree))[index]
        line = getattr(node, "lineno", 0)
        description = mutate_node(node)
        if description is None:
            continue
        yield line, description, ast.unparse(DropPlaceholder().visit(tree))


def ts_mutants(source: str):
    lines = source.split("\n")
    for number, line in enumerate(lines):
        if line.lstrip().startswith(("//", "*", "/*", "import ")):
            continue
        for old, new in TS_SWAPS:
            for match in re.finditer(re.escape(old), line):
                changed = lines.copy()
                changed[number] = line[: match.start()] + new + line[match.end():]
                yield number + 1, f"{old.strip()} -> {new.strip()}", "\n".join(changed)


def passes(command: list[str], cwd: Path, env: dict[str, str]) -> bool:
    try:
        return subprocess.run(
            command, cwd=cwd, env=env, capture_output=True, timeout=45
        ).returncode == 0
    except subprocess.TimeoutExpired:
        return False  # a hang is detected behaviour


def copy_python_tree(destination: Path) -> None:
    shutil.copytree(
        ROOT / "archon", destination / "archon",
        ignore=shutil.ignore_patterns(
            "runs", "private-install", "checkpoints", "__pycache__",
            "*.safetensors", "*.pt",
        ),
    )
    tokenizer = Path("archon/checkpoints/pilot-smoke-test/tokenizer.json")
    (destination / tokenizer.parent).mkdir(parents=True)
    shutil.copy2(ROOT / tokenizer, destination / tokenizer)


def run_python(target: str, tests: list[str]):
    source = (ROOT / target).read_text(encoding="utf-8")
    command = [sys.executable, "-c", NO_TORCH, *[f"archon.tests.test_{t}" for t in tests]]

    def trial(text: str | None) -> bool:
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            copy_python_tree(work)
            if text is not None:
                (work / target).write_text(text, encoding="utf-8")
            env = {**os.environ, "PYTHONPATH": str(work), "PYTHONDONTWRITEBYTECODE": "1"}
            return passes(command, work, env)

    # The unmodified (but re-serialised) module must pass, or results mean nothing.
    if not trial(ast.unparse(ast.parse(source))):
        raise SystemExit(f"baseline failed for {target}")
    return list(python_mutants(source)), trial


def run_typescript(target: str, tests: list[str]):
    package = ROOT / TS_PACKAGE
    source = (package / target).read_text(encoding="utf-8")

    def trial(text: str | None) -> bool:
        with tempfile.TemporaryDirectory(prefix=".mutation-", dir=package) as folder:
            work = Path(folder)
            shutil.copytree(package / "src", work / "src")
            shutil.copytree(package / "test", work / "test")
            if text is not None:
                (work / target).write_text(text, encoding="utf-8")
            command = ["npx", "--no-install", "tsx", "--test", *[str(work / t) for t in tests]]
            return passes(command, package, dict(os.environ))

    if not trial(None):
        raise SystemExit(f"baseline failed for {target}")
    return list(ts_mutants(source)), trial


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="run targets whose path contains this text")
    parser.add_argument("--report", help="write the JSON report to this path")
    parser.add_argument("--check-floor", action="store_true")
    args = parser.parse_args()
    results = []
    plans = [(t, v, run_python) for t, v in PY_TARGETS.items()]
    plans += [(t, v, run_typescript) for t, v in TS_TARGETS.items()]
    for target, tests, prepare in plans:
        if args.only and args.only not in target:
            continue
        mutants, trial = prepare(target, tests)
        with ThreadPoolExecutor(max_workers=4) as pool:
            survived = list(pool.map(lambda mutant: trial(mutant[2]), mutants))
        survivors = [
            {"line": line, "mutation": description}
            for (line, description, _), alive in zip(mutants, survived) if alive
        ]
        results.append({
            "target": target, "mutants": len(mutants),
            "killed": len(mutants) - len(survivors),
            "survived": len(survivors), "survivors": survivors,
        })
        print(f"{target}: {len(mutants) - len(survivors)}/{len(mutants)} killed", flush=True)
    if args.report:
        Path(args.report).parent.mkdir(parents=True, exist_ok=True)
        Path(args.report).write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    if args.check_floor:
        low = [r["target"] for r in results if r["killed"] < FLOOR[r["target"]]]
        if low:
            print(f"below mutation floor: {low}")
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
