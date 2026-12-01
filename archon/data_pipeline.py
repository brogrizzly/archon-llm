"""Deterministic corpus loading, splitting, and content digests."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
from typing import Literal, TypedDict


type SplitName = Literal["train", "validation", "test"]


class SplitFileInput(TypedDict):
    path: str
    expected_ids: list[int]


class ExplicitCorpusInput(TypedDict):
    mode: Literal["explicit"]
    train: SplitFileInput
    validation: SplitFileInput
    test: SplitFileInput


@dataclass(frozen=True)
class CorpusSplits:
    train: list[str]
    validation: list[str]
    test: list[str]
    corpus_sha256: str
    split_file_sha256: dict[SplitName, str] | None = None


def load_explicit_splits(data: ExplicitCorpusInput, root: Path) -> CorpusSplits:
    """Read preassigned UTF-8 JSONL partitions and verify their IDs."""
    if not isinstance(data, dict):
        raise ValueError("Explicit corpus input must be an object.")

    split_names: tuple[SplitName, ...] = ("train", "validation", "test")
    if set(data) != {"mode", *split_names}:
        raise ValueError("Explicit corpus input requires mode, train, validation, and test.")

    partitions: dict[SplitName, list[str]] = {}
    digests: dict[SplitName, str] = {}
    seen_ids: set[int] = set()
    seen_texts: set[str] = set()

    for name in split_names:
        entry = data[name]
        if not isinstance(entry, dict) or set(entry) != {"path", "expected_ids"}:
            raise ValueError(f"{name}: specify path and expected_ids.")

        path_value = entry["path"]
        if not isinstance(path_value, str) or not path_value.strip():
            raise ValueError(f"{name}: path must be a non-empty string.")

        expected = entry["expected_ids"]
        if (
            not isinstance(expected, list)
            or not expected
            or any(type(record_id) is not int or record_id < 1 for record_id in expected)
        ):
            raise ValueError(
                f"{name}: expected_ids must be a non-empty list of positive integers."
            )
        if len(set(expected)) != len(expected):
            raise ValueError(f"{name}: expected_ids contains a duplicate.")

        raw_bytes = (root / path_value).read_bytes()
        try:
            raw_text = raw_bytes.decode("utf-8")
        except UnicodeDecodeError as error:
            raise ValueError(f"{name}: split file must be valid UTF-8.") from error

        records: dict[int, str] = {}
        for line_number, line in enumerate(raw_text.split("\n"), 1):
            if not line.strip():
                continue
            location = f"{name} line {line_number}"
            try:
                record = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"{location}: invalid JSON.") from error
            if not isinstance(record, dict) or set(record) != {"id", "text"}:
                raise ValueError(f"{location}: record must have id and text fields.")

            record_id, text = record["id"], record["text"]
            if type(record_id) is not int or record_id < 1:
                raise ValueError(f"{location}: id must be a positive integer.")
            if not isinstance(text, str) or not text.strip():
                raise ValueError(f"{location}: text must be a non-empty string.")
            try:
                text.encode("utf-8")
            except UnicodeEncodeError as error:
                raise ValueError(f"{location}: text contains invalid Unicode.") from error
            if record_id in seen_ids:
                raise ValueError(f"{location}: duplicate record ID {record_id}.")
            if text in seen_texts:
                raise ValueError(f"{location}: duplicate record text.")

            seen_ids.add(record_id)
            seen_texts.add(text)
            records[record_id] = text

        missing = sorted(set(expected) - records.keys())
        unexpected = sorted(records.keys() - set(expected))
        if missing or unexpected:
            raise ValueError(f"{name}: missing IDs {missing}; unexpected IDs {unexpected}.")

        partitions[name] = list(records.values())
        digests[name] = hashlib.sha256(raw_bytes).hexdigest()

    corpus_digest = hashlib.sha256("\n".join(digests.values()).encode("ascii")).hexdigest()
    return CorpusSplits(
        train=partitions["train"],
        validation=partitions["validation"],
        test=partitions["test"],
        corpus_sha256=corpus_digest,
        split_file_sha256=digests,
    )


def load_and_split(
    path: Path,
    seed: int,
    train_fraction: float,
    validation_fraction: float,
    test_fraction: float,
) -> CorpusSplits:
    if any(fraction <= 0 for fraction in (train_fraction, validation_fraction, test_fraction)):
        raise ValueError("Every corpus split must have a positive fraction.")
    if abs(train_fraction + validation_fraction + test_fraction - 1.0) > 1e-9:
        raise ValueError("Train, validation, and test fractions must sum to one.")
    raw_bytes = path.read_bytes()
    records = [
        line.strip()
        for line in raw_bytes.decode("utf-8").splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]
    if len(records) < 10:
        raise ValueError("Pilot corpus must contain at least ten non-empty records.")
    if len(set(records)) != len(records):
        raise ValueError("Duplicate corpus records are not allowed in the pilot.")

    ordered = sorted(
        enumerate(records),
        key=lambda item: hashlib.sha256(
            f"{seed}:{item[0]}:{item[1]}".encode("utf-8")
        ).hexdigest(),
    )
    train_count = max(1, int(len(ordered) * train_fraction))
    validation_count = max(1, int(len(ordered) * validation_fraction))
    if train_count + validation_count >= len(ordered):
        raise ValueError("Corpus is too small for non-empty validation and test splits.")
    train_records = ordered[:train_count]
    validation_records = ordered[train_count : train_count + validation_count]
    test_records = ordered[train_count + validation_count :]

    return CorpusSplits(
        train=[record for _, record in train_records],
        validation=[record for _, record in validation_records],
        test=[record for _, record in test_records],
        corpus_sha256=hashlib.sha256(raw_bytes).hexdigest(),
    )
