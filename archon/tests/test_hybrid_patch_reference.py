import math
import unittest

from archon.hybrid_patch_reference import entropy_bits, partition, preflight


class HybridPatchReferenceTests(unittest.TestCase):
    certain = [1.0]+[0.0]*255
    uniform = [1/256]*256

    def test_entropy_known_distributions(self):
        self.assertEqual(entropy_bits(self.certain),0)
        self.assertEqual(entropy_bits(self.uniform),8)
        self.assertEqual(entropy_bits([0.5,0.5]+[0.0]*254),1)

    def test_entropy_invalid_distributions(self):
        for p in ([1.0], [0.0]*256, [math.nan]+[0.0]*255,
                  [-1.0,2.0]+[0.0]*254,[True]+[0]*255):
            with self.subTest(first=p[0]):
                with self.assertRaises(ValueError):
                    entropy_bits(p)

    def test_low_entropy_forces_maximum_patch(self):
        r=partition(b"123456789",lambda _:self.certain,threshold_bits=4,max_bytes=4)
        self.assertEqual([(p.start,p.end,p.boundary) for p in r],
                         [(0,4,"max_bytes"),(4,8,"max_bytes"),(8,9,"end")])

    def test_high_entropy_splits_at_minimum(self):
        r=partition(b"1234567",lambda _:self.uniform,threshold_bits=4,min_bytes=2,max_bytes=4)
        self.assertEqual([p.end-p.start for p in r],[2,2,2,1])

    def test_prefix_only_callback_and_future_suffix_invariance(self):
        seen=[]
        def predict(prefix):
            seen.append(prefix)
            return self.uniform if prefix.endswith(b"2") else self.certain
        a=partition(b"1234xx",predict,threshold_bits=4,max_bytes=4)
        self.assertTrue(all(b"1234xx".startswith(p) and len(p)<6 for p in seen))
        b=partition(b"1234zz",predict,threshold_bits=4,max_bytes=4)
        self.assertEqual([(p.start,p.end) for p in a if p.end<=4],
                         [(p.start,p.end) for p in b if p.end<=4])

    def test_utf8_bytes_reconstruct_even_split_mid_character(self):
        raw="é🐐".encode("utf-8")
        spans=partition(raw,lambda _:self.uniform,threshold_bits=4,max_bytes=4)
        self.assertEqual(b"".join(raw[p.start:p.end] for p in spans),raw)
        self.assertEqual(len(spans),len(raw))

    def test_empty_and_invalid_bounds(self):
        self.assertEqual(partition(b"",lambda _:self.uniform,threshold_bits=4),())
        for raw, t, m, M in [(b"a",math.nan,1,4),(b"a",4,0,4),
                             (b"a",4,5,4),(b"x"*257,4,1,8)]:
            with self.assertRaises(ValueError):
                partition(raw,lambda _:self.uniform,threshold_bits=t,min_bytes=m,max_bytes=M)

    def test_reference_is_not_model_evidence(self):
        r=preflight()
        self.assertEqual(r["low_entropy_patch_lengths"],[4,4])
        self.assertEqual(r["high_entropy_patch_lengths"],[1]*8)
        self.assertFalse(r["learned_predictor"])
        self.assertFalse(r["g4lo_invoked"])
        self.assertIsNone(r["model_accuracy"])
        self.assertEqual(r["optimizer_steps"],0)


if __name__ == "__main__":
    unittest.main()
