const DATABASE_NAME = "archon-benchmark-history";
const DATABASE_VERSION = 1;
const STORE_NAME = "append-only-records";
const MAX_RECORDS = 200;
const MAX_TOTAL_BYTES = 2 * 1024 * 1024;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("This browser does not support local history storage."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Local benchmark history could not open."));
    request.onblocked = () =>
      reject(new Error("Close another Archon tab before changing local history."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Local history request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Local history transaction was aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Local history transaction failed."));
  });
}

type StoredHistoryRecord = {
  readonly id: string;
  readonly json: string;
  readonly bytes: number;
  readonly savedAt: string;
};

export async function appendBenchmarkHistoryRecord(record: unknown): Promise<void> {
  const json = JSON.stringify(record);
  if (typeof json !== "string") {
    throw new Error("The benchmark record could not be converted to JSON.");
  }
  const bytes = new TextEncoder().encode(json).byteLength;
  if (bytes === 0 || bytes > MAX_TOTAL_BYTES) {
    throw new Error("This benchmark record exceeds the local history size limit.");
  }

  const parsed = record as { id?: unknown };
  if (typeof parsed?.id !== "string" || parsed.id.length < 1 || parsed.id.length > 128) {
    throw new Error("The benchmark record has an invalid identifier.");
  }

  const database = await openDatabase();
  try {
    const readTransaction = database.transaction(STORE_NAME, "readonly");
    const readDone = transactionDone(readTransaction);
    const existing = await requestResult(
      readTransaction.objectStore(STORE_NAME).getAll() as IDBRequest<
        StoredHistoryRecord[]
      >,
    );
    await readDone;
    if (existing.some((item) => item.id === parsed.id)) {
      throw new Error("Local history is append-only; this record ID already exists.");
    }
    const totalBytes = existing.reduce((total, item) => total + item.bytes, 0);
    if (existing.length >= MAX_RECORDS || totalBytes + bytes > MAX_TOTAL_BYTES) {
      throw new Error("Local benchmark history is full; export it before adding more records.");
    }

    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(STORE_NAME).add({
      id: parsed.id,
      json,
      bytes,
      savedAt: new Date().toISOString(),
    } satisfies StoredHistoryRecord);
    await done;
  } finally {
    database.close();
  }
}

export async function readBenchmarkHistory(): Promise<unknown[]> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const records = await requestResult(
      transaction.objectStore(STORE_NAME).getAll() as IDBRequest<
        StoredHistoryRecord[]
      >,
    );
    await done;
    return records
      .sort((left, right) => left.savedAt.localeCompare(right.savedAt))
      .map((record) => {
        if (
          typeof record.json !== "string" ||
          new TextEncoder().encode(record.json).byteLength !== record.bytes
        ) {
          throw new Error(`Saved history record ${record.id} is incomplete.`);
        }
        try {
          return JSON.parse(record.json) as unknown;
        } catch {
          throw new Error(`Saved history record ${record.id} is not valid JSON.`);
        }
      });
  } finally {
    database.close();
  }
}

export async function getBenchmarkHistoryCount(): Promise<number> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const count = await requestResult(
      transaction.objectStore(STORE_NAME).count(),
    );
    await done;
    return count;
  } finally {
    database.close();
  }
}

export async function removeBenchmarkHistory(): Promise<void> {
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
