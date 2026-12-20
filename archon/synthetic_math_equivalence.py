"""Narrow synthetic equivalence check for linear algebra and masked CE gradients.

This is not an Archon model-forward reproduction and does not update weights.
All tensors are tiny, fixed, CPU float64 fixtures.
"""
from __future__ import annotations

import json
import math
from typing import Any

import torch
from torch.nn import functional as F

IGNORE_INDEX = -100
ABS_TOLERANCE = 1e-12
REL_TOLERANCE = 1e-12

INPUTS = [
    [0.5, -1.0, 2.0],
    [1.25, 0.0, -0.5],
]
WEIGHTS_OUT_IN = [
    [0.25, 1.0, -2.0],
    [-1.0, 0.5, 0.75],
]
LOGITS = [
    [[0.2, 1.0, -0.5, 0.3], [0.7, -0.2, 0.1, 1.2], [1.1, 0.0, -0.7, 0.4]],
    [[-0.3, 0.5, 0.2, 0.0], [0.1, -0.4, 0.9, 0.2], [0.6, 0.3, -0.2, 0.1]],
]
LABELS = [[1, IGNORE_INDEX, 3], [0, 2, IGNORE_INDEX]]


def _manual_linear(
    inputs: list[list[float]], weights_out_in: list[list[float]]
) -> list[list[float]]:
    return [
        [
            math.fsum(inputs[row][inner] * weights_out_in[out][inner]
                      for inner in range(len(weights_out_in[out])))
            for out in range(len(weights_out_in))
        ]
        for row in range(len(inputs))
    ]


def _manual_loss_and_gradient(
    logits: list[list[list[float]]], labels: list[list[int]]
) -> tuple[float, list[list[list[float]]], int]:
    gradient = [
        [[0.0 for _ in row] for row in batch]
        for batch in logits
    ]
    losses: list[float] = []
    supervised = 0
    for batch_index, batch in enumerate(logits):
        for position, row in enumerate(batch):
            label = labels[batch_index][position]
            if label == IGNORE_INDEX:
                continue
            if not 0 <= label < len(row):
                raise ValueError("Synthetic label is outside the logits vocabulary.")
            maximum = max(row)
            exponents = [math.exp(value - maximum) for value in row]
            denominator = math.fsum(exponents)
            probabilities = [value / denominator for value in exponents]
            losses.append(
                maximum + math.log(denominator) - row[label]
            )
            supervised += 1
            gradient[batch_index][position] = [
                (probabilities[token] - int(token == label))
                for token in range(len(row))
            ]
    if supervised == 0:
        raise ValueError("Synthetic fixture has no supervised targets.")
    scale = 1 / supervised
    gradient = [
        [[value * scale for value in row] for row in batch]
        for batch in gradient
    ]
    return math.fsum(losses) * scale, gradient, supervised


def run_equivalence_check() -> dict[str, Any]:
    torch.set_num_threads(1)
    x = torch.tensor(INPUTS, dtype=torch.float64, device="cpu")
    weight = torch.tensor(WEIGHTS_OUT_IN, dtype=torch.float64, device="cpu")
    manual_projection = _manual_linear(INPUTS, WEIGHTS_OUT_IN)
    torch_projection = F.linear(x, weight)
    projection_errors = [
        abs(float(torch_projection[row, col]) - manual_projection[row][col])
        for row in range(len(INPUTS))
        for col in range(len(WEIGHTS_OUT_IN))
    ]

    manual_loss, manual_gradient, supervised = _manual_loss_and_gradient(LOGITS, LABELS)
    logits = torch.tensor(LOGITS, dtype=torch.float64, device="cpu", requires_grad=True)
    labels = torch.tensor(LABELS, dtype=torch.long, device="cpu")
    torch_loss = F.cross_entropy(
        logits.reshape(-1, logits.shape[-1]),
        labels.reshape(-1),
        ignore_index=IGNORE_INDEX,
        reduction="mean",
    )
    torch_loss.backward()
    torch_gradient = logits.grad.detach().tolist()
    gradient_errors = [
        abs(torch_gradient[b][t][v] - manual_gradient[b][t][v])
        for b in range(len(LOGITS))
        for t in range(len(LOGITS[b]))
        for v in range(len(LOGITS[b][t]))
    ]
    loss_error = abs(float(torch_loss.detach()) - manual_loss)
    max_projection_error = max(projection_errors)
    max_gradient_error = max(gradient_errors)
    passed = (
        all(
            math.isclose(
                float(torch_projection[row, col]),
                manual_projection[row][col],
                rel_tol=REL_TOLERANCE,
                abs_tol=ABS_TOLERANCE,
            )
            for row in range(len(INPUTS))
            for col in range(len(WEIGHTS_OUT_IN))
        )
        and math.isclose(
            float(torch_loss.detach()),
            manual_loss,
            rel_tol=REL_TOLERANCE,
            abs_tol=ABS_TOLERANCE,
        )
        and all(
            math.isclose(
                torch_gradient[b][t][v],
                manual_gradient[b][t][v],
                rel_tol=REL_TOLERANCE,
                abs_tol=ABS_TOLERANCE,
            )
            for b in range(len(LOGITS))
            for t in range(len(LOGITS[b]))
            for v in range(len(LOGITS[b][t]))
        )
    )
    return {
        "schema": "archon.synthetic-math-equivalence.v1",
        "classification": "narrow synthetic arithmetic equivalence; not model validation",
        "device": "cpu",
        "dtype": "float64",
        "linear": {
            "equation": "Y = X W^T; no bias",
            "input_shape": [2, 3],
            "weight_shape_out_in": [2, 3],
            "output_shape": [2, 2],
            "fixed_input": INPUTS,
            "fixed_weight": WEIGHTS_OUT_IN,
            "reference_output": manual_projection,
            "torch_output": torch_projection.tolist(),
            "max_absolute_error": max_projection_error,
        },
        "masked_cross_entropy": {
            "equation": "mean(-log softmax(Z)[Y]) over Y != -100",
            "logits_shape": [2, 3, 4],
            "labels_shape": [2, 3],
            "labels": LABELS,
            "supervised_positions": supervised,
            "loss_units": "nats per supervised token",
            "reference_loss": manual_loss,
            "torch_loss": float(torch_loss.detach()),
            "absolute_loss_error": loss_error,
            "reference_gradient_shape": [2, 3, 4],
            "torch_gradient_shape": list(logits.grad.shape),
            "max_absolute_gradient_error": max_gradient_error,
        },
        "tolerance": {
            "absolute": ABS_TOLERANCE,
            "relative": REL_TOLERANCE,
            "comparison": "math.isclose with the stated relative and absolute tolerances",
        },
        "result": "passed" if passed else "failed",
        "optimizer_updates": 0,
        "model_training": False,
        "model_inference": False,
        "heldout_test_used": False,
    }


if __name__ == "__main__":
    print(json.dumps(run_equivalence_check(), sort_keys=True, indent=2))
