"""Boundary and hostile-input checks added after the 31 December mutation run.

Synthetic inputs only. No model, optimizer, generation, development split or
held-out data. The expected fixture digest is the already-registered one.
"""
import hashlib
import json
import math
import tempfile
import unittest
from pathlib import Path

from archon import hybrid_patch_reference as hybrid
from archon import micro_correctness as micro
from archon.tokenizer import (
    BOS_ID,
    EOS_ID,
    UTF8_BYTE_BOS_ID,
    UTF8_BYTE_EOS_ID,
    ByteBPE,
    Utf8ByteCodec,
)

FROZEN_OVERFIT_SHA256 = "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c"
UNIFORM = [1 / 256] * 256
CERTAIN = [1.0] + [0.0] * 255


class FrozenFixture(unittest.TestCase):
    def test_overfit_split_is_byte_identical_to_registration(self):
        blob = micro.fixture_bytes(micro.build_overfit_split())
        self.assertEqual(len(blob), 3192)
        self.assertEqual(hashlib.sha256(blob).hexdigest(), FROZEN_OVERFIT_SHA256)

    def test_fixture_rows_are_immutable(self):
        row = micro.build_overfit_split()[0]
        with self.assertRaises(AttributeError):
            row.target = "9"

    def test_reference_bounds_and_types(self):
        self.assertEqual(micro.reference("addition", (99, 99)), "198")
        self.assertEqual(micro.reference("recognition", (0,)), "0")
        for operands in ((100,), (-1,), (True,), (1.0,)):
            with self.assertRaises(ValueError):
                micro.reference("recognition", operands)

    def test_scorer_rejects_hostile_completions(self):
        for output in ("7 ", "07", "-7", "+7", "7.0", "７", "7\x00", "7\n7", "", None):
            score = micro.score_completed(output, "eos", "7")
            self.assertEqual(score["exact_correct"], output == "7 ", repr(output))
        for reason in ("length", "error", "EOS", ""):
            self.assertFalse(micro.score_completed("7", reason, "7")["exact_correct"])


class ByteStream(unittest.TestCase):
    def decode(self, ids, **kwargs):
        decoder = Utf8ByteCodec().stream_decoder(**kwargs)
        return decoder.feed(ids)

    def test_byte_alphabet_edges(self):
        self.assertEqual(self.decode([UTF8_BYTE_BOS_ID, 0, 127, UTF8_BYTE_EOS_ID]), "\x00\x7f")
        for bad in (-1, 258, True, "65"):
            with self.assertRaises(ValueError):
                self.decode([UTF8_BYTE_BOS_ID, bad])

    def test_byte_limit_is_inclusive_and_enforced(self):
        self.assertEqual(self.decode([UTF8_BYTE_BOS_ID, 65, 66], max_bytes=2), "AB")
        with self.assertRaises(ValueError):
            self.decode([UTF8_BYTE_BOS_ID, 65, 66, 67], max_bytes=2)

    def test_nothing_follows_eos(self):
        with self.assertRaises(ValueError):
            self.decode([UTF8_BYTE_BOS_ID, UTF8_BYTE_EOS_ID, 65])


class BpeHostilePayloads(unittest.TestCase):
    def setUp(self):
        self.bpe = micro.load_pinned_bpe()
        self.payload = self.bpe.to_dict()

    def load_payload(self, payload):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "tokenizer.json"
            path.write_text(json.dumps(payload), encoding="utf-8")
            return ByteBPE.load(path)

    def test_save_load_round_trip_into_new_directory(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "a" / "b" / "tokenizer.json"
            self.bpe.save(path)
            self.bpe.save(path)  # an existing directory is allowed
            self.assertEqual(ByteBPE.load(path).to_dict(), self.payload)

    def test_boolean_or_wrong_special_ids_are_rejected(self):
        for key in ("bos_id", "eos_id"):
            for value in (float(self.payload[key]), self.payload[key] + 1):
                with self.assertRaises(ValueError):
                    self.load_payload({**self.payload, key: value})

    def test_vocabulary_size_must_be_an_exact_integer(self):
        for value in (float(self.payload["vocab_size"]), self.payload["vocab_size"] + 1):
            with self.assertRaises(ValueError):
                self.load_payload({**self.payload, "vocab_size": value})

    def test_forward_special_and_negative_merge_references_are_rejected(self):
        first = self.payload["merges"][0]
        for bad in (-1, first[2], BOS_ID, EOS_ID):
            merges = [[bad, first[1], first[2]]]
            with self.assertRaises(ValueError):
                self.load_payload({**self.payload, "merges": merges,
                                   "vocab_size": first[2] + 1})

    def test_decode_vocabulary_edges(self):
        size = len(self.bpe.token_bytes)
        self.assertEqual(self.bpe.decode([BOS_ID, 0, EOS_ID]), "\x00")
        for bad in (-1, size, True):
            with self.assertRaises(ValueError):
                self.bpe.decode([BOS_ID, bad])
            with self.assertRaises(ValueError):
                self.bpe.stream_decoder().feed([BOS_ID, bad])


class PatchPartition(unittest.TestCase):
    def split(self, raw, predictor=CERTAIN, **kwargs):
        options = {"threshold_bits": 4, "max_bytes": 4, **kwargs}
        return hybrid.partition(raw, lambda _: predictor, **options)

    def test_size_limits_are_inclusive(self):
        self.assertEqual(self.split(b"a" * hybrid.MAX_BYTES)[-1].end, 256)
        self.assertEqual(self.split(b"a" * 40, max_bytes=32)[0].end, 32)
        for kwargs in ({"max_bytes": 33}, {"min_bytes": 0}, {"min_bytes": 5}):
            with self.assertRaises(ValueError):
                self.split(b"abc", **kwargs)
        with self.assertRaises(ValueError):
            self.split(b"a" * 257)

    def test_threshold_edges(self):
        self.assertEqual(len(self.split(b"abcd", UNIFORM, threshold_bits=8)), 4)
        self.assertEqual(len(self.split(b"abcd", CERTAIN, threshold_bits=0)), 4)
        for bad in (-0.1, 8.1, math.nan, math.inf):
            with self.assertRaises(ValueError):
                self.split(b"abcd", threshold_bits=bad)

    def test_invalid_probability_vectors(self):
        for vector in ([1.0], [2.0, -1.0] + [0.0] * 254, [math.nan] + [0.0] * 255):
            with self.assertRaises(ValueError):
                hybrid.entropy_bits(vector)

    def test_preflight_record(self):
        record = hybrid.preflight()
        self.assertEqual(json.loads(json.dumps(record))["input_bytes"], 8)
        self.assertEqual(record["threshold_bits"], 4)
        self.assertEqual(record["certain_entropy_bits"], 0)
        self.assertEqual(record["uniform_entropy_bits"], 8)
        self.assertEqual(record["low_entropy_patch_lengths"], [4, 4])
        self.assertEqual(record["high_entropy_patch_lengths"], [1] * 8)
        for key in ("learned_predictor", "latent_model", "training_authorized",
                    "g4lo_invoked", "heldout_test_used"):
            self.assertIs(record[key], False, key)
        self.assertEqual((record["optimizer_steps"], record["inference_calls"]), (0, 0))


if __name__ == "__main__":
    unittest.main()
