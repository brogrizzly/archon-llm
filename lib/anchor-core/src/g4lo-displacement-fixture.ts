export const G4LO_DISPLACEMENT_FIXTURE = Object.freeze({
  label: "G4LO six-coordinate denominator fixture",
  coordinateOrder: ["x", "y", "t", "d", "a", "e"] as const,
  reference: Object.freeze({ x: 0, y: 0, t: 0, d: 0, a: 0, e: 0 }),
  fixedProposedCoordinates: Object.freeze({ t: 0, d: 0, a: 0, e: 0 }),
  units: Object.freeze({
    x: "metres",
    y: "metres",
    t: "fixture units",
    d: "fixture units",
    a: "fixture units",
    e: "fixture units",
  }),
  scales: Object.freeze({ x: 1, y: 1, t: 1, d: 1, a: 1, e: 1 }),
  maximumAbsoluteInput: 1_000_000,
  maximumDecimalPlaces: 6,
});

export interface G4loDisplacementFixtureResult {
  readonly reference: typeof G4LO_DISPLACEMENT_FIXTURE.reference;
  readonly proposed: {
    readonly x: number;
    readonly y: number;
    readonly t: 0;
    readonly d: 0;
    readonly a: 0;
    readonly e: 0;
  };
  readonly normalizedDeltas: {
    readonly x: number;
    readonly y: number;
    readonly t: 0;
    readonly d: 0;
    readonly a: 0;
    readonly e: 0;
  };
  readonly denominator: number;
  readonly isNoOp: boolean;
}

export function calculateG4loDisplacementFixture(
  horizontal: number,
  vertical: number,
): G4loDisplacementFixtureResult {
  const { maximumAbsoluteInput } = G4LO_DISPLACEMENT_FIXTURE;
  if (
    !Number.isFinite(horizontal) ||
    !Number.isFinite(vertical) ||
    Math.abs(horizontal) > maximumAbsoluteInput ||
    Math.abs(vertical) > maximumAbsoluteInput
  ) {
    throw new RangeError(
      `Fixture displacements must be finite and within ±${maximumAbsoluteInput}.`,
    );
  }
  const proposed = {
    x: horizontal,
    y: vertical,
    ...G4LO_DISPLACEMENT_FIXTURE.fixedProposedCoordinates,
  };
  const normalizedDeltas = {
    x: (proposed.x - G4LO_DISPLACEMENT_FIXTURE.reference.x) /
      G4LO_DISPLACEMENT_FIXTURE.scales.x,
    y: (proposed.y - G4LO_DISPLACEMENT_FIXTURE.reference.y) /
      G4LO_DISPLACEMENT_FIXTURE.scales.y,
    t: 0 as const,
    d: 0 as const,
    a: 0 as const,
    e: 0 as const,
  };
  const denominator = Math.hypot(
    normalizedDeltas.x,
    normalizedDeltas.y,
    normalizedDeltas.t,
    normalizedDeltas.d,
    normalizedDeltas.a,
    normalizedDeltas.e,
  );
  return Object.freeze({
    reference: G4LO_DISPLACEMENT_FIXTURE.reference,
    proposed: Object.freeze(proposed),
    normalizedDeltas: Object.freeze(normalizedDeltas),
    denominator,
    isNoOp: denominator === 0,
  });
}
