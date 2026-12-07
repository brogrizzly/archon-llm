import { useEffect, useMemo, useState } from "react";
import {
  DYNAMIC_PATCH_FIXTURES,
  type DynamicPatchFixture,
} from "@/lib/dynamic-patch-fixtures";
import { DYNAMIC_PATCH_BASE } from "@workspace/archon-inference/dynamic-patching";
import { IndexedDbDynamicPatchStore, type DynamicPatchSnapshot } from "@/lib/dynamic-patch-store";
import {
  DYNAMIC_PATCH_LIMITS,
  evaluateDynamicPatchFixture,
  getDynamicPatchRuntimeCap,
  validateDynamicPatchPackage,
  type ValidatedDynamicPatch,
} from "@workspace/archon-inference/dynamic-patching";

function visibleHeapBytes(): number | null {
  const memory = (
    performance as Performance & {
      memory?: { readonly usedJSHeapSize?: number };
    }
  ).memory;
  return typeof memory?.usedJSHeapSize === "number"
    ? memory.usedJSHeapSize
    : null;
}

function eventLabel(type: string): string {
  switch (type) {
    case "proposal": return "Proposal recorded";
    case "rejection": return "Proposal rejected";
    case "approval": return "Human approval recorded";
    case "activation-pending": return "Activation prepared";
    case "activation": return "Patch activated";
    case "rollback": return "Returned to baseline";
    case "recovery": return "Recovered to baseline";
    default: return "Unknown event";
  }
}

