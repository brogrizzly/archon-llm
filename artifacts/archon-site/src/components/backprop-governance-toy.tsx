import { useEffect, useState } from "react";
import {
  STAGE03_DEFAULT_POLICY,
  activateStage03Candidate,
  authorizeStage03Session,
  createStage03Session,
  proposeStage03Update,
  rollbackStage03Session,
  stage03CurrentWeights,
  type Stage03GateKey,
  type Stage03GateStatus,
  type Stage03Mode,
  type Stage03ProposalResult,
  type Stage03Session,
} from "@workspace/archon-inference/backprop-governance";

const gateDescriptions: Record<Stage03GateKey, string> = {
  x: "Target loss improvement exceeds ε.",
  y: "Held-out anchor loss stays within its frozen reference plus tolerance.",
  t: "Attempt count, session expiry, and the selected learning-rate envelope pass.",
  d: "Per-step L2 and cumulative L2/L∞ drift pass after projection.",
  a: "Explicit local session approval and binary parameter mask pass.",
  e: "Compute and validation budgets pass preflight.",
};

function gateClass(status: Stage03GateStatus): string {
  if (status === "PASSED") return "border-morgan-cyan text-morgan-cyan";
  if (status === "FAILED") return "border-morgan-coral text-morgan-coral";
  return "border-morgan-line text-morgan-muted";
}

function number(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "not evaluated"
    : Number(value.toPrecision(8)).toString();
}

function vector(values: readonly number[] | null): string {
  return values ? `[${values.map(number).join(", ")}]` : "not evaluated";
}

