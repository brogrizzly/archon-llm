"""AMC-001 research-only next-token batch preparation; never trains a model.

One synthetic fixture per row prevents cross-record attention. Padding uses
a valid EOS input ID, ignored target labels, and only trailing positions.
The caller must keep causal attention and exclude ignored labels from loss.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

from .micro_correctness import (
    CONTEXT,
    Fixture,
    build_overfit_split,
    build_splits,
    load_pinned_bpe,
)
from .tokenizer import ByteBPE, Utf8ByteCodec

IGNORE_INDEX = -100
OBJECTIVES = ("full-next-token", "answer-suffix-only-including-eos")


@dataclass(frozen=True)
class Batch:
    input_ids: tuple[tuple[int, ...], ...]
    labels: tuple[tuple[int, ...], ...]
    real_positions: tuple[tuple[bool, ...], ...]
    supervised_tokens: int
    answer_suffix_tokens: int


def prepare_batch(rows: Sequence[Fixture], codec: ByteBPE | Utf8ByteCodec,
                  objective: str, context: int = CONTEXT) -> Batch:
    """Build paired input/label arrays from the allowed synthetic train fixtures.

    The prefix contains BOS and the complete prompt without EOS. The answer
    suffix includes the separator space, canonical integer, and closing EOS.
    On answer-only loss, the final prompt token predicts the first suffix token.
    No truncation or development input is permitted.
    """
    if objective not in OBJECTIVES:
        raise ValueError("Unknown training objective")
    if type(context) is not int or not 1 <= context <= CONTEXT:
        raise ValueError("Context must be an integer from 1 through 64")
    if not rows:
        raise ValueError("An empty batch cannot be trained")
    if all(isinstance(row, Fixture) and row.split == "overfit" for row in rows):
        allowed = {row.id: row for row in build_overfit_split()}
    else:
        allowed = {row.id: row for row in build_splits()["train"]}
    inputs, labels, positions = [], [], []
    answer_count = 0
    for row in rows:
        if not isinstance(row, Fixture) or allowed.get(row.id) != row:
            raise ValueError("Only exact registered synthetic training or overfit fixtures are allowed")
        prefix = codec.encode(row.prompt)[:-1]
        full = codec.encode(row.training_text)
        if full[0] != codec.bos_id or full[-1] != codec.eos_id:
            raise ValueError("Missing framing")
        if full[:len(prefix)] != prefix or len(full) <= len(prefix):
            raise ValueError("Training/inference prefix mismatch")
        if len(full) > context:
            raise ValueError("Fixture exceeds framed context; no truncation")
        if any(token < 0 or token >= codec.vocab_size for token in full):
            raise ValueError("Token outside vocabulary")
        x, y = full[:-1], full[1:]
        suffix_start = len(prefix) - 1
        answer_count += len(y) - suffix_start
        # The objective affects labels only; inputs and exposure are matched.
        if objective == OBJECTIVES[1]:
            y = [IGNORE_INDEX] * suffix_start + y[suffix_start:]
        pad = context - len(x)
        inputs.append(tuple(x + [codec.eos_id] * pad))
        labels.append(tuple(y + [IGNORE_INDEX] * pad))
        positions.append(tuple([True] * len(x) + [False] * pad))
    count = sum(token != IGNORE_INDEX for row in labels for token in row)
    if count <= 0:
        raise ValueError("No supervised tokens")
    return Batch(tuple(inputs), tuple(labels), tuple(positions), count, answer_count)


def preflight() -> dict:
    """Aggregate actual synthetic label counts only; no model or training."""
    splits = build_splits()
    codecs = {"pinned-bpe-320": load_pinned_bpe(), "existing-utf8-byte-258": Utf8ByteCodec()}
    result = {}
    for name, codec in codecs.items():
        result[name] = {}
        for split in ("overfit", "train"):
            a, b = [prepare_batch(splits[split], codec, objective) for objective in OBJECTIVES]
            if a.input_ids != b.input_ids or a.real_positions != b.real_positions:
                raise AssertionError("Objective arms must use identical input arrays")
            result[name][split] = {
                "shape": [len(a.input_ids), CONTEXT],
                "full_supervised_labels": a.supervised_tokens,
                "answer_only_supervised_labels": b.supervised_tokens,
                "answer_suffix_labels": a.answer_suffix_tokens,
            }
    return {
        "schema": "archon.amc-001.batch-preflight.v1",
        "results": result,
        "optimizer_steps": 0,
        "inference_calls": 0,
        "model_accuracy": None,
        "heldout_test_used": False,
        "training_authorized": False,
    }


if __name__ == "__main__":
    import json
    print(json.dumps(preflight(), indent=2, sort_keys=True))
