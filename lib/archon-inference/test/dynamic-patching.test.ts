import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";

import {
  DYNAMIC_PATCH_BASE,
  DYNAMIC_PATCH_FORMAT,
  evaluateDynamicPatchActivationGate,
  evaluateDynamicPatchFixture,
  getDynamicPatchRuntimeCap,
  recoverDynamicPatchActivation,
  validateDynamicPatchPackage,
  type DynamicPatchKind,
  type DynamicPatchPayload,
} from "../src/dynamic-patching.js";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`)
    .join(",")}}`;
}

function makePackage(
  payload: Record<string, unknown>,
  patchId = "test-patch-one",
  kind = payload.kind as DynamicPatchKind,
  overrides: Record<string, unknown> = {},
): Uint8Array {
  const payloadBytes = Buffer.from(canonical(payload), "utf8");
  const manifest = {
    format: DYNAMIC_PATCH_FORMAT,
    patchId,
    version: "0.1.0",
    kind,
    targetComponent: "browser-local-public-bpe",
    compatibleBase: DYNAMIC_PATCH_BASE,
    payloadSha256: createHash("sha256").update(payloadBytes).digest("hex"),
    provenance: {
      type: "project-authored-fixture",
      source: "unit test fixture",
      date: "2026-12-07",
    },
    scope: "device-lab-experiment-only",
    dependencies: [],
    conflicts: [],
    resourceBounds: {
      maxPayloadBytes: 512,
      maxAdditionalMemoryBytes: 4_096,
    },
    rollback: {
      method: "deactivate-to-immutable-bpe-baseline",
      baselineId: `public-bpe-${DYNAMIC_PATCH_BASE.sha256}`,
    },
    ...overrides,
  };
  return new TextEncoder().encode(JSON.stringify({ manifest, payload }));
}

const knowledgePayload = {
  kind: "knowledge-overlay-v1",
  entries: [{ key: "plain-fact", value: "This is bounded text data." }],
};