export function BackpropGovernanceToy() {
  const [session, setSession] = useState<Stage03Session | null>(null);
  const [etaText, setEtaText] = useState("0.15");
  const [mode, setMode] = useState<Stage03Mode>("strict");
  const [sessionConfirmed, setSessionConfirmed] = useState(false);
  const [allowClipped, setAllowClipped] = useState(false);
  const [parameterEnabled, setParameterEnabled] = useState(true);
  const [activationConfirmed, setActivationConfirmed] = useState(false);
  const [lastResult, setLastResult] = useState<Stage03ProposalResult | null>(null);
  const [status, setStatus] = useState("Preparing the immutable one-weight toy base…");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void createStage03Session({
      baseWeights: [2.5],
      startedAtMs: performance.now(),
    }).then((created) => {
      if (cancelled) return;
      setSession(created);
      setStatus(`One-weight base pinned · SHA-256 ${created.baseSha256}`);
    }).catch((cause: unknown) => {
      if (cancelled) return;
      setError(cause instanceof Error ? cause.message : "Unable to prepare the toy base.");
      setStatus("Stage 03 is unavailable because the base hash could not be verified.");
    });
    return () => { cancelled = true; };
  }, []);

  const authorize = () => {
    if (!session) return;
    const nowMs = performance.now();
    const authorization = authorizeStage03Session(session, {
      confirmed: sessionConfirmed,
      authorizationId: `local-stage03-${Math.floor(nowMs)}`,
      nowMs,
      durationMs: 5 * 60 * 1000,
      maxAttemptedSteps: 3,
      allowClippedProposal: allowClipped,
      parameterMask: [parameterEnabled ? 1 : 0],
    });
    setSession(authorization.session);
    setStatus(authorization.reason);
    setError(authorization.accepted ? null : authorization.reason);
  };

  const propose = () => {
    if (!session) return;
    const eta = Number(etaText);
    const proposal = proposeStage03Update(session, {
      eta,
      mode,
      nowMs: performance.now(),
    });
    setSession(proposal.session);
    setLastResult(proposal.result);
    setStatus(`${proposal.result.outcome}: ${proposal.result.reason}`);
    setError(proposal.result.outcome.startsWith("REJECTED") ? proposal.result.reason : null);
  };

  const activate = () => {
    if (!session) return;
    const activation = activateStage03Candidate(session, {
      explicitHumanApproval: activationConfirmed,
      nowMs: performance.now(),
    });
    setSession(activation.session);
    setActivationConfirmed(false);
    setStatus(activation.reason);
    setError(activation.activated ? null : activation.reason);
  };

  const rollback = async () => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await rollbackStage03Session(session, performance.now());
      setSession(result.session);
      setStatus(result.verified
        ? "Toy candidate discarded; immutable base bytes and SHA-256 verified. Attempt, compute, validation, and elapsed counters remain."
        : "Toy candidate discarded, but base hash verification failed.");
      setError(result.verified ? null : "Base verification failed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rollback verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const selectedMask = parameterEnabled ? "[1]" : "[0]";
  const gateValues = lastResult?.gates ?? {
    x: "NOT_EVALUATED" as const,
    y: "NOT_EVALUATED" as const,
    t: "NOT_EVALUATED" as const,
    d: "NOT_EVALUATED" as const,
    a: "NOT_EVALUATED" as const,
    e: "NOT_EVALUATED" as const,
  };
  const allGatesPassed =
    Object.values(gateValues).length === 6 &&
    Object.values(gateValues).every((value) => value === "PASSED");
  const resultIsClipped =
    lastResult?.outcome === "ACCEPTED_CLIPPED" && allGatesPassed;
  const displayedOutcome =
    lastResult?.outcome === "ACCEPTED_CLIPPED" && !resultIsClipped
      ? "PARTIAL_XD_ONLY · six-gate report incomplete"
      : lastResult?.outcome ?? "not run";

  return (
    <section
      id="g4lo-update-governance"
      className="mt-8 border border-morgan-cyan bg-morgan-page p-4 sm:p-6"
      aria-labelledby="g4lo-update-governance-title"
      data-testid="stage03-governance-toy"
    >
      <p className="font-code text-xs uppercase tracking-[.13em] text-morgan-cyan">
        Stage 03 · proposed governance mapping · software toy only
      </p>
      <h3 id="g4lo-update-governance-title" className="mt-2 text-xl font-bold sm:text-2xl">
        G4LO-constrained update research
      </h3>
      <div className="mt-3 border-l-4 border-morgan-coral bg-morgan-panel p-3 text-sm leading-6">
        <strong>Semantic boundary:</strong> this uses the six symbols as a
        proposed Archon update-governance mapping. It does not replace the
        pinned G4LO meanings of position, session continuity, data/ledger state,
        attention burden, and human energy cost; the original formula remains
        unresolved. These heterogeneous gates are not added together or treated
        as an unnormalized Euclidean distance.
      </div>
      <p className="mt-3 text-sm leading-6">
        Proposed notation for this toy only: <code>S_proposed = (x, y, t, d, a, e)</code>.
        This bounded one-weight toy checks all six proposed gates. It is not a
        neural-network training run, the production ProofGate, Anchor&apos;s
        state Ledger, or an identity system. The local event list is memory-only
        evidence, not a durable ledger.
      </p>

      <section className="mt-4" aria-labelledby="stage03-coordinate-legend">
        <h4 id="stage03-coordinate-legend" className="font-semibold">Proposed coordinate meanings for this experiment</h4>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          <div><dt><code>x</code> · target objective</dt><dd>Target loss must improve by more than ε = {STAGE03_DEFAULT_POLICY.targetImprovementEpsilon}.</dd></div>
          <div><dt><code>y</code> · held-out anchor</dt><dd>Anchor loss must stay ≤ the immutable-base reference + tolerance {STAGE03_DEFAULT_POLICY.anchorLossTolerance}.</dd></div>
          <div><dt><code>t</code> · time and step policy</dt><dd>Counts every proposal attempt, enforces a 3-attempt cap and 5-minute session expiry, and checks the chosen η envelope.</dd></div>
          <div><dt><code>d</code> · drift limits</dt><dd>Checks per-step L2 ≤ {STAGE03_DEFAULT_POLICY.perStepL2Limit} and cumulative-from-base L2/L∞ ≤ {STAGE03_DEFAULT_POLICY.cumulativeL2Limit}.</dd></div>
          <div><dt><code>a</code> · authority and mask</dt><dd>Requires a separate local session confirmation and a frozen binary parameter mask.</dd></div>
          <div><dt><code>e</code> · resource budget</dt><dd>Preflights gradient-evaluation and paired-validation proxy budgets before either operation.</dd></div>
        </dl>
      </section>

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="min-w-0 border border-morgan-line p-3" aria-labelledby="stage03-authorization-heading">
          <h4 id="stage03-authorization-heading" className="font-semibold">1 · Authorize this local toy session</h4>
          <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={sessionConfirmed}
              disabled={session?.sessionAuthorized ?? true}
              onChange={(event) => setSessionConfirmed(event.currentTarget.checked)}
              data-testid="checkbox-stage03-session-approval"
            />
            I confirm this five-minute research session.
          </label>
          <label className="mt-2 flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={allowClipped}
              disabled={session?.sessionAuthorized ?? true}
              onChange={(event) => setAllowClipped(event.currentTarget.checked)}
              data-testid="checkbox-stage03-allow-clipping"
            />
            Allow clipped proposals for this session.
          </label>
          <label className="mt-2 flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={parameterEnabled}
              disabled={session?.sessionAuthorized ?? true}
              onChange={(event) => setParameterEnabled(event.currentTarget.checked)}
              data-testid="checkbox-stage03-mask-weight"
            />
            Allow updates to toy weight w (binary mask {selectedMask}).
          </label>
          <p className="mt-2 text-xs leading-5 text-morgan-muted">
            The checkbox is a local prototype confirmation, not authenticated
            identity or real ProofGate authorization.
          </p>
          <button
            type="button"
            className="mt-3 min-h-11 border border-morgan-yellow px-3 py-2 font-semibold disabled:opacity-50"
            onClick={authorize}
            disabled={!session || session.sessionAuthorized || !sessionConfirmed}
            data-testid="button-stage03-authorize"
          >
            Authorize local session
          </button>
        </section>

        <section className="min-w-0 border border-morgan-line p-3" aria-labelledby="stage03-proposal-heading">
          <h4 id="stage03-proposal-heading" className="font-semibold">2 · Propose one bounded update</h4>
          <label className="mt-3 grid min-w-0 gap-2 text-sm font-semibold" htmlFor="stage03-eta">
            Learning rate η
            <input
              id="stage03-eta"
              type="number"
              inputMode="decimal"
              step="any"
              value={etaText}
              onChange={(event) => setEtaText(event.currentTarget.value)}
              className="min-h-11 w-full min-w-0 max-w-full border border-morgan-line bg-morgan-panel px-3 text-base"
              data-testid="input-stage03-eta"
            />
          </label>
          <fieldset className="mt-3">
            <legend className="text-sm font-semibold">Rate policy</legend>
            <label className="mt-1 flex min-h-10 items-center gap-2 text-sm">
              <input type="radio" name="stage03-mode" checked={mode === "strict"} onChange={() => setMode("strict")} data-testid="radio-stage03-strict" />
              Strict η envelope [0, 0.1]
            </label>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="radio" name="stage03-mode" checked={mode === "authorized-clipped"} onChange={() => setMode("authorized-clipped")} data-testid="radio-stage03-clipped" />
              Authorized-clipped envelope [0, 0.2]
            </label>
          </fieldset>
          <button
            type="button"
            className="mt-3 min-h-11 border border-morgan-cyan px-3 py-2 font-semibold disabled:opacity-50"
            onClick={propose}
            disabled={!session?.sessionAuthorized}
            data-testid="button-stage03-propose"
          >
            Record and evaluate proposal
          </button>
          <p className="mt-2 text-xs leading-5 text-morgan-muted">
            Each proposal attempt is counted. Failed attempts retain any gradient,
            validation, and elapsed-time proxy already consumed.
          </p>
        </section>
      </div>

      <section className="mt-4 border border-morgan-line p-3" aria-labelledby="stage03-output-heading">
        <h4 id="stage03-output-heading" className="font-semibold">3 · Inspect gates, candidate, and resource counters</h4>
        <p className="mt-2 text-sm" role="status" aria-live="polite" data-testid="stage03-status">{status}</p>
        {error && <p className="mt-2 text-sm text-morgan-coral" role="alert" data-testid="stage03-error">{error}</p>}
        {session && (
          <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2" data-testid="stage03-counters">
            <dt>Proposal attempts (including rejects)</dt><dd>{session.attemptedSteps} / {session.maxAttemptedSteps || "not authorized"}</dd>
            <dt>Gradient-evaluation proxy</dt><dd>{session.computeProxyUnits} / {session.policy.maxComputeProxyUnits}</dd>
            <dt>Paired validation checks (base included)</dt><dd>{session.validationChecks} / {session.policy.maxValidationChecks}</dd>
            <dt>Session elapsed</dt><dd>{number(session.elapsedMs)} ms · browser monotonic-time proxy</dd>
            <dt>Current toy weights</dt><dd>{vector(stage03CurrentWeights(session))}</dd>
            <dt>Immutable base</dt><dd className="break-all">[2.5] · SHA-256 {session.baseSha256}</dd>
          </dl>
        )}
        <p className="mt-2 text-xs leading-5 text-morgan-muted">
          Counts are deterministic software proxies; they are not joules,
          measured device energy, or physical compute measurements.
        </p>

        <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Six proposed governance gate results" data-testid="stage03-gates">
          {(["x", "y", "t", "d", "a", "e"] as const).map((key) => (
            <li key={key} className={`border p-2 text-sm ${gateClass(gateValues[key])}`} data-testid={`stage03-gate-${key}`}>
              <strong>{key.toUpperCase()} · {gateValues[key]}</strong>
              <span className="block text-morgan-ink">{gateDescriptions[key]}</span>
            </li>
          ))}
        </ul>

        {lastResult && (
          <dl className="mt-4 grid gap-x-4 gap-y-1 border-t border-morgan-line pt-3 text-sm sm:grid-cols-2" data-testid="stage03-result">
            <dt>Outcome</dt><dd data-testid="stage03-outcome">{displayedOutcome}</dd>
            <dt>Raw gradient</dt><dd>{vector(lastResult.rawGradient)}</dd>
            <dt>Masked gradient</dt><dd>{vector(lastResult.maskedGradient)}</dd>
            <dt>Raw delta</dt><dd>{vector(lastResult.rawDelta)}</dd>
            <dt>Post-projection delta</dt><dd>{vector(lastResult.appliedDelta)}</dd>
            <dt>Unclipped candidate</dt><dd>{vector(lastResult.rawCandidateWeights)}</dd>
            <dt>Projected candidate</dt><dd>{vector(lastResult.candidateWeights)}</dd>
            <dt>Target loss before → after</dt><dd>{number(lastResult.targetLossBefore)} → {number(lastResult.targetLossAfter)}</dd>
            <dt>Target improvement</dt><dd>{number(lastResult.targetImprovement)}; must be greater than ε</dd>
            <dt>Frozen anchor reference → candidate</dt><dd>{number(lastResult.frozenAnchorReferenceLoss)} → {number(lastResult.anchorLossAfter)}</dd>
            <dt>Step L2; cumulative L2/L∞</dt><dd>{number(lastResult.stepL2)}; {number(lastResult.cumulativeL2)} / {number(lastResult.cumulativeLinf)}</dd>
            <dt>Counters after this attempt</dt><dd>{lastResult.computeProxyUnits} gradient proxies; {lastResult.validationChecks} validation checks; {number(lastResult.elapsedMs)} ms session elapsed</dd>
          </dl>
        )}

        {session?.pendingOverlay && (
          <div className="mt-4 border-l-4 border-morgan-yellow bg-morgan-panel p-3" data-testid="stage03-pending-overlay">
            <p className="font-semibold">Pending transactional toy overlay · not active</p>
            <p className="mt-1 break-all text-sm">Candidate weights {vector(session.pendingOverlay.weights)} · base {session.pendingOverlay.baseSha256}</p>
          </div>
        )}
        {session?.activeOverlay && (
          <p className="mt-3 border-l-4 border-morgan-cyan bg-morgan-panel p-3 text-sm" data-testid="stage03-active-overlay">
            Active only in this isolated toy session: {vector(session.activeOverlay.weights)}. This does not alter inference.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={activationConfirmed}
              onChange={(event) => setActivationConfirmed(event.currentTarget.checked)}
              disabled={!session?.pendingOverlay}
              data-testid="checkbox-stage03-activation-approval"
            />
            I separately approve activating this toy overlay.
          </label>
          <button
            type="button"
            className="min-h-11 border border-morgan-yellow px-3 py-2 font-semibold disabled:opacity-50"
            onClick={activate}
            disabled={!session?.pendingOverlay || !activationConfirmed}
            data-testid="button-stage03-activate"
          >
            Approve and activate toy overlay
          </button>
          <button
            type="button"
            className="min-h-11 border border-morgan-line px-3 py-2 font-semibold disabled:opacity-50"
            onClick={() => void rollback()}
            disabled={!session || busy}
            data-testid="button-stage03-rollback"
          >
            Discard overlays and verify base
          </button>
        </div>
      </section>

      <details className="mt-4 border-t border-morgan-line pt-3" data-testid="stage03-audit">
        <summary className="min-h-11 cursor-pointer font-semibold">Local proposal, rejection, approval, activation, and rollback events</summary>
        <ol className="mt-2 grid gap-2 text-xs leading-5">
          {session?.events.map((event) => (
            <li key={event.sequence} className="border border-morgan-line p-2" data-testid={`stage03-event-${event.sequence}`}>
              <strong>{event.sequence}. {event.kind}</strong>
              <span className="block">{event.detail}</span>
              <span className="block">Attempt {event.attemptedStep ?? "—"} · elapsed {number(event.elapsedMs)} ms · gradient proxies {event.computeProxyUnits} · validations {event.validationChecks}</span>
            </li>
          ))}
          {!session?.events.length && <li>No local events yet.</li>}
        </ol>
      </details>
    </section>
  );
}