export function DynamicPatchingLab({
  inferenceBusy,
  isInferenceBusy,
  onTransitionBusyChange,
  onRuntimeGenerationCapChange,
}: {
  inferenceBusy: boolean;
  isInferenceBusy: () => boolean;
  onTransitionBusyChange: (busy: boolean) => void;
  onRuntimeGenerationCapChange: (cap: number | null) => void;
}) {
  const store = useMemo(() => new IndexedDbDynamicPatchStore(), []);
  const [selectedId, setSelectedId] = useState(DYNAMIC_PATCH_FIXTURES[0].manifest.patchId);
  const [snapshot, setSnapshot] = useState<DynamicPatchSnapshot | null>(null);
  const [activePatch, setActivePatch] = useState<ValidatedDynamicPatch | null>(null);
  const [reviewedPatch, setReviewedPatch] = useState<ValidatedDynamicPatch | null>(null);
  const [reviewAcknowledged, setReviewAcknowledged] = useState(false);
  const [status, setStatus] = useState("Open the local patch store to begin.");
  const [error, setError] = useState<string | null>(null);
  const [validationMs, setValidationMs] = useState<number | null>(null);
  const [heapDeltaBytes, setHeapDeltaBytes] = useState<number | null>(null);
  const [operationBusy, setOperationBusy] = useState(false);

  const selected = DYNAMIC_PATCH_FIXTURES.find(
    (fixture) => fixture.manifest.patchId === selectedId,
  ) ?? DYNAMIC_PATCH_FIXTURES[0];
  const activeId = snapshot?.activePatchId ?? null;
  const safeBoundary = !inferenceBusy && !operationBusy;
  const previewPatch = reviewedPatch ?? activePatch;
  const fixtureResult = previewPatch
    ? evaluateDynamicPatchFixture(previewPatch)
    : null;

  const updateSnapshot = async () => {
    setSnapshot(await store.snapshot());
  };

  useEffect(() => {
    let cancelled = false;
    setOperationBusy(true);
    store.initialize()
      .then(async (current) => {
        if (cancelled) return;
        if (current.activePatchId && current.activePackageText) {
          try {
            const validated = await validateDynamicPatchPackage(
              new TextEncoder().encode(current.activePackageText),
              {
                activePatchIds: [current.activePatchId],
                availablePatchIds: DYNAMIC_PATCH_FIXTURES.map(
                  (fixture) => fixture.manifest.patchId,
                ),
              },
            );
            if (validated.manifest.patchId !== current.activePatchId) {
              throw new Error("Saved active patch identity does not match its package.");
            }
            if (cancelled) return;
            setSelectedId(validated.manifest.patchId);
            setSnapshot(current);
            setActivePatch(validated);
            onRuntimeGenerationCapChange(
              validated.payload.kind === "runtime-config-v1"
                ? getDynamicPatchRuntimeCap(validated)
                : null,
            );
            setStatus("The saved patch passed local integrity and base-compatibility checks.");
          } catch {
            await store.recoverToBaseline("saved-patch-failed-integrity-or-compatibility");
            const recovered = await store.snapshot();
            if (cancelled) return;
            setSnapshot(recovered);
            setActivePatch(null);
            onRuntimeGenerationCapChange(null);
            setStatus("A saved patch failed revalidation; the immutable baseline was restored.");
          }
        } else if (current.activePatchId) {
          await store.recoverToBaseline("active-patch-record-missing");
          const recovered = await store.snapshot();
          if (cancelled) return;
          setSnapshot(recovered);
          setActivePatch(null);
          onRuntimeGenerationCapChange(null);
          setStatus("The saved active patch record was missing; the immutable baseline was restored.");
        } else {
          setSnapshot(current);
          setActivePatch(null);
          onRuntimeGenerationCapChange(null);
          setStatus(
            current.pendingPatchId
              ? "An interrupted activation was reset to the immutable baseline."
              : "Local patch storage is ready. No patch is active.",
          );
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Local patch storage is unavailable.");
          setStatus("No patch was activated; local storage could not be verified.");
        }
      })
      .finally(() => {
        if (!cancelled) setOperationBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onRuntimeGenerationCapChange, store]);

  const runReview = async (fixture: DynamicPatchFixture) => {
    setOperationBusy(true);
    setError(null);
    setReviewedPatch(null);
    setReviewAcknowledged(false);
    const startedAt = performance.now();
    const heapBefore = visibleHeapBytes();
    try {
      const validated = await validateDynamicPatchPackage(fixture.packageBytes, {
        activePatchIds: snapshot?.activePatchId ? [snapshot.activePatchId] : [],
        availablePatchIds: DYNAMIC_PATCH_FIXTURES.map(
          (item) => item.manifest.patchId,
        ),
      });
      await store.recordProposal(validated);
      setReviewedPatch(validated);
      setValidationMs(performance.now() - startedAt);
      const heapAfter = visibleHeapBytes();
      setHeapDeltaBytes(
        heapBefore !== null && heapAfter !== null ? heapAfter - heapBefore : null,
      );
      setStatus("Manifest and data payload passed the local V0.1 checks. No weights were loaded.");
      await updateSnapshot();
    } catch (cause) {
      await store.recordRejection("manifest-schema-integrity-or-compatibility-failed", null)
        .catch(() => undefined);
      setError(cause instanceof Error ? cause.message : "Patch validation failed.");
      setStatus("The candidate patch was rejected; baseline behavior is unchanged.");
    } finally {
      setOperationBusy(false);
    }
  };

  const approve = async () => {
    if (!reviewedPatch || !reviewAcknowledged || operationBusy) return;
    setOperationBusy(true);
    setError(null);
    try {
      const result = await store.approve(reviewedPatch);
      if (!result.ok) {
        setError(`Approval was refused: ${result.reasonCode ?? "unknown reason"}.`);
        return;
      }
      setStatus("Your explicit approval is recorded. Activation still requires a separate action.");
      await updateSnapshot();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Approval could not be recorded.");
    } finally {
      setOperationBusy(false);
    }
  };

  const activate = async () => {
    const busyNow = isInferenceBusy();
    if (!reviewedPatch || operationBusy) return;
    if (busyNow) {
      const reasonCode = "inference-not-at-safe-boundary";
      setError(`Activation was refused: ${reasonCode}.`);
      setStatus("Wait for the active inference job to finish before activation.");
      await store.recordRejection(reasonCode, reviewedPatch).catch(() => undefined);
      await updateSnapshot().catch(() => undefined);
      return;
    }
    setOperationBusy(true);
    onTransitionBusyChange(true);
    setError(null);
    try {
      const result = await store.activate(reviewedPatch, !busyNow);
      if (!result.ok) {
        setError(`Activation was refused: ${result.reasonCode ?? "unknown reason"}.`);
        await updateSnapshot();
        return;
      }
      setActivePatch(reviewedPatch);
      onRuntimeGenerationCapChange(
        reviewedPatch.payload.kind === "runtime-config-v1"
          ? getDynamicPatchRuntimeCap(reviewedPatch)
          : null,
      );
      setStatus("Patch activated at an idle inference boundary. The base model files were not changed.");
      await updateSnapshot();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Patch activation failed.");
      setStatus("Activation failed. Recovery returns interrupted changes to baseline.");
      await store.recoverInterruptedActivation().catch(() => false);
      await updateSnapshot().catch(() => undefined);
      setActivePatch(null);
      onRuntimeGenerationCapChange(null);
    } finally {
      setOperationBusy(false);
      onTransitionBusyChange(false);
    }
  };

  const rollback = async () => {
    const busyNow = isInferenceBusy();
    if (!activePatch || busyNow || operationBusy) {
      if (busyNow) setStatus("Wait for the active inference job to finish before rollback.");
      return;
    }
    setOperationBusy(true);
    onTransitionBusyChange(true);
    setError(null);
    try {
      const result = await store.rollback(!busyNow);
      if (!result.ok) {
        setError(`Rollback was refused: ${result.reasonCode ?? "unknown reason"}.`);
        return;
      }
      setActivePatch(null);
      onRuntimeGenerationCapChange(null);
      setStatus("Patch disabled. The immutable base configuration is active again.");
      await updateSnapshot();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rollback failed.");
    } finally {
      setOperationBusy(false);
      onTransitionBusyChange(false);
    }
  };

  const resultText = (result: ReturnType<typeof evaluateDynamicPatchFixture>) => {
    if (!result) return null;
    if (result.kind === "knowledge-overlay-v1") {
      return { before: result.before, after: result.after };
    }
    if (result.kind === "math-correction-v1") {
      return { before: result.before, after: result.after };
    }
    return {
      before: `Verified BPE model cap: ${result.beforeMaxGeneratedTokens} generated tokens.`,
      after: `Patch requests a cap of ${result.afterMaxGeneratedTokens} generated tokens.`,
    };
  };

  const preview = fixtureResult ? resultText(fixtureResult) : null;
  const approved =
    reviewedPatch !== null &&
    Boolean(snapshot?.approvedPatchIds.includes(reviewedPatch.manifest.patchId));

  return (
    <section
      id="dynamic-patching"
      className="mx-auto max-w-[1120px] px-5 py-8 md:px-12"
      aria-labelledby="dynamic-patching-title"
      data-testid="dynamic-patching-lab"
    >
      <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">
          Experimental subsystem · V0.1 · software model only
        </p>
        <h2 id="dynamic-patching-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          Dynamic Patching
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-morgan-muted">
          Try a small, local data overlay against a fixed fixture. These patches do not learn,
          rewrite weights, run code, or install themselves. The public BPE checkpoint stays
          immutable; the runtime example can only lower its 16-token generation cap.
        </p>
        <p className="mt-3 border-l-4 border-morgan-yellow bg-morgan-blue/40 p-3 text-sm leading-6">
          This browser button is a prototype approval step, not an owner login or ProofGate.
          The separate local IndexedDB journal is not Anchor’s state Ledger; it is unencrypted,
          can be cleared, and is capped at 8 patches and 200 events. SHA-256 detects content
          mismatch; it does not prove who authored a patch.
        </p>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <label className="grid gap-2 text-sm font-semibold" htmlFor="dynamic-patch-choice">
              Choose a built-in data-only patch
              <select
                id="dynamic-patch-choice"
                className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                value={selectedId}
                onChange={(event) => {
                  setSelectedId(event.currentTarget.value);
                  setReviewedPatch(null);
                  setReviewAcknowledged(false);
                  setError(null);
                }}
                data-testid="dynamic-patch-choice"
              >
                {DYNAMIC_PATCH_FIXTURES.map((fixture) => (
                  <option key={fixture.manifest.patchId} value={fixture.manifest.patchId}>
                    {fixture.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">{selected.explanation}</p>
            <button
              type="button"
              className="mt-3 inline-flex min-h-12 items-center border border-morgan-cyan px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => void runReview(selected)}
              disabled={operationBusy}
              data-testid="review-dynamic-patch"
            >
              Inspect and validate patch
            </button>

            <h3 className="mt-5 text-lg font-bold">Manifest and payload</h3>
            <pre
              className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words border border-morgan-line bg-morgan-page p-3 text-xs leading-5"
              tabIndex={0}
              aria-label="Selected patch manifest and JSON data payload"
              data-testid="dynamic-patch-inspector"
            >
              {reviewedPatch
                ? JSON.stringify(
                    {
                      manifest: reviewedPatch.manifest,
                      payload: reviewedPatch.payload,
                    },
                    null,
                    2,
                  )
                : JSON.stringify(
                    { manifest: selected.manifest, payload: selected.payload },
                    null,
                    2,
                  )}
            </pre>
            <dl className="mt-3 grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-3 gap-y-1 text-sm">
              <dt>Package size</dt><dd>{selected.packageBytes.byteLength} bytes</dd>
              <dt>Payload cap</dt><dd>{selected.manifest.resourceBounds.maxPayloadBytes} bytes</dd>
              <dt>Declared added memory bound</dt><dd>{selected.manifest.resourceBounds.maxAdditionalMemoryBytes} bytes maximum</dd>
              <dt>Base</dt><dd className="break-all">{DYNAMIC_PATCH_BASE.version} · {DYNAMIC_PATCH_BASE.sha256}</dd>
              <dt>Rollback</dt><dd>Clear the active pointer; return to immutable base</dd>
            </dl>
          </div>

          <div className="min-w-0">
            <h3 className="text-lg font-bold">Fixed-fixture comparison</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <article className="min-w-0 border border-morgan-line p-3" data-testid="patch-before">
                <h4 className="font-code text-xs uppercase tracking-[.1em] text-morgan-coral">Before</h4>
                <p className="mt-2 break-words text-sm leading-6">{preview?.before ?? "Select and inspect a patch."}</p>
              </article>
              <article className="min-w-0 border border-morgan-line p-3" data-testid="patch-after">
                <h4 className="font-code text-xs uppercase tracking-[.1em] text-morgan-cyan">After preview</h4>
                <p className="mt-2 break-words text-sm leading-6">{preview?.after ?? "No patch preview yet."}</p>
              </article>
            </div>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              This comparison is a deterministic patch fixture, not a learned model answer.
              The math case calls Anchor’s existing 3–4–5 geometry helper; it does not resolve
              the full G4LO equation. The knowledge case populates a bounded text lookup.
            </p>

            <div className="mt-4 rounded-sm border border-morgan-line bg-morgan-page p-3">
              <p className="font-semibold" role="status" aria-live="polite" data-testid="dynamic-patch-status">
                {status}
              </p>
              <p className="mt-1 text-sm text-morgan-muted" data-testid="dynamic-patch-active">
                Active patch: {activePatch?.manifest.patchId ?? "none — immutable baseline"}
              </p>
              <p className="mt-1 text-sm text-morgan-muted" data-testid="dynamic-patch-runtime-cap">
                BPE generation cap: {activePatch
                  ? getDynamicPatchRuntimeCap(activePatch)
                  : DYNAMIC_PATCH_LIMITS.baseGenerationTokens} / {DYNAMIC_PATCH_LIMITS.baseGenerationTokens} tokens
              </p>
              <p className="mt-1 text-sm text-morgan-muted">
                Browser timing: {validationMs === null ? "not measured yet" : `${validationMs.toFixed(2)} ms to validate and record this proposal`}
                {" · "}
                Heap delta: {heapDeltaBytes === null ? "not exposed" : `${heapDeltaBytes} bytes (noisy browser-wide observation, not patch memory)`}
              </p>
            </div>

            {reviewedPatch && (
              <div className="mt-4 border border-morgan-line p-3">
                <label className="flex min-h-12 items-start gap-3 text-sm leading-6">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 accent-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    checked={reviewAcknowledged}
                    onChange={(event) => setReviewAcknowledged(event.currentTarget.checked)}
                    data-testid="dynamic-patch-approval-check"
                  />
                  <span>I inspected the manifest and approve this patch for the local experiment.</span>
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="inline-flex min-h-12 items-center border border-morgan-yellow px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow disabled:opacity-50"
                    onClick={() => void approve()}
                    disabled={!reviewAcknowledged || operationBusy || approved}
                    data-testid="approve-dynamic-patch"
                  >
                    Approve patch
                  </button>
                  <button
                    type="button"
                    className="inline-flex min-h-12 items-center border border-morgan-cyan px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow disabled:opacity-50"
                    onClick={() => void activate()}
                    disabled={!approved || !safeBoundary || operationBusy || activeId !== null}
                    data-testid="activate-dynamic-patch"
                  >
                    Activate at safe boundary
                  </button>
                </div>
              </div>
            )}

            {activePatch && (
              <button
                type="button"
                className="mt-3 inline-flex min-h-12 items-center border border-morgan-coral px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow disabled:opacity-50"
                onClick={() => void rollback()}
                disabled={inferenceBusy || operationBusy}
                data-testid="rollback-dynamic-patch"
              >
                Disable patch and return to baseline
              </button>
            )}
            {inferenceBusy && (
              <p className="mt-3 text-sm font-semibold text-morgan-yellow" data-testid="patch-safe-boundary">
                A local inference job is active. Approval or rollback will wait until it finishes.
              </p>
            )}
          </div>
        </div>

        {error && (
          <p className="mt-4 border border-morgan-coral p-3 text-sm leading-6" role="alert" data-testid="dynamic-patch-error">
            {error}
          </p>
        )}

        <details className="mt-5 border-t border-morgan-line pt-4">
          <summary className="min-h-12 cursor-pointer py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Local evidence events
          </summary>
          <p className="text-sm leading-6 text-morgan-muted">
            The journal records proposal, rejection, approval, activation, rollback and recovery
            metadata. It is append-only through this interface, stored unencrypted in this browser,
            not uploaded, and can still be erased by browser storage clearing. It is not a trusted
            identity system or a tamper-proof G4LO Ledger.
          </p>
          <ol className="mt-3 space-y-2 text-sm" data-testid="dynamic-patch-events">
            {(snapshot?.events ?? []).slice(-12).reverse().map((event) => (
              <li key={event.eventId} className="break-words border-l-2 border-morgan-cyan pl-3">
                <strong>{eventLabel(event.type)}</strong>
                {" · "}{new Date(event.timestamp).toLocaleString()}
                {event.patchId ? ` · ${event.patchId}` : ""}
                {event.reasonCode ? ` · ${event.reasonCode}` : ""}
                {event.payloadSha256 ? ` · SHA-256 ${event.payloadSha256.slice(0, 12)}…` : ""}
              </li>
            ))}
            {snapshot?.events.length === 0 && <li>No patch events recorded.</li>}
          </ol>
        </details>
      </div>
    </section>
  );
}
