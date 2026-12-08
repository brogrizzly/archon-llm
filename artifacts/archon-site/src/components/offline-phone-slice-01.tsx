import { useEffect, useMemo, useRef, useState } from "react";
import {
  OFFLINE_PHONE_SLICE_MATURITY,
  TRIANGLE_JSON_FIXTURE,
  TRIANGLE_INPUT_LIMIT_BYTES,
  TRIANGLE_OPERATION,
  TRIANGLE_PROTOCOL,
  TRIANGLE_RUN_TIMEOUT_MS,
  TRIANGLE_TEXT_FIXTURE,
  TRIANGLE_VALIDATION_TARGET_MS,
  activateTriangleReceipt,
  appendTriangleLedgerEvent,
  appendTriangleLedgerEventsAtomically,
  decideTriangleReceipt,
  replayTriangleLedgerVerified,
  rollbackTriangleLedger,
  runTriangleExecution,
  runTriangleReplay,
  type TriangleInputFormat,
  type TriangleLedgerEvent,
  type TriangleLedgerState,
  type TriangleMockScenario,
  type TriangleReceipt,
  type TriangleRunMode,
} from "@workspace/archon-inference/offline-phone-slice-01";
import copy from "@/content/offline-phone-slice-01-copy.json";

const scenarios: { value: TriangleMockScenario; label: string }[] = [
  { value: "correct", label: "Correct candidate · simulated" },
  { value: "wrong-perimeter", label: "Incorrect perimeter" },
  { value: "changed-coordinates", label: "Altered state digest" },
  { value: "unauthorized-field", label: "Unauthorized field" },
  { value: "duplicate-json-key", label: "Duplicate JSON key" },
  { value: "malformed-utf8", label: "Malformed UTF-8 input" },
  { value: "collinear", label: "Degenerate / collinear points" },
  { value: "low-battery", label: "Low battery · simulated 20%" },
  { value: "restricted-battery", label: "Restricted battery · simulated 21%" },
  { value: "serious-thermal", label: "Serious thermal · simulated" },
  { value: "critical-thermal", label: "Critical thermal · simulated" },
  { value: "missing-telemetry", label: "Missing telemetry · unknown" },
  { value: "timeout", label: "Timeout fixture" },
  { value: "interrupted-ledger", label: "Interrupted ledger fixture" },
  { value: "tampered-ledger", label: "Tampered replay fixture" },
];

const initialLedger: TriangleLedgerState = {
  events: [],
  activeReceiptId: null,
  activeStateDigest: null,
};

const duplicateJsonKey = `{"schema":"${TRIANGLE_PROTOCOL}","schema":"${TRIANGLE_PROTOCOL}","operation":"${TRIANGLE_OPERATION}","unit":"unitless","points":{"A":{"x":0,"y":0},"B":{"x":4,"y":0},"C":{"x":0,"y":3}}}`;

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return Number(value.toPrecision(10)).toString();
}

