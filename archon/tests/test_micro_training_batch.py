from dataclasses import replace
import unittest

from archon.micro_correctness import build_splits, load_pinned_bpe
from archon.micro_training_batch import IGNORE_INDEX, OBJECTIVES, prepare_batch, preflight
from archon.tokenizer import Utf8ByteCodec


class MicroTrainingBatchTests(unittest.TestCase):
    def setUp(self):
        self.splits = build_splits()
        self.codec = Utf8ByteCodec()

    def test_shift_and_eos(self):
        row = self.splits["overfit"][0]
        full = self.codec.encode(row.training_text)
        batch = prepare_batch([row], self.codec, OBJECTIVES[0])
        self.assertEqual(batch.input_ids[0][:len(full)-1], tuple(full[:-1]))
        self.assertEqual(batch.labels[0][:len(full)-1], tuple(full[1:]))
        self.assertEqual(batch.labels[0][len(full)-2], self.codec.eos_id)
        self.assertEqual(batch.supervised_tokens, len(full)-1)

    def test_answer_only_first_suffix_and_eos(self):
        row = next(r for r in self.splits["overfit"] if r.category == "addition")
        full = self.codec.encode(row.training_text)
        prefix = self.codec.encode(row.prompt)[:-1]
        start = len(prefix)-1
        batch = prepare_batch([row], self.codec, OBJECTIVES[1])
        self.assertEqual(batch.labels[0][:start], (IGNORE_INDEX,)*start)
        self.assertEqual(batch.labels[0][start:len(full)-1], tuple(full[len(prefix):]))
        self.assertEqual(batch.supervised_tokens, len(full)-len(prefix))

    def test_full_and_answer_objectives_same_inputs(self):
        for codec in (self.codec, load_pinned_bpe()):
            a, b = [prepare_batch(self.splits["overfit"], codec, o) for o in OBJECTIVES]
            self.assertEqual(a.input_ids,b.input_ids)
            self.assertEqual(a.real_positions,b.real_positions)
            self.assertEqual(a.answer_suffix_tokens,b.supervised_tokens)
            self.assertGreater(a.supervised_tokens,b.supervised_tokens)

    def test_padding_is_not_supervised(self):
        for objective in OBJECTIVES:
            batch = prepare_batch(self.splits["overfit"],self.codec,objective)
            for ids, labels, positions in zip(batch.input_ids,batch.labels,batch.real_positions):
                self.assertEqual(len(ids),64)
                self.assertEqual(len(labels),64)
                self.assertEqual(len(positions),64)
                self.assertTrue(all(y == IGNORE_INDEX for y,p in zip(labels,positions) if not p))

    def test_development_and_modified_training_row_rejected(self):
        for name in ("dev_pair","dev_template","dev_length"):
            with self.assertRaises(ValueError):
                prepare_batch([self.splits[name][0]],self.codec,OBJECTIVES[0])
        with self.assertRaises(ValueError):
            prepare_batch([replace(self.splits["overfit"][0],target="999")],self.codec,OBJECTIVES[0])

    def test_invalid_objective_context_and_empty_batch(self):
        for objective, context in [("other",64),(OBJECTIVES[0],True),
                                   (OBJECTIVES[0],65),(OBJECTIVES[0],1)]:
            with self.subTest(objective=objective, context=context):
                with self.assertRaises(ValueError):
                    prepare_batch(self.splits["overfit"],self.codec,objective,context)
        with self.assertRaises(ValueError):
            prepare_batch([],self.codec,OBJECTIVES[0])

    def test_repetition_counts_exposure(self):
        r=self.splits["overfit"][0]
        a=prepare_batch([r],self.codec,OBJECTIVES[1])
        b=prepare_batch([r,r],self.codec,OBJECTIVES[1])
        self.assertEqual(b.supervised_tokens,2*a.supervised_tokens)

    def test_preflight_expected_counts(self):
        r=preflight()
        self.assertEqual(r["results"]["pinned-bpe-320"]["overfit"]["full_supervised_labels"],256)
        self.assertEqual(r["results"]["existing-utf8-byte-258"]["overfit"]["full_supervised_labels"],280)
        for value in r["results"].values():
            self.assertEqual(value["overfit"]["answer_only_supervised_labels"],48)
            self.assertEqual(value["train"]["answer_only_supervised_labels"],284)
        self.assertEqual(r["optimizer_steps"],0)
        self.assertEqual(r["inference_calls"],0)
        self.assertFalse(r["training_authorized"])
        self.assertFalse(r["heldout_test_used"])
        self.assertIsNone(r["model_accuracy"])


if __name__ == "__main__":
    unittest.main()
