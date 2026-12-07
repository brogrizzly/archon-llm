import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  STAGE03_DEFAULT_POLICY,
  activateStage03Candidate,
  authorizeStage03Session,
  createStage03Session,
  proposeStage03Update,
  rollbackStage03Session,
  stage03CurrentWeights,
  type Stage03Policy,
  type Stage03Session,
} from "../src/backprop-governance.js";

async function createAuthorizedSession(options: {
  readonly weights?: readonly number[];
  readonly policy?: Partial<Stage03Policy>;
  readonly mask?: readonly number[];
  readonly allowClipped?: boolean;
  readonly maxAttempts?: number;
} = {}): Promise<Stage03Session> {
  const baseWeights = options.weights ?? [2.5];
  const session = await createStage03Session({
    baseWeights,
    startedAtMs: 1_000,
    policy: options.policy,
  });
  const authorization = authorizeStage03Session(session, {
    confirmed: true,
    authorizationId: "local-test-approval",
    nowMs: 1_100,
    durationMs: 10_000,
    maxAttemptedSteps: options.maxAttempts ?? 3,
    allowClippedProposal: options.allowClipped ?? true,
    parameterMask: options.mask ?? baseWeights.map(() => 1),
  });
  assert.equal(authorization.accepted, true);
  return authorization.session;
}

function propose(
  session: Stage03Session,
  eta = 0.15,
  mode: "strict" | "authorized-clipped" = "authorized-clipped",
  nowMs = 1_200,
) {
  return proposeStage03Update(session, { eta, mode, nowMs });
}

