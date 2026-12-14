import assert from "node:assert/strict";
import { calculateAmdahlSpeedup } from "../src/lib/amdahl-law.mjs";

assert.deepEqual(calculateAmdahlSpeedup(0.5, 4), {
  totalSpeedup: 1.6,
  maximumTotalSpeedup: 2,
});
assert.deepEqual(calculateAmdahlSpeedup(0, 20), {
  totalSpeedup: 1,
  maximumTotalSpeedup: 1,
});
assert.deepEqual(calculateAmdahlSpeedup(1, 5), {
  totalSpeedup: 5,
  maximumTotalSpeedup: Number.POSITIVE_INFINITY,
});
assert.equal(calculateAmdahlSpeedup(0.75, 1).totalSpeedup, 1);
assert.throws(() => calculateAmdahlSpeedup(-0.01, 2), RangeError);
assert.throws(() => calculateAmdahlSpeedup(1.01, 2), RangeError);
assert.throws(() => calculateAmdahlSpeedup(Number.NaN, 2), RangeError);
assert.throws(() => calculateAmdahlSpeedup(0.5, 0.5), RangeError);
assert.throws(() => calculateAmdahlSpeedup(0.5, Number.POSITIVE_INFINITY), RangeError);

console.log("Amdahl law calculations passed.");
