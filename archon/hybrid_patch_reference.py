"""Research-only bounded entropy patch reference.

No learned entropy model, latent transformer, G4LO authority, or model execution.
The probability callback receives only the consumed prefix; it is a caller
contract, not a proof that a supplied estimator itself is causally trained.
"""
from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Callable, Sequence

MAX_BYTES = 256
MAX_PATCH = 32
BytePredictor = Callable[[bytes], Sequence[float]]


@dataclass(frozen=True)
class Patch:
    start: int
    end: int
    boundary: str


def entropy_bits(probabilities: Sequence[float]) -> float:
    """H(p) = -sum p log2 p over the 256 next-byte classes."""
    if len(probabilities) != 256:
        raise ValueError("Expected 256 byte probabilities")
    for p in probabilities:
        if type(p) not in (int, float) or not math.isfinite(p) or p < 0 or p > 1:
            raise ValueError("Invalid probability")
    if not math.isclose(math.fsum(probabilities), 1.0, abs_tol=1e-9, rel_tol=0):
        raise ValueError("Probability distribution must sum to one")
    return -math.fsum(p * math.log2(p) for p in probabilities if p > 0)


def partition(raw: bytes, predict: BytePredictor, *, threshold_bits: float,
              min_bytes: int = 1, max_bytes: int = 8) -> tuple[Patch, ...]:
    """Split BEFORE byte i when predictive entropy crosses a fixed threshold.

    Calls predict(raw[:i]) only at eligible decision positions. Force a boundary
    at max length even if entropy remains low. Preserve exact raw bytes; split
    may bisect a UTF-8 code point because patches are byte spans, not strings.
    """
    if type(raw) is not bytes or len(raw) > MAX_BYTES:
        raise ValueError("Expected at most 256 raw bytes")
    if (type(min_bytes) is not int or type(max_bytes) is not int
            or not 1 <= min_bytes <= max_bytes <= MAX_PATCH):
        raise ValueError("Invalid patch bounds")
    if (type(threshold_bits) not in (int, float) or not math.isfinite(threshold_bits)
            or not 0 <= threshold_bits <= 8):
        raise ValueError("Threshold must be 0 through 8 bits")
    if not callable(predict):
        raise ValueError("Predictor must be callable")
    if not raw:
        return ()
    spans = []
    start = 0
    for i in range(1, len(raw)):
        length = i - start
        reason = None
        if length == max_bytes:
            reason = "max_bytes"
        elif length >= min_bytes and entropy_bits(predict(raw[:i])) >= threshold_bits:
            reason = "entropy_threshold"
        if reason:
            spans.append(Patch(start, i, reason))
            start = i
    spans.append(Patch(start, len(raw), "end"))
    return tuple(spans)


def preflight() -> dict:
    """Synthetic distributions, not model logits or learned predictions."""
    certain = [1.0] + [0.0] * 255
    uniform = [1/256] * 256
    raw = b"12345678"
    low = partition(raw, lambda _: certain, threshold_bits=4, max_bytes=4)
    high = partition(raw, lambda _: uniform, threshold_bits=4, max_bytes=4)
    return {
        "schema": "archon.hybrid-patch-reference.v1",
        "classification": "synthetic mechanics only",
        "input_bytes": len(raw),
        "threshold_bits": 4,
        "certain_entropy_bits": entropy_bits(certain),
        "uniform_entropy_bits": entropy_bits(uniform),
        "low_entropy_patch_lengths": [p.end-p.start for p in low],
        "high_entropy_patch_lengths": [p.end-p.start for p in high],
        "learned_predictor": False, "latent_model": False, "training_authorized": False,
        "optimizer_steps": 0, "inference_calls": 0, "g4lo_invoked": False,
        "model_accuracy": None, "energy": None, "heldout_test_used": False,
    }


if __name__ == "__main__":
    import json
    print(json.dumps(preflight(), indent=2, sort_keys=True))
