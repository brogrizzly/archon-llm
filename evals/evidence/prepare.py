"""Recreate the frozen, project-authored synthetic evidence splits."""

import hashlib
import json
import random
from pathlib import Path

DATA_SEED = 1202
FAMILIES = {
    "train": [
        "tray {tag}: {value} eggs{end} how many eggs?",
        "box {tag} holds {value} pins{end} pin count?",
        "log {tag} lists {value} cups{end} cups?",
        "beans: {value}{end} bag {tag}. bean count?",
        "pots={value}{end} bench {tag}. how many pots?",
        "bay {tag}. count of nuts: {value}{end} nuts?",
        "record {tag} | tiles {value}{end} tile count?",
        "seeds {value}{end} row {tag}. seeds?",
    ],
    "validation": [
        "rack {tag} carries {value} jars{end} how many jars?",
        "pegs {value}{end} drawer {tag}. peg count?",
    ],
    "test": [
        "shelf {tag} contains {value} cans{end} cans?",
        "bolts {value}{end} bin {tag}. how many bolts?",
    ],
}
PAIRS_PER_FAMILY = {"train": 64, "validation": 12, "test": 5}


def render_split(split):
    rng = random.Random(f"{DATA_SEED}-{split}")
    rows = []
    for family, template in enumerate(FAMILIES[split]):
        for index in range(PAIRS_PER_FAMILY[split]):
            # The serial number is present in both members of every pair.
            tag = 100 + index
            count = 0 if index == 0 else rng.randrange(1, 21)
            ending = [".", "!", "", ";"][index % 4]
            missing = ["unlisted", "?", "unspecified", "—"][index % 4]
            for value, answer in [(str(count), str(count)), (missing, "unknown")]:
                rows.append(
                    dict(
                        pair=f"{split}-{family}-{index}",
                        family=template,
                        prompt=template.format(tag=tag, value=value, end=ending),
                        answer=answer,
                    )
                )
    return rows


def split_bytes(split):
    rows = render_split(split)
    return "".join(
        json.dumps(row, ensure_ascii=False) + "\n" for row in rows
    ).encode()


def verify():
    manifest = json.loads(Path(__file__).with_name("freeze.json").read_text())
    prompts = set()
    families = set()
    for split, templates in FAMILIES.items():
        assert not families.intersection(templates)
        families.update(templates)
        rows = render_split(split)
        assert len(rows) == manifest[split]["records"]
        assert hashlib.sha256(split_bytes(split)).hexdigest() == manifest[split]["sha256"]
        for row in rows:
            assert row["prompt"] not in prompts
            prompts.add(row["prompt"])
            # BOS, fixed answer cue, eight output bytes including room for EOS.
            assert 1 + len((row["prompt"] + "\nA:").encode()) + 8 <= 96


if __name__ == "__main__":
    verify()
    print("Verified frozen train, validation and test records.")