function EventRow({ event }: { event: TriangleLedgerEvent }) {
  return (
    <li className="min-w-0 border-l-2 border-morgan-cyan bg-morgan-page p-3" data-testid={`event-row-${event.sequence}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <strong className="font-code text-sm text-morgan-yellow">
          {String(event.sequence).padStart(2, "0")} · {event.type}
        </strong>
        <time className="text-xs text-morgan-muted">{event.timestamp}</time>
      </div>
      <p className="mt-2 break-all font-code text-xs leading-5 text-morgan-muted">
        receipt {event.receiptId}
      </p>
      <p className="mt-1 break-all font-code text-xs leading-5">
        SHA-256 {event.digest}
      </p>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-morgan-cyan underline underline-offset-4">
          Inspect event payload
        </summary>
        <pre className="mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-all border border-morgan-line p-2 text-xs leading-5">
          {pretty(event.payload)}
        </pre>
      </details>
    </li>
  );
}

export function OfflinePhoneSlice01() {
  const [format, setFormat] = useState<TriangleInputFormat>("json");
  const [jsonInput, setJsonInput] = useState(TRIANGLE_JSON_FIXTURE);
  const [textInput, setTextInput] = useState(TRIANGLE_TEXT_FIXTURE);
  const [mode, setMode] = useState<TriangleRunMode>("deterministic");
  const [scenario, setScenario] = useState<TriangleMockScenario>("correct");
  const [receipt, setReceipt] = useState<TriangleReceipt | null>(null);
  const [proposalBinding, setProposalBinding] = useState<{ format: TriangleInputFormat; raw: string } | null>(null);
  const [ledger, setLedger] = useState<TriangleLedgerState>(initialLedger);
  const [message, setMessage] = useState("Ready. No model is loaded or executed.");
  const [error, setError] = useState<string | null>(null);
  const [replayReport, setReplayReport] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const runGeneration = useRef(0);

  const rawInput = format === "json" ? jsonInput : textInput;
  const mock = mode === "adversarial-mock";
  const isCurrentProposal = Boolean(
    receipt && receipt.gate.status === "PASS" &&
    receipt.authorization === "pending" &&
    proposalBinding &&
    proposalBinding.format === format &&
    proposalBinding.raw === rawInput,
  );
  const currentStateDigest = isCurrentProposal ? receipt?.digests.state ?? null : null;
  const latestResult = receipt?.mathResult ?? null;
  const canDecide = Boolean(isCurrentProposal && currentStateDigest);
  const activeEvents = ledger.events;
  const receiptSessionActivation = receipt
    ? ledger.activeReceiptId === receipt.receiptId
      ? "active in this session"
      : ledger.events.some((event) => event.type === "rollback" && event.receiptId === receipt.receiptId)
        ? "rolled back in this session"
        : "not active"
    : "not active";
  const visibleScenario = useMemo(
    () => scenarios.find((item) => item.value === scenario)?.label ?? scenario,
    [scenario],
  );

  useEffect(() => () => {
    runGeneration.current += 1;
  }, []);

  const updateScenario = (next: TriangleMockScenario) => {
    setScenario(next);
    setError(null);
    setReplayReport(null);
    if (next === "duplicate-json-key") {
      setFormat("json");
      setJsonInput(duplicateJsonKey);
    } else if (next === "malformed-utf8") {
      setFormat("text");
      setTextInput("\uD800");
    } else if (next === "collinear") {
      setFormat("text");
      setTextInput("A=(0,0); B=(2,0); C=(4,0)");
    } else if (next === "tampered-ledger" || next === "timeout" || next === "interrupted-ledger") {
      setFormat("json");
      setJsonInput(TRIANGLE_JSON_FIXTURE);
    }
  };

  const run = async () => {
    const generation = ++runGeneration.current;
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    setBusy(true);
    setError(null);
    setReplayReport(null);
    setMessage("Executing bounded software fixture…");
    try {
      const runPromise = runTriangleExecution({
        rawInput,
        format,
        mode,
        ...(mock ? { scenario } : {}),
      });
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error("Software run exceeded the 15-second target; no late result can be activated.")),
          TRIANGLE_RUN_TIMEOUT_MS,
        );
      });
      const result = await Promise.race([runPromise, timeoutPromise]);
      if (runGeneration.current !== generation) return;
      setReceipt(result);
      setProposalBinding({ format, raw: rawInput });
      const proposed = await appendTriangleLedgerEvent(
        ledger.events,
        "proposal",
        result.receiptId,
        {
          recordDigest: result.digests.record,
          gate: result.gate.status,
          mode: result.mode,
          evidenceClass: result.evidenceClass,
        },
      );
      if (result.gate.status !== "PASS") {
        const rejected = await appendTriangleLedgerEvent(
          proposed,
          "rejection",
          result.receiptId,
          { reasons: result.gate.reasons, authorization: result.authorization },
        );
        setLedger({ ...ledger, events: rejected });
        setMessage(`Gate ${result.gate.status}. Candidate not eligible; proposal and rejection recorded in this session.`);
      } else {
        setLedger({ ...ledger, events: proposed });
        setMessage("Candidate passed this bounded software gate. It is not committed; choose approve or decline.");
      }
    } catch (cause) {
      if (runGeneration.current !== generation) return;
      setError(cause instanceof Error ? cause.message : "The software run could not complete.");
      setMessage("Run failed. No result was committed.");
    } finally {
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
      if (runGeneration.current === generation) setBusy(false);
    }
  };

  const decide = async (decision: "approve" | "decline") => {
    if (!receipt || !currentStateDigest) {
      setError("The proposal is no longer bound to the current input. Run it again before deciding.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const decided = await decideTriangleReceipt(receipt, decision, currentStateDigest);
      if (decision === "approve") {
        const activated = await activateTriangleReceipt(
          ledger,
          decided,
          { currentStateDigest },
        );
        setReceipt(decided);
        setLedger(activated);
        setMessage("Human approval recorded. Candidate activated in the temporary in-memory ledger.");
      } else {
        const declinedEvents = await appendTriangleLedgerEvent(
          ledger.events,
          "authorization-declined",
          decided.receiptId,
          { authorization: "human-declined", stateDigest: currentStateDigest },
        );
        setReceipt(decided);
        setLedger({ ...ledger, events: declinedEvents });
        setMessage("Human decline recorded. The candidate remains uncommitted.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The human decision could not be recorded.");
    } finally {
      setBusy(false);
    }
  };

  const rollback = async () => {
    setError(null);
    setReplayReport(null);
    try {
      const next = await rollbackTriangleLedger(ledger);
      setLedger(next);
      setMessage("Active receipt rolled back to the empty baseline. The session history remains visible.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rollback was not available.");
    }
  };

  const replay = async () => {
    setError(null);
    try {
      const verified = await replayTriangleLedgerVerified(ledger.events);
      const runCheck = receipt ? await runTriangleReplay(receipt) : null;
      const nextEvents = receipt
        ? await appendTriangleLedgerEvent(
            ledger.events,
            "replay",
            receipt.receiptId,
            { ledgerVerified: true, deterministic: runCheck?.deterministic ?? false },
          )
        : ledger.events;
      setLedger({ ...verified, events: nextEvents });
      setReplayReport(
        `Ledger chain verified. ${runCheck
          ? `Receipt replay ${runCheck.deterministic ? "matches" : "does not match"} its recorded state and result.`
          : "No receipt is available for deterministic receipt replay."}`,
      );
      setMessage("Deterministic software replay completed; this is not a physical-device test.");
    } catch (cause) {
      setReplayReport(cause instanceof Error ? `Replay rejected: ${cause.message}` : "Replay rejected.");
    }
  };

  const testTamperedReplay = async () => {
    setError(null);
    const events = ledger.events.length > 0
      ? ledger.events
      : [{
          sequence: 1,
          type: "proposal" as const,
          timestamp: new Date().toISOString(),
          receiptId: "tamper-fixture",
          payload: { fixture: true },
          previousDigest: null,
          digest: "0".repeat(64),
        }];
    const tampered = events.map((event, index) =>
      index === events.length - 1 ? { ...event, payload: { ...event.payload, altered: true } } : event,
    );
    try {
      await replayTriangleLedgerVerified(tampered);
      setReplayReport("Unexpected: altered event chain was accepted.");
    } catch (cause) {
      setReplayReport(cause instanceof Error ? `Tampered chain rejected: ${cause.message}` : "Tampered chain rejected.");
    }
  };

  const testInterruptedBatch = async () => {
    setError(null);
    const before = ledger.events.length;
    try {
      await appendTriangleLedgerEventsAtomically(
        ledger.events,
        [
          { type: "proposal", receiptId: "interruption-fixture", payload: { phase: "prepare" } },
          { type: "rejection", receiptId: "interruption-fixture", payload: { phase: "would-follow" } },
        ],
        true,
      );
      setMessage("Unexpected: interrupted batch returned.");
    } catch (cause) {
      setMessage(
        `${cause instanceof Error ? cause.message : "Interrupted batch rejected."} Session history remains ${before} events; no partial batch was committed.`,
      );
    }
  };

  return (
    <section
      id="offline-phone-slice-01"
      className="mx-auto max-w-[1120px] scroll-mt-6 px-4 py-8 sm:px-6 md:px-10"
      aria-labelledby="offline-phone-slice-title"
      data-testid="offline-phone-slice-01"
      tabIndex={-1}
    >
      <div className="min-w-0 border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <header className="border-b border-morgan-line pb-5">
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">
            {copy.eyebrow} · Device Lab
          </p>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="inline-flex min-h-8 items-center border border-morgan-yellow px-2 font-code text-xs font-bold tracking-[.1em] text-morgan-yellow">
                {OFFLINE_PHONE_SLICE_MATURITY}
              </p>
              <h2 id="offline-phone-slice-title" className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                {copy.heading}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
                {copy.summary}
              </p>
            </div>
            <div className="min-w-[10rem] border-l-2 border-morgan-purple pl-3" data-testid="text-model-execution">
              <span className="block font-code text-xs uppercase tracking-wider text-morgan-muted">Actual model execution</span>
              <strong className="font-code text-lg text-morgan-yellow">no</strong>
            </div>
          </div>
          <ol className="mt-5 grid list-none grid-cols-2 gap-2 p-0 text-xs sm:grid-cols-3 lg:grid-cols-6" aria-label="Experiment maturity stages">
            <li className="border border-morgan-yellow bg-morgan-yellow/10 p-2 text-morgan-yellow"><strong>Current</strong><br />Hypothesized</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Proposed</strong><br />comparison modes</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Implemented</strong><br />software fixture</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Tested</strong><br />software only</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Physical test</strong><br />pending</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Deployed</strong><br />no</li>
          </ol>
        </header>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,.95fr)]">
          <section className="min-w-0" aria-labelledby="slice-request-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="slice-request-heading" className="text-xl font-bold">01 / Request fixture</h3>
              <span className="font-code text-xs text-morgan-muted">fixed geometry · unitless</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Reference points A(0,0), B(4,0), C(0,3). The fixture has area 6 and perimeter 12. Coordinates are editable; results are not universal mathematical verification.
            </p>

            <fieldset className="mt-4">
              <legend className="font-semibold">Input format</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                <label className="inline-flex min-h-11 items-center gap-2 border border-morgan-line px-3">
                  <input type="radio" name="triangle-input-format" value="json" checked={format === "json"} onChange={() => setFormat("json")} data-testid="radio-triangle-format-json" />
                  Strict JSON
                </label>
                <label className="inline-flex min-h-11 items-center gap-2 border border-morgan-line px-3">
                  <input type="radio" name="triangle-input-format" value="text" checked={format === "text"} onChange={() => setFormat("text")} data-testid="radio-triangle-format-text" />
                  Strict UTF-8 text
                </label>
              </div>
            </fieldset>

            <label htmlFor="triangle-request-input" className="mt-4 grid gap-2 text-sm font-semibold">
              {format === "json" ? "Request JSON" : "Triangle text"}
              <textarea
                id="triangle-request-input"
                className="min-h-40 w-full min-w-0 resize-y border border-morgan-line bg-morgan-page px-3 py-2 font-code text-sm leading-6 text-morgan-ink"
                value={rawInput}
                onChange={(event) => {
                  if (format === "json") setJsonInput(event.currentTarget.value);
                  else setTextInput(event.currentTarget.value);
                }}
                spellCheck={false}
                aria-describedby="triangle-input-help"
                data-testid="input-triangle-request"
              />
            </label>
            <p id="triangle-input-help" className="mt-2 text-xs leading-5 text-morgan-muted">
              JSON must use schema <code>{TRIANGLE_PROTOCOL}</code>, operation <code>{TRIANGLE_OPERATION}</code>, unit <code>unitless</code>, and only the documented point fields. Text grammar: <code>A=(x,y); B=(x,y); C=(x,y)</code>. Limit {2048} UTF-8 bytes.
            </p>

            <fieldset className="mt-5">
              <legend className="font-semibold">Execution mode</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="flex min-h-12 items-start gap-2 border border-morgan-line p-3">
                  <input type="radio" name="triangle-mode" value="deterministic" checked={mode === "deterministic"} onChange={() => setMode("deterministic")} data-testid="radio-triangle-mode-deterministic" />
                  <span><strong className="block">Deterministic software</strong><small className="text-morgan-muted">No model; repeatable math fixture.</small></span>
                </label>
                <label className="flex min-h-12 items-start gap-2 border border-morgan-line p-3">
                  <input type="radio" name="triangle-mode" value="adversarial-mock" checked={mock} onChange={() => setMode("adversarial-mock")} data-testid="radio-triangle-mode-mock" />
                  <span><strong className="block">Adversarial software mock</strong><small className="text-morgan-muted">Every result is simulated.</small></span>
                </label>
              </div>
            </fieldset>

            <div className="mt-4 grid gap-2">
              <label htmlFor="triangle-mock-scenario" className="font-semibold">Mock scenario</label>
              <select
                id="triangle-mock-scenario"
                className="min-h-12 w-full border border-morgan-line bg-morgan-page px-3 text-base text-morgan-ink"
                value={scenario}
                onChange={(event) => updateScenario(event.currentTarget.value as TriangleMockScenario)}
                disabled={!mock}
                data-testid="select-triangle-scenario"
              >
                {scenarios.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <p className="text-xs leading-5 text-morgan-muted" data-testid="text-scenario-evidence">
                {mock ? `Selected: ${visibleScenario}. This fixture is simulated, never a physical reading.` : "Enable adversarial software mock to select a scenario."}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                className="min-h-12 border border-morgan-yellow bg-morgan-yellow px-4 py-2 font-semibold text-morgan-ink disabled:cursor-wait disabled:opacity-50"
                onClick={() => void run()}
                disabled={busy}
                data-testid="button-triangle-run"
              >
                {busy ? "Running bounded fixture…" : "Run software fixture"}
              </button>
              <button
                type="button"
                className="min-h-12 border border-morgan-line px-4 py-2 font-semibold text-morgan-cyan"
                onClick={() => {
                  setFormat("json");
                  setJsonInput(TRIANGLE_JSON_FIXTURE);
                  setTextInput(TRIANGLE_TEXT_FIXTURE);
                  setScenario("correct");
                  setError(null);
                }}
                data-testid="button-triangle-reset-input"
              >
                Restore fixed input
              </button>
            </div>
          </section>

          <aside className="min-w-0">
            <section className="border border-morgan-line border-t-2 border-t-morgan-purple bg-morgan-page p-4" aria-labelledby="comparison-heading">
              <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-purple">Not available in this slice</p>
              <h3 id="comparison-heading" className="mt-1 text-lg font-bold">Later comparison modes</h3>
              <ul className="mt-3 grid gap-3 text-sm leading-5">
                <li className="border-l-2 border-morgan-line pl-3">
                  <strong>Proposed · isolated local model</strong>
                  <span className="block text-morgan-muted">No authority. Not implemented; no model is loaded.</span>
                </li>
                <li className="border-l-2 border-morgan-line pl-3">
                  <strong>Proposed · local model + G4LO</strong>
                  <span className="block text-morgan-muted">Not implemented; no direct Anchor, MathCore, ProofGate, Watch, or Ledger integration is claimed.</span>
                </li>
              </ul>
            </section>

            <section className="mt-4 border border-morgan-line p-4" aria-labelledby="budget-heading">
              <h3 id="budget-heading" className="text-lg font-bold">Targets, not measurements</h3>
              <dl className="mt-3 grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-morgan-muted">Run timeout target</dt><dd className="font-code">{TRIANGLE_RUN_TIMEOUT_MS / 1000} seconds</dd>
                <dt className="text-morgan-muted">Validation target</dt><dd className="font-code">{TRIANGLE_VALIDATION_TARGET_MS} ms</dd>
                <dt className="text-morgan-muted">Battery percent</dt><dd>Not energy consumed</dd>
                <dt className="text-morgan-muted">Physical telemetry</dt><dd>Unknown / not tested</dd>
              </dl>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-5 text-morgan-muted">
                {copy.resourceTargets.map((target) => <li key={target}>{target}</li>)}
              </ul>
              <h4 className="mt-4 font-semibold">{copy.physicalHeading}</h4>
              <p className="mt-2 text-xs leading-5 text-morgan-muted">{copy.physicalProtocol}</p>
            </section>

            <section className="mt-4 border-l-4 border-morgan-yellow bg-morgan-blue/40 p-4" aria-labelledby="integrity-heading">
              <h3 id="integrity-heading" className="font-bold">Ledger boundary</h3>
              <p className="mt-2 text-sm leading-6">
                This browser ledger is a temporary software substitute held in component memory only. SHA-256 provides integrity checks, not encryption. Persistent sensitive receipts would require AES-256 encryption and a separate design review.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                No localStorage, IndexedDB, cookies, model download, or remote call is used by this component.
              </p>
            </section>
          </aside>
        </div>

        <section className="mt-7 border-t border-morgan-line pt-5" aria-labelledby="result-heading">
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">02 / Inspect result</p>
          <h3 id="result-heading" className="mt-1 text-xl font-bold">Candidate, independent recomputation, and gate</h3>
          <p className="mt-2 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="status-triangle-run">
            {message}
          </p>
          {error && <p className="mt-2 border-l-4 border-morgan-light-red p-3 text-sm" role="alert" data-testid="error-triangle-run">{error}</p>}

          {receipt ? (
            <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2" data-testid="result-triangle-receipt">
              <article className="min-w-0 border border-morgan-line bg-morgan-page p-4">
                <h4 className="font-bold">Canonical state</h4>
                {receipt.canonicalState ? (
                  <pre className="mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-all border border-morgan-line p-3 font-code text-xs leading-5" data-testid="result-triangle-canonical-state">{pretty(receipt.canonicalState)}</pre>
                ) : (
                  <p className="mt-2 text-sm text-morgan-muted" data-testid="result-triangle-canonical-state">Unavailable: request did not normalize to a canonical state.</p>
                )}
                <p className="mt-3 break-all text-xs leading-5 text-morgan-muted">State digest: {receipt.digests.state ?? "unavailable"}</p>
                <p className="mt-1 break-all text-xs leading-5 text-morgan-muted">Receipt digest: {receipt.digests.record}</p>
              </article>

              <article className="min-w-0 border border-morgan-line bg-morgan-page p-4">
                <h4 className="font-bold">Candidate vs independent recomputation</h4>
                <dl className="mt-3 grid grid-cols-[minmax(7.5rem,auto)_1fr_1fr] gap-x-2 gap-y-2 text-sm">
                  <dt className="text-morgan-muted">Value</dt><dt className="font-semibold">Candidate</dt><dt className="font-semibold">Recomputed</dt>
                  <dt>Area</dt><dd className="font-code">{formatNumber(receipt.candidate?.area)}</dd><dd className="font-code">{formatNumber(latestResult?.area)}</dd>
                  <dt>Perimeter</dt><dd className="font-code">{formatNumber(receipt.candidate?.perimeter)}</dd><dd className="font-code">{formatNumber(latestResult?.perimeter)}</dd>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="border border-morgan-cyan px-2 py-1" data-testid="result-triangle-gate">Gate: {receipt.gate.status}</span>
                  <span className="border border-morgan-line px-2 py-1">Resource gate: {receipt.gate.resourceStatus}</span>
                  <span className="border border-morgan-line px-2 py-1">Physical testing: {receipt.gate.physicalEvidenceStatus}</span>
                </div>
                <p className="mt-3 text-sm"><strong>Human decision:</strong> {receipt.authorization}</p>
                <p className="mt-1 text-sm" data-testid="result-triangle-commit"><strong>Receipt commit field:</strong> {receipt.commit}</p>
                <p className="mt-1 text-sm" data-testid="result-triangle-session-activation"><strong>Session activation:</strong> {receiptSessionActivation}</p>
                <p className="mt-2 text-xs leading-5 text-morgan-muted">Mode: {receipt.mode}; evidence class: {receipt.evidenceClass}. All mock values are simulated.</p>
              </article>

              <article className="border border-morgan-line p-4 lg:col-span-2">
                <h4 className="font-bold">Gate reasons</h4>
                {receipt.gate.reasons.length > 0 ? (
                  <ul className="mt-2 grid gap-2 text-sm leading-5" data-testid="result-triangle-gate-reasons">
                    {receipt.gate.reasons.map((reason, index) => <li key={`${index}-${reason}`} className="border-l-2 border-morgan-light-red pl-3">{reason}</li>)}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-morgan-cyan" data-testid="result-triangle-gate-reasons">No gate reasons were raised by this bounded software fixture.</p>
                )}
                {receipt.telemetry.evidence === "simulated" && (
                  <p className="mt-3 text-sm leading-5 text-morgan-yellow" data-testid="result-triangle-telemetry">
                    Simulated telemetry only · battery {receipt.telemetry.batteryPercent === null ? "unknown" : `${receipt.telemetry.batteryPercent}%`} · thermal {receipt.telemetry.thermalState}. Battery percent is not energy.
                  </p>
                )}
                {receipt.telemetry.evidence === "unavailable" && (
                  <p className="mt-3 text-sm leading-5 text-morgan-yellow" data-testid="result-triangle-telemetry">
                    Telemetry unknown · battery, thermal state, elapsed time, operation count, and network bytes are unavailable.
                  </p>
                )}
              </article>

              <details className="border border-morgan-line p-4 lg:col-span-2">
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4">
                  Inspect the complete receipt, including nullable fields
                </summary>
                <pre className="mt-3 max-w-full overflow-x-auto whitespace-pre-wrap break-all border border-morgan-line bg-morgan-page p-3 font-code text-xs leading-5" data-testid="result-triangle-full-receipt">{pretty(receipt)}</pre>
              </details>

              {receipt.authorization === "pending" && (
                <div className="flex flex-wrap gap-3 lg:col-span-2" aria-label="Human authorization decision">
                  <button
                    type="button"
                    className="min-h-12 border border-morgan-yellow bg-morgan-yellow px-4 py-2 font-semibold text-morgan-ink disabled:opacity-50"
                    onClick={() => void decide("approve")}
                    disabled={!canDecide || busy || Boolean(ledger.activeReceiptId)}
                    data-testid="button-triangle-approve"
                  >
                    Approve and activate
                  </button>
                  <button
                    type="button"
                    className="min-h-12 border border-morgan-cyan px-4 py-2 font-semibold disabled:opacity-50"
                    onClick={() => void decide("decline")}
                    disabled={!canDecide || busy}
                    data-testid="button-triangle-decline"
                  >
                    Decline candidate
                  </button>
                  {!isCurrentProposal && <p className="basis-full text-sm text-morgan-yellow">Input changed since proposal; run again before deciding.</p>}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 border border-dashed border-morgan-line p-5" data-testid="empty-triangle-result">
              <h4 className="font-bold">No run yet</h4>
              <p className="mt-1 text-sm leading-6 text-morgan-muted">Run the deterministic software fixture or choose an adversarial mock to create an inspectable proposal. Nothing runs automatically.</p>
            </div>
          )}
        </section>

        <section className="mt-7 border-t border-morgan-line pt-5" aria-labelledby="ledger-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">03 / Session evidence</p>
              <h3 id="ledger-heading" className="mt-1 text-xl font-bold">Event chain &amp; deterministic replay</h3>
            </div>
            <span className="font-code text-sm text-morgan-yellow" data-testid="text-triangle-ledger-count">{activeEvents.length} event{activeEvents.length === 1 ? "" : "s"}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="min-h-11 border border-morgan-cyan px-3 py-2 text-sm font-semibold" onClick={() => void replay()} data-testid="button-triangle-replay">Verify ledger &amp; replay</button>
            <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm font-semibold" onClick={() => void testTamperedReplay()} data-testid="button-triangle-tampered-replay">Test tampered replay</button>
            <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm font-semibold" onClick={() => void testInterruptedBatch()} data-testid="button-triangle-interrupted-write">Test interrupted ledger write</button>
            <button type="button" className="min-h-11 border border-morgan-light-red px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => void rollback()} disabled={!ledger.activeReceiptId} data-testid="button-triangle-rollback">Rollback active receipt</button>
          </div>
          {replayReport && <p className="mt-3 border-l-4 border-morgan-cyan p-3 text-sm leading-5" role="status" aria-live="polite" data-testid="status-triangle-replay">{replayReport}</p>}
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            Active receipt: {ledger.activeReceiptId ?? "none"} · active state digest: <span className="break-all font-code">{ledger.activeStateDigest ?? "none"}</span>
          </p>
          {activeEvents.length > 0 ? (
            <ol className="mt-3 grid min-w-0 gap-2 p-0" data-testid="list-triangle-events">
              {activeEvents.map((event) => <EventRow key={`${event.sequence}-${event.digest}`} event={event} />)}
            </ol>
          ) : (
            <p className="mt-3 border border-dashed border-morgan-line p-4 text-sm text-morgan-muted" data-testid="empty-triangle-ledger">
              Session history is empty. Proposal and decision events are held only in this component’s memory and disappear when the page session ends.
            </p>
          )}
        </section>

        <footer className="mt-7 border-t border-morgan-line pt-4 text-xs leading-5 text-morgan-muted">
          <p>
            Scope: software-only request parsing and triangle-fixture comparison. A passing result is not proof of universal math correctness, phone performance, energy use, privacy, safety, or deployment readiness.
          </p>
          <p className="mt-2">
            Physical testing is pending. This prototype is not deployed, has no model execution, and does not establish an integration with Anchor, MathCore, ProofGate, Watch, or a persistent Ledger.
          </p>
        </footer>
      </div>
    </section>
  );
}
