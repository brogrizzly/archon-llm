export function calculateAmdahlSpeedup(runtimeFraction, kernelSpeedup) {
  if (
    !Number.isFinite(runtimeFraction) ||
    runtimeFraction < 0 ||
    runtimeFraction > 1
  ) {
    throw new RangeError("Runtime fraction must be between zero and one.");
  }
  if (!Number.isFinite(kernelSpeedup) || kernelSpeedup < 1) {
    throw new RangeError("Kernel speedup must be finite and at least one.");
  }

  const totalSpeedup =
    1 / ((1 - runtimeFraction) + runtimeFraction / kernelSpeedup);
  const maximumTotalSpeedup =
    runtimeFraction === 1 ? Number.POSITIVE_INFINITY : 1 / (1 - runtimeFraction);
  return Object.freeze({ totalSpeedup, maximumTotalSpeedup });
}
