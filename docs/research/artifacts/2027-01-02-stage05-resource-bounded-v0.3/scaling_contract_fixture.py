"""Synthetic Stage 05 scaling canaries. No Archon imports, models or data."""
import math
import unittest
from fractions import Fraction

UNITS = ("parameter", "parameter", "J", "byte", "s", "byte")
I6 = tuple(tuple(float(i == j) for j in range(6)) for i in range(6))


def finite(x):
    if type(x) not in (int, float) or not math.isfinite(x):
        raise ValueError("finite numeric value required")
    return float(x)


def normalize(values, scales, units, scale_units, *, signed=False):
    """Strict six-axis arithmetic only; units must already be canonical."""
    if not all(len(x) == 6 for x in (values, scales, units, scale_units)):
        raise ValueError("shape")
    if tuple(units) != tuple(scale_units):
        raise ValueError("unit mismatch")
    result = []
    for value, scale, unit in zip(values, scales, units):
        if type(unit) is not str or not unit:
            raise ValueError("unit")
        value, scale = finite(value), finite(scale)
        if scale <= 0 or (not signed and value < 0):
            raise ValueError("domain")
        result.append(finite(value / scale))
    return tuple(result)


def distance(q, g=I6):
    """Fixed-size SPD canary, not a certified numerical metric validator."""
    if len(q) != 6 or len(g) != 6 or any(len(row) != 6 for row in g):
        raise ValueError("shape")
    q = tuple(map(finite, q))
    g = tuple(tuple(map(finite, row)) for row in g)
    if any(g[i][j] != g[j][i] for i in range(6) for j in range(6)):
        raise ValueError("symmetry")
    # Cholesky using an explicit small-fixture pivot floor. No condition
    # certificate; later registered general-matrix analysis is separate.
    l = [[0.0] * 6 for _ in range(6)]
    for i in range(6):
        for j in range(i + 1):
            s = finite(g[i][j] - math.fsum(l[i][k] * l[j][k] for k in range(j)))
            if i == j:
                if s <= 1e-12:
                    raise ValueError("nonpositive/near-zero pivot")
                l[i][j] = math.sqrt(s)
            else:
                l[i][j] = finite(s / l[j][j])
    return finite(math.hypot(*(math.fsum(l[i][j] * q[i] for i in range(j, 6))
                              for j in range(6))))


def reciprocal_distance(q):
    d = distance(q)
    if d == 0:
        raise ValueError("zero denominator")
    return finite(1 / d)


def hard_axes_pass(q, caps):
    if len(q) != 6 or len(caps) != 6:
        raise ValueError("shape")
    q, caps = tuple(map(finite, q)), tuple(map(finite, caps))
    if any(x < 0 for x in caps):
        raise ValueError("cap")
    return all(abs(x) <= cap for x, cap in zip(q, caps))


class ScalingCanaries(unittest.TestCase):
    def test_345(self):
        units = ("m", "m", "fixture", "fixture", "fixture", "fixture")
        q = normalize((3, 4, 0, 0, 0, 0), (1,)*6, units, units, signed=True)
        self.assertEqual(q, (3, 4, 0, 0, 0, 0))
        self.assertEqual(distance(q), 5)

    def test_unit_conversion_invariance(self):
        m = ("m",)*6
        cm = ("cm",)*6
        self.assertEqual(normalize((3, 4, 0, 0, 0, 0), (1,)*6, m, m),
                         normalize((300, 400, 0, 0, 0, 0), (100,)*6, cm, cm))

    def test_profile(self):
        q = normalize((math.hypot(3, 4), .002, 2, 512, .3, 100),
                      (10, .01, 5, 1024, 1, 1000), UNITS, UNITS)
        self.assertEqual(q, (.5, .2, .4, .5, .3, .1))
        self.assertAlmostEqual(distance(q), math.sqrt(.8), places=14)

    def test_missing_telemetry(self):
        with self.assertRaises(ValueError):
            normalize((5, .002, None, 512, .3, 100), (1,)*6, UNITS, UNITS)

    def test_bad_scales(self):
        for x in (0, -1, float("inf"), float("nan"), True):
            with self.subTest(x=x), self.assertRaises(ValueError):
                normalize((1,)*6, (x, 1, 1, 1, 1, 1), UNITS, UNITS)

    def test_invalid_values(self):
        for x in (float("inf"), float("nan"), True, "1", -1):
            with self.subTest(x=x), self.assertRaises(ValueError):
                normalize((x, 1, 1, 1, 1, 1), (1,)*6, UNITS, UNITS)

    def test_unit_mismatch(self):
        with self.assertRaises(ValueError):
            normalize((1,)*6, (1,)*6, UNITS, ("s",)*6)

    def test_shape(self):
        with self.assertRaises(ValueError):
            normalize((1,)*5, (1,)*6, UNITS, UNITS)

    def test_zero_norm_vs_division(self):
        self.assertEqual(distance((0,)*6), 0)
        with self.assertRaises(ValueError):
            reciprocal_distance((0,)*6)

    def test_bad_metric(self):
        for x in (0, -1, float("nan")):
            g = [list(row) for row in I6]
            g[0][0] = x
            with self.subTest(x=x), self.assertRaises(ValueError):
                distance((1,)*6, g)
        g = [list(row) for row in I6]
        g[0][1] = .2
        with self.assertRaises(ValueError):
            distance((1,)*6, g)

    def test_weighted_metric_cannot_override_hard_axis(self):
        g = [list(row) for row in I6]
        g[0][0] = .01
        q = (2, 0, 0, 0, 0, 0)
        self.assertAlmostEqual(distance(q, g), .2)
        self.assertFalse(hard_axes_pass(q, (1,)*6))
        self.assertTrue(hard_axes_pass((1,)*6, (1,)*6))

    def test_uncertainty_arithmetic_only(self):
        b = Fraction(0)
        bounds = []
        for _ in range(3):
            b = 2 * b + Fraction(1, 1000)
            bounds.append(b)
        self.assertEqual(bounds, [Fraction(1, 1000), Fraction(3, 1000),
                                  Fraction(7, 1000)])
        self.assertGreater(b, Fraction(5, 1000))

    def test_causal_arithmetic_only(self):
        a = lambda w: 2*w + 1
        b = lambda w: 3*w + 2
        self.assertEqual(b(a(1)), 11)
        self.assertEqual(b(1), 5)
        self.assertEqual(b(a(1)) - (a(1) - 1), 9)
        self.assertEqual(1 + (b(a(1)) - a(1)), 9)


if __name__ == "__main__":
    unittest.main(verbosity=2)
