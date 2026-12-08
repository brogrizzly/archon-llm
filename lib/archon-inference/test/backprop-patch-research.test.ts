import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  PATCH_RESEARCH_SCOPE,
  approveF32Patch,
  commitPreparedPatchPromotion,
  composeF32Patches,
  createF32Patch,
  createPatchCompositionLedger,
  encodeF32LittleEndian,
  preparePatchPromotion,
  proveF32PatchComposition,
  recoverInterruptedPatchPromotion,
  rollbackPatchPromotion,
  validateF32Patch,
  type F32PatchArtifact,
  type PatchProvenance,
} from "../src/backprop-patch-research.js";
import {
  COUPLED_FIXTURE,
  coupledAnchorLoss,
  coupledTargetLoss,
} from "../src/backprop-coupled-experiment.js";

const analytic: PatchProvenance = {
  kind: "ANALYTIC_FIXTURE",
  source: "fixed two-weight equation",
  method: "closed-form displacement",
  metrics: { lossBefore: 1 },
};

async function patch(
  patchId: string,
  base: readonly [number, number],
  delta: readonly [number, number],
  mask: readonly [0 | 1, 0 | 1] = [1, 1],
  scope = PATCH_RESEARCH_SCOPE,
) {
  return createF32Patch({
    patchId,
    baseWeights: base,
    delta,
    mask,
    scope,
    provenance: analytic,
  });
}

async function approved(artifact: F32PatchArtifact) {
  return approveF32Patch(artifact, {
    explicitHumanApproval: true,
    approvalId: `owner-action-${artifact.manifest.patchId}`,
    allowedScope: artifact.manifest.authorization.scope,
  });
}