describe("bounded dynamic patch V0.1", () => {
  it("accepts strict UTF-8 data and returns digest-bound frozen records", async () => {
    const patch = await validateDynamicPatchPackage(makePackage(knowledgePayload));
    assert.equal(patch.manifest.patchId, "test-patch-one");
    assert.equal(patch.payloadSha256, patch.manifest.payloadSha256);
    assert.ok(Object.isFrozen(patch));
    assert.ok(Object.isFrozen(patch.manifest));
    assert.ok(Object.isFrozen(patch.payload));
  });

  it("rejects malformed UTF-8 before JSON parsing", async () => {
    await assert.rejects(
      validateDynamicPatchPackage(new Uint8Array([0xc3, 0x28])),
      /not valid UTF-8/,
    );
  });

  it("rejects malformed JSON and unknown package fields", async () => {
    await assert.rejects(
      validateDynamicPatchPackage(new TextEncoder().encode("{")),
      /not valid JSON/,
    );
    await assert.rejects(
      validateDynamicPatchPackage(
        new TextEncoder().encode(
          JSON.stringify({ manifest: {}, payload: {}, executable: "run()" }),
        ),
      ),
      /unknown or missing fields/,
    );
  });

  it("rejects a payload whose content no longer matches its declared digest", async () => {
    const bytes = makePackage(knowledgePayload);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      manifest: Record<string, unknown>;
      payload: Record<string, unknown>;
    };
    parsed.payload.entries = [{ key: "plain-fact", value: "tampered" }];
    await assert.rejects(
      validateDynamicPatchPackage(new TextEncoder().encode(JSON.stringify(parsed))),
      /SHA-256 does not match/,
    );
  });

  it("rejects incompatible model bases", async () => {
    const bytes = makePackage(knowledgePayload, "test-patch-one", undefined, {
      compatibleBase: { version: "other", sha256: "a".repeat(64) },
    });
    await assert.rejects(
      validateDynamicPatchPackage(bytes),
      /incompatible with the installed base/,
    );
  });

  it("rejects missing dependencies and conflicts with active patches", async () => {
    const dependency = makePackage(knowledgePayload, "test-patch-two", undefined, {
      dependencies: ["required-patch"],
    });
    await assert.rejects(
      validateDynamicPatchPackage(dependency),
      /dependency is unavailable/,
    );
    const conflict = makePackage(knowledgePayload, "test-patch-three", undefined, {
      conflicts: ["active-patch"],
    });
    await assert.rejects(
      validateDynamicPatchPackage(conflict, {
        activePatchIds: ["active-patch"],
      }),
      /conflicts with active patch/,
    );
  });

  it("rejects arbitrary code, extra fields, and attempted safety changes", async () => {
    const executable = makePackage({
      ...knowledgePayload,
      executable: "fetch('/remote')",
    });
    await assert.rejects(validateDynamicPatchPackage(executable), /unknown or missing fields/);
    const bypass = makePackage({
      kind: "runtime-config-v1",
      maxGeneratedTokens: 8,
      disableProofGate: true,
    });
    await assert.rejects(validateDynamicPatchPackage(bypass), /unknown or missing fields/);
    const raisesLimit = makePackage({
      kind: "runtime-config-v1",
      maxGeneratedTokens: 16,
    });
    await assert.rejects(validateDynamicPatchPackage(raisesLimit), /only lower/);
  });

  it("enforces package, payload and memory limits", async () => {
    await assert.rejects(
      validateDynamicPatchPackage(new Uint8Array(8_193)),
      /8 KiB cap/,
    );
    const oversized = makePackage(
      {
        kind: "knowledge-overlay-v1",
        entries: [{ key: "long-fact", value: "x".repeat(256) }],
      },
      "test-patch-large",
      "knowledge-overlay-v1",
      {
        resourceBounds: {
          maxPayloadBytes: 40,
          maxAdditionalMemoryBytes: 4_096,
        },
      },
    );
    await assert.rejects(validateDynamicPatchPackage(oversized), /byte limit/);
    const excessiveMemory = makePackage(knowledgePayload, "test-patch-memory", undefined, {
      resourceBounds: {
        maxPayloadBytes: 512,
        maxAdditionalMemoryBytes: 16_385,
      },
    });
    await assert.rejects(validateDynamicPatchPackage(excessiveMemory), /resource bounds/);
  });

  it("uses the existing independent G4LO 3–4–5 helper, not a patch-supplied formula", async () => {
    const payload: DynamicPatchPayload = {
      kind: "math-correction-v1",
      fixtureId: "g4lo-3-4-5-displacement",
      action: "replace-candidate-with-independent-result",
    };
    const patch = await validateDynamicPatchPackage(
      makePackage(payload as unknown as Record<string, unknown>),
    );
    const result = evaluateDynamicPatchFixture(patch);
    assert.equal(result.kind, "math-correction-v1");
    if (result.kind !== "math-correction-v1") assert.fail("wrong fixture type");
    assert.equal(result.candidate, 12);
    assert.equal(result.verifiedDenominator, 5);
    assert.match(result.after, /does not define universal G4LO units/);
  });

  it("applies only a lower runtime cap and refuses to raise the current model cap", async () => {
    const payload = { kind: "runtime-config-v1", maxGeneratedTokens: 8 };
    const patch = await validateDynamicPatchPackage(
      makePackage(payload, "test-patch-cap"),
    );
    assert.equal(getDynamicPatchRuntimeCap(patch), 8);
    assert.equal(getDynamicPatchRuntimeCap(null), 16);
    assert.throws(() => getDynamicPatchRuntimeCap(patch, 4), /cannot raise/);
  });

  it("blocks activation without approval or at a busy boundary, and recovers pending writes", () => {
    const pendingState = {
      activePatchId: null,
      pendingPatchId: "test-patch-cap",
      approvedPatchIds: ["test-patch-cap"],
    };
    assert.deepEqual(
      evaluateDynamicPatchActivationGate(
        { ...pendingState, pendingPatchId: null, approvedPatchIds: [] },
        "test-patch-cap",
        true,
      ),
      { ok: false, reasonCode: "not-approved" },
    );
    assert.deepEqual(
      evaluateDynamicPatchActivationGate(
        { ...pendingState, pendingPatchId: null },
        "test-patch-cap",
        false,
      ),
      { ok: false, reasonCode: "inference-not-at-safe-boundary" },
    );
    assert.deepEqual(
      evaluateDynamicPatchActivationGate(
        { ...pendingState, pendingPatchId: null },
        "test-patch-cap",
        true,
      ),
      { ok: true },
    );
    const recovered = recoverDynamicPatchActivation(pendingState);
    assert.equal(recovered.patchId, "test-patch-cap");
    assert.deepEqual(recovered.state, {
      activePatchId: null,
      pendingPatchId: null,
      approvedPatchIds: [],
    });
  });

  it("rejects unsupported patch types rather than executing unknown behavior", async () => {
    await assert.rejects(
      validateDynamicPatchPackage(
        makePackage({ kind: "javascript-v1", source: "1+1" }, "test-patch-code", "knowledge-overlay-v1"),
      ),
      /kind is not allowed/,
    );
  });
});
