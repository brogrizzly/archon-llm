"""Fixed synthetic PyTorch loss/gradient probe. No Archon model or optimizer."""
from __future__ import annotations

import json
import math
import os
import platform
import sys
from typing import Callable

import torch
import torch.nn.functional as F


IGNORE = -100
EPSILON = 0.01
LOSS_ABS_TOL = 1e-6
LOSS_REL_TOL = 1e-6
GRAD_ABS_TOL = 1e-7
FD_ABS_TOL = 2e-4
FD_REL_TOL = 2e-3


def guarded_cross_entropy(
    logits: torch.Tensor,
    labels: torch.Tensor,
    *,
    loss_fn: Callable[..., torch.Tensor] | None = None,
) -> torch.Tensor:
    """Reject invalid inputs before calling the loss implementation."""
    if not isinstance(logits, torch.Tensor) or logits.dtype is not torch.float32:
        raise ValueError("logits must be a float32 tensor")
    if not isinstance(labels, torch.Tensor) or labels.dtype is not torch.long:
        raise ValueError("labels must be a long tensor")
    if logits.ndim != 3 or labels.shape != logits.shape[:2]:
        raise ValueError("logit/label shapes do not agree")
    if logits.device.type != "cpu" or labels.device.type != "cpu":
        raise ValueError("probe accepts CPU tensors only")
    if not bool(torch.isfinite(logits).all().item()):
        raise ValueError("non-finite logits")
    valid = labels.ne(IGNORE)
    if not bool(valid.any().item()):
        raise ValueError("all labels are ignored")
    selected = labels[valid]
    if bool(((selected < 0) | (selected >= logits.shape[-1])).any().item()):
        raise ValueError("supervised target outside vocabulary")
    fn = loss_fn or F.cross_entropy
    return fn(
        logits.reshape(-1, logits.shape[-1]),
        labels.reshape(-1),
        ignore_index=IGNORE,
        reduction="mean",
    )


def stable_manual_mean(logits: list, labels: list) -> float:
    losses: list[float] = []
    for row_i, row in enumerate(labels):
        for pos_i, target in enumerate(row):
            if target == IGNORE:
                continue
            values = [float(x) for x in logits[row_i][pos_i]]
            maximum = max(values)
            log_z = maximum + math.log(sum(math.exp(x - maximum) for x in values))
            losses.append(log_z - values[target])
    if not losses:
        raise ValueError("all labels are ignored")
    return sum(losses) / len(losses)


def expected_logit_gradient(
    logits: torch.Tensor, labels: torch.Tensor
) -> torch.Tensor:
    valid = labels.ne(IGNORE)
    safe_labels = labels.masked_fill(~valid, 0)
    one_hot = F.one_hot(safe_labels, num_classes=logits.shape[-1]).to(torch.float32)
    probabilities = torch.softmax(logits.detach(), dim=-1)
    return (probabilities - one_hot) * valid.unsqueeze(-1) / int(valid.sum().item())


def finite_difference(
    logits: torch.Tensor, labels: torch.Tensor, coordinate: tuple[int, int, int]
) -> tuple[float, float]:
    base = logits.detach()
    plus = base.clone()
    minus = base.clone()
    plus[coordinate] += EPSILON
    minus[coordinate] -= EPSILON
    plus_loss = guarded_cross_entropy(plus, labels).item()
    minus_loss = guarded_cross_entropy(minus, labels).item()
    numeric = (plus_loss - minus_loss) / (2.0 * EPSILON)
    probe = base.clone().requires_grad_(True)
    guarded_cross_entropy(probe, labels).backward()
    analytic = float(probe.grad[coordinate].item())
    return numeric, analytic


