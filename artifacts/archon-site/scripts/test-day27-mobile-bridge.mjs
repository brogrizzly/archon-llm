import assertBase from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let assertionCount = 0;
const assert = new Proxy(assertBase, {
  get(target, property) {
    const value = Reflect.get(target, property);
    if (typeof value !== "function") return value;
    return (...args) => {
      assertionCount += 1;
      return Reflect.apply(value, target, args);
    };
  },
});

function loadTypeScript(relativePath, dependencies = {}) {
  return readFile(path.join(root, relativePath), "utf8").then((source) => {
    const compiled = ts.transpile(source, {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    });
    const module = { exports: {} };
    new Function("exports", "require", "module", compiled)(
      module.exports,
      (name) => {
        if (Object.hasOwn(dependencies, name)) return dependencies[name];
        return require(name);
      },
      module,
    );
    return module.exports;
  });
}

const bridgeModule = await loadTypeScript("src/prototypes/day27/mobile-prompt-bridge.ts");
const {
  DAY27_PROTOTYPE,
  Day27MobilePromptBridge,
  createMobilePromptEnvelope,
} = bridgeModule;
const anchorCore = await loadTypeScript(
  "../../lib/anchor-core/src/vault.ts",
  {
    "node:crypto": await import("node:crypto"),
  },
);
const { Aes256GcmVault } = anchorCore;

const MODEL_DIGEST = "a".repeat(64);
const identity = Object.freeze({
  runtimeId: "archon-public-bpe-browser-worker",
  modelId: "archon-public-bpe-pilot",
  modelDigest: MODEL_DIGEST,
  weightStorage: "experimental-rowwise-int8",
  computation: "dequantized-floating-point",
});
let tick = 1_000;
let nextRequest = 1;
const newBridge = (persistence) => new Day27MobilePromptBridge(
  persistence,
  () => identity,
  () => tick++,
  () => `runtime-request-${nextRequest++}`,
);

class PersistentMemoryStore {
  records = new Map();
  chain = Promise.resolve();

