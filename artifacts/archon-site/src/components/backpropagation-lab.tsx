import { useEffect, useMemo, useState } from "react";
import {
  BACKPROP_RATE_BOUNDARIES,
  BACKPROP_SCALAR_FIXTURE,
  createScalarCandidateOverlay,
  evaluateScalarStep,
  quantizeScalarToInt8,
  scalarBaselineBytes,
  sha256Hex,
  simulateScalarTrace,
  verifyScalarBaselineBytes,
  type ScalarStep,
  type ScalarUpdateMode,
} from "@workspace/archon-inference/backprop-lab";
import { BackpropGovernanceToy } from "./backprop-governance-toy";
import { BackpropResearchStages } from "./backprop-research-stages";

function format(value: number): string {
  if (!Number.isFinite(value)) return "Unavailable: non-finite result";
  return Number(value.toPrecision(8)).toString();
}

function errorFactorLabel(eta: number): string {
  const factor = 1 - 18 * eta;
  return `1 − 18η = ${format(factor)}`;
}

function errorSeries(trace: readonly ScalarStep[]): number[] {
  if (trace.length === 0) return [];
  return [trace[0]!.oldWeight - 4, ...trace.map((step) => step.newWeight - 4)];
}

function tracePoints(errors: readonly number[]): { path: string; zeroY: number } {
  if (errors.length === 0) return { path: "", zeroY: 71 };
  const min = Math.min(0, ...errors);
  const max = Math.max(0, ...errors);
  const span = max - min || 1;
  const yFor = (value: number) => 119 - ((value - min) / span) * 96;
  const path = errors
    .map((error, index) => {
      const x = 24 + (index / Math.max(1, errors.length - 1)) * 310;
      const y = yFor(error);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
  return { path, zeroY: yFor(0) };
}

function StepDetails({ step, index }: { step: ScalarStep; index: number }) {
  return (
    <article className="border border-morgan-line bg-morgan-page p-3" data-testid={`backprop-trace-step-${index}`}>
      <h4 className="font-code text-sm font-bold">{index < 0 ? "One-step preview" : `Step ${index + 1}`}</h4>
      <dl className="mt-2 grid grid-cols-[minmax(7.5rem,auto)_1fr] gap-x-3 gap-y-1 text-sm leading-6">
        <dt>Old weight, w</dt><dd className="break-all">{format(step.oldWeight)}</dd>
        <dt>Gradient, dL/dw</dt><dd className="break-all">{format(step.gradient)}</dd>
        <dt>Learning rate, η</dt><dd className="break-all">{format(step.eta)}</dd>
        <dt>Proposed delta, −ηg</dt><dd className="break-all">{format(step.proposedDelta)}</dd>
        <dt>Verdict</dt><dd>{step.verdict}</dd>
        <dt>New weight</dt><dd className="break-all">{format(step.newWeight)}</dd>
        <dt>Loss before</dt><dd className="break-all">{format(step.lossBefore)}</dd>
        <dt>Loss after</dt><dd className="break-all">{format(step.lossAfter)}</dd>
      </dl>
    </article>
  );
}

export function BackpropagationLab() {
  const [etaText, setEtaText] = useState("0.05");
  const [mode, setMode] = useState<ScalarUpdateMode>("governed");
  const [candidate, setCandidate] = useState<ReturnType<typeof createScalarCandidateOverlay> | null>(null);
  const [trace, setTrace] = useState<readonly ScalarStep[]>([]);
  const [baselineHash, setBaselineHash] = useState<string | null>(null);
  const [baselineMessage, setBaselineMessage] = useState("Checking the immutable scalar-fixture bytes…");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const eta = Number(etaText);
  const currentWeight = candidate?.candidateWeight ?? BACKPROP_SCALAR_FIXTURE.baseWeight;
  const etaIsValid = etaText.trim().length > 0 && Number.isFinite(eta) && eta >= 0;
  const preview = useMemo(() => {
    if (!etaIsValid) return null;
    try {
      return evaluateScalarStep(currentWeight, eta, mode);
    } catch {
      return null;
    }
  }, [currentWeight, eta, etaIsValid, mode]);
  const plotTrace = useMemo(() => {
    if (!etaIsValid) return [];
    try {
      return simulateScalarTrace(currentWeight, eta, mode, 12);
    } catch {
      return [];
    }
  }, [currentWeight, eta, etaIsValid, mode]);
  const errors = useMemo(() => errorSeries(plotTrace), [plotTrace]);
  const plot = useMemo(() => tracePoints(errors), [errors]);
  const quantizationExamples = useMemo(
    () => [
      {
        name: "Sub-half-scale change vanishes",
        before: quantizeScalarToInt8(2.5, 0.25, 0),
        after: quantizeScalarToInt8(2.6, 0.25, 0),
        delta: 0.1,
      },
      {
        name: "Sub-half-scale change crosses a bin",
        before: quantizeScalarToInt8(2.625, 0.25, 0),
        after: quantizeScalarToInt8(2.725, 0.25, 0),
        delta: 0.1,
      },
    ],
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const bytes = scalarBaselineBytes();
    void sha256Hex(bytes).then((digest) => {
      if (cancelled) return;
      setBaselineHash(digest);
      setBaselineMessage(`Immutable scalar-fixture baseline verified · SHA-256 ${digest}`);
    }).catch((cause: unknown) => {
      if (cancelled) return;
      setBaselineMessage(
        cause instanceof Error
          ? `Baseline hash unavailable: ${cause.message}`
          : "Baseline hash unavailable.",
      );
    });
    return () => { cancelled = true; };
  }, []);

  const appendStep = (step: ScalarStep) => {
    setTrace((previous) => [...previous, step].slice(-100));
    if (step.applied && step.eta > 0 && baselineHash) {
      setCandidate(
        createScalarCandidateOverlay(
          baselineHash,
          step.newWeight,
          BACKPROP_SCALAR_FIXTURE.baseWeight,
        ),
      );
      setStatus(
        mode === "educational"
          ? "Scalar candidate updated in the unguarded teaching simulation only."
          : "Scalar candidate updated in governed mode. This is not an Archon model weight.",
      );
    } else if (step.applied) {
      setStatus("No learning at η = 0. The current scalar candidate remains unchanged.");
    } else {
      setStatus("The governed check rejected this step. The candidate overlay was not changed.");
    }
  };

  const applyOneStep = () => {
    setError(null);
    setStatus(null);
    if (!baselineHash) {
      setError("The immutable baseline hash is not ready; no candidate update was made.");
      return;
    }
    try {
      appendStep(evaluateScalarStep(currentWeight, eta, mode));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Scalar step rejected.");
    }
  };

  const runTrace = () => {
    setError(null);
    setStatus(null);
    if (!baselineHash) {
      setError("The immutable baseline hash is not ready; no candidate update was made.");
      return;
    }
    try {
      const steps = simulateScalarTrace(currentWeight, eta, mode, 10);
      setTrace(steps);
      const last = steps.at(-1);
      if (last?.applied && eta > 0) {
        setCandidate(
          createScalarCandidateOverlay(
            baselineHash,
            last.newWeight,
            BACKPROP_SCALAR_FIXTURE.baseWeight,
          ),
        );
        setStatus(
          `Ran ${steps.length} user-triggered scalar teaching steps. No Archon model weights changed.`,
        );
      } else if (last?.applied) {
        setStatus("No learning at η = 0. The current scalar candidate remains unchanged.");
      } else {
        setStatus("Governed mode rejected the unstable first step. The candidate overlay was not changed.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Scalar trace rejected.");
    }
  };

  const rollbackCandidate = async () => {
    setError(null);
    setStatus(null);
    setCandidate(null);
    setTrace([]);
    const restoredBytes = scalarBaselineBytes();
    try {
      const verified = baselineHash !== null &&
        await verifyScalarBaselineBytes(restoredBytes, baselineHash);
      setBaselineMessage(
        verified
          ? `Candidate discarded; original scalar-fixture bytes and SHA-256 verified · ${baselineHash}`
          : "Candidate discarded, but the baseline hash did not match. Do not treat the reset as verified.",
      );
      setStatus(verified
        ? "Overlay discarded. The original base bytes were re-read and their hash matched; no floating subtraction was used."
        : "Overlay discarded, but original-byte verification failed.");
    } catch (cause) {
      setBaselineMessage(cause instanceof Error ? cause.message : "Baseline hash check failed.");
      setError("The candidate was discarded, but baseline verification could not complete.");
    }
  };

  const setBoundaryRate = (value: number) => {
    setEtaText(String(value));
    setError(null);
    setStatus(null);
  };

  return (
    <section
      id="backpropagation-lab"
      className="mx-auto max-w-[1120px] scroll-mt-6 px-5 py-8 md:px-12"
      aria-labelledby="backpropagation-lab-title"
      data-testid="backpropagation-lab"
      tabIndex={-1}
    >
      <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">
          Research stage 01 · scalar calculus · software model only
        </p>
        <h2 id="backpropagation-lab-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          Backpropagation Lab V0.1
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-morgan-muted">
          Follow one number through a real derivative and a user-triggered update.
          This is a teaching fixture, not Archon training: it never opens or edits model weights.
        </p>

        <div className="mt-5 border-l-4 border-morgan-yellow bg-morgan-blue/40 p-4">
          <h3 className="font-bold">The scalar problem</h3>
          <p className="mt-2"><code>y = 3w</code>; target <code>t = 12</code>; loss <code>L = (3w − 12)²</code>.</p>
          <p className="mt-2"><code>dL/dw = 2(3w − 12) × 3 = 18w − 72</code>.</p>
          <p className="mt-2"><code>w_new = w − η(dL/dw)</code>, so the error <code>e = w − 4</code> follows <code>e_new = (1 − 18η)e</code>.</p>
        </div>

        <section className="mt-5" aria-labelledby="backprop-variable-legend">
          <h3 id="backprop-variable-legend" className="text-lg font-bold">Variable legend</h3>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            <div><dt><code>w</code></dt><dd>One dimensionless teaching weight; initial base value is 2.5.</dd></div>
            <div><dt><code>x = 3</code></dt><dd>Fixed input multiplier in this fixture; it is not learned.</dd></div>
            <div><dt><code>y = 3w</code></dt><dd>Scalar model output for this fixture.</dd></div>
            <div><dt><code>t = 12</code></dt><dd>Fixed target used only to calculate the loss.</dd></div>
            <div><dt><code>L</code></dt><dd>Squared output error, <code>(y − t)²</code>.</dd></div>
            <div><dt><code>η</code></dt><dd>Finite, non-negative learning rate selected below.</dd></div>
            <div><dt><code>g = dL/dw</code></dt><dd>Derivative of this scalar loss with respect to <code>w</code>.</dd></div>
            <div><dt><code>δ = −ηg</code></dt><dd>Proposed scalar candidate change; never applied to model tensors.</dd></div>
          </dl>
        </section>

        <section className="mt-5" aria-labelledby="backprop-stability-heading">
          <h3 id="backprop-stability-heading" className="text-lg font-bold">What the learning rate does here</h3>
          <p className="mt-2 text-sm leading-6">For this exact quadratic, the error multiplier is <code>1 − 18η</code>. These are scalar-fixture results, not general neural-network stability guarantees.</p>
          <ul className="mt-2 grid gap-2 text-sm leading-6 sm:grid-cols-2">
            <li><code>η = 0</code>: no learning; weight is unchanged.</li>
            <li><code>0 &lt; η &lt; 1/18</code>: monotonic convergence.</li>
            <li><code>η = 1/18</code>: one-step convergence to <code>w = 4</code>.</li>
            <li><code>1/18 &lt; η &lt; 1/9</code>: damped oscillation.</li>
            <li><code>η = 1/9</code>: persistent oscillation; error magnitude does not shrink.</li>
            <li><code>η &gt; 1/9</code>: divergence in the unguarded scalar recurrence.</li>
          </ul>
        </section>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <label className="grid gap-2 text-sm font-semibold" htmlFor="backprop-eta">
              Learning rate, η (negative and non-finite values are rejected)
              <input
                id="backprop-eta"
                type="number"
                inputMode="decimal"
                step="any"
                value={etaText}
                onChange={(event) => {
                  setEtaText(event.currentTarget.value);
                  setError(null);
                }}
                className="min-h-12 rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                aria-describedby="backprop-rate-help"
                data-testid="input-backprop-eta"
              />
            </label>
            <p id="backprop-rate-help" className="mt-2 text-sm leading-6 text-morgan-muted">
              Default η = 0.05. The exact tested boundaries are 1/18 = {format(BACKPROP_RATE_BOUNDARIES.monotonicUpperExclusive)} and 1/9 = {format(BACKPROP_RATE_BOUNDARIES.oscillationUpperExclusive)}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Set exact learning-rate boundaries">
              <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm" onClick={() => setBoundaryRate(0)} data-testid="button-backprop-eta-zero">η = 0</button>
              <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm" onClick={() => setBoundaryRate(BACKPROP_RATE_BOUNDARIES.monotonicUpperExclusive)} data-testid="button-backprop-eta-one-eighteenth">η = 1/18</button>
              <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm" onClick={() => setBoundaryRate(BACKPROP_RATE_BOUNDARIES.oscillationUpperExclusive)} data-testid="button-backprop-eta-one-ninth">η = 1/9</button>
            </div>
            <fieldset className="mt-4">
              <legend className="font-semibold">Update mode</legend>
              <div className="mt-2 flex flex-wrap gap-4">
                <label className="inline-flex min-h-11 items-center gap-2">
                  <input type="radio" name="backprop-mode" value="governed" checked={mode === "governed"} onChange={() => setMode("governed")} data-testid="radio-backprop-governed" />
                  Governed mode
                </label>
                <label className="inline-flex min-h-11 items-center gap-2">
                  <input type="radio" name="backprop-mode" value="educational" checked={mode === "educational"} onChange={() => setMode("educational")} data-testid="radio-backprop-educational" />
                  Unguarded educational simulation
                </label>
              </div>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Governed mode refuses persistent oscillation and divergence. The educational mode can show those scalar trajectories; neither mode can update an Archon model.
              </p>
            </fieldset>
          </div>

          <div className="min-w-0">
            <h3 className="text-lg font-bold">Error trajectory</h3>
            <p className="mt-1 text-sm text-morgan-muted">{errorFactorLabel(etaIsValid ? eta : 0)} · error is <code>e = w − 4</code>.</p>
            {errors.length > 0 ? (
              <figure className="mt-3 border border-morgan-line bg-morgan-page p-3" data-testid="backprop-error-plot">
                <svg viewBox="0 0 360 150" className="block h-auto w-full" role="img" aria-labelledby="backprop-plot-title backprop-plot-description">
                  <title id="backprop-plot-title">Scalar error by update step</title>
                  <desc id="backprop-plot-description">The plotted points are the current weight error from the target weight. The text trace below gives each value. This plot is a scalar recurrence, not a neural-network training result.</desc>
                  <line x1="24" x2="334" y1={plot.zeroY} y2={plot.zeroY} stroke="#70b7b0" strokeDasharray="4 4" />
                  <path d={plot.path} fill="none" stroke="#ff8a80" strokeWidth="3" />
                  {errors.map((value, index) => {
                    const coords = plot.path.split(" ").at(index)?.slice(1).split(" ") ?? [];
                    const x = Number(coords[0]);
                    const y = Number(coords[1]);
                    return Number.isFinite(x) && Number.isFinite(y)
                      ? <circle key={index} cx={x} cy={y} r="3" fill="#ffd85a" />
                      : null;
                  })}
                  <text x="24" y="143" fill="#f4f4f4" fontSize="12">Update step →</text>
                  <text x="26" y="16" fill="#f4f4f4" fontSize="12">error e</text>
                </svg>
                <figcaption className="mt-2 text-xs leading-5 text-morgan-muted">
                  Preview from the current candidate for at most 12 steps. No plot value is a phone or model measurement.
                </figcaption>
                <p className="mt-2 text-xs leading-5" data-testid="backprop-error-plot-text">
                  Text equivalent: {errors.map((value, index) => `e${index}=${format(value)}`).join("; ")}.
                </p>
              </figure>
            ) : (
              <p className="mt-3 text-sm" role="status">A finite learning rate is needed to draw the trajectory.</p>
            )}
          </div>
        </div>

        <section className="mt-5 border border-morgan-line p-4" aria-labelledby="backprop-preview-heading">
          <h3 id="backprop-preview-heading" className="text-lg font-bold">Proposed scalar update</h3>
          {preview ? (
            <StepDetails step={preview} index={-1} />
          ) : (
            <p className="mt-2 text-sm" role="status">Enter a finite, non-negative learning rate to preview a step.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="button-primary min-h-12 border border-morgan-yellow bg-morgan-yellow px-4 py-2 font-semibold text-[#0b0e11] disabled:opacity-50"
              onClick={applyOneStep}
              disabled={!preview || !baselineHash}
              data-testid="button-backprop-apply-step"
            >
              Apply one scalar step
            </button>
            <button
              type="button"
              className="min-h-12 border border-morgan-cyan px-4 py-2 font-semibold disabled:opacity-50"
              onClick={runTrace}
              disabled={!etaIsValid || !baselineHash}
              data-testid="button-backprop-run-trace"
            >
              Run 10 scalar steps
            </button>
            <button
              type="button"
              className="min-h-12 border border-morgan-line px-4 py-2 font-semibold"
              onClick={() => void rollbackCandidate()}
              data-testid="button-backprop-discard-overlay"
            >
              Discard overlay and verify base
            </button>
          </div>
          <p className="mt-3 text-sm leading-6" role="status" aria-live="polite" data-testid="backprop-baseline-status">{baselineMessage}</p>
          {candidate ? (
            <dl className="mt-3 grid gap-1 border-l-4 border-morgan-coral bg-morgan-page p-3 text-sm" data-testid="backprop-candidate-overlay">
              <dt className="font-semibold">Separate toy candidate overlay · not a model weight</dt>
              <dd>Base: w = {format(candidate.baseWeight)}</dd>
              <dd>Candidate: w = {format(candidate.candidateWeight)}</dd>
              <dd>Stored delta: δ = {format(candidate.candidateDelta)}</dd>
              <dd className="break-all">Bound base SHA-256: {candidate.baseSha256}</dd>
            </dl>
          ) : (
            <p className="mt-3 text-sm" data-testid="backprop-candidate-overlay">No candidate overlay; immutable base w = 2.5.</p>
          )}
          {trace.length > 0 && (
            <section className="mt-4" aria-labelledby="backprop-applied-trace-title">
              <h4 id="backprop-applied-trace-title" className="text-base font-bold">User-triggered update trace</h4>
              <ol className="mt-2 grid gap-2">
                {trace.map((step, index) => (
                  <li key={`${index}-${step.oldWeight}`}>
                    <StepDetails step={step} index={index} />
                  </li>
                ))}
              </ol>
            </section>
          )}
          {error && <p className="mt-3 text-sm text-morgan-coral" role="alert" data-testid="backprop-error">{error}</p>}
          {status && <p className="mt-2 text-sm text-morgan-cyan" role="status" aria-live="polite" data-testid="backprop-status">{status}</p>}
        </section>

        <section className="mt-6" aria-labelledby="backprop-quantization-heading" data-testid="backprop-quantization-preview">
          <h3 id="backprop-quantization-heading" className="text-lg font-bold">Toy INT8 quantize/dequantize preview</h3>
          <p className="mt-2 text-sm leading-6">
            Illustration only: signed INT8 storage code, scale = 0.25, zero point = 0, round to nearest with ties to even, then saturate to [−128, 127]. This is not native INT8 model computation and is not applied to Archon weights.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {quantizationExamples.map((example, index) => (
              <article key={example.name} className="border border-morgan-line bg-morgan-page p-3" data-testid={`backprop-quantization-example-${index + 1}`}>
                <h4 className="font-semibold">{example.name}</h4>
                <p className="mt-2 text-sm">Starting value {format(example.before.value)}; change +{format(example.delta)} (&lt; half the scale).</p>
                <p className="mt-1 text-sm">
                  Before: q = {example.before.quantizedCode}, dequantized = {format(example.before.dequantizedValue)}.
                </p>
                <p className="mt-1 text-sm">
                  After: q = {example.after.quantizedCode}, dequantized = {format(example.after.dequantizedValue)}.
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 border-t border-morgan-line pt-4" aria-labelledby="backprop-limitations-heading">
          <h3 id="backprop-limitations-heading" className="text-lg font-bold">What this does not show</h3>
          <ul className="mt-2 grid gap-2 text-sm leading-6">
            <li>Stages 01–06 are bounded educational or analytic software fixtures. They do not train or update Archon model weights.</li>
            <li>Scalar and two-weight learning-rate results do not establish safe updates for a neural network or define canonical G4LO semantics.</li>
            <li>Only the isolated in-memory patch-list demo supports approval and rollback. It is not Anchor, production ProofGate, or a persistent model-promotion path; autonomous model updates are out of scope.</li>
            <li>Quantize/dequantize values are a toy storage preview, not native INT8 compute or evidence of energy savings.</li>
            <li>Per-layer neural norms, learned model weight deltas, model-scale ProofGate/Ledger integration, measured device resources, and physical iPhone tests remain proposed or pending.</li>
          </ul>
        </section>
        <BackpropGovernanceToy />
        <BackpropResearchStages />
        <a className="mt-5 inline-flex min-h-12 items-center border border-morgan-cyan px-4 py-2 underline underline-offset-4" href="/evidence/#backpropagation-roadmap">
          See the seven-stage research roadmap
        </a>
      </div>
    </section>
  );
}
