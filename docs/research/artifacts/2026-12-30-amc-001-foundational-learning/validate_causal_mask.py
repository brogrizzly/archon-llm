"""Read-only AMC-001 documentation preflight. No model, optimizer or inference.

Run from repository root: python3 docs/research/artifacts/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py
Only the existing frozen overfit fixture, registration and codec are read;
the illustrative fixture never enters the registered batch builder.
"""
from __future__ import annotations

from dataclasses import replace
import hashlib
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT))
from archon.micro_correctness import build_overfit_split, fixture_bytes, load_pinned_bpe, score_completed
from archon.micro_training_batch import prepare_batch, OBJECTIVES, IGNORE_INDEX
from archon.tokenizer import Utf8ByteCodec

FROZEN = ROOT / "docs/research/artifacts/2026-12-19-amc-001/overfit.jsonl"
REGISTRATION = ROOT / "docs/research/artifacts/2026-12-20-amc-001-overfit/registration.json"
PINS = {
    FROZEN: "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c",
    REGISTRATION: "64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa",
}
CONTEXT = 64
CHECKS = 0


def require(condition, message):
    global CHECKS
    if not condition:
        raise ValueError(message)
    CHECKS += 1


def deny(fn, message):
    try:
        fn()
    except ValueError:
        require(True, message)
    else:
        require(False, message)


def arithmetic(category, operands):
    if not all(type(n) is int and 0 <= n <= 99 for n in operands):
        raise ValueError("operand out of range")
    if category == "recognition" and len(operands) == 1:
        return str(operands[0])
    if category == "addition" and len(operands) == 2:
        return str(operands[0] + operands[1])
    raise ValueError("invalid category/arity")


def expected_arrays(codec, prompt, answer):
    prefix = codec.encode(prompt)[:-1]
    full = codec.encode(prompt + " " + answer)
    require(full[0] == codec.bos_id and full[-1] == codec.eos_id, "framing")
    require(full[:len(prefix)] == prefix, "inference prefix mismatch")
    require(codec.decode(full) == prompt + " " + answer, "codec roundtrip")
    require(len(full) <= CONTEXT and len(prefix) + 16 <= CONTEXT, "context cap")
    require(all(0 <= t < codec.vocab_size for t in full), "vocab")
    # A prefix of P symbols includes BOS. Its last symbol predicts the separator.
    shift = len(prefix) - 1
    x, y = full[:-1], full[1:]
    require(shift >= 1 and len(y) > shift, "nonempty suffix")
    require(y[-1] == codec.eos_id, "EOS target")
    require(codec.decode([codec.bos_id, *y[shift:]]) == " " + answer, "suffix and separator retained")
    padding = CONTEXT - len(x)
    full_labels = y + [IGNORE_INDEX] * padding
    answer_labels = [IGNORE_INDEX] * shift + y[shift:] + [IGNORE_INDEX] * padding
    real = [True] * len(x) + [False] * padding
    require(IGNORE_INDEX == -100, "ignore index")
    require(all(t == -100 for t in answer_labels[:shift]), "prompt mask")
    require(all(t == -100 for t in answer_labels[len(x):]), "pad mask")
    require(full_labels[shift:len(x)] == answer_labels[shift:len(x)], "suffix parity")
    return x + [codec.eos_id] * padding, full_labels, answer_labels, real


def counts(arrays):
    return {
        "shape": [len(arrays), CONTEXT],
        "full_supervised_labels": sum(t != -100 for a in arrays for t in a[1]),
        "answer_suffix_supervised_labels": sum(t != -100 for a in arrays for t in a[2]),
        "nonpadding_inputs": sum(sum(a[3]) for a in arrays),
    }


