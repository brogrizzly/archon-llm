import {
  evaluateDynamicPatchActivationGate,
  recoverDynamicPatchActivation,
  type ValidatedDynamicPatch,
} from "@workspace/archon-inference/dynamic-patching";

const DB_NAME = "archon-dynamic-patching-v01";
const DB_VERSION = 1;
const MAX_PATCH_RECORDS = 8;
const MAX_EVIDENCE_EVENTS = 200;

export type DynamicPatchEventType =
  | "proposal"
  | "rejection"
  | "approval"
  | "activation-pending"
  | "activation"
  | "rollback"
  | "recovery";

export interface DynamicPatchEvidenceEvent {
  readonly sequence?: number;
  readonly eventId: string;
  readonly type: DynamicPatchEventType;
  readonly timestamp: string;
  readonly patchId: string | null;
  readonly manifestSha256?: string;
  readonly payloadSha256?: string;
  readonly reasonCode?: string;
}

export interface DynamicPatchSnapshot {
  readonly activePatchId: string | null;
  readonly pendingPatchId: string | null;
  readonly proposedPatchIds: readonly string[];
  readonly approvedPatchIds: readonly string[];
  readonly events: readonly DynamicPatchEvidenceEvent[];
  readonly activePackageText: string | null;
}

interface PatchStateRecord {
  readonly id: "runtime";
  activePatchId: string | null;
  pendingPatchId: string | null;
  proposedPatchIds: string[];
  approvedPatchIds: string[];
}

interface StoredPatchRecord {
  readonly patchId: string;
  readonly packageText: string;
  readonly manifestSha256: string;
  readonly payloadSha256: string;
}

interface StoreResult<T> {
  readonly ok: boolean;
  readonly value?: T;
  readonly reasonCode?: string;
}

function initialState(): PatchStateRecord {
  return {
    id: "runtime",
    activePatchId: null,
    pendingPatchId: null,
    proposedPatchIds: [],
    approvedPatchIds: [],
  };
}

function copyState(value: unknown): PatchStateRecord {
  if (!value || typeof value !== "object") return initialState();
  const raw = value as Partial<PatchStateRecord>;
  const idList = (input: unknown) =>
    Array.isArray(input)
      ? input.filter((item): item is string => typeof item === "string").slice(0, 12)
      : [];
  return {
    id: "runtime",
    activePatchId:
      typeof raw.activePatchId === "string" ? raw.activePatchId : null,
    pendingPatchId:
      typeof raw.pendingPatchId === "string" ? raw.pendingPatchId : null,
    proposedPatchIds: idList(raw.proposedPatchIds),
    approvedPatchIds: idList(raw.approvedPatchIds),
  };
}

