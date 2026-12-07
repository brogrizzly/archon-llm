import type { ChangeEvent } from "react";

export type OfflinePilotBundleState = {
  status: "empty" | "verifying" | "ready" | "error";
  message: string;
  modelLabel?: string;
  digest?: string;
};

export type OfflinePilotResult = {
  text: string | null;
  finishReason: "eos" | "cap" | "max_new_tokens" | "invalid_output";
  tokenCount: number;
};

export type OfflinePilotGate = {
  status: "DEFERRED_RESOURCE" | "MANUAL_ONLY";
  reasons: string[];
};

export type OfflinePilotPanelProps = {
  bundleState: OfflinePilotBundleState;
  onBundleSelected(file: File): void;
  showBundlePicker?: boolean;
  prompt: string;
  onPromptChange(value: string): void;
  running: boolean;
  result: OfflinePilotResult | null;
  error: string;
  mathCheckResult: string;
  offlineShellStatus: string;
  gate: OfflinePilotGate;
  runDisabled?: boolean;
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
  showBundlePicker = true,
  prompt,
  onPromptChange,
  running,
  result,
  error,
  mathCheckResult,
  offlineShellStatus,
  gate,
  runDisabled = false,
  onRun,
  onCancel,
  onMathCheck,
}: OfflinePilotPanelProps) {
  const promptBytes = new TextEncoder().encode(prompt).byteLength;
  const modelInputBytes = new TextEncoder().encode(`${prompt}\nA:`).byteLength;
  const promptTooLong = modelInputBytes > 87;
  const canRun =
    bundleState.status === "ready" &&
    !running &&
    !runDisabled &&
    prompt.trim().length > 0 &&
    !promptTooLong;

  function handleBundleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (file) onBundleSelected(file);
    event.currentTarget.value = "";
  }

  return (
    <section
      aria-labelledby="offline-model-lab"
      className="border-t border-morgan-line px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11"
      data-testid="offline-pilot-panel"
    >
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-cyan">
            A small local test
          </p>
          <h3
            id="offline-model-lab"
            tabIndex={-1}
            className="mt-2 font-editorial text-3xl tracking-[-.035em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:text-4xl"
          >
            Offline model bench
          </h3>
        </div>
      </header>

      <p className="mt-4 max-w-3xl text-sm leading-6 text-morgan-muted">
        Choose the approved model file already saved on this device, then run a short test. Your prompt stays in this browser and is not sent to a server. The model is not included on this page, and this page cannot download it.
      </p>
      <p
        className="mt-3 max-w-3xl border-l-2 border-morgan-cyan pl-3 text-sm leading-6 text-morgan-muted"
        role="status"
        aria-live="polite"
        data-testid="status-offline-shell"
      >
        {offlineShellStatus}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-morgan-muted">
        It got 5 of 10 examples right in one small synthetic test. That does not show general ability or how it will run on an iPhone.
      </p>
      <details className="mt-4 max-w-3xl border-l-2 border-morgan-cyan pl-4">
        <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
          iPhone offline setup
        </summary>
        <ol className="list-decimal space-y-2 pb-4 pl-5 text-sm leading-6 text-morgan-muted">
          <li>After an owner-approved publish, open the site in Safari and add it to the Home Screen.</li>
          <li>Save the approved model file separately in Files; this website does not contain it.</li>
          <li>Open the installed page once while online so the app files can be cached.</li>
          <li>For a later offline run, open the installed page, choose the file from Files, then run a short prompt.</li>
        </ol>
        <p className="pb-4 text-sm leading-6 text-morgan-muted">
          Re-select the model file after reopening the page. The browser keeps it only in memory; it is not stored by this app.
        </p>
      </details>

      <details className="mt-4 max-w-3xl border-y border-morgan-line py-2" data-testid="offline-pilot-evidence">
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
          Model and test details
        </summary>
        <div className="grid gap-3 pb-3 pt-2 sm:grid-cols-3" aria-label="Model limits">
          <div className="border border-morgan-line bg-morgan-page p-3">
            <p className="font-code text-xs uppercase tracking-wide text-morgan-muted">Parameters</p>
            <p className="mt-1 font-code text-lg text-morgan-ink">54,096</p>
          </div>
          <div className="border border-morgan-line bg-morgan-page p-3">
            <p className="font-code text-xs uppercase tracking-wide text-morgan-muted">Initialization seed</p>
            <p className="mt-1 font-code text-lg text-morgan-ink">11</p>
          </div>
          <div className="border border-morgan-line bg-morgan-page p-3">
            <p className="font-code text-xs uppercase tracking-wide text-morgan-muted">Synthetic test examples</p>
            <p className="mt-1 font-code text-lg text-morgan-ink">5 / 10</p>
          </div>
        </div>
        <p className="pb-3 text-sm leading-6 text-morgan-muted">
          Experimental only. These small synthetic results do not establish general capability, production readiness, or device safety.
        </p>
        <p className="pb-3 text-sm leading-6 text-morgan-muted">
          This version has a 96-token context and generates at most 8 UTF-8 byte tokens per run. It is a tiny supervised pilot, not a general-purpose language model.
        </p>
      </details>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,.82fr)_minmax(0,1.18fr)]">
        <div className="space-y-5">
          <div className="border border-morgan-line bg-morgan-page p-4 sm:p-5">
            <h4 className="font-semibold text-morgan-ink">1. Choose a local bundle</h4>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Select the approved model file on this device. The browser checks its exact size, digest, architecture, tensor shapes, and UTF-8 codec before enabling a run.
            </p>
            {showBundlePicker ? (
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
            ) : (
              <p className="mt-4 border-l-2 border-morgan-cyan pl-3 text-sm leading-6 text-morgan-muted">
                Use the shared model loader above to select this local bundle. Verification starts only after that file is selected.
              </p>
            )}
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
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              Long-term goal: use less measured energy per generated token. This preview has no energy sensor; speed and battery percentage are not energy-per-token measurements.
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
              <span id="offline-pilot-prompt-note">
                Prompt plus the fixed answer cue must fit the 87-byte input budget.
              </span>
              <span id="offline-pilot-byte-count" className="font-code text-morgan-ink">
                {promptBytes} prompt bytes · {modelInputBytes}/87 with cue
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              The starter prompt’s expected answer is 12. If you edit it, note a new expected answer yourself; this bench does not score automatically.
            </p>
            {promptTooLong && (
              <p className="mt-2 text-sm text-morgan-yellow" role="alert">
                This prompt exceeds the verified model's input limit.
              </p>
            )}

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

          {mathCheckResult && (
            <p
              className="mt-4 border-l-2 border-morgan-cyan pl-4 text-sm leading-6 text-morgan-muted"
              role="status"
              aria-live="polite"
              data-testid="status-offline-math-check"
            >
              {mathCheckResult}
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
                <span className="font-code text-xs text-morgan-muted">{result.tokenCount} output byte tokens</span>
              </div>
              {result.text === null ? (
                <p className="mt-4 border border-morgan-line bg-morgan-panel p-3 text-sm leading-6 text-morgan-ink">
                  The generated token sequence was not valid complete UTF-8.
                </p>
              ) : (
                <pre className="mt-4 min-h-14 whitespace-pre-wrap break-words border border-morgan-line bg-morgan-panel p-3 font-code text-base leading-7 text-morgan-cyan">
                  {result.text || "(empty output)"}
                </pre>
              )}
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                Finish reason:{" "}
                <span className="font-code text-morgan-ink">
                  {result.finishReason === "eos"
                    ? "EOS — the model stopped; the answer was not verified."
                    : result.finishReason === "cap"
                      ? "Output limit — the 8-byte-token cap was reached."
                      : result.finishReason === "max_new_tokens"
                        ? "The model reached its generation limit."
                        : "Invalid UTF-8 output — the generated bytes could not be decoded."}
                </span>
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
