"""Check that held-out short evaluations fit the public pilot's token budget."""

import json
from pathlib import Path
import unittest

from archon.tokenizer import ByteBPE


ROOT = Path(__file__).resolve().parents[2]
PILOT = ROOT / "archon/checkpoints/pilot-smoke-test"
CASES = ROOT / "evals/short/prompts.jsonl"
GENERATION_CAP = 8


class ShortPromptTests(unittest.TestCase):
    def test_pairs_fit_with_room_for_answers(self):
        tokenizer = ByteBPE.load(PILOT / "tokenizer.json")
        manifest = json.loads((PILOT / "manifest.json").read_text())
        limit = manifest["model_config"]["context_length"]
        cases = [json.loads(line) for line in CASES.read_text().splitlines()]
        self.assertEqual(len(cases), 8)
        self.assertEqual(len({case["id"] for case in cases}), len(cases))
        self.assertEqual(len({case["prompt"] for case in cases}), len(cases))
        for case in cases:
            with self.subTest(case=case["id"]):
                prompt_ids = tokenizer.encode(case["prompt"])[:-1]
                answer_with_eos = tokenizer.encode(case["expected"])[1:]
                self.assertLessEqual(len(prompt_ids) + GENERATION_CAP, limit)
                self.assertLessEqual(len(answer_with_eos), GENERATION_CAP)
