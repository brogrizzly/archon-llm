"""Train three evidence-only candidates and score their frozen comparisons."""

import argparse
from dataclasses import asdict
import hashlib
import json
from pathlib import Path
import random
import re

import torch
import torch.nn.functional as F
from torch.nn.utils.rnn import pad_sequence

from archon.config import ModelConfig
from archon.model import ArchonDecoder
from .codec import Utf8ByteCodec
from .prepare import render_split, verify

CODEC = Utf8ByteCodec()
CONFIG = ModelConfig(2, 48, 96, 4, 2, 12, 258, 96)
SEEDS = (11, 22, 33)
STEPS = 600
BATCH = 24
CAP = 8


def prefix(prompt):
    return CODEC.encode(prompt + "\nA:", max_bytes=CONFIG.context_length - CAP - 1)[:-1]


def example(row):
    prompt = prefix(row["prompt"])
    answer = CODEC.encode(row["answer"])[1:]
    return (
        torch.tensor(prompt + answer[:-1]),
        torch.tensor([-100] * (len(prompt) - 1) + answer),
    )


def loss(model, rows):
    inputs, targets = zip(*rows)
    logits = model(pad_sequence(inputs, batch_first=True))
    labels = pad_sequence(targets, batch_first=True, padding_value=-100)
    return F.cross_entropy(logits.flatten(0, 1), labels.flatten())


@torch.inference_mode()
def predict(model, prompt):
    ids = prefix(prompt)
    generated = []
    reason = "cap"
    for _ in range(CAP):
        token = model(torch.tensor([ids]))[0, -1].argmax().item()
        if token == CODEC.eos_id:
            reason = "eos"
            break
        generated.append(token)
        ids.append(token)
    try:
        answer = CODEC.decode([CODEC.bos_id, *generated, CODEC.eos_id])
    except ValueError:
        return {"answer": None, "tokens": generated, "finish": "invalid_output"}
    return {"answer": answer, "tokens": generated, "finish": reason}


def train(seed, directory):
    torch.manual_seed(seed)
    rng = random.Random(seed)
    model = ArchonDecoder(CONFIG)
    with torch.no_grad():
        for parameter in model.parameters():
            if parameter.ndim > 1:
                parameter.normal_(0, 0.02)
    torch.save(model.state_dict(), directory / "start.pt")
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.002)
    training = [example(row) for row in render_split("train")]
    validation = [example(row) for row in render_split("validation")]
    best = float("inf")
    for step in range(1, STEPS + 1):
        model.train()
        optimizer.zero_grad()
        loss(model, rng.choices(training, k=BATCH)).backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1)
        optimizer.step()
        if step % 50 == 0:
            model.eval()
            with torch.no_grad():
                score = loss(model, validation).item()
            if score < best:
                best = score
                torch.save(model.state_dict(), directory / "selected.pt")
                (directory / "selection.json").write_text(
                    json.dumps(dict(step=step, loss=score))
                )


def evaluate(directory, label):
    file = directory / (label + ".pt")
    model = ArchonDecoder(CONFIG)
    model.load_state_dict(torch.load(file, map_location="cpu", weights_only=True))
    model.eval()
    results = []
    pairs = {}
    for row in render_split("test"):
        result = predict(model, row["prompt"])
        actual = result["answer"]
        correct = actual is not None and actual.strip() == row["answer"]
        pairs.setdefault(row["pair"], []).append(correct)
        results.append(
            {**row, **result, "expected": row["answer"], "correct": correct}
        )
    return dict(
        digest=hashlib.sha256(file.read_bytes()).hexdigest(),
        cases=results,
        correct=sum(r["correct"] for r in results),
        pairs=sum(map(all, pairs.values())),
        empty=sum(r["answer"] == "" for r in results),
        invented=sum(
            r["expected"] == "unknown"
            and bool(re.search(r"[0-9]", r["answer"] or ""))
            for r in results
        ),
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    out = parser.parse_args().output
    verify()
    out.mkdir(parents=True, exist_ok=False)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    for seed in SEEDS:
        directory = out / str(seed)
        directory.mkdir()
        train(seed, directory)
    champion = min(
        SEEDS,
        key=lambda seed: json.loads((out / str(seed) / "selection.json").read_text())[
            "loss"
        ],
    )
    report = dict(
        preview_seed=champion,
        config=asdict(CONFIG),
        codec=CODEC.format,
        torch=str(torch.__version__),
        steps=STEPS,
        batch=BATCH,
        seeds={},
    )
    for seed in SEEDS:
        report["seeds"][seed] = {
            label: evaluate(out / str(seed), label) for label in ("start", "selected")
        }
    (out / "results.json").write_text(json.dumps(report, indent=2))
    print("Validation-selected preview seed:", champion)
    for seed, records in report["seeds"].items():
        print(seed, records["selected"]["pairs"], "pairs;", records["selected"]["invented"], "invented")


if __name__ == "__main__":
    main()
