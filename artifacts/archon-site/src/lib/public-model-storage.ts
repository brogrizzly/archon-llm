export type PublicBpeBundleKind = "reference" | "quantized";

export type PublicBpeStoragePin = {
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
};

export type StoredPublicBpeBundle = {
  readonly kind: PublicBpeBundleKind;
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly savedAt: string;
  readonly data: ArrayBuffer;
};

export type PublicBpeStorageStatus = {
  readonly kind: PublicBpeBundleKind;
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly savedAt: string;
};

const DATABASE_NAME = "archon-public-bpe-models";
const DATABASE_VERSION = 1;
const STORE_NAME = "verified-bundles";
const MAX_BUNDLE_BYTES = 1_048_576;

export type PersistentStorageRequest =
  | "granted"
  | "already-granted"
  | "denied"
  | "unsupported"
  | "unavailable";

export async function requestPersistentModelStorage(): Promise<PersistentStorageRequest> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return "unsupported";
  }
  try {
    if (navigator.storage.persisted && (await navigator.storage.persisted())) {
      return "already-granted";
    }
    return (await navigator.storage.persist()) ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

type StoredRecord = StoredPublicBpeBundle;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("This browser does not support local model storage."),
    );
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "kind" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Local model storage could not open."));
    request.onblocked = () =>
      reject(new Error("Close the other Archon tab to update local model storage."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Local model storage request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Local model storage write was aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Local model storage transaction failed."));
  });
}

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("This browser cannot verify a model file with SHA-256.");
  }
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyData(
  kind: PublicBpeBundleKind,
  data: ArrayBuffer,
  pin: PublicBpeStoragePin,
): Promise<void> {
  if (!(data instanceof ArrayBuffer) || data.byteLength !== pin.bytes) {
    throw new Error(`The saved ${kind} model has the wrong file size.`);
  }
  if (data.byteLength > MAX_BUNDLE_BYTES) {
    throw new Error(`The saved ${kind} model exceeds the local size limit.`);
  }
  if ((await sha256Hex(data)) !== pin.sha256) {
    throw new Error(`The saved ${kind} model failed its SHA-256 check.`);
  }
}

export async function saveVerifiedPublicBpeBundles(
  bundles: {
    readonly reference: ArrayBuffer;
    readonly quantized: ArrayBuffer;
  },
  pins: {
    readonly reference: PublicBpeStoragePin;
    readonly quantized: PublicBpeStoragePin;
  },
): Promise<PublicBpeStorageStatus[]> {
  await Promise.all([
    verifyData("reference", bundles.reference, pins.reference),
    verifyData("quantized", bundles.quantized, pins.quantized),
  ]);

  const savedAt = new Date().toISOString();
  const records: StoredRecord[] = [
    {
      kind: "reference",
      file: pins.reference.file,
      bytes: pins.reference.bytes,
      sha256: pins.reference.sha256,
      savedAt,
      data: bundles.reference.slice(0),
    },
    {
      kind: "quantized",
      file: pins.quantized.file,
      bytes: pins.quantized.bytes,
      sha256: pins.quantized.sha256,
      savedAt,
      data: bundles.quantized.slice(0),
    },
  ];

  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    const store = transaction.objectStore(STORE_NAME);
    for (const record of records) store.put(record);
    await done;
    return records.map(({ data: _data, ...status }) => status);
  } finally {
    database.close();
  }
}

export async function readVerifiedPublicBpeBundles(
  pins: {
    readonly reference: PublicBpeStoragePin;
    readonly quantized: PublicBpeStoragePin;
  },
): Promise<{
  readonly reference: StoredPublicBpeBundle;
  readonly quantized: StoredPublicBpeBundle;
}> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const store = transaction.objectStore(STORE_NAME);
    const [reference, quantized] = await Promise.all([
      requestResult(store.get("reference") as IDBRequest<StoredRecord | undefined>),
      requestResult(store.get("quantized") as IDBRequest<StoredRecord | undefined>),
    ]);
    await done;
    if (!reference || !quantized) {
      throw new Error("Both verified public model files must be saved on this device.");
    }

    const records = { reference, quantized };
    for (const kind of ["reference", "quantized"] as const) {
      const record = records[kind];
      const pin = pins[kind];
      if (
        record.kind !== kind ||
        record.file !== pin.file ||
        record.bytes !== pin.bytes ||
        record.sha256 !== pin.sha256
      ) {
        throw new Error(`Saved ${kind} model metadata does not match this release.`);
      }
      await verifyData(kind, record.data, pin);
    }
    return records;
  } finally {
    database.close();
  }
}

export async function getPublicBpeStorageStatus(): Promise<
  PublicBpeStorageStatus[]
> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const request = transaction.objectStore(STORE_NAME).getAll() as IDBRequest<
      StoredRecord[]
    >;
    const records = await requestResult(request);
    await done;
    return records
      .filter(
        (record) =>
          (record.kind === "reference" || record.kind === "quantized") &&
          record.data instanceof ArrayBuffer &&
          record.data.byteLength === record.bytes &&
          record.data.byteLength <= MAX_BUNDLE_BYTES,
      )
      .map(({ data: _data, ...status }) => status);
  } finally {
    database.close();
  }
}

export async function removeSavedPublicBpeBundles(): Promise<void> {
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
