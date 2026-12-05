export const DAY27_PROTOTYPE = Object.freeze({
  maturity: "BOUNDED_PROTOTYPE",
  evidenceStatus: "HYPOTHESIZED",
  runtimeClassification: "SOFTWARE_MODEL_ONLY",
  physicalValidation: false,
  requiresReplication: true,
  maximumPromptBytes: 512,
  submissionLeaseMs: 60_000,
  maximumStoredReceipts: 200,
} as const);

export type MobileInputModality = "unknown" | "native-paste" | "web-speech";
export type ConnectivityObservation = "online-observed" | "offline-observed" | "unknown";

export type Day27RuntimeIdentity = Readonly<{
  runtimeId: "archon-public-bpe-browser-worker";
  modelId: "archon-public-bpe-pilot";
  modelDigest: string;
  weightStorage: "experimental-rowwise-int8";
  computation: "dequantized-floating-point";
}>;

export type MobilePromptContext = Readonly<{
  inputModality: MobileInputModality;
  connectivityObservation: ConnectivityObservation;
  runtimeId: Day27RuntimeIdentity["runtimeId"];
  expectedModel: Readonly<{
    id: Day27RuntimeIdentity["modelId"];
    digest: string;
    weightStorage: Day27RuntimeIdentity["weightStorage"];
    computation: Day27RuntimeIdentity["computation"];
  }>;
}>;

export type MobilePromptEnvelope = Readonly<{
  schema: "archon-mobile-prompt-envelope-v1";
  intentId: string;
  idempotencyKey: string;
  prompt: string;
  promptUtf8Bytes: number;
  context: MobilePromptContext;
  contextDigest: string;
  requestDigest: string;
}>;

export type ArchonProposalReceipt = Readonly<{
  schema: "archon-proposal-receipt-v1";
  receiptId: string;
  requestId: string;
  intentId: string;
  idempotencyKey: string;
  expectedRequestDigest: string;
  contextDigest: string;
  responseDigest: string;
  actualModelIdentity: Readonly<{
    id: string;
    digest: string;
    weightStorage: string;
    computation: string;
  }>;
  finishReason: string;
  tokenCount: number;
  connectivityObservation: ConnectivityObservation;
  maturity: "BOUNDED_PROTOTYPE";
  evidenceStatus: "HYPOTHESIZED";
  runtimeClassification: "SOFTWARE_MODEL_ONLY";
  physicalValidation: false;
  requiresReplication: true;
  authority: "PROPOSAL_ONLY_NO_MATHCORE_OR_LEDGER_COMMIT";
}>;

export type WorkerProposalResponse = Readonly<{
  requestId: string;
  text: string | null;
  finishReason: string;
  tokenCount: number;
  modelDigest: string;
}>;

export type EncryptedPromptAndResponse = Readonly<{
  iv: string;
  authTag: string;
  ciphertext: string;
}>;

export interface Day27Vault {
  encrypt(plaintext: string, additionalData: string): EncryptedPromptAndResponse;
}

export type StoredDay27Submission = Readonly<{
  idempotencyKey: string;
  intentId: string;
  expectedRequestDigest: string;
  contextDigest: string;
  status: "processing" | "complete" | "vault-failed" | "failed";
  leaseExpiresAt: number;
  updatedAt: number;
  receipt?: ArchonProposalReceipt;
  encryptedPayload?: EncryptedPromptAndResponse;
}>;

export type Day27ClaimResult =
  | { readonly status: "claimed" }
  | { readonly status: "in-progress"; readonly record: StoredDay27Submission }
  | { readonly status: "complete"; readonly record: StoredDay27Submission };

export interface Day27Persistence {
  claim(
    envelope: MobilePromptEnvelope,
    now: number,
    leaseMs: number,
  ): Promise<Day27ClaimResult>;
  complete(record: StoredDay27Submission): Promise<void>;
  markFailure(
    idempotencyKey: string,
    expectedRequestDigest: string,
    status: "vault-failed" | "failed",
    now: number,
  ): Promise<void>;
  get(idempotencyKey: string): Promise<StoredDay27Submission | null>;
  clear(): Promise<void>;
}

export type Day27StartResult =
  | {
      readonly status: "started";
      readonly requestId: string;
      readonly envelope: MobilePromptEnvelope;
    }
  | {
      readonly status: "in-progress";
      readonly idempotencyKey: string;
    }
  | {
      readonly status: "already-complete";
      readonly receipt: ArchonProposalReceipt;
    };

