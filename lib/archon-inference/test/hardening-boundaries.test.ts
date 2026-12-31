// Boundary, hostile-input and rollback-integrity checks added after the
// 31 December mutation run. Synthetic data only; no model is loaded.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";

import {
  DYNAMIC_PATCH_BASE,
  DYNAMIC_PATCH_FORMAT,
  evaluateDynamicPatchActivationGate,
  getDynamicPatchRuntimeCap,
  recoverDynamicPatchActivation,
  validateDynamicPatchPackage,
  type DynamicPatchActivationState,
} from "../src/dynamic-patching.js";
import { evaluateResourceAdmission } from "../src/resource-gate.js";

const NOW = 1_800_000_000_000;
const policy = {
  version: "hardening-policy-v1",
  maxSnapshotAgeMs: 30_000,
  maxFutureSkewMs: 1_000,
  allowedQualities: ["MEASURED"],
};
const snapshot = {
  schemaVersion: "anchor-resource-snapshot-v1",
  snapshotId: "s",
  source: "synthetic",
  deviceId: "d",
  domain: "test",
  capturedAtMs: NOW,
  quality: "MEASURED",
  energyUnit: "J",
  uncertaintyJ: 0,
  availableEnergyLowerBoundJ: 100,
  protectedReserveJ: 10,
  coreUpperBoundJ: 10,
  inFlightUpperBoundJ: 5,
  optionalJobUpperBoundJ: 75,
  memoryOk: true,
  thermalOk: true,
  attentionOk: true,
  otherRequiredGatesOk: true,
};
const admit = (s: object = {}, p: object = {}, now = NOW) =>
  evaluateResourceAdmission({ ...snapshot, ...s }, { ...policy, ...p }, now);
const reasons = (s: object = {}, p: object = {}, now = NOW) => admit(s, p, now).decision.reasons;

describe("resource gate boundaries", () => {
  it("treats age and future-skew limits as inclusive", () => {
    assert.equal(admit({}, {}, NOW + 30_000).status, "ADMITTED");
    assert.deepEqual(reasons({}, {}, NOW + 30_001), ["STALE_SNAPSHOT"]);
    assert.equal(admit({}, {}, NOW - 1_000).status, "ADMITTED");
    assert.deepEqual(reasons({}, {}, NOW - 1_001), ["FUTURE_SNAPSHOT"]);
  });

  it("never admits negative, non-finite or non-numeric energy", () => {
    for (const field of [
      "uncertaintyJ",
      "availableEnergyLowerBoundJ",
      "protectedReserveJ",
      "coreUpperBoundJ",
      "inFlightUpperBoundJ",
      "optionalJobUpperBoundJ",
    ]) {
      for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, "1", undefined]) {
        assert.deepEqual(reasons({ [field]: bad }), ["INVALID_SNAPSHOT"], `${field}=${String(bad)}`);
      }
    }
  });

  it("bounds identifier strings and policy numbers", () => {
    assert.equal(admit({ snapshotId: "x".repeat(256) }).status, "ADMITTED");
    for (const snapshotId of ["x".repeat(257), "   ", ""]) {
      assert.deepEqual(reasons({ snapshotId }), ["INVALID_SNAPSHOT"]);
    }
    assert.equal(admit({}, { maxFutureSkewMs: 0 }).status, "ADMITTED");
    assert.equal(admit({}, { maxSnapshotAgeMs: 1 }).status, "ADMITTED");
    for (const bad of [{ maxSnapshotAgeMs: 0 }, { maxFutureSkewMs: -1 }, { extra: 1 },
      { allowedQualities: ["GUESSED"] }, { allowedQualities: [] }]) {
      assert.ok(reasons({}, bad).includes("INVALID_POLICY"), JSON.stringify(bad));
    }
  });

  it("separates a missing snapshot from an invalid one", () => {
    for (const missing of [null, undefined]) {
      assert.deepEqual(evaluateResourceAdmission(missing, policy, NOW).decision.reasons, ["MISSING_SNAPSHOT"]);
    }
    assert.deepEqual(evaluateResourceAdmission([], policy, NOW).decision.reasons, ["INVALID_SNAPSHOT"]);
  });
});

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
}

function packageBytes(payload: Record<string, unknown>, overrides: Record<string, unknown> = {}) {
  const manifest = {
    format: DYNAMIC_PATCH_FORMAT,
    patchId: "hardening-patch",
    version: "0.1.0",
    kind: payload.kind,
    targetComponent: "browser-local-public-bpe",
    compatibleBase: DYNAMIC_PATCH_BASE,
    payloadSha256: createHash("sha256").update(canonical(payload)).digest("hex"),
    provenance: { type: "project-authored-fixture", source: "hardening test", date: "2026-12-31" },
    scope: "device-lab-experiment-only",
    dependencies: [],
    conflicts: [],
    resourceBounds: { maxPayloadBytes: 4_096, maxAdditionalMemoryBytes: 0 },
    rollback: { method: "deactivate-to-immutable-bpe-baseline", baselineId: "baseline" },
    ...overrides,
  };
  return new TextEncoder().encode(JSON.stringify({ manifest, payload }));
}

