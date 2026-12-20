"""AMC-001 synthetic research fixtures and codec preflight; no optimizer or inference.

The arithmetic reference is local exact integer arithmetic, not production
MathCore/ProofGate. Only synthetic data is generated. No held-out data is read.
"""
from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import asdict, dataclass
import hashlib
import json
from pathlib import Path
import re

from .tokenizer import ByteBPE, Utf8ByteCodec

EXPERIMENT = "AMC-001"
PINNED_BPE_SHA256 = "46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137"
CONTEXT = 64
MAX_NEW_TOKENS = 16
ROOT = Path(__file__).resolve().parents[1]
PINNED_BPE = ROOT / "archon/checkpoints/pilot-smoke-test/tokenizer.json"
DIGITS = (0, 1, 3, 4, 5, 7, 8, 9)
PAIRS = ((1, 2), (2, 3), (3, 4), (4, 4), (5, 4), (0, 3), (6, 2), (1, 6))


@dataclass(frozen=True)
class Fixture:
    id: str
    split: str
    category: str
    template: str
    operands: tuple[int, ...]
    prompt: str
    target: str
    source: str = "synthetic-exact-integer-reference-v1"

    @property
    def training_text(self) -> str:
        return self.prompt + " " + self.target


def reference(category: str, operands: tuple[int, ...]) -> str:
    """Bounded scalar reference; independent of the model or codec."""
    if any(type(n) is not int or not 0 <= n <= 99 for n in operands):
        raise ValueError("Only nonnegative integers from 0 through 99")
    if category == "recognition" and len(operands) == 1:
        return str(operands[0])
    if category == "addition" and len(operands) == 2:
        return str(operands[0] + operands[1])
    raise ValueError("Unsupported category/arity")


def make(split: str, category: str, template: str, operands: tuple[int, ...], index: int) -> Fixture:
    if template == "identify":
        body = f"Identify {operands[0]}"
    elif template == "recognize":
        body = f"Which number is {operands[0]}?"
    elif template == "equation":
        body = f"{operands[0]} + {operands[1]} ="
    elif template == "sum":
        body = f"Add {operands[0]} and {operands[1]}"
    else:
        raise ValueError("Unsupported template")
    return Fixture(f"{split}-{category}-{index:03}", split, category, template,
                   operands, f"Q: {body}\nA:", reference(category, operands))


def pair_key(pair: tuple[int, ...]) -> tuple[int, ...]:
    return tuple(sorted(pair))


def build_overfit_split() -> tuple[Fixture, ...]:
    """Construct only the frozen 16-row overfit fixture."""
    return tuple(make("overfit", "recognition", "identify", (n,), i)
                 for i, n in enumerate(DIGITS)) + tuple(
        make("overfit", "addition", "equation", pair, i) for i, pair in enumerate(PAIRS))


def build_splits() -> dict[str, tuple[Fixture, ...]]:
    overfit = build_overfit_split()
    # Hold out entire commutative groups, not merely swapped operands.
    required = {pair_key(pair) for pair in PAIRS}
    other = [(a, b) for a in range(10) for b in range(a, 10) if (a, b) not in required]
    other.sort(key=lambda pair: hashlib.sha256(f"AMC-001:{pair[0]}:{pair[1]}".encode()).digest())
    train_pairs = sorted(required | set(other[:40-len(required)]))
    dev_pairs = sorted(other[40-len(required):])
    train_ordered = [p for a, b in train_pairs for p in ([(a, b)] if a == b else [(a, b), (b, a)])]
    dev_ordered = [p for a, b in dev_pairs for p in ([(a, b)] if a == b else [(a, b), (b, a)])]
    train = tuple(make("train", "recognition", "identify", (n,), n) for n in range(10)) + tuple(
        make("train", "addition", "equation", pair, i) for i, pair in enumerate(train_ordered))
    dev_pair = tuple(make("dev_pair", "addition", "equation", pair, i) for i, pair in enumerate(dev_ordered))
    dev_template = tuple(make("dev_template", "recognition", "recognize", (n,), n) for n in range(10)) + tuple(
        make("dev_template", "addition", "sum", pair, i) for i, pair in enumerate(train_ordered))
    # Deliberate length extrapolation, not a final held-out test.
    dev_length = tuple(make("dev_length", "addition", "equation", (10+n, 20+n), n)
                       for n in range(10))
    return {"overfit": overfit, "train": train, "dev_pair": dev_pair,
            "dev_template": dev_template, "dev_length": dev_length}