function eventRecord(
  type: DynamicPatchEventType,
  patch: ValidatedDynamicPatch | null,
  reasonCode?: string,
): DynamicPatchEvidenceEvent {
  return {
    eventId: crypto.randomUUID(),
    type,
    timestamp: new Date().toISOString(),
    patchId: patch?.manifest.patchId ?? null,
    ...(patch
      ? {
          manifestSha256: patch.manifestSha256,
          payloadSha256: patch.payloadSha256,
        }
      : {}),
    ...(reasonCode ? { reasonCode } : {}),
  };
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function appendBoundedEvent(
  tx: IDBTransaction,
  events: IDBObjectStore,
  event: DynamicPatchEvidenceEvent,
): void {
  const count = events.count();
  count.onsuccess = () => {
    const limit =
      event.type === "recovery"
        ? MAX_EVIDENCE_EVENTS
        : MAX_EVIDENCE_EVENTS - 1;
    if (count.result >= limit) {
      tx.abort();
      return;
    }
    events.add(event);
  };
}

export class IndexedDbDynamicPatchStore {
  private database: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (!("indexedDB" in globalThis)) {
      return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
    }
    if (this.database) return this.database;
    const pending = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("state")) {
          db.createObjectStore("state", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("patches")) {
          db.createObjectStore("patches", { keyPath: "patchId" });
        }
        if (!db.objectStoreNames.contains("events")) {
          db.createObjectStore("events", {
            keyPath: "sequence",
            autoIncrement: true,
          });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Could not open the local patch store."));
      request.onblocked = () =>
        reject(new Error("Close another Archon tab to initialize patch storage."));
    });
    this.database = pending.catch((error: unknown) => {
      this.database = null;
      throw error;
    });
    return this.database!;
  }

  private async readSnapshot(): Promise<DynamicPatchSnapshot> {
    const db = await this.open();
    const tx = db.transaction(["state", "patches", "events"], "readonly");
    const completed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not read the local patch store."));
    });
    const stateRequest = tx.objectStore("state").get("runtime");
    const eventsRequest = tx.objectStore("events").getAll();
    const patchesRequest = tx.objectStore("patches").getAll();
    const [rawState, rawEvents, rawPatches] = await Promise.all([
      requestValue(stateRequest),
      requestValue(eventsRequest),
      requestValue(patchesRequest),
    ]);
    await completed;
    const state = copyState(rawState);
    const patches = rawPatches as StoredPatchRecord[];
    const activePackageText =
      patches.find((patch) => patch.patchId === state.activePatchId)?.packageText ??
      null;
    return Object.freeze({
      activePatchId: state.activePatchId,
      pendingPatchId: state.pendingPatchId,
      proposedPatchIds: Object.freeze([...state.proposedPatchIds]),
      approvedPatchIds: Object.freeze([...state.approvedPatchIds]),
      events: Object.freeze(rawEvents as DynamicPatchEvidenceEvent[]),
      activePackageText,
    });
  }

  async initialize(): Promise<DynamicPatchSnapshot> {
    const db = await this.open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("state", "readwrite");
      const store = tx.objectStore("state");
      const request = store.get("runtime");
      request.onsuccess = () => {
        if (!request.result) store.add(initialState());
      };
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not initialize patch storage."));
    });
    await this.recoverInterruptedActivation();
    return this.readSnapshot();
  }

  async recordProposal(patch: ValidatedDynamicPatch): Promise<void> {
    const db = await this.open();
    const patchText = new TextDecoder().decode(
      new TextEncoder().encode(
        JSON.stringify({ manifest: patch.manifest, payload: patch.payload }),
      ),
    );
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["state", "patches", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const patches = tx.objectStore("patches");
      const events = tx.objectStore("events");
      const countRequest = patches.count();
      countRequest.onsuccess = () => {
        const stateRequest = stateStore.get("runtime");
        stateRequest.onsuccess = () => {
          const state = copyState(stateRequest.result);
          const exists = state.proposedPatchIds.includes(patch.manifest.patchId);
          const stored = patches.get(patch.manifest.patchId);
          stored.onsuccess = () => {
            if (!stored.result && countRequest.result >= MAX_PATCH_RECORDS) {
              tx.abort();
              reject(new Error("Local patch store reached its eight-patch limit."));
              return;
            }
            patches.put({
              patchId: patch.manifest.patchId,
              packageText: patchText,
              manifestSha256: patch.manifestSha256,
              payloadSha256: patch.payloadSha256,
            } satisfies StoredPatchRecord);
            if (!exists) {
              if (state.proposedPatchIds.length >= 12) {
                tx.abort();
                reject(new Error("Local proposal list reached its bounded limit."));
                return;
              }
              state.proposedPatchIds.push(patch.manifest.patchId);
              stateStore.put(state);
              appendBoundedEvent(tx, events, eventRecord("proposal", patch));
            }
          };
        };
      };
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not record the patch proposal."));
    });
  }

  async recordRejection(reasonCode: string, patch: ValidatedDynamicPatch | null): Promise<void> {
    await this.appendStandaloneEvent(eventRecord("rejection", patch, reasonCode));
  }

  private async appendStandaloneEvent(
    event: DynamicPatchEvidenceEvent,
  ): Promise<void> {
    const db = await this.open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("events", "readwrite");
      const events = tx.objectStore("events");
      appendBoundedEvent(tx, events, event);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not append patch evidence."));
    });
  }

  async approve(patch: ValidatedDynamicPatch): Promise<StoreResult<void>> {
    const db = await this.open();
    const patchId = patch.manifest.patchId;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["state", "patches", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const patches = tx.objectStore("patches");
      const events = tx.objectStore("events");
      const request = stateStore.get("runtime");
      let result: StoreResult<void> = { ok: false, reasonCode: "patch-not-proposed" };
      request.onsuccess = () => {
        const state = copyState(request.result);
        const stored = patches.get(patchId);
        stored.onsuccess = () => {
          if (!stored.result || !state.proposedPatchIds.includes(patchId)) {
            appendBoundedEvent(
              tx,
              events,
              eventRecord("rejection", null, "patch-not-proposed"),
            );
            result = { ok: false, reasonCode: "patch-not-proposed" };
            return;
          }
          const record = stored.result as StoredPatchRecord;
          if (
            record.manifestSha256 !== patch.manifestSha256 ||
            record.payloadSha256 !== patch.payloadSha256
          ) {
            appendBoundedEvent(
              tx,
              events,
              eventRecord("rejection", patch, "stored-patch-digest-changed"),
            );
            result = { ok: false, reasonCode: "stored-patch-digest-changed" };
            return;
          }
          if (!state.approvedPatchIds.includes(patchId)) {
            state.approvedPatchIds.push(patchId);
            stateStore.put(state);
            appendBoundedEvent(tx, events, {
              ...eventRecord("approval", null),
              patchId,
              manifestSha256: record.manifestSha256,
              payloadSha256: record.payloadSha256,
            });
          }
          result = { ok: true };
        };
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not record patch approval."));
    });
  }

  async prepareActivation(
    patch: ValidatedDynamicPatch,
    safeBoundary: boolean,
  ): Promise<StoreResult<void>> {
    const db = await this.open();
    const patchId = patch.manifest.patchId;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["state", "patches", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const patches = tx.objectStore("patches");
      const events = tx.objectStore("events");
      const request = stateStore.get("runtime");
      let result: StoreResult<void> = { ok: false, reasonCode: "not-approved" };
      request.onsuccess = () => {
        const state = copyState(request.result);
        const stored = patches.get(patchId);
        stored.onsuccess = () => {
          const record = stored.result as StoredPatchRecord | undefined;
          if (!record) {
            appendBoundedEvent(
              tx,
              events,
              eventRecord("rejection", null, "patch-not-proposed"),
            );
            result = { ok: false, reasonCode: "patch-not-proposed" };
            return;
          }
          if (
            record.manifestSha256 !== patch.manifestSha256 ||
            record.payloadSha256 !== patch.payloadSha256
          ) {
            appendBoundedEvent(
              tx,
              events,
              eventRecord("rejection", patch, "stored-patch-digest-changed"),
            );
            result = { ok: false, reasonCode: "stored-patch-digest-changed" };
            return;
          }
          const gate = evaluateDynamicPatchActivationGate(
            state,
            patchId,
            safeBoundary,
          );
          if (!gate.ok) {
            appendBoundedEvent(tx, events, {
              ...eventRecord("rejection", null, gate.reasonCode),
              patchId,
              manifestSha256: record.manifestSha256,
              payloadSha256: record.payloadSha256,
            });
            result = {
              ok: false,
              reasonCode: gate.reasonCode,
            };
            return;
          }
          state.pendingPatchId = patchId;
          stateStore.put(state);
          appendBoundedEvent(tx, events, {
            ...eventRecord("activation-pending", null),
            patchId,
            manifestSha256: record.manifestSha256,
            payloadSha256: record.payloadSha256,
          });
          result = { ok: true };
        };
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not prepare patch activation."));
    });
  }

  async commitPendingActivation(patchId: string): Promise<void> {
    const db = await this.open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["state", "patches", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const patches = tx.objectStore("patches");
      const events = tx.objectStore("events");
      const stateRequest = stateStore.get("runtime");
      stateRequest.onsuccess = () => {
        const state = copyState(stateRequest.result);
        const patchRequest = patches.get(patchId);
        patchRequest.onsuccess = () => {
          const record = patchRequest.result as StoredPatchRecord | undefined;
          if (
            !record ||
            state.pendingPatchId !== patchId ||
            state.activePatchId !== null
          ) {
            tx.abort();
            reject(new Error("Pending activation no longer matches patch state."));
            return;
          }
          state.activePatchId = patchId;
          state.pendingPatchId = null;
          state.approvedPatchIds = state.approvedPatchIds.filter(
            (approved) => approved !== patchId,
          );
          stateStore.put(state);
          appendBoundedEvent(tx, events, {
            ...eventRecord("activation", null),
            patchId,
            manifestSha256: record.manifestSha256,
            payloadSha256: record.payloadSha256,
          });
        };
      };
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Patch activation transaction failed."));
    });
  }

  async activate(
    patch: ValidatedDynamicPatch,
    safeBoundary: boolean,
  ): Promise<StoreResult<void>> {
    const patchId = patch.manifest.patchId;
    const prepared = await this.prepareActivation(patch, safeBoundary);
    if (!prepared.ok) return prepared;
    try {
      await this.commitPendingActivation(patchId);
      return { ok: true };
    } catch (error) {
      await this.recoverInterruptedActivation();
      throw error;
    }
  }

  async recoverInterruptedActivation(): Promise<boolean> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["state", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const events = tx.objectStore("events");
      let recovered = false;
      const request = stateStore.get("runtime");
      request.onsuccess = () => {
        const state = copyState(request.result);
        const recovery = recoverDynamicPatchActivation(state);
        if (!recovery.patchId) return;
        state.activePatchId = recovery.state.activePatchId;
        state.pendingPatchId = recovery.state.pendingPatchId;
        state.approvedPatchIds = [...recovery.state.approvedPatchIds];
        stateStore.put(state);
        appendBoundedEvent(tx, events, {
          ...eventRecord(
            "recovery",
            null,
            "interrupted-activation-reset-to-baseline",
          ),
          patchId: recovery.patchId,
        });
        recovered = true;
      };
      tx.oncomplete = () => resolve(recovered);
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not recover interrupted patch activation."));
    });
  }

  async recoverToBaseline(reasonCode: string): Promise<void> {
    const db = await this.open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["state", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const events = tx.objectStore("events");
      const request = stateStore.get("runtime");
      request.onsuccess = () => {
        const state = copyState(request.result);
        const previousPatchId = state.activePatchId ?? state.pendingPatchId;
        state.activePatchId = null;
        state.pendingPatchId = null;
        state.approvedPatchIds = state.approvedPatchIds.filter(
          (approved) => approved !== previousPatchId,
        );
        stateStore.put(state);
        appendBoundedEvent(tx, events, {
          ...eventRecord("recovery", null, reasonCode),
          patchId: previousPatchId,
        });
      };
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not recover the patch baseline."));
    });
  }

  async rollback(safeBoundary: boolean): Promise<StoreResult<void>> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["state", "events"], "readwrite");
      const stateStore = tx.objectStore("state");
      const events = tx.objectStore("events");
      const request = stateStore.get("runtime");
      let result: StoreResult<void> = { ok: false, reasonCode: "no-active-patch" };
      request.onsuccess = () => {
        const state = copyState(request.result);
        const previous = state.activePatchId;
        if (!safeBoundary) {
          appendBoundedEvent(
            tx,
            events,
            eventRecord("rejection", null, "rollback-not-at-safe-boundary"),
          );
          result = {
            ok: false,
            reasonCode: "rollback-not-at-safe-boundary",
          };
          return;
        }
        if (!previous) return;
        state.activePatchId = null;
        state.pendingPatchId = null;
        state.approvedPatchIds = state.approvedPatchIds.filter(
          (approved) => approved !== previous,
        );
        stateStore.put(state);
        appendBoundedEvent(tx, events, {
          ...eventRecord("rollback", null),
          patchId: previous,
          reasonCode: "explicit-user-rollback-to-immutable-baseline",
        });
        result = { ok: true };
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error("Could not roll back the active patch."));
    });
  }

  async snapshot(): Promise<DynamicPatchSnapshot> {
    return this.readSnapshot();
  }
}
