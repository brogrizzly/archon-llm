"""AMC-001 deterministic mechanics; no model import, training or holdout."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from archon.micro_correctness import (
    build_splits, codec_preflight, fixture_bytes, load_pinned_bpe, main,
    pair_key, reference, report, score_completed,
)


class MicroCorrectnessTests(unittest.TestCase):
    def setUp(self):
        self.splits = build_splits()

    def test_overfit_exactly_16_and_balanced(self):
        rows = self.splits["overfit"]
        self.assertEqual(len(rows), 16)
        self.assertEqual(sum(r.category == "addition" for r in rows), 8)
        self.assertEqual(sum(r.category == "recognition" for r in rows), 8)
        self.assertEqual(len({r.prompt for r in rows}), 16)

    def test_arithmetic_independent_of_fixture_serialization(self):
        for rows in self.splits.values():
            for row in rows:
                expected = str(sum(row.operands)) if row.category == "addition" else str(row.operands[0])
                self.assertEqual(row.target, expected)

    def test_wrong_inputs_rejected(self):
        for category, operands in [("addition", (True, 1)), ("addition", (-1, 0)),
                                    ("recognition", (100,)), ("addition", (1,)), ("unknown", ())]:
            with self.subTest(category=category, operands=operands):
                with self.assertRaises(ValueError):
                    reference(category, operands)

    def test_commutative_groups_separate(self):
        train = {pair_key(r.operands) for r in self.splits["train"] if r.category == "addition"}
        dev = {pair_key(r.operands) for r in self.splits["dev_pair"]}
        self.assertEqual(len(train), 40)
        self.assertEqual(len(dev), 15)
        self.assertFalse(train & dev)
        self.assertTrue({pair_key(r.operands) for r in self.splits["overfit"] if r.category == "addition"} <= train)

    def test_template_axis(self):
        train = {r.operands for r in self.splits["train"]}
        dev = {r.operands for r in self.splits["dev_template"]}
        self.assertEqual(train, dev)
        self.assertFalse({r.prompt for r in self.splits["train"]} &
                         {r.prompt for r in self.splits["dev_template"]})

    def test_length_axis(self):
        self.assertTrue(all(max(r.operands) <= 9 for r in self.splits["train"]))
        self.assertTrue(all(min(r.operands) >= 10 for r in self.splits["dev_length"]))

    def test_development_prompts_do_not_overlap_training(self):
        training = {r.prompt for r in self.splits["train"] + self.splits["overfit"]}
        for name, rows in self.splits.items():
            self.assertEqual(len({r.prompt for r in rows}), len(rows))
            if name.startswith("dev_"):
                self.assertFalse(training & {r.prompt for r in rows})

    def test_deterministic_bytes(self):
        self.assertEqual({n: fixture_bytes(v) for n, v in self.splits.items()},
                         {n: fixture_bytes(v) for n, v in build_splits().items()})

    def test_strict_eos_integer_scoring(self):
        for output, finish, valid, correct in [
            (" 7\n", "eos", True, True), ("8", "eos", True, False),
            ("answer: 7", "eos", False, False), ("7", "length", False, False),
            ("07", "eos", False, False), ("７", "eos", False, False),
            ("7.0", "eos", False, False), (None, "error", False, False),
        ]:
            with self.subTest(output=output, finish=finish):
                self.assertEqual(score_completed(output, finish, "7"),
                                 {"valid_integer_completion": valid, "exact_correct": correct})

    def test_pinned_bpe_and_utf8_roundtrip(self):
        audit = codec_preflight(self.splits, load_pinned_bpe())
        self.assertEqual(audit["bpe_merge_count"], 62)
        self.assertEqual(audit["digit_containing_bpe_merges"], 0)
        self.assertEqual(audit["digit_probe_ids"]["123"], [256,49,50,51,257])
        self.assertEqual(audit["fixture_rows_compared"], sum(map(len,self.splits.values())))

    def test_wrong_tokenizer_pin_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "tokenizer.json"
            path.write_text("{}")
            with self.assertRaises(ValueError):
                load_pinned_bpe(path)

    def test_no_training_or_final_holdout_claim(self):
        evidence = report()
        self.assertFalse(evidence["training_authorized"])
        self.assertFalse(evidence["heldout_test_used"])
        self.assertFalse(evidence["final_test_generated"])
        self.assertEqual(evidence["optimizer_steps"], 0)
        self.assertEqual(evidence["inference_calls"], 0)
        self.assertIsNone(evidence["accuracy"])

    def test_public_historical_prompt_overlap(self):
        from archon.audit_micro_historical_overlap import audit
        result = audit()
        self.assertEqual(result["historical_prompts"], 100)
        self.assertEqual(result["exact_framed_or_unframed_overlap"], 0)
        self.assertFalse(result["heldout_test_used"])

    def test_generator_fails_closed_on_existing_directory(self):
        with tempfile.TemporaryDirectory() as tmp:
            with patch("sys.argv", ["micro_correctness", "--output-dir", tmp]):
                with self.assertRaises(FileExistsError):
                    main()


if __name__ == "__main__":
    unittest.main()