def main():
    for path, expected in PINS.items():
        require(hashlib.sha256(path.read_bytes()).hexdigest() == expected, f"changed pin: {path.name}")
    # Only build the registered 16-row subset. Never call build_splits/preflight.
    frozen = build_overfit_split()
    require(fixture_bytes(frozen) == FROZEN.read_bytes(), "frozen generator/content mismatch")
    require(len(frozen) == 16, "frozen count")
    ill = [json.loads(line) for line in (HERE / "illustrative-fixture.jsonl").read_text().splitlines()]
    require(len(ill) == 16 and len({r["id"] for r in ill}) == 16, "illustrative count/IDs")
    require(sum(r["category"] == "recognition" for r in ill) == 8, "illustrative balance")
    require(sum(r["category"] == "addition" for r in ill) == 8, "illustrative balance")
    for r in ill:
        require(r["split"] == "illustrative-not-registered" and r["training_authorized"] is False, "scope")
        require(r["level"] == (1 if r["category"] == "recognition" else 2), "level")
        require(r["prompt"] == "+".join(map(str, r["operands"])), "illustrative prompt")
        require(re.fullmatch(r"0|[1-9][0-9]*", r["answer"]) is not None, "canonical answer")
        require(r["answer"] == arithmetic(r["category"], r["operands"]), "arithmetic")
    for r in frozen:
        require(r.target == arithmetic(r.category, r.operands), "frozen arithmetic")
    results = {}
    for name, codec, vocab in (("pinned-bpe-320", load_pinned_bpe(), 320),
                              ("existing-utf8-byte-258", Utf8ByteCodec(), 258)):
        require(codec.vocab_size == vocab, "vocab size")
        a = [expected_arrays(codec, r.prompt, r.target) for r in frozen]
        b = [expected_arrays(codec, r["prompt"], r["answer"]) for r in ill]
        full, masked = [prepare_batch(frozen, codec, o) for o in OBJECTIVES]
        require(full.input_ids == masked.input_ids == tuple(tuple(v[0]) for v in a), "batch input parity")
        require(full.labels == tuple(tuple(v[1]) for v in a), "full target parity")
        require(masked.labels == tuple(tuple(v[2]) for v in a), "answer mask parity")
        require(full.real_positions == masked.real_positions == tuple(tuple(v[3]) for v in a), "padding parity")
        frozen_counts = counts(a)
        require(full.supervised_tokens == frozen_counts["full_supervised_labels"], "full count parity")
        require(masked.supervised_tokens == full.answer_suffix_tokens == masked.answer_suffix_tokens
                == frozen_counts["answer_suffix_supervised_labels"], "answer count parity")
        # A fabricated row retains split 'overfit' so denial cannot construct other splits.
        deny(lambda: prepare_batch((replace(frozen[0], target="123"),), codec, OBJECTIVES[1]), "unregistered row")
        deny(lambda: prepare_batch(frozen, codec, "invalid"), "unknown objective")
        deny(lambda: prepare_batch(frozen, codec, OBJECTIVES[1], context=1), "overlong context")
        deny(lambda: prepare_batch((), codec, OBJECTIVES[1]), "empty batch")
        results[name] = {"vocabulary": vocab, "frozen": frozen_counts, "illustrative": counts(b)}
    for output, reason, expected, correct in [
        ("3", "eos", "3", True), (" 3", "eos", "3", True),
        ("03", "eos", "3", False), ("answer: 3", "eos", "3", False),
        ("3", "max_tokens", "3", False), ("4", "eos", "3", False),
        (None, "error", "3", False), ("3 extra", "eos", "3", False),
    ]:
        require(score_completed(output, reason, expected)["exact_correct"] == correct, "scorer contract")
    print(json.dumps({
        "schema": "archon.amc-001-foundational-learning.documentation-preflight.v1",
        "status": "synthetic_codec_and_mask_checks_only", "checks_passed": CHECKS,
        "frozen_fixture_rows": len(frozen), "illustrative_fixture_rows": len(ill),
        "frozen_fixture_sha256": PINS[FROZEN], "registration_sha256": PINS[REGISTRATION],
        "results": results, "optimizer_steps": 0, "inference_calls": 0,
        "training_authorized": False, "heldout_test_used": False,
        "development_splits_accessed": False, "model_accuracy": None,
        "energy_joules": None, "peak_model_memory_bytes": None,
        "physical_device_results": None, "mathcore": "not_invoked", "proofgate": "not_invoked"
    }, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