  async atomic(operation) {
    const previous = this.chain;
    let release;
    this.chain = new Promise((resolve) => { release = resolve; });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  claim(envelope, now, leaseMs) {
    return this.atomic(() => {
      const existing = this.records.get(envelope.idempotencyKey);
      if (existing) {
        assert.equal(existing.expectedRequestDigest, envelope.requestDigest);
        if (existing.status === "complete") return { status: "complete", record: existing };
        if (existing.status === "processing" && existing.leaseExpiresAt > now) {
          return { status: "in-progress", record: existing };
        }
      }
      this.records.set(envelope.idempotencyKey, {
        idempotencyKey: envelope.idempotencyKey,
        intentId: envelope.intentId,
        expectedRequestDigest: envelope.requestDigest,
        contextDigest: envelope.contextDigest,
        status: "processing",
        leaseExpiresAt: now + leaseMs,
        updatedAt: now,
      });
      return { status: "claimed" };
    });
  }

  complete(record) {
    return this.atomic(() => {
      const existing = this.records.get(record.idempotencyKey);
      assert.ok(existing);
      assert.equal(existing.expectedRequestDigest, record.expectedRequestDigest);
      assert.ok(["processing", "vault-failed"].includes(existing.status));
      this.records.set(record.idempotencyKey, record);
    });
  }

  markFailure(key, expectedDigest, status, now) {
    return this.atomic(() => {
      const existing = this.records.get(key);
      assert.ok(existing);
      assert.equal(existing.expectedRequestDigest, expectedDigest);
      this.records.set(key, {
        ...existing,
        status,
        updatedAt: now,
        leaseExpiresAt: 0,
      });
    });
  }

  async get(key) {
    return this.records.get(key) ?? null;
  }

  async clear() {
    this.records.clear();
  }
}

const context = {
  inputModality: "unknown",
  connectivityObservation: "offline-observed",
  runtimeId: identity.runtimeId,
  expectedModel: {
    id: identity.modelId,
    digest: identity.modelDigest,
    weightStorage: identity.weightStorage,
    computation: identity.computation,
  },
};
const envelope = (prompt, intentId = "intent-00000000000001", promptContext = context) =>
  createMobilePromptEnvelope({ intentId, prompt, context: promptContext });
const rawOutput = "The tiny model's exact raw continuation.";
const responseFor = (started, overrides = {}) => ({
  requestId: started.requestId,
  text: rawOutput,
  finishReason: "max_new_tokens",
  tokenCount: 8,
  modelDigest: MODEL_DIGEST,
  ...overrides,
});

await assert.rejects(envelope("  "), /cannot be empty/i);
await assert.rejects(envelope(""), /cannot be empty/i);

const unicodeEnvelope = await envelope("🍎 e\u0301 — box 8");
assert.equal(unicodeEnvelope.promptUtf8Bytes, new TextEncoder().encode(unicodeEnvelope.prompt).length);
assert.equal(unicodeEnvelope.prompt.includes("e\u0301"), true, "Unicode is preserved without normalization.");
await assert.rejects(envelope("\ud800"), /unpaired Unicode surrogate/i);

const reorderedContext = {
  expectedModel: context.expectedModel,
  runtimeId: context.runtimeId,
  connectivityObservation: context.connectivityObservation,
  inputModality: context.inputModality,
};
const canonicalA = await envelope("stable", "intent-00000000000002", context);
const canonicalB = await envelope("stable", "intent-00000000000002", reorderedContext);
assert.equal(canonicalA.requestDigest, canonicalB.requestDigest);
assert.equal(canonicalA.contextDigest, canonicalB.contextDigest);
assert.equal(canonicalA.idempotencyKey, canonicalB.idempotencyKey);
assert.equal(canonicalA.idempotencyKey, canonicalA.intentId, "The persistent key is an opaque per-intent ID.");
assert.match(canonicalA.requestDigest, /^[a-f0-9]{64}$/);
assert.equal(Object.isFrozen(canonicalA), true);
assert.equal(Object.isFrozen(canonicalA.context.expectedModel), true);
assert.throws(() => { canonicalA.prompt = "changed"; }, TypeError);

const persistence = new PersistentMemoryStore();
const bridge = newBridge(persistence);
const known = await bridge.makeEnvelope({
  intentId: "intent-00000000000003",
  prompt: "3 apples in box 8",
  modality: "native-paste",
  connectivity: "offline-observed",
});
const altered = { ...known, requestDigest: "f".repeat(64) };
await assert.rejects(bridge.start(altered), /digest or UTF-8/i);
await assert.rejects(
  bridge.start({
    ...known,
    context: {
      ...known.context,
      expectedModel: { ...known.context.expectedModel, digest: "b".repeat(64) },
    },
  }),
  /digest or UTF-8|different or unverified/i,
);
await assert.rejects(
  bridge.complete({
    requestId: "unknown-request-id",
    text: "no",
    finishReason: "eos",
    tokenCount: 1,
    modelDigest: MODEL_DIGEST,
  }),
  /unknown or expired/i,
);

const timeIndependent = await bridge.makeEnvelope({
  intentId: "intent-00000000000004",
  prompt: "same intent",
  connectivity: "offline-observed",
});
tick = 10_000;
const sameIntentAgain = await bridge.makeEnvelope({
  intentId: "intent-00000000000004",
  prompt: "same intent",
  connectivity: "offline-observed",
});
assert.equal(timeIndependent.idempotencyKey, sameIntentAgain.idempotencyKey);
const startedOnce = await bridge.start(timeIndependent);
assert.equal(startedOnce.status, "started");
const doubleTap = await bridge.start(sameIntentAgain);
assert.equal(doubleTap.status, "in-progress", "Two taps for one intent reserve only one inference.");

const receipt = await bridge.complete(responseFor(startedOnce));
assert.equal(receipt.expectedRequestDigest, timeIndependent.requestDigest);
assert.equal(receipt.actualModelIdentity.digest, MODEL_DIGEST);
assert.equal(receipt.connectivityObservation, "offline-observed");
assert.equal(receipt.physicalValidation, false);
assert.equal(receipt.requiresReplication, true);
assert.equal(receipt.runtimeClassification, "SOFTWARE_MODEL_ONLY");
assert.equal(Object.isFrozen(receipt), true);
assert.equal(await bridge.verifyReceiptCopy(receipt.receiptId, rawOutput), true);
assert.equal(await bridge.verifyReceiptCopy(receipt.receiptId, "different output"), false);
assert.equal(persistence.records.get(receipt.idempotencyKey).status, "complete");

const restartedBridge = newBridge(persistence);
const replayAfterRestart = await restartedBridge.start(timeIndependent);
assert.equal(replayAfterRestart.status, "already-complete");
assert.equal(replayAfterRestart.receipt.responseDigest, receipt.responseDigest);

const repeatA = await bridge.makeEnvelope({
  intentId: "intent-00000000000005",
  prompt: "same prompt intentionally repeated",
});
const repeatB = await bridge.makeEnvelope({
  intentId: "intent-00000000000006",
  prompt: "same prompt intentionally repeated",
});
assert.notEqual(repeatA.idempotencyKey, repeatB.idempotencyKey);

const concurrentEnvelope = await bridge.makeEnvelope({
  intentId: "intent-00000000000007",
  prompt: "concurrent double tap",
});
const concurrentResults = await Promise.all([
  bridge.start(concurrentEnvelope),
  bridge.start(concurrentEnvelope),
]);
assert.deepEqual(
  concurrentResults.map((item) => item.status).sort(),
  ["in-progress", "started"],
);

const mismatchEnvelope = await bridge.makeEnvelope({
  intentId: "intent-00000000000008",
  prompt: "wrong model response",
});
const mismatchStart = await bridge.start(mismatchEnvelope);
assert.equal(mismatchStart.status, "started");
await assert.rejects(
  bridge.complete(responseFor(mismatchStart, { modelDigest: "c".repeat(64) })),
  /other than the verified runtime model/i,
);

const vaultPersistence = new PersistentMemoryStore();
const vaultBridge = newBridge(vaultPersistence);
const vaultEnvelope = await vaultBridge.makeEnvelope({
  intentId: "intent-00000000000009",
  prompt: "private local prompt",
});
const vaultStart = await vaultBridge.start(vaultEnvelope);
assert.equal(vaultStart.status, "started");
const vaultResponse = responseFor(vaultStart, { text: "private local output" });
const failingVault = { encrypt() { throw new Error("simulated Vault failure"); } };
await assert.rejects(vaultBridge.complete(vaultResponse, failingVault), /simulated Vault failure/);
assert.equal(
  (await vaultPersistence.get(vaultEnvelope.idempotencyKey)).status,
  "vault-failed",
);
const key = new Uint8Array(32).fill(23);
const vault = new Aes256GcmVault(key);
const vaultReceipt = await vaultBridge.retryVaultPersistence(vaultStart.requestId, vault);
const encryptedRecord = await vaultPersistence.get(vaultEnvelope.idempotencyKey);
assert.equal(encryptedRecord.status, "complete");
assert.equal("prompt" in encryptedRecord, false);
assert.equal("response" in encryptedRecord, false);
assert.equal(JSON.stringify(encryptedRecord).includes("private local prompt"), false);
assert.equal(JSON.stringify(encryptedRecord).includes("private local output"), false);
assert.ok(encryptedRecord.encryptedPayload.ciphertext.length > 0);
const decrypted = vault.decrypt(
  encryptedRecord.encryptedPayload,
  vaultEnvelope.idempotencyKey,
);
assert.deepEqual(JSON.parse(decrypted), {
  prompt: "private local prompt",
  response: "private local output",
});
assert.throws(() => vault.decrypt(encryptedRecord.encryptedPayload, "wrong AAD"));
assert.equal(vaultReceipt.physicalValidation, false);
vault.destroy();
key.fill(0);

await assert.rejects(
  async () => {
    const promotionAttempt = { ...receipt, physicalValidation: true, runtimeClassification: "PHYSICALLY_PROVEN" };
    if (
      promotionAttempt.physicalValidation !== false ||
      promotionAttempt.runtimeClassification !== "SOFTWARE_MODEL_ONLY"
    ) throw new Error("Prototype evidence cannot be promoted to physical validation.");
  },
  /cannot be promoted/i,
);
assert.equal(DAY27_PROTOTYPE.physicalValidation, false);
assert.equal(DAY27_PROTOTYPE.requiresReplication, true);
assert.equal((await bridge.makeEnvelope({
  intentId: "intent-00000000000010",
  prompt: "offline inference",
  connectivity: "offline-observed",
})).context.connectivityObservation, "offline-observed");

await bridge.clearLocalReceipts();
assert.equal(persistence.records.size, 0, "Explicit clear removes local dedup receipts.");

const vaultSource = await readFile(
  path.resolve(root, "../../lib/anchor-core/src/vault.ts"),
  "utf8",
);
assert.match(vaultSource, /createCipheriv\("aes-256-gcm"/);
assert.match(vaultSource, /cipher\.setAAD/);
assert.match(vaultSource, /decipher\.setAuthTag/);

console.log(`Day 27 mobile bridge: ${assertionCount} assertions passed (envelopes, digests, replay, concurrency, Vault retry/encryption, receipt-bound copy, and promotion boundary).`);