function close(actual: number, expected: number, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

describe("Backpropagation Stage 03 proposed governance toy", () => {
  it("does not redefine the canonical G4LO tuple and uses six separate hard gates", async () => {
    assert.equal(STAGE03_DEFAULT_POLICY.targetImprovementEpsilon, 0.25);
    assert.equal(STAGE03_DEFAULT_POLICY.anchorLossTolerance, 1);
    const session = await createAuthorizedSession();
    const { result } = propose(session);
    assert.deepEqual(Object.keys(result.gates), ["x", "y", "t", "d", "a", "e"]);
    assert.deepEqual(Object.values(result.gates), Array(6).fill("PASSED"));
    assert.equal(result.outcome, "ACCEPTED_CLIPPED");
    assert.match(result.reason, /All six proposed governance gates passed/);
  });

  it("rejects eta 0.15 in strict mode before gradient or validation work", async () => {
    const session = await createAuthorizedSession();
    const { session: after, result } = propose(session, 0.15, "strict");
    assert.equal(result.outcome, "REJECTED_RATE_ENVELOPE");
    assert.equal(result.gates.t, "FAILED");
    assert.equal(result.computeProxyUnits, 0);
    assert.equal(result.validationChecks, 1); // frozen reference only
    assert.equal(after.attemptedSteps, 1);
    assert.equal(after.events.at(-2)?.kind, "proposal");
    assert.equal(after.events.at(-1)?.kind, "rejection");
  });

  it("matches the requested clipped scalar fixture and raw counterexample", async () => {
    const session = await createAuthorizedSession();
    const { result } = propose(session, 0.15, "authorized-clipped");
    assert.equal(result.outcome, "ACCEPTED_CLIPPED");
    close(result.rawGradient![0]!, -27);
    close(result.rawDelta![0]!, 4.05);
    close(result.rawCandidateWeights![0]!, 6.55);
    close(result.appliedDelta![0]!, 0.5);
    close(result.candidateWeights![0]!, 3);
    close(result.targetLossBefore!, 20.25);
    close(result.targetLossAfter!, 9);
    close(result.targetImprovement!, 11.25);
    close(result.anchorLossAfter!, 1);
    close(
      (3 * result.rawCandidateWeights![0]! - 12) ** 2,
      58.5225,
    );
    close(result.stepL2!, 0.5);
    close(result.cumulativeL2!, 0.5);
    close(result.cumulativeLinf!, 0.5);
    assert.deepEqual(Object.values(result.gates), Array(6).fill("PASSED"));
    assert.equal(result.computeProxyUnits, 1);
    assert.equal(result.validationChecks, 2);
  });

  it("requires a separately authorized clipped-proposal mode", async () => {
    const session = await createAuthorizedSession({ allowClipped: false });
    const { result } = propose(session, 0.15, "authorized-clipped");
    assert.equal(result.outcome, "REJECTED_CLIP_AUTHORIZATION");
    assert.equal(result.gates.t, "FAILED");
    assert.equal(result.gates.a, "FAILED");
    assert.equal(result.computeProxyUnits, 0);
  });

  it("rejects proposals without explicit session approval and records the attempt", async () => {
    const session = await createStage03Session({
      baseWeights: [2.5],
      startedAtMs: 1_000,
    });
    const { session: after, result } = propose(session, 0.05, "strict");
    assert.equal(result.outcome, "REJECTED_UNAUTHORIZED");
    assert.equal(after.attemptedSteps, 1);
    assert.equal(after.computeProxyUnits, 0);
    assert.equal(after.events.at(-1)?.kind, "rejection");
  });

  it("rejects invalid binary masks before gradient computation", async () => {
    const original = await createStage03Session({
      baseWeights: [2.5],
      startedAtMs: 1_000,
    });
    const invalid = authorizeStage03Session(original, {
      confirmed: true,
      authorizationId: "bad-mask",
      nowMs: 1_100,
      durationMs: 1_000,
      maxAttemptedSteps: 2,
      allowClippedProposal: true,
      parameterMask: [0.5],
    });
    assert.equal(invalid.accepted, false);
    assert.equal(invalid.session.sessionAuthorized, false);
    const attempted = propose(invalid.session, 0.05, "strict");
    assert.equal(attempted.result.outcome, "REJECTED_UNAUTHORIZED");
    assert.equal(attempted.session.computeProxyUnits, 0);
  });

  it("applies the binary mask to the raw gradient before projection", async () => {
    const session = await createAuthorizedSession({
      weights: [2.5, 2.5],
      mask: [0, 1],
    });
    const { result } = propose(session);
    assert.equal(result.outcome, "ACCEPTED_CLIPPED");
    assert.deepEqual(result.rawGradient, [-27, -27]);
    assert.deepEqual(result.maskedGradient, [0, -27]);
    assert.deepEqual(result.appliedDelta, [0, 0.5]);
    assert.deepEqual(result.candidateWeights, [2.5, 3]);
    assert.equal(result.gates.a, "PASSED");
    assert.equal(result.gates.d, "PASSED");
  });

  it("rejects an update that fails the frozen held-out anchor-loss gate", async () => {
    const session = await createAuthorizedSession({
      policy: { anchorLossTolerance: 0.5 },
    });
    const { session: after, result } = propose(session);
    assert.equal(result.outcome, "REJECTED_ANCHOR_REGRESSION");
    assert.equal(result.gates.x, "PASSED");
    assert.equal(result.gates.y, "FAILED");
    assert.equal(after.pendingOverlay, null);
    assert.equal(after.computeProxyUnits, 1);
    assert.equal(after.validationChecks, 2);
    assert.equal(after.events.at(-1)?.kind, "rejection");
  });

  it("uses cumulative projection and rechecks the final mask after projection", async () => {
    const session = await createAuthorizedSession({
      policy: {
        cumulativeL2Limit: 0.75,
        cumulativeLinfLimit: 0.75,
        anchorLossTolerance: 3,
      },
    });
    const first = propose(session);
    assert.equal(first.result.outcome, "ACCEPTED_CLIPPED");
    const activation = activateStage03Candidate(first.session, {
      explicitHumanApproval: true,
      nowMs: 1_250,
    });
    assert.equal(activation.activated, true);

    const second = propose(activation.session, 0.15, "authorized-clipped", 1_300);
    assert.equal(second.result.outcome, "ACCEPTED_CLIPPED");
    close(second.result.candidateWeights![0]!, 3.25);
    close(second.result.appliedDelta![0]!, 0.25);
    close(second.result.cumulativeL2!, 0.75);
    close(second.result.cumulativeLinf!, 0.75);

    // Deliberately inconsistent persisted toy state: an unmasked parameter has
    // drifted. The final projection would move it, so the final mask recheck
    // must reject rather than silently changing it.
    const maskedSession = await createAuthorizedSession({
      weights: [2.5, 2.5],
      mask: [0, 1],
      policy: { cumulativeL2Limit: 0.5, cumulativeLinfLimit: 0.5 },
    });
    const corruptedState = Object.freeze({
      ...maskedSession,
      activeOverlay: Object.freeze({
        baseSha256: maskedSession.baseSha256,
        weights: Object.freeze([3, 2.5]),
        deltaFromBase: Object.freeze([0.5, 0]),
        acceptedAttempt: 0,
      }),
    }) as Stage03Session;
    const rejected = propose(corruptedState);
    assert.equal(rejected.result.outcome, "REJECTED_DRIFT");
    assert.equal(rejected.result.gates.d, "FAILED");
    assert.equal(rejected.session.pendingOverlay, null);
  });

  it("preflights compute and validation budgets and preserves rejected-attempt accounting", async () => {
    const session = await createAuthorizedSession({
      policy: {
        maxComputeProxyUnits: 1,
        maxValidationChecks: 2,
      },
    });
    const first = propose(session, 0.05, "strict");
    assert.equal(first.result.outcome, "ACCEPTED_CLIPPED");
    assert.equal(first.session.computeProxyUnits, 1);
    assert.equal(first.session.validationChecks, 2);
    const activated = activateStage03Candidate(first.session, {
      explicitHumanApproval: true,
      nowMs: 1_250,
    });
    assert.equal(activated.activated, true);
    const exhausted = propose(activated.session, 0.05, "strict", 1_300);
    assert.equal(exhausted.result.outcome, "REJECTED_BUDGET");
    assert.equal(exhausted.session.attemptedSteps, 2);
    assert.equal(exhausted.session.computeProxyUnits, 1);
    assert.equal(exhausted.session.validationChecks, 2);
    assert.equal(exhausted.session.events.at(-1)?.kind, "rejection");
    assert.match(exhausted.result.reason, /No gradient or candidate validation was run/);
  });

  it("counts invalid and expired attempts without running gradient or validation", async () => {
    const session = await createAuthorizedSession();
    const invalid = propose(session, Number.NaN, "strict");
    assert.equal(invalid.result.outcome, "REJECTED_INVALID");
    assert.equal(invalid.session.attemptedSteps, 1);
    assert.equal(invalid.session.computeProxyUnits, 0);
    assert.equal(invalid.session.validationChecks, 1);

    const expired = propose(session, 0.05, "strict", 11_100);
    assert.equal(expired.result.outcome, "REJECTED_EXPIRED");
    assert.equal(expired.session.attemptedSteps, 1);
    assert.equal(expired.session.computeProxyUnits, 0);
    assert.equal(expired.result.gates.t, "FAILED");
  });

  it("enforces the attempted-step cap and refuses a second pending proposal", async () => {
    const session = await createAuthorizedSession({ maxAttempts: 2 });
    const first = propose(session, 0.05, "strict");
    assert.equal(first.result.outcome, "ACCEPTED_CLIPPED");
    const pending = propose(first.session, 0.05, "strict", 1_250);
    assert.equal(pending.result.outcome, "REJECTED_PENDING_ACTIVATION");
    const activated = activateStage03Candidate(pending.session, {
      explicitHumanApproval: true,
      nowMs: 1_260,
    });
    const overCap = propose(activated.session, 0.05, "strict", 1_300);
    assert.equal(overCap.result.outcome, "REJECTED_ATTEMPT_CAP");
    assert.equal(overCap.session.attemptedSteps, 3);
    assert.equal(overCap.session.computeProxyUnits, 1);
  });

  it("keeps activation behind a separate human action", async () => {
    const session = await createAuthorizedSession();
    const proposed = propose(session);
    assert.ok(proposed.session.pendingOverlay);
    assert.equal(proposed.session.activeOverlay, null);
    const refused = activateStage03Candidate(proposed.session, {
      explicitHumanApproval: false,
      nowMs: 1_250,
    });
    assert.equal(refused.activated, false);
    assert.equal(refused.session.activeOverlay, null);
    assert.equal(refused.session.events.at(-1)?.kind, "activation-rejected");
    const approved = activateStage03Candidate(refused.session, {
      explicitHumanApproval: true,
      nowMs: 1_300,
    });
    assert.equal(approved.activated, true);
    assert.deepEqual(stage03CurrentWeights(approved.session), [3]);
    assert.equal(approved.session.events.at(-1)?.kind, "activation");
  });

  it("rolls back overlays by verifying base bytes and preserves counters and elapsed time", async () => {
    const session = await createAuthorizedSession();
    const proposed = propose(session);
    const activated = activateStage03Candidate(proposed.session, {
      explicitHumanApproval: true,
      nowMs: 1_250,
    });
    const before = activated.session;
    const rollback = await rollbackStage03Session(before, 5_000);
    assert.equal(rollback.verified, true);
    assert.deepEqual(stage03CurrentWeights(rollback.session), [2.5]);
    assert.equal(rollback.session.pendingOverlay, null);
    assert.equal(rollback.session.activeOverlay, null);
    assert.equal(rollback.session.attemptedSteps, before.attemptedSteps);
    assert.equal(rollback.session.computeProxyUnits, before.computeProxyUnits);
    assert.equal(rollback.session.validationChecks, before.validationChecks);
    assert.ok(rollback.session.elapsedMs >= before.elapsedMs);
    assert.equal(rollback.session.events.at(-1)?.kind, "rollback");
  });

  it("rejects invalid base values, policy limits, and unauthorized activation", async () => {
    await assert.rejects(
      createStage03Session({ baseWeights: [Number.NaN], startedAtMs: 1_000 }),
      /finite values/,
    );
    await assert.rejects(
      createStage03Session({
        baseWeights: [2.5],
        startedAtMs: 1_000,
        policy: { perStepL2Limit: Number.POSITIVE_INFINITY },
      }),
      /finite and non-negative/,
    );
    const session = await createAuthorizedSession();
    const refused = activateStage03Candidate(session, {
      explicitHumanApproval: true,
      nowMs: 1_200,
    });
    assert.equal(refused.activated, false);
  });
});