describe("Backpropagation Stages 04/05 modular F32 patch proof and rollback", () => {
  it("creates immutable hash-bound payloads with defensive byte copies", async () => {
    const artifact = await patch("A", [2, 1], [-1, 1]);
    const check = await validateF32Patch(artifact);
    assert.equal(check.valid, true);
    assert.equal(check.manifest.baseSha256.length, 64);
    assert.equal(check.manifest.tensor.dtype, "float32");
    assert.equal(check.manifest.tensor.endianness, "little");
    assert.deepEqual(check.manifest.tensor.shape, [2]);
    assert.equal(check.manifest.authorization.status, "PROPOSED");
    const copy = artifact.readPayloadCopy();
    copy.fill(0);
    assert.deepEqual((await validateF32Patch(artifact)).delta, [-1, 1]);
    assert.deepEqual((await validateF32Patch(artifact)).delta, [-1, 1]);
  });

  it("rejects modified payload bytes and changed canonical metadata", async () => {
    const artifact = await patch("tamper", [2, 1], [-1, 1]);
    const badPayload = {
      manifest: artifact.manifest,
      readPayloadCopy() {
        const bytes = artifact.readPayloadCopy();
        bytes[0] ^= 0xff;
        return bytes;
      },
    } as F32PatchArtifact;
    await assert.rejects(validateF32Patch(badPayload), /payload hash mismatch/);

    const badManifest = {
      ...artifact,
      manifest: Object.freeze({
        ...artifact.manifest,
        provenance: Object.freeze({
          ...artifact.manifest.provenance,
          source: "changed after hashing",
        }),
      }),
    } as F32PatchArtifact;
    await assert.rejects(validateF32Patch(badManifest), /metadata hash mismatch/);
  });

  it("rejects incompatible bases, duplicate identities, unauthorized scope, and non-finite values", async () => {
    const a = await patch("A", [2, 1], [-1, 1]);
    const wrongBase = await patch("other-base", [2, 1.001], [0.1, 0]);
    await assert.rejects(
      composeF32Patches({ baseWeights: [2, 1], patches: [a, wrongBase] }),
      /different base hash/,
    );
    await assert.rejects(
      composeF32Patches({ baseWeights: [2, 1], patches: [a, a] }),
      /Duplicate patch IDs/,
    );
    const outOfScope = await patch("out-of-scope", [2, 1], [0, 0], [1, 1], "proofgate.bypass");
    await assert.rejects(
      composeF32Patches({ baseWeights: [2, 1], patches: [a, outOfScope] }),
      /unauthorized scope/,
    );
    await assert.rejects(patch("nan", [2, 1], [Number.NaN, 0]), /finite values/);
    await assert.rejects(patch("masked", [2, 1], [1, 0], [0, 1]), /outside its authority mask/);
  });

  it("uses canonical patch order and explicit Float32 rounding without mutating the base", async () => {
    const base = [2, 1] as const;
    const small = await patch("a-small", base, [1e-7, 0]);
    const subtract = await patch("b-minus-one", base, [-1, 0]);
    const forward = await composeF32Patches({ baseWeights: base, patches: [small, subtract] });
    const reverse = await composeF32Patches({ baseWeights: base, patches: [subtract, small] });
    assert.deepEqual(forward.weights, [1, 1]);
    assert.deepEqual(reverse.weights, forward.weights);
    assert.deepEqual(forward.patchIds, ["a-small", "b-minus-one"]);
    assert.ok(forward.maxAbsF32Error > 0);
    assert.deepEqual(base, [2, 1]);
    assert.equal(forward.driftFromBase, 1);
  });

  it("reproduces the antagonistic exact-intersection example and records its failed composition", async () => {
    const base = COUPLED_FIXTURE.base;
    const a = await patch("A", base, [-1, 1]);
    const b = await patch("B", base, [3 / 13, -11 / 13]);
    const proof = await proveF32PatchComposition({
      fixture: "antagonistic-exact",
      patches: [a, b],
      evaluationBudget: 4,
    });
    assert.equal(proof.status, "PROOF_REJECTED");
    assert.equal(proof.passed, false);
    assert.equal(proof.evaluationUnits, 4);
    assert.equal(proof.soloRows.length, 2);
    for (const solo of proof.soloRows) {
      assert.ok(solo.metrics.taskLossA < 1e-6);
      assert.ok(solo.metrics.taskLossB < 1e-6);
      assert.equal(solo.noTaskRegression, true);
    }
    assert.ok(proof.composedRow);
    assert.ok(Math.abs(proof.composedRow.metrics.taskLossA - 1) < 1e-6);
    assert.ok(Math.abs(proof.composedRow.metrics.taskLossB - 132496 / 28561) < 2e-5);
    assert.ok((proof.overlapCosines[0]?.value ?? 0) < 0);
    assert.equal(proof.events.at(-1)?.kind, "rejection");
    assert.equal(coupledTargetLoss([1, 2]), 0);
    assert.equal(coupledAnchorLoss([29 / 13, 2 / 13]), 0);
  });

  it("accepts the distinct disjoint and positively compatible toy task fixtures", async () => {
    const disjointA = await patch("disjoint-A", [0, 0], [1, 0], [1, 0]);
    const disjointB = await patch("disjoint-B", [0, 0], [0, 1], [0, 1]);
    const disjoint = await proveF32PatchComposition({
      fixture: "disjoint-two-task",
      patches: [disjointA, disjointB],
      evaluationBudget: 4,
    });
    assert.equal(disjoint.status, "PROOF_PASSED");
    assert.equal(disjoint.overlapCosines[0]?.label, "N/A_DISJOINT_SCOPE");
    assert.deepEqual(disjoint.composedRow?.metrics.weight, [1, 1]);
    assert.equal(disjoint.composedRow?.metrics.taskLossA, 0);
    assert.equal(disjoint.composedRow?.metrics.taskLossB, 0);

    const compatibleA = await patch("compatible-A", [0, 0], [0.5, 0], [1, 0]);
    const compatibleB = await patch("compatible-B", [0, 0], [0.5, 0], [1, 0]);
    const compatible = await proveF32PatchComposition({
      fixture: "compatible-overlap",
      patches: [compatibleA, compatibleB],
      evaluationBudget: 4,
    });
    assert.equal(compatible.status, "PROOF_PASSED");
    assert.ok(compatible.overlapCosines[0]!.value! > 0);
    assert.equal(compatible.composedRow?.metrics.taskLossA, 0);
  });

  it("does not treat positive cosine as proof of compatible behavior", async () => {
    const a = await patch("overshoot-A", [0, 0], [0.79, 0], [1, 0]);
    const b = await patch("overshoot-B", [0, 0], [0.79, 0], [1, 0]);
    const proof = await proveF32PatchComposition({
      fixture: "compatible-overlap",
      patches: [a, b],
      evaluationBudget: 4,
    });
    assert.ok(Math.abs(proof.overlapCosines[0]?.value! - 1) < 1e-12);
    assert.equal(proof.status, "PROOF_REJECTED");
    assert.ok(proof.composedRow!.metrics.taskLossA > 0.01);
  });

  it("preflights all baseline, solo, and composed validation bundles", async () => {
    const a = await patch("budget-A", [2, 1], [-1, 1]);
    const b = await patch("budget-B", [2, 1], [3 / 13, -11 / 13]);
    const proof = await proveF32PatchComposition({
      fixture: "antagonistic-exact",
      patches: [a, b],
      evaluationBudget: 3,
    });
    assert.equal(proof.status, "BUDGET_REJECTED");
    assert.equal(proof.evaluationUnits, 0);
    assert.match(proof.reason, /no loss evaluation ran/);
  });

  it("requires explicit approval and records atomic activation, interruption recovery, and hash rollback", async () => {
    const disjointA = await patch("promote-A", [0, 0], [1, 0], [1, 0]);
    const disjointB = await patch("promote-B", [0, 0], [0, 1], [0, 1]);
    const proof = await proveF32PatchComposition({
      fixture: "disjoint-two-task",
      patches: [disjointA, disjointB],
      evaluationBudget: 4,
    });
    let ledger = await createPatchCompositionLedger([0, 0], ["previous"]);
    ledger = await preparePatchPromotion(ledger, [disjointA, disjointB], proof, false);
    assert.equal(ledger.pendingActivation, null);
    assert.equal(ledger.events.at(-1)?.kind, "rejection");

    const approvedA = await approved(disjointA);
    const approvedB = await approved(disjointB);
    const approvedProof = await proveF32PatchComposition({
      fixture: "disjoint-two-task",
      patches: [approvedA, approvedB],
      evaluationBudget: 4,
    });
    const unrelatedA = await patch("unrelated-A", [0, 0], [1, 0], [1, 0]);
    const unrelatedB = await patch("unrelated-B", [0, 0], [0, 1], [0, 1]);
    const unrelatedProof = await proveF32PatchComposition({
      fixture: "disjoint-two-task",
      patches: [unrelatedA, unrelatedB],
      evaluationBudget: 4,
    });
    const mismatchedProof = await preparePatchPromotion(
      ledger,
      [approvedA, approvedB],
      unrelatedProof,
      true,
    );
    assert.equal(mismatchedProof.pendingActivation, null);
    assert.equal(mismatchedProof.events.at(-1)?.kind, "rejection");

    const prepared = await preparePatchPromotion(ledger, [approvedA, approvedB], approvedProof, true);
    assert.ok(prepared.pendingActivation);
    assert.equal(prepared.events.at(-2)?.kind, "approval");
    assert.equal(prepared.events.at(-1)?.kind, "activation-prepared");

    const recovered = await recoverInterruptedPatchPromotion(prepared);
    assert.equal(recovered.baseVerified, true);
    assert.deepEqual(recovered.ledger.activePatchIds, ["previous"]);
    assert.equal(recovered.ledger.pendingActivation, null);
    assert.equal(recovered.ledger.events.at(-1)?.kind, "recovery");

    const preparedAgain = await preparePatchPromotion(recovered.ledger, [approvedA, approvedB], approvedProof, true);
    const activated = await commitPreparedPatchPromotion(preparedAgain);
    assert.deepEqual(activated.activePatchIds, ["promote-A", "promote-B"]);
    assert.equal(activated.events.at(-1)?.kind, "activation");
    const rolled = await rollbackPatchPromotion(activated);
    assert.equal(rolled.baseVerified, true);
    assert.deepEqual(rolled.ledger.activePatchIds, ["previous"]);
    assert.deepEqual(rolled.ledger.baseWeights, [0, 0]);
    assert.equal(rolled.ledger.events.at(-1)?.kind, "rollback");
  });

  it("reconstructs the nonzero immutable base byte-for-byte on rollback", async () => {
    const ledger = await createPatchCompositionLedger([2, 1], ["toy-active"]);
    const originalBytes = encodeF32LittleEndian(ledger.baseWeights);
    const rolled = await rollbackPatchPromotion(ledger);
    assert.equal(rolled.baseVerified, true);
    assert.deepEqual(
      encodeF32LittleEndian(rolled.ledger.baseWeights),
      originalBytes,
    );
    assert.equal(rolled.ledger.baseSha256, ledger.baseSha256);
  });
});
