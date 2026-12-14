export function calculateAmdahlSpeedup(
  runtimeFraction: number,
  kernelSpeedup: number,
): Readonly<{
  totalSpeedup: number;
  maximumTotalSpeedup: number;
}>;