def run_probe() -> dict:
    threads_before = torch.get_num_threads()
    interop_before = torch.get_num_interop_threads()
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)

    fixed = torch.tensor(
        [
            [
                [0.3, -0.2, 0.5, 0.1],
                [0.0, 0.7, -0.4, 0.2],
                [-0.1, 0.2, 0.4, -0.3],
                [0.6, -0.5, 0.0, 0.3],
                [-0.2, 0.1, 0.8, -0.4],
            ],
            [
                [0.5, 0.1, -0.4, 0.3],
                [-0.3, 0.8, 0.2, -0.1],
                [0.2, -0.2, 0.6, 0.0],
                [0.4, 0.1, -0.5, 0.2],
                [-0.1, 0.3, 0.0, 0.2],
            ],
        ],
        dtype=torch.float32,
        device="cpu",
    )
    real = torch.tensor(
        [[True, True, True, True, True], [True, True, True, False, False]],
        dtype=torch.bool,
    )
    suffix = torch.tensor(
        [[False, False, True, True, True], [False, True, True, False, False]],
        dtype=torch.bool,
    )
    raw_targets = torch.tensor(
        [[1, 2, 3, 0, 1], [2, 0, 1, IGNORE, IGNORE]], dtype=torch.long
    )
    full_labels = raw_targets.masked_fill(~real, IGNORE)
    suffix_labels = raw_targets.masked_fill(~suffix, IGNORE)
    if bool((suffix & ~real).any().item()) or not torch.equal(
        full_labels.eq(IGNORE), ~real
    ):
        raise AssertionError("right padding and suffix masks disagree")
    if not (
        suffix_labels[0, 2].item() == 3  # synthetic separator target
        and suffix_labels[0, 4].item() == 1  # synthetic terminal EOS target
        and suffix_labels[1, 1].item() == 0  # second row separator
        and suffix_labels[1, 2].item() == 1  # second row EOS
    ):
        raise AssertionError("separator or EOS was not supervised")

    records = {}
    for objective, labels in (("full", full_labels), ("suffix", suffix_labels)):
        logits = fixed.clone().requires_grad_(True)
        loss = guarded_cross_entropy(logits, labels)
        manual = stable_manual_mean(fixed.tolist(), labels.tolist())
        scalar_error = abs(float(loss.item()) - manual)
        if not math.isclose(
            float(loss.item()), manual, abs_tol=LOSS_ABS_TOL, rel_tol=LOSS_REL_TOL
        ):
            raise AssertionError(f"{objective} scalar disagrees with stable manual reference")
        loss.backward()
        expected = expected_logit_gradient(fixed, labels)
        gradient_error = float((logits.grad - expected).abs().max().item())
        ignored_exact_zero = bool((logits.grad[labels.eq(IGNORE)] == 0).all().item())
        if gradient_error > GRAD_ABS_TOL or not ignored_exact_zero:
            raise AssertionError(f"{objective} autograd gradient mismatch")
        coordinates = (
            (0, 2, 1) if objective == "full" else (1, 1, 3)
        )
        numeric, analytic = finite_difference(fixed, labels, coordinates)
        fd_error = abs(numeric - analytic)
        if not math.isclose(
            numeric, analytic, abs_tol=FD_ABS_TOL, rel_tol=FD_REL_TOL
        ):
            raise AssertionError(f"{objective} finite difference mismatch")
        records[objective] = {
            "supervised_labels": int(labels.ne(IGNORE).sum().item()),
            "ignored_labels": int(labels.eq(IGNORE).sum().item()),
            "pytorch_mean_cross_entropy": float(loss.item()),
            "stable_manual_mean": manual,
            "scalar_abs_error": scalar_error,
            "gradient_max_abs_error": gradient_error,
            "ignored_gradient_exact_zero": ignored_exact_zero,
            "finite_difference": {
                "epsilon": EPSILON,
                "coordinate": list(coordinates),
                "numeric": numeric,
                "analytic": analytic,
                "absolute_error": fd_error,
            },
        }

    def should_not_run(*_args, **_kwargs):
        raise AssertionError("cross_entropy called before validation")

    for invalid_logits, invalid_labels, label in (
        (fixed, torch.full((2, 5), IGNORE, dtype=torch.long), "all_ignored"),
        (
            fixed.clone().index_put((torch.tensor([0]), torch.tensor([0]), torch.tensor([0])),
                                    torch.tensor([float("nan")], dtype=torch.float32)),
            full_labels,
            "nonfinite_logits",
        ),
    ):
        try:
            guarded_cross_entropy(
                invalid_logits, invalid_labels, loss_fn=should_not_run
            )
        except ValueError:
            pass
        else:
            raise AssertionError(f"{label} input was not rejected")

    return {
        "schema": "archon.amc001.r2.torch-fixed-tensor-preflight.v1",
        "scope": "fixed synthetic tensors only; no Archon model or dataset",
        "python": sys.version.split()[0],
        "torch": torch.__version__,
        "cpu": {
            "platform": platform.platform(),
            "logical_cpu_count": os.cpu_count(),
            "torch_cpu_capability": (
                torch.backends.cpu.get_cpu_capability()
                if hasattr(torch.backends, "cpu")
                and hasattr(torch.backends.cpu, "get_cpu_capability")
                else None
            ),
            "cuda_available": torch.cuda.is_available(),
            "device": "cpu",
            "dtype": str(fixed.dtype),
            "intraop_threads_before": threads_before,
            "intraop_threads_used": torch.get_num_threads(),
            "interop_threads_before": interop_before,
            "interop_threads_used": torch.get_num_interop_threads(),
        },
        "fixed_tensor": {
            "logits_shape": list(fixed.shape),
            "vocabulary_size": fixed.shape[-1],
            "real_positions": int(real.sum().item()),
            "right_padding_positions": int((~real).sum().item()),
            "same_logits_for_both_objectives": True,
            "separator_and_eos_supervised": True,
        },
        "objectives": records,
        "tolerances": {
            "loss_abs": LOSS_ABS_TOL,
            "loss_rel": LOSS_REL_TOL,
            "gradient_abs": GRAD_ABS_TOL,
            "finite_difference_epsilon": EPSILON,
            "finite_difference_abs": FD_ABS_TOL,
            "finite_difference_rel": FD_REL_TOL,
        },
        "reject_all_ignored_before_loss": True,
        "reject_nonfinite_logits_before_loss": True,
        "actual_archon_model_instances": 0,
        "actual_archon_optimizer_steps": 0,
        "actual_archon_inference_calls": 0,
        "training_authorized": False,
        "accuracy": None,
        "energy_joules": None,
        "model_peak_memory_bytes": None,
    }


if __name__ == "__main__":
    print(json.dumps(run_probe(), indent=2, sort_keys=True, allow_nan=False))
