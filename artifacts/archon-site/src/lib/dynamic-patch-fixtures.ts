import {
  DYNAMIC_PATCH_BASE,
  serializeDynamicPatchPackage,
  type DynamicPatchManifest,
  type DynamicPatchPayload,
} from "@workspace/archon-inference/dynamic-patching";

export interface DynamicPatchFixture {
  readonly label: string;
  readonly explanation: string;
  readonly manifest: DynamicPatchManifest;
  readonly payload: DynamicPatchPayload;
  readonly packageBytes: Uint8Array;
}

function makeFixture(
  manifest: DynamicPatchManifest,
  payload: DynamicPatchPayload,
  label: string,
  explanation: string,
): DynamicPatchFixture {
  return Object.freeze({
    label,
    explanation,
    manifest,
    payload,
    packageBytes: serializeDynamicPatchPackage(manifest, payload),
  });
}

const common = {
  format: "archon-dynamic-patch-v1" as const,
  version: "0.1.0",
  targetComponent: "browser-local-public-bpe" as const,
  compatibleBase: DYNAMIC_PATCH_BASE,
  provenance: {
    type: "project-authored-fixture" as const,
    source: "Archon Dynamic Patching V0.1",
    date: "2026-12-07",
  },
  scope: "device-lab-experiment-only" as const,
  dependencies: [] as const,
  conflicts: [] as const,
  resourceBounds: {
    maxPayloadBytes: 512,
    maxAdditionalMemoryBytes: 4_096,
  },
  rollback: {
    method: "deactivate-to-immutable-bpe-baseline" as const,
    baselineId: `public-bpe-${DYNAMIC_PATCH_BASE.sha256}`,
  },
};

const knowledgePayload: DynamicPatchPayload = Object.freeze({
  kind: "knowledge-overlay-v1",
  entries: Object.freeze([
    Object.freeze({
      key: "triangle-doctrine",
      value:
        "Probability proposes; MathCore validates; Ledger remembers; Human authorizes.",
    }),
  ]),
});

const mathPayload: DynamicPatchPayload = Object.freeze({
  kind: "math-correction-v1",
  fixtureId: "g4lo-3-4-5-displacement",
  action: "replace-candidate-with-independent-result",
});

const runtimePayload: DynamicPatchPayload = Object.freeze({
  kind: "runtime-config-v1",
  maxGeneratedTokens: 8,
});

export const DYNAMIC_PATCH_FIXTURES: readonly DynamicPatchFixture[] =
  Object.freeze([
    makeFixture(
      {
        ...common,
        patchId: "dpv01-knowledge-triangle",
        kind: "knowledge-overlay-v1",
        payloadSha256:
          "eb8f959695c08958244ffc4a95cbedc45a4aa98fb91a42c5fc7d0bd8821c29c0",
      },
      knowledgePayload,
      "Data-only knowledge note",
      "Adds one bounded text fact. It does not train or change model weights.",
    ),
    makeFixture(
      {
        ...common,
        patchId: "dpv01-math-g4lo-345",
        kind: "math-correction-v1",
        payloadSha256:
          "e9cb74eaa6efcaea9fa39e35ac175ecff9d92f6c450d5e985c226fd62da7bdbb",
      },
      mathPayload,
      "Deterministic 3–4–5 correction",
      "Rejects a fixed candidate and calls the existing independent geometry fixture.",
    ),
    makeFixture(
      {
        ...common,
        patchId: "dpv01-runtime-cap-8",
        kind: "runtime-config-v1",
        payloadSha256:
          "c8573b8880a760c50c54638dbf5cf1f315832fc067f9bef242c21d2e28790426",
      },
      runtimePayload,
      "Lower generation cap",
      "Reduces the BPE runner cap from 16 tokens to 8; it cannot raise any limit.",
    ),
  ]);