def json_bytes(value: object) -> bytes:
    return (json.dumps(value, sort_keys=True, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def fixture_bytes(rows: tuple[Fixture, ...]) -> bytes:
    return "".join(json.dumps(asdict(row), sort_keys=True, separators=(",", ":"),
                              ensure_ascii=False) + "\n" for row in rows).encode("utf-8")


def sha256(blob: bytes) -> str:
    return hashlib.sha256(blob).hexdigest()


def score_completed(output: str | None, finish_reason: str, expected: str) -> dict[str, bool]:
    """Strict complete canonical integer score; never extract a substring.

    EOS is mandatory. Truncated/error completions remain in the denominator.
    This is an AMC-001 research metric, not a change to the historical scorer.
    """
    text = output.strip(" \t\r\n") if isinstance(output, str) else ""
    valid = finish_reason == "eos" and re.fullmatch(r"(?:0|[1-9][0-9]*)", text) is not None
    return {"valid_integer_completion": valid, "exact_correct": valid and text == expected}


def load_pinned_bpe(path: Path = PINNED_BPE) -> ByteBPE:
    if sha256(path.read_bytes()) != PINNED_BPE_SHA256:
        raise ValueError("Pinned BPE bytes changed")
    return ByteBPE.load(path)


def codec_preflight(splits: dict[str, tuple[Fixture, ...]], bpe: ByteBPE) -> dict:
    """Exercise the existing codecs and verify train/prompt prefix alignment."""
    codecs = {"pinned_bpe": bpe, "utf8_bytes": Utf8ByteCodec()}
    result = {}
    for name, codec in codecs.items():
        stats = {}
        for split, rows in splits.items():
            lengths, answer_counts = [], []
            for row in rows:
                prefix = codec.encode(row.prompt)[:-1]
                full = codec.encode(row.training_text)
                if full[:len(prefix)] != prefix:
                    raise ValueError(f"Prompt/training boundary mismatch: {name}/{row.id}")
                if codec.decode(full) != row.training_text or len(full) > CONTEXT:
                    raise ValueError(f"Roundtrip/context failure: {name}/{row.id}")
                if len(prefix) + MAX_NEW_TOKENS > CONTEXT:
                    raise ValueError(f"Generation budget exceeds context: {name}/{row.id}")
                lengths.append(len(full) - 1)  # next-token labels incl EOS, excl BOS
                answer_counts.append(len(full) - len(prefix))  # suffix incl space and EOS
            stats[split] = {
                "examples": len(rows), "next_token_labels_one_pass": sum(lengths),
                "answer_suffix_labels_one_pass": sum(answer_counts),
                "max_framed_tokens": max(lengths)+1,
            }
        result[name] = {"vocab_size": codec.vocab_size, "splits": stats}
    all_rows = [row for rows in splits.values() for row in rows]
    return {
        "codecs": result,
        "bpe_merge_count": len(bpe.merges),
        "digit_containing_bpe_merges": sum(
            any(48 <= byte <= 57 for byte in piece) for piece in bpe.token_bytes[258:]),
        "identical_full_token_sequences": sum(
            bpe.encode(row.training_text) == codecs["utf8_bytes"].encode(row.training_text)
            for row in all_rows),
        "fixture_rows_compared": len(all_rows),
        "digit_probe_ids": {s: bpe.encode(s) for s in ("123", "42", "12345")},
    }


def report() -> dict:
    splits = build_splits()
    return {
        "schema": "archon.amc-001.preflight.v1",
        "experiment": EXPERIMENT,
        "status": "draft-fixture-preflight-only",
        "training_authorized": False, "optimizer_steps": 0, "inference_calls": 0,
        "heldout_test_used": False, "final_test_generated": False,
        "mathcore_disposition": "not_invoked", "proofgate_disposition": "not_invoked",
        "accuracy": None, "json_validity": None, "abstention_accuracy": None,
        "physical_device": None, "battery": None, "energy": None, "thermal": None,
        "pinned_bpe_sha256": PINNED_BPE_SHA256,
        "fixtures": {name: {"count": len(rows), "bytes": len(fixture_bytes(rows)),
                            "sha256": sha256(fixture_bytes(rows)),
                            "categories": dict(Counter(r.category for r in rows))}
                     for name, rows in splits.items()},
        "codec_preflight": codec_preflight(splits, load_pinned_bpe()),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True,
                        help="New output directory; refuses overwrite")
    args = parser.parse_args()
    # Compute and validate all outputs before touching disk.
    result = report()
    splits = build_splits()
    args.output_dir.mkdir(parents=True, exist_ok=False)
    for name, rows in splits.items():
        (args.output_dir / f"{name}.jsonl").write_bytes(fixture_bytes(rows))
    (args.output_dir / "preflight.json").write_bytes(json_bytes(result))
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