type ActiveReference = {
  readonly envelope: MobilePromptEnvelope;
  readonly requestId: string;
  readonly expectedModel: Day27RuntimeIdentity;
  lastResponse?: WorkerProposalResponse;
  lastReceipt?: ArchonProposalReceipt;
};

const encoder = new TextEncoder();

function assertWellFormedUnicode(value: string): Uint8Array {
  const bytes = encoder.encode(value);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (decoded !== value) {
    throw new TypeError("Prompt contains an unpaired Unicode surrogate.");
  }
  return bytes;
}

function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Prompt context numbers must be finite.");
    }
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (typeof value !== "object" || value === undefined) {
    throw new TypeError("Prompt context must contain JSON values only.");
  }
  const record = value as Record<string, unknown>;
  const prototype = Object.getPrototypeOf(record) as object | null;
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("Prompt context must use plain objects.");
  }
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
    .join(",")}}`;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + 4 + part.byteLength, 0);
  const result = new Uint8Array(total);
  const view = new DataView(result.buffer);
  let offset = 0;
  for (const part of parts) {
    view.setUint32(offset, part.byteLength, false);
    offset += 4;
    result.set(part, offset);
    offset += part.byteLength;
  }
  return result;
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const exactBytes = new Uint8Array(bytes.byteLength);
  exactBytes.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", exactBytes.buffer);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
  }
  return value;
}

function isDigest(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function validateIntentId(value: string): void {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(value)) {
    throw new TypeError("Intent ID must be an opaque 16–128 character identifier.");
  }
}

function validateRuntimeIdentity(identity: Day27RuntimeIdentity): void {
  if (
    identity.runtimeId !== "archon-public-bpe-browser-worker" ||
    identity.modelId !== "archon-public-bpe-pilot" ||
    !isDigest(identity.modelDigest) ||
    identity.weightStorage !== "experimental-rowwise-int8" ||
    identity.computation !== "dequantized-floating-point"
  ) {
    throw new TypeError("The verified local model identity is not available.");
  }
}

function contextFromRuntime(
  identity: Day27RuntimeIdentity,
  modality: MobileInputModality,
  connectivity: ConnectivityObservation,
): MobilePromptContext {
  validateRuntimeIdentity(identity);
  if (!["unknown", "native-paste", "web-speech"].includes(modality)) {
    throw new TypeError("Input modality is not recognized.");
  }
  if (!["online-observed", "offline-observed", "unknown"].includes(connectivity)) {
    throw new TypeError("Connectivity observation is not recognized.");
  }
  return deepFreeze({
    inputModality: modality,
    connectivityObservation: connectivity,
    runtimeId: identity.runtimeId,
    expectedModel: {
      id: identity.modelId,
      digest: identity.modelDigest,
      weightStorage: identity.weightStorage,
      computation: identity.computation,
    },
  });
}

export async function createMobilePromptEnvelope(input: {
  intentId: string;
  prompt: string;
  context: MobilePromptContext;
}): Promise<MobilePromptEnvelope> {
  validateIntentId(input.intentId);
  if (typeof input.prompt !== "string" || input.prompt.trim().length === 0) {
    throw new TypeError("Prompt cannot be empty.");
  }
  const promptBytes = assertWellFormedUnicode(input.prompt);
  if (promptBytes.byteLength > DAY27_PROTOTYPE.maximumPromptBytes) {
    throw new RangeError("Prompt exceeds the existing 512 UTF-8 byte limit.");
  }
  const contextJson = canonicalJson(input.context);
  const contextBytes = encoder.encode(contextJson);
  const contextDigest = await sha256(contextBytes);
  const requestDigest = await sha256(
    concatBytes(
      encoder.encode("archon-mobile-prompt-envelope-v1"),
      promptBytes,
      contextBytes,
    ),
  );
  // The per-intent UUID is the idempotency key. Keep the full request digest
  // as a separate binding; do not expose a prompt-derived hash as the key.
  const idempotencyKey = input.intentId;
  return deepFreeze({
    schema: "archon-mobile-prompt-envelope-v1",
    intentId: input.intentId,
    idempotencyKey,
    prompt: input.prompt,
    promptUtf8Bytes: promptBytes.byteLength,
    context: JSON.parse(contextJson) as MobilePromptContext,
    contextDigest,
    requestDigest,
  });
}

async function recomputeEnvelopeDigests(
  envelope: MobilePromptEnvelope,
): Promise<{ requestDigest: string; contextDigest: string; idempotencyKey: string }> {
  const recomputed = await createMobilePromptEnvelope({
    intentId: envelope.intentId,
    prompt: envelope.prompt,
    context: envelope.context,
  });
  return {
    requestDigest: recomputed.requestDigest,
    contextDigest: recomputed.contextDigest,
    idempotencyKey: recomputed.idempotencyKey,
  };
}

function freezeReceipt(
  input: Omit<ArchonProposalReceipt, "maturity" | "evidenceStatus" | "runtimeClassification" | "physicalValidation" | "requiresReplication" | "authority">,
): ArchonProposalReceipt {
  return deepFreeze({
    ...input,
    maturity: DAY27_PROTOTYPE.maturity,
    evidenceStatus: DAY27_PROTOTYPE.evidenceStatus,
    runtimeClassification: DAY27_PROTOTYPE.runtimeClassification,
    physicalValidation: DAY27_PROTOTYPE.physicalValidation,
    requiresReplication: DAY27_PROTOTYPE.requiresReplication,
    authority: "PROPOSAL_ONLY_NO_MATHCORE_OR_LEDGER_COMMIT",
  });
}

export class Day27MobilePromptBridge {
  private readonly activeReferences = new Map<string, ActiveReference>();
  private readonly receipts = new Map<string, ArchonProposalReceipt>();

  constructor(
    private readonly persistence: Day27Persistence,
    private readonly getRuntimeIdentity: () => Day27RuntimeIdentity | null,
    private readonly now: () => number = Date.now,
    private readonly createRequestId: () => string = () => crypto.randomUUID(),
  ) {}

  async makeEnvelope(input: {
    intentId: string;
    prompt: string;
    modality?: MobileInputModality;
    connectivity?: ConnectivityObservation;
  }): Promise<MobilePromptEnvelope> {
    const identity = this.getRuntimeIdentity();
    if (!identity) throw new Error("Load and verify the local model before preparing a prompt.");
    return createMobilePromptEnvelope({
      intentId: input.intentId,
      prompt: input.prompt,
      context: contextFromRuntime(
        identity,
        input.modality ?? "unknown",
        input.connectivity ?? "unknown",
      ),
    });
  }

  async start(envelope: MobilePromptEnvelope): Promise<Day27StartResult> {
    const identity = this.getRuntimeIdentity();
    if (!identity) throw new Error("The local model is no longer verified.");
    validateRuntimeIdentity(identity);
    const hashes = await recomputeEnvelopeDigests(envelope);
    if (
      hashes.requestDigest !== envelope.requestDigest ||
      hashes.contextDigest !== envelope.contextDigest ||
      hashes.idempotencyKey !== envelope.idempotencyKey ||
      envelope.promptUtf8Bytes !== assertWellFormedUnicode(envelope.prompt).byteLength
    ) {
      throw new Error("Prompt envelope digest or UTF-8 byte count does not match.");
    }
    if (
      envelope.context.runtimeId !== identity.runtimeId ||
      envelope.context.expectedModel.id !== identity.modelId ||
      envelope.context.expectedModel.digest !== identity.modelDigest ||
      envelope.context.expectedModel.weightStorage !== identity.weightStorage ||
      envelope.context.expectedModel.computation !== identity.computation
    ) {
      throw new Error("Prompt envelope references a different or unverified runtime model.");
    }

    const claim = await this.persistence.claim(
      envelope,
      this.now(),
      DAY27_PROTOTYPE.submissionLeaseMs,
    );
    if (claim.status === "complete") {
      if (!claim.record.receipt) {
        throw new Error("Completed local submission is missing its receipt.");
      }
      return { status: "already-complete", receipt: claim.record.receipt };
    }
    if (claim.status === "in-progress") {
      return { status: "in-progress", idempotencyKey: envelope.idempotencyKey };
    }

    const requestId = this.createRequestId();
    if (!requestId || this.activeReferences.has(requestId)) {
      await this.persistence.markFailure(
        envelope.idempotencyKey,
        envelope.requestDigest,
        "failed",
        this.now(),
      );
      throw new Error("Runtime request reference was not unique.");
    }
    this.activeReferences.set(requestId, {
      envelope,
      requestId,
      expectedModel: identity,
    });
    return { status: "started", requestId, envelope };
  }

  async complete(
    response: WorkerProposalResponse,
    vault?: Day27Vault,
  ): Promise<ArchonProposalReceipt> {
    const reference = this.activeReferences.get(response.requestId);
    if (!reference) {
      throw new Error("Unknown or expired local inference request reference.");
    }
    const { envelope, expectedModel } = reference;
    const hashes = await recomputeEnvelopeDigests(envelope);
    if (hashes.requestDigest !== envelope.requestDigest) {
      await this.failReference(reference, "failed");
      throw new Error("Trusted prompt digest changed before receipt creation.");
    }
    if (response.modelDigest !== expectedModel.modelDigest) {
      await this.failReference(reference, "failed");
      throw new Error("Inference response came from a model other than the verified runtime model.");
    }
    if (
      !Number.isSafeInteger(response.tokenCount) ||
      response.tokenCount < 0 ||
      typeof response.finishReason !== "string" ||
      response.finishReason.length === 0 ||
      (response.text !== null && typeof response.text !== "string")
    ) {
      await this.failReference(reference, "failed");
      throw new Error("Inference response is malformed.");
    }

    let responseBytes: Uint8Array;
    try {
      responseBytes = response.text === null
        ? encoder.encode("archon-null-output")
        : assertWellFormedUnicode(response.text);
    } catch {
      await this.failReference(reference, "failed");
      throw new Error("Inference response contains invalid Unicode.");
    }
    const receipt = freezeReceipt({
      schema: "archon-proposal-receipt-v1",
      receiptId: reference.requestId,
      requestId: reference.requestId,
      intentId: envelope.intentId,
      idempotencyKey: envelope.idempotencyKey,
      expectedRequestDigest: hashes.requestDigest,
      contextDigest: hashes.contextDigest,
      responseDigest: await sha256(responseBytes),
      actualModelIdentity: {
        id: expectedModel.modelId,
        digest: response.modelDigest,
        weightStorage: expectedModel.weightStorage,
        computation: expectedModel.computation,
      },
      finishReason: response.finishReason,
      tokenCount: response.tokenCount,
      connectivityObservation: envelope.context.connectivityObservation,
    });

    reference.lastResponse = response;
    reference.lastReceipt = receipt;
    let encryptedPayload: EncryptedPromptAndResponse | undefined;
    if (vault) {
      try {
        const privatePayload = JSON.stringify({
          prompt: envelope.prompt,
          response: response.text,
        });
        encryptedPayload = vault.encrypt(privatePayload, envelope.idempotencyKey);
      } catch (error) {
        await this.persistence.markFailure(
          envelope.idempotencyKey,
          envelope.requestDigest,
          "vault-failed",
          this.now(),
        );
        throw error;
      }
    }

    await this.persistence.complete({
      idempotencyKey: envelope.idempotencyKey,
      intentId: envelope.intentId,
      expectedRequestDigest: envelope.requestDigest,
      contextDigest: envelope.contextDigest,
      status: "complete",
      leaseExpiresAt: 0,
      updatedAt: this.now(),
      receipt,
      ...(encryptedPayload ? { encryptedPayload } : {}),
    });
    this.receipts.set(receipt.receiptId, receipt);
    this.activeReferences.delete(reference.requestId);
    return receipt;
  }

  async retryVaultPersistence(
    requestId: string,
    vault: Day27Vault,
  ): Promise<ArchonProposalReceipt> {
    const reference = this.activeReferences.get(requestId);
    if (!reference?.lastResponse || !reference.lastReceipt) {
      throw new Error("No failed encrypted write is available for this request.");
    }
    return this.complete(reference.lastResponse, vault);
  }

  async verifyReceiptCopy(receiptId: string, text: string): Promise<boolean> {
    const receipt = this.receipts.get(receiptId);
    if (!receipt) return false;
    return (await sha256(assertWellFormedUnicode(text))) === receipt.responseDigest;
  }

  async markWorkerFailure(requestId: string): Promise<void> {
    const reference = this.activeReferences.get(requestId);
    if (reference) await this.failReference(reference, "failed");
  }

  async clearLocalReceipts(): Promise<void> {
    await this.persistence.clear();
    this.activeReferences.clear();
    this.receipts.clear();
  }

  private async failReference(
    reference: ActiveReference,
    status: "vault-failed" | "failed",
  ): Promise<void> {
    await this.persistence.markFailure(
      reference.envelope.idempotencyKey,
      reference.envelope.requestDigest,
      status,
      this.now(),
    );
    if (status === "failed") this.activeReferences.delete(reference.requestId);
  }
}

const DATABASE_NAME = "archon-day27-mobile-bridge";
const DATABASE_VERSION = 1;
const STORE_NAME = "submission-receipts";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("This browser does not support local submission receipts."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "idempotencyKey" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local receipt storage could not open."));
    request.onblocked = () => reject(new Error("Close another Archon tab before updating local receipts."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Local receipt transaction was aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("Local receipt transaction failed."));
  });
}

export class IndexedDbDay27Persistence implements Day27Persistence {
  async claim(
    envelope: MobilePromptEnvelope,
    now: number,
    leaseMs: number,
  ): Promise<Day27ClaimResult> {
    const database = await openDatabase();
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      let result: Day27ClaimResult | null = null;
      let failureMessage = "The local idempotency record did not match this prompt.";
      const request = store.get(envelope.idempotencyKey);
      request.onsuccess = () => {
        const existing = request.result as StoredDay27Submission | undefined;
        if (existing) {
          if (existing.expectedRequestDigest !== envelope.requestDigest) {
            transaction.abort();
            return;
          }
          if (existing.status === "complete") {
            result = { status: "complete", record: existing };
            return;
          }
          if (existing.status === "processing" && existing.leaseExpiresAt > now) {
            result = { status: "in-progress", record: existing };
            return;
          }
        }
        const record: StoredDay27Submission = {
          idempotencyKey: envelope.idempotencyKey,
          intentId: envelope.intentId,
          expectedRequestDigest: envelope.requestDigest,
          contextDigest: envelope.contextDigest,
          status: "processing",
          leaseExpiresAt: now + leaseMs,
          updatedAt: now,
        };
        const countRequest = store.count();
        countRequest.onsuccess = () => {
          if (
            countRequest.result >= DAY27_PROTOTYPE.maximumStoredReceipts &&
            !existing
          ) {
            failureMessage = "Local proposal receipt storage is full. Clear its records before starting another intent.";
            transaction.abort();
            return;
          }
          store.put(record);
          result = { status: "claimed" };
        };
      };
      try {
        await done;
      } catch {
        throw new Error(failureMessage);
      }
      if (!result) throw new Error("The local submission could not be reserved.");
      return result;
    } finally {
      database.close();
    }
  }

  async complete(record: StoredDay27Submission): Promise<void> {
    const database = await openDatabase();
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(record.idempotencyKey);
      request.onsuccess = () => {
        const current = request.result as StoredDay27Submission | undefined;
        if (
          !current ||
          current.expectedRequestDigest !== record.expectedRequestDigest ||
          !["processing", "vault-failed"].includes(current.status)
        ) {
          transaction.abort();
          return;
        }
        store.put(record);
      };
      await done;
    } catch {
      throw new Error("The local proposal receipt could not be committed.");
    } finally {
      database.close();
    }
  }

  async markFailure(
    idempotencyKey: string,
    expectedRequestDigest: string,
    status: "vault-failed" | "failed",
    now: number,
  ): Promise<void> {
    const database = await openDatabase();
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(idempotencyKey);
      request.onsuccess = () => {
        const current = request.result as StoredDay27Submission | undefined;
        if (!current || current.expectedRequestDigest !== expectedRequestDigest) {
          transaction.abort();
          return;
        }
        store.put({ ...current, status, updatedAt: now, leaseExpiresAt: 0 });
      };
      await done;
    } catch {
      throw new Error("The local submission failure could not be recorded.");
    } finally {
      database.close();
    }
  }

  async get(idempotencyKey: string): Promise<StoredDay27Submission | null> {
    const database = await openDatabase();
    try {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const done = transactionDone(transaction);
      const request = transaction.objectStore(STORE_NAME).get(idempotencyKey);
      const record = await new Promise<StoredDay27Submission | undefined>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result as StoredDay27Submission | undefined);
        request.onerror = () => reject(request.error ?? new Error("Local receipt read failed."));
      });
      await done;
      return record ?? null;
    } finally {
      database.close();
    }
  }

  async clear(): Promise<void> {
    const database = await openDatabase();
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      transaction.objectStore(STORE_NAME).clear();
      await done;
    } finally {
      database.close();
    }
  }
}
