import type { ChangeEvent } from "react";

export type OfflinePilotBundleState = {
  status: "empty" | "verifying" | "ready" | "error";
  message: string;
  modelLabel?: string;
  digest?: string;
};

export type OfflinePilotResult = {
  text: string;
  finishReason: string;
  tokenCount: number;
};

export type OfflinePilotGate = {
  status: "DEFERRED_RESOURCE" | "MANUAL_ONLY";
  reasons: string[];
};

export type OfflinePilotPanelProps = {
  bundleState: OfflinePilotBundleState;
  onBundleSelected(file: File): void;
  prompt: string;
  onPromptChange(value: string): void;
  running: boolean;
  result: OfflinePilotResult | null;
  error: string;
  gate: OfflinePilotGate;
  onRun(): void;
  onCancel(): void;
  onMathCheck(): void;
};

const statusStyles: Record<OfflinePilotBundleState["status"], string> = {
  empty: "border-morgan-line text-morgan-muted",
  verifying: "border-morgan-cyan text-morgan-cyan",
  ready: "border-morgan-yellow text-morgan-yellow",
  error: "border-[#c77a6b] text-[#e1a194]",
};

export function OfflinePilotPanel({
  bundleState,
  onBundleSelected,
  prompt,
  onPromptChange,
  running,
  result,
  error,
  gate,
  onRun,
  onCancel,
  onMathCheck,
}: OfflinePilotPanelProps) {
  const promptBytes = new TextEncoder().encode(prompt).byteLength;
  const canRun = bundleState.status === "ready" && !running && prompt.trim().length > 0;

  function handleBundleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (file) onBundleSelected(file);
    event.currentTarget.value = "";
  }

  return (
    <section
      aria-labelledby="offline-pilot-title"
      className="border-t border-morgan-line px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11"
      data-testid="offline-pilot-panel"
    >
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-cyan">
            Owner-operated lab · local browser pilot
          </p>
          <h3
            id="offline-pilot-title"
            tabIndex={-1}
            className="mt-2 font-editorial text-3xl tracking-[-.035em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:text-4xl"
          >
            Offline model bench
          </h3>
        </div>
        <span className="w-fit border border-morgan-line px-3 py-2 font-code text-xs text-morgan-muted">
          Experimental · 54,096 parameters
        </span>
      </header>

      <p className="mt-4 max-w-3xl text-sm leading-6 text-morgan-muted">
        Load the tiny UTF-8 evidence model from a local <code className="font-code text-morgan-ink">.safetensors</code> file and run a bounded manual test in this browser. Prompts and weights stay in this browser; they are not uploaded. All runs are read-only: no ledger writes, tools, or remote fallback.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3" aria-label="Model limits">
        <div className="border border-morgan-line bg-morgan-page p-3">
          <p className="font-code text-xs uppercase tracking-wide text-morgan-muted">Parameters</p>
          <p className="mt-1 font-code text-lg text-morgan-ink">54,096</p>
        </div>
        <div className="border border-morgan-line bg-morgan-page p-3">
          <p className="font-code text-xs uppercase tracking-wide text-morgan-muted">Initialization seed</p>
          <p className="mt-1 font-code text-lg text-morgan-ink">11</p>
        </div>
        <div className="border border-morgan-line bg-morgan-page p-3">
          <p className="font-code text-xs uppercase tracking-wide text-morgan-muted">Paired synthetic test cases</p>
          <p className="mt-1 font-code text-lg text-morgan-ink">5 / 10</p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-morgan-muted">
        Experimental only. These small synthetic results do not establish general capability, production readiness, or device safety.
      </p>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,.82fr)_minmax(0,1.18fr)]">
        <div className="space-y-5">
          <div className="border border-morgan-line bg-morgan-page p-4 sm:p-5">
            <h4 className="font-semibold text-morgan-ink">1. Choose a local bundle</h4>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Select the model file on this device. The browser pilot checks it before a run.
            </p>
            <label
              htmlFor="offline-pilot-bundle"
              className="mt-4 flex min-h-14 cursor-pointer items-center justify-center border border-morgan-cyan px-4 py-3 text-center text-sm font-semibold text-morgan-cyan transition-colors hover:bg-morgan-blue focus-within:outline focus-within:outline-2 focus-within:outline-morgan-yellow"
            >
              Choose .safetensors bundle
              <input
                id="offline-pilot-bundle"
                type="file"
                accept=".safetensors,application/octet-stream"
                onChange={handleBundleChange}
                aria-describedby="offline-pilot-bundle-status"
                className="sr-only"
                data-testid="input-offline-pilot-bundle"
              />
            </label>
            <div
              id="offline-pilot-bundle-status"
              className={`mt-4 border-l-2 pl-3 text-sm leading-6 ${bundleState.status === "error" ? "border-[#c77a6b]" : "border-morgan-cyan"}`}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex min-h-8 items-center border px-2 font-code text-xs uppercase tracking-wide ${statusStyles[bundleState.status]}`}>
                  {bundleState.status}
                </span>
                {bundleState.modelLabel && (
                  <span className="break-all font-code text-xs text-morgan-ink">{bundleState.modelLabel}</span>
                )}
              </div>
              <p className="mt-2 text-morgan-muted">{bundleState.message}</p>
              {bundleState.digest && (
                <p className="mt-2 break-all font-code text-xs leading-5 text-morgan-muted">
                  SHA-256 · {bundleState.digest}
                </p>
              )}
            </div>
          </div>

          <aside
            className="border-l-4 border-morgan-yellow bg-morgan-page p-4 sm:p-5"
            aria-labelledby="offline-gate-title"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="font-code text-xs uppercase tracking-[.13em] text-morgan-yellow">Separate safety boundary</p>
            <h4 id="offline-gate-title" className="mt-2 font-semibold text-morgan-ink">
              Manual test is not device admission
            </h4>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="border border-morgan-line p-3">
                <p className="text-sm font-semibold text-morgan-ink">Bounded manual run</p>
                <p className="mt-1 font-code text-xs text-morgan-cyan">
                  {gate.status === "MANUAL_ONLY" ? "MANUAL ONLY" : "DEFERRED"}
                </p>
              </div>
              <div className="border border-morgan-line p-3">
                <p className="text-sm font-semibold text-morgan-ink">Battery / resource admission</p>
                <p className="mt-1 font-code text-xs text-morgan-yellow">DEFERRED · NOT ASSESSED</p>
              </div>
            </div>
            {gate.reasons.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-morgan-muted">
                {gate.reasons.map((reason, index) => (
                  <li key={`${index}-${reason}`}>{reason}</li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              A manual test status is not a battery-safety finding or approval for unattended use.
            </p>
          </aside>
        </div>

        <div className="min-w-0">
          <div className="border border-morgan-line bg-morgan-page p-4 sm:p-5">
            <h4 className="font-semibold text-morgan-ink">2. Write one short prompt</h4>
            <label htmlFor="offline-pilot-prompt" className="mt-4 mb-2 block text-sm font-semibold text-morgan-ink">
              Prompt
            </label>
            <textarea
              id="offline-pilot-prompt"
              value={prompt}
              onChange={(event) => onPromptChange(event.target.value)}
              rows={5}
              aria-describedby="offline-pilot-byte-count offline-pilot-prompt-note"
              className="min-h-32 w-full resize-y rounded-sm border border-morgan-line bg-morgan-panel p-3 text-base leading-7 text-morgan-ink placeholder:text-morgan-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
              placeholder="Enter a short test prompt"
              data-testid="input-offline-pilot-prompt"
            />
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-morgan-muted">
              <span id="offline-pilot-prompt-note">UTF-8 length, measured locally</span>
              <span id="offline-pilot-byte-count" className="font-code text-morgan-ink">
                {promptBytes} bytes
              </span>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {running ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-12 w-full items-center justify-center border border-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-yellow transition-colors hover:bg-morgan-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:w-auto"
                  data-testid="button-offline-pilot-cancel"
                >
                  Cancel run
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRun}
                  disabled={!canRun}
                  className="inline-flex min-h-12 w-full items-center justify-center border border-morgan-yellow bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-blue transition-colors hover:bg-morgan-cyan disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:w-auto"
                  data-testid="button-offline-pilot-run"
                >
                  Run local test
                </button>
              )}
              <button
                type="button"
                onClick={onMathCheck}
                disabled={running}
                className="inline-flex min-h-12 w-full items-center justify-center border border-morgan-cyan px-5 py-3 text-left text-sm font-semibold text-morgan-cyan transition-colors hover:bg-morgan-blue disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:w-auto"
                data-testid="button-offline-pilot-math-check"
              >
                G4LO 3-4-5 deterministic fixture
              </button>
            </div>
            {!canRun && !running && (
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                {bundleState.status !== "ready"
                  ? "Run controls become available after a bundle is verified."
                  : "Enter a prompt to enable the local test."}
              </p>
            )}
          </div>

          {running && (
            <p
              className="mt-4 border-l-2 border-morgan-cyan pl-4 text-sm leading-6 text-morgan-muted"
              role="status"
              aria-live="polite"
              data-testid="status-offline-pilot-running"
            >
              Local run in progress. You can cancel it at any time.
            </p>
          )}
          {error && (
            <p
              className="mt-4 border-l-4 border-[#c77a6b] bg-morgan-page p-4 text-sm leading-6 text-morgan-ink"
              role="alert"
              aria-live="assertive"
              data-testid="status-offline-pilot-error"
            >
              {error}
            </p>
          )}

          {result && (
            <section
              aria-labelledby="offline-pilot-result-title"
              className="mt-5 border border-morgan-yellow bg-morgan-page p-4 sm:p-5"
              aria-live="polite"
              data-testid="result-offline-pilot"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 id="offline-pilot-result-title" className="font-semibold text-morgan-ink">
                  Actual model output
                </h4>
                <span className="font-code text-xs text-morgan-muted">{result.tokenCount} tokens</span>
              </div>
              <pre className="mt-4 min-h-14 whitespace-pre-wrap break-words border border-morgan-line bg-morgan-panel p-3 font-code text-base leading-7 text-morgan-cyan">
                {result.text || "(empty output)"}
              </pre>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                Finish reason: <span className="font-code text-morgan-ink">{result.finishReason}</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                Output is displayed as returned; it is not verified or endorsed.
              </p>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}

export default OfflinePilotPanel;