const config = (maxGeneratedTokens: unknown) => ({ kind: "runtime-config-v1", maxGeneratedTokens });
const entry = (index: number) => ({ key: `fact-${index}`, value: "text" });
const knowledge = (count: number) => ({
  kind: "knowledge-overlay-v1",
  entries: Array.from({ length: count }, (_, index) => entry(index)),
});
const accepts = async (bytes: Uint8Array) => assert.ok(await validateDynamicPatchPackage(bytes));
const rejects = (bytes: Uint8Array) => assert.rejects(validateDynamicPatchPackage(bytes), TypeError);

describe("dynamic patch boundaries", () => {
  it("only lowers the generation cap", async () => {
    await accepts(packageBytes(config(1)));
    await accepts(packageBytes(config(15)));
    for (const bad of [0, 16, 17, 1.5, "8", -1]) await rejects(packageBytes(config(bad)));
    const patch = await validateDynamicPatchPackage(packageBytes(config(8)));
    assert.equal(getDynamicPatchRuntimeCap(patch, 8), 8);
    assert.equal(getDynamicPatchRuntimeCap(null, 1), 1);
    assert.equal(getDynamicPatchRuntimeCap(null, 16), 16);
    assert.throws(() => getDynamicPatchRuntimeCap(patch, 7), RangeError);
    for (const bad of [0, 17, 1.5]) assert.throws(() => getDynamicPatchRuntimeCap(null, bad), RangeError);
  });

  it("enforces entry, list and resource limits at their edges", async () => {
    await accepts(packageBytes(knowledge(1)));
    await accepts(packageBytes(knowledge(4)));
    await rejects(packageBytes(knowledge(0)));
    await rejects(packageBytes(knowledge(5)));
    const ids = (count: number) => Array.from({ length: count }, (_, index) => `other-${index}`);
    await accepts(packageBytes(config(8), { conflicts: ids(8) }));
    await rejects(packageBytes(config(8), { conflicts: ids(9) }));
    await rejects(packageBytes(config(8), { conflicts: [7] }));
    await rejects(packageBytes(config(8), { conflicts: ["NOT VALID"] }));
    const size = Buffer.byteLength(canonical(config(8)));
    const bounds = (maxPayloadBytes: number, maxAdditionalMemoryBytes = 0) =>
      ({ resourceBounds: { maxPayloadBytes, maxAdditionalMemoryBytes } });
    await accepts(packageBytes(config(8), bounds(size)));
    await rejects(packageBytes(config(8), bounds(size - 1)));
    await rejects(packageBytes(config(8), bounds(0)));
    await rejects(packageBytes(config(8), bounds(4_097)));
    await rejects(packageBytes(config(8), bounds(512, -1)));
    await rejects(packageBytes(config(8), bounds(512, 16_385)));
  });

  it("caps the whole package at 8 KiB", async () => {
    const bytes = packageBytes(config(8));
    const padded = (length: number) => {
      const out = new Uint8Array(length).fill(32);
      out.set(bytes);
      return out;
    };
    await accepts(padded(8_192));
    await rejects(padded(8_193));
    await rejects(new Uint8Array());
  });

  it("requires declared dependencies and freezes nested data", async () => {
    const bytes = packageBytes(knowledge(1), { dependencies: ["needed-patch"] });
    await rejects(bytes);
    for (const context of [{ availablePatchIds: ["needed-patch"] }, { activePatchIds: ["needed-patch"] }]) {
      const patch = await validateDynamicPatchPackage(bytes, context);
      assert.ok(Object.isFrozen(patch.manifest.compatibleBase));
      assert.ok(Object.isFrozen((patch.payload as { entries: object[] }).entries[0]));
    }
    await rejects(packageBytes(config(8), { payloadSha256: "g".repeat(64) }));
    await rejects(packageBytes(config(8), { patchId: undefined }));
  });
});

describe("activation and rollback state integrity", () => {
  it("holds its invariants over 2,000 pseudo-random states", () => {
    let seed = 20261231; // fixed linear-congruential seed, so failures replay
    const next = (limit: number) => {
      seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
      return (seed >>> 16) % limit;
    };
    const ids = ["patch-a", "patch-b", "patch-c"];
    const maybeId = () => (next(2) ? ids[next(ids.length)] : null);
    for (let round = 0; round < 2_000; round += 1) {
      const state: DynamicPatchActivationState = {
        activePatchId: maybeId(),
        pendingPatchId: maybeId(),
        approvedPatchIds: ids.filter(() => next(2)),
      };
      const before = JSON.stringify(state);
      const target = ids[next(ids.length)];
      const safe = next(2) === 1;
      const gate = evaluateDynamicPatchActivationGate(state, target, safe);
      assert.equal(
        gate.ok,
        state.approvedPatchIds.includes(target) && safe && !state.activePatchId && !state.pendingPatchId,
        before,
      );
      const recovered = recoverDynamicPatchActivation(state);
      assert.equal(recovered.state.pendingPatchId, null);
      if (state.pendingPatchId) {
        // An interrupted activation falls back to the baseline and loses approval.
        assert.equal(recovered.state.activePatchId, null);
        assert.ok(!recovered.state.approvedPatchIds.includes(state.pendingPatchId));
      } else {
        assert.equal(recovered.state.activePatchId, state.activePatchId);
        assert.deepEqual(recovered.state.approvedPatchIds, state.approvedPatchIds);
      }
      const again = recoverDynamicPatchActivation(recovered.state);
      assert.deepEqual(again.state, recovered.state);
      assert.equal(again.patchId, null);
      assert.equal(JSON.stringify(state), before, "input state must not be mutated");
    }
  });
});
