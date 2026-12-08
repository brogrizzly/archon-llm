import { useId, useState } from "react";
import {
  COUPLED_INTERSECTIONS,
  COUPLED_FIXTURE,
  runAllCoupledExperiments,
  type CoupledRunResult,
} from "@workspace/archon-inference/backprop-coupled-experiment";
import {
  approveF32Patch,
  commitPreparedPatchPromotion,
  createF32Patch,
  createPatchCompositionLedger,
  preparePatchPromotion,
  proveF32PatchComposition,
  recoverInterruptedPatchPromotion,
  rollbackPatchPromotion,
  type F32PatchArtifact,
  type PatchCompositionLedger,
  type PatchCompositionProof,
} from "@workspace/archon-inference/backprop-patch-research";
import { runStage06PatchCases, type Stage06Report } from "@workspace/archon-inference/backprop-quantization";
import { runStage07MatchedComparison, type Stage07Comparison } from "@workspace/archon-inference/backprop-stage07-resources";

interface StageRuns {
  readonly coupled: readonly CoupledRunResult[];
  readonly stage06: Stage06Report;
  readonly stage07: Stage07Comparison;
  readonly antagonisticProof: PatchCompositionProof;
  readonly disjointProof: PatchCompositionProof;
  readonly compatibleProof: PatchCompositionProof;
}

const provenance = {
  kind: "ANALYTIC_FIXTURE" as const,
  source: "December 7 fixed two-weight research fixture",
  method: "closed-form analytic deltas; not trained weights",
  metrics: { fixtureOnly: "true" },
};

function format(value: number | null | undefined, digits = 6): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "unknown";
  return Number(value.toPrecision(digits)).toString();
}

function vector(values: readonly number[]): string {
  return `(${values.map((value) => format(value, 8)).join(", ")})`;
}

function RunTable({ runs }: { readonly runs: readonly CoupledRunResult[] }) {
  return (
    <div className="mt-4 overflow-x-auto" tabIndex={0} aria-label="Scrollable coupled experiment results table">
      <table className="min-w-[62rem] w-full border-collapse text-left text-sm" data-testid="coupled-runs-table">
        <caption className="mb-2 text-left font-semibold">Four matched update regimes × two authority masks</caption>
        <thead>
          <tr className="border-b border-morgan-line">
            <th scope="col" className="p-2">Method / mask</th>
            <th scope="col" className="p-2">Status / final weights</th>
            <th scope="col" className="p-2">Target / anchor loss</th>
            <th scope="col" className="p-2">Gain / drift</th>
            <th scope="col" className="p-2">Attempts A/R</th>
            <th scope="col" className="p-2">Eval units</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={`${run.regime}-${run.mask.join("")}`} className="border-b border-morgan-line align-top" data-testid={`coupled-row-${run.regime}-${run.mask.join("")}`}>
              <th scope="row" className="p-2">{run.regime}<br />mask [{run.mask.join(",")}]</th>
              <td className="p-2">{run.status}<br />{vector(run.final)}</td>
              <td className="p-2">{format(run.finalMetrics.targetLoss)} / {format(run.finalMetrics.anchorLoss)}</td>
              <td className="p-2">{format(run.finalMetrics.targetGain)} / {format(run.finalMetrics.driftFromBase)}</td>
              <td className="p-2">{run.attemptedSteps} · {run.acceptedSteps}/{run.rejectedSteps}</td>
              <td className="p-2">{run.evaluationUnits}/{run.evaluationUnits + run.evaluationUnitsRemaining}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GeometryPlot() {
  const titleId = useId();
  const descriptionId = useId();
  const point = (w1: number, w2: number) => `${35 + 75 * w1},${190 - 75 * w2}`;
  return (
    <figure className="mt-4 border border-morgan-line bg-morgan-panel p-3" data-testid="coupled-geometry-plot">
      <svg
        viewBox="0 0 260 220"
        className="mx-auto block h-auto w-full max-w-[22rem]"
        role="img"
        aria-labelledby={`${titleId} ${descriptionId}`}
      >
        <title id={titleId}>Two-weight target line and anchor circle</title>
        <desc id={descriptionId}>
          The line 3w1 plus 2w2 equals 7 crosses the circle w1 squared plus w2 squared equals 5 at points (1,2) and (29 over 13, 2 over 13). Both points have zero target and anchor loss. The base point (2,1) lies on the circle but not the target line.
        </desc>
        <line x1="35" y1="190" x2="235" y2="190" stroke="#f3eee0" strokeWidth="1.5" />
        <line x1="35" y1="190" x2="35" y2="20" stroke="#f3eee0" strokeWidth="1.5" />
        <circle cx="35" cy="190" r={Math.sqrt(5) * 75} fill="none" stroke="#54d6df" strokeWidth="2.5" />
        <line
          x1={35 + 75 * 0.9}
          y1={190 - 75 * ((7 - 3 * 0.9) / 2)}
          x2={35 + 75 * 2.45}
          y2={190 - 75 * ((7 - 3 * 2.45) / 2)}
          stroke="#ff8375"
          strokeWidth="2.5"
        />
        <circle cx={Number(point(2, 1).split(",")[0])} cy={Number(point(2, 1).split(",")[1])} r="5" fill="#ffd85a" />
        {COUPLED_INTERSECTIONS.map(([w1, w2], index) => (
          <circle key={index} cx={35 + 75 * w1} cy={190 - 75 * w2} r="5.5" fill="#d5a6ff" />
        ))}
        <text x="225" y="210" fill="#f3eee0" fontSize="11">w₁</text>
        <text x="14" y="25" fill="#f3eee0" fontSize="11">w₂</text>
        <text x="110" y="55" fill="#ffb0a6" fontSize="10">3w₁ + 2w₂ = 7</text>
        <text x="46" y="99" fill="#8be9ee" fontSize="10">w₁² + w₂² = 5</text>
      </svg>
      <figcaption className="mt-2 text-sm leading-6">
        Text equivalent: the coral target line intersects the cyan anchor circle at
        (1,2) and (29/13,2/13); the yellow marker is base (2,1). Purple markers
        show both valid exact solutions. Axes use equal scale.
      </figcaption>
    </figure>
  );
}

export function BackpropResearchStages() {
  const [approvedRun, setApprovedRun] = useState(false);
  const [activationApproved, setActivationApproved] = useState(false);
  const [runs, setRuns] = useState<StageRuns | null>(null);
  const [ledger, setLedger] = useState<PatchCompositionLedger | null>(null);
  const [disjointArtifacts, setDisjointArtifacts] = useState<readonly F32PatchArtifact[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("Not run in this page session.");

  const run = async () => {
    if (!approvedRun || busy) return;
    setBusy(true);
    setError(null);
    setStatus("Running deterministic local toy fixtures…");
    try {
      const coupled = runAllCoupledExperiments(true, 50);
      const stage06 = runStage06PatchCases();
      const stage07 = runStage07MatchedComparison();

      const base = COUPLED_FIXTURE.base;
      const antagonistA = await createF32Patch({
        patchId: "A",
        baseWeights: base,
        delta: [-1, 1],
        mask: [1, 1],
        provenance,
      });
      const antagonistB = await createF32Patch({
        patchId: "B",
        baseWeights: base,
        delta: [3 / 13, -11 / 13],
        mask: [1, 1],
        provenance,
      });
      const disjointA = await createF32Patch({
        patchId: "task-a",
        baseWeights: [0, 0],
        delta: [1, 0],
        mask: [1, 0],
        provenance,
      });
      const disjointB = await createF32Patch({
        patchId: "task-b",
        baseWeights: [0, 0],
        delta: [0, 1],
        mask: [0, 1],
        provenance,
      });
      const compatibleA = await createF32Patch({
        patchId: "compatible-a",
        baseWeights: [0, 0],
        delta: [0.5, 0],
        mask: [1, 0],
        provenance,
      });
      const compatibleB = await createF32Patch({
        patchId: "compatible-b",
        baseWeights: [0, 0],
        delta: [0.5, 0],
        mask: [1, 0],
        provenance,
      });
      const [antagonisticProof, disjointProof, compatibleProof] = await Promise.all([
        proveF32PatchComposition({
          fixture: "antagonistic-exact",
          patches: [antagonistA, antagonistB],
          evaluationBudget: 4,
        }),
        proveF32PatchComposition({
          fixture: "disjoint-two-task",
          patches: [disjointA, disjointB],
          evaluationBudget: 4,
        }),
        proveF32PatchComposition({
          fixture: "compatible-overlap",
          patches: [compatibleA, compatibleB],
          evaluationBudget: 4,
        }),
      ]);
      const patchLedger = await createPatchCompositionLedger([0, 0], []);
      setDisjointArtifacts(Object.freeze([disjointA, disjointB]));
      setLedger(patchLedger);
      setRuns(Object.freeze({
        coupled,
        stage06,
        stage07,
        antagonisticProof,
        disjointProof,
        compatibleProof,
      }));
      setStatus("Stages 02–07 deterministic software fixtures ran. No model weights, network service, phone, energy meter, or thermal sensor was used.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The research fixtures failed.");
      setStatus("A fixture failed; the failure is retained on screen and is not treated as a pass.");
    } finally {
      setBusy(false);
    }
  };

  const activate = async () => {
    if (!ledger || !disjointArtifacts || !runs?.disjointProof.passed || !activationApproved || busy) return;
    setBusy(true);
    setError(null);
    try {
      const approvedPatches = await Promise.all(disjointArtifacts.map((artifact) =>
        approveF32Patch(artifact, {
          explicitHumanApproval: true,
          approvalId: `page-action-${artifact.manifest.patchId}`,
          allowedScope: artifact.manifest.authorization.scope,
        }),
      ));
      const prepared = await preparePatchPromotion(
        ledger,
        approvedPatches,
        runs.disjointProof,
        true,
      );
      if (!prepared.pendingActivation) {
        setLedger(prepared);
        setError("Promotion refused. Inspect the local event record.");
        return;
      }
      const activated = await commitPreparedPatchPromotion(prepared);
      setLedger(activated);
      setStatus("Toy patch set activated in an in-memory demo ledger only. It does not touch Archon model weights or Anchor state.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Toy promotion was refused.");
    } finally {
      setBusy(false);
    }
  };

  const rollback = async () => {
    if (!ledger || busy) return;
    setBusy(true);
    try {
      const rolled = await rollbackPatchPromotion(ledger);
      setLedger(rolled.ledger);
      setStatus(rolled.baseVerified
        ? "Toy patch list rolled back; the immutable base hash was rechecked."
        : "Rollback ran, but the immutable base hash failed verification.");
      if (!rolled.baseVerified) setError("Immutable base verification failed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rollback failed.");
    } finally {
      setBusy(false);
    }
  };

  const simulateInterrupted = async () => {
    if (!ledger || !disjointArtifacts || !runs?.disjointProof.passed || busy) return;
    setBusy(true);
    try {
      const approvedPatches = await Promise.all(disjointArtifacts.map((artifact) =>
        approveF32Patch(artifact, {
          explicitHumanApproval: true,
          approvalId: `recovery-demo-${artifact.manifest.patchId}`,
          allowedScope: artifact.manifest.authorization.scope,
        }),
      ));
      const prepared = await preparePatchPromotion(ledger, approvedPatches, runs.disjointProof, true);
      const recovered = await recoverInterruptedPatchPromotion(prepared);
      setLedger(recovered.ledger);
      setStatus(recovered.baseVerified
        ? "Simulated interrupted activation recovered to the previous active list; base hash verified."
        : "Recovery completed with a base-hash failure.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Recovery simulation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="backpropagation-research-experiments"
      className="mt-8 border-2 border-morgan-coral bg-morgan-page p-4 sm:p-6"
      aria-labelledby="backpropagation-research-experiments-title"
      data-testid="backprop-research-experiments"
    >
      <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-coral">Research stages 02–07 · executable toy fixtures</p>
      <h3 id="backpropagation-research-experiments-title" className="mt-2 text-xl font-bold sm:text-2xl">
        Compare the proposed updates
      </h3>
      <p className="mt-3 text-sm leading-6">
        This is deterministic two-weight arithmetic, not a trained language model.
        The comparison uses the same base (2,1), η=0.05, 50 evaluation-unit cap,
        and declared target/anchor tolerances. Each evaluation unit is one full
        gradient/forward observation or one candidate validation bundle. One base
        bundle is charged before updates; each attempted update needs two more
        units. No joules are inferred from these operation counts.
      </p>
      <p className="mt-2 text-sm leading-6">
        The coupled fixture is Lx=(3w₁+2w₂−7)² and Ly=(w₁²+w₂²−5)².
        Its gradients are ∇Lx=2(3w₁+2w₂−7)(3,2) and
        ∇Ly=4(w₁²+w₂²−5)(w₁,w₂). The circle constraint uses
        ∇g=2(w₁,w₂), not ∇Ly, which is zero on the circle.
      </p>
      {runs && (
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Backpropagation experiment stages">
          {[
            ["02", "#backprop-stage-02-lab", "Coupled updates"],
            ["03", "#backprop-stage-03-lab", "Governance gates"],
            ["04", "#backprop-stage-04-lab", "F32 patch artifacts"],
            ["05", "#backprop-stage-05-lab", "Proof and rollback"],
            ["06", "#backprop-stage-06-lab", "Quantization"],
            ["07", "#backprop-stage-07-lab", "Resource math"],
          ].map(([number, href, label]) => (
            <a key={number} className="inline-flex min-h-11 items-center border border-morgan-line px-3 py-2 text-sm underline underline-offset-4" href={href}>
              {number} · {label}
            </a>
          ))}
        </nav>
      )}
      <GeometryPlot />
      <p className="mt-3 text-sm leading-6">
        Exact line-circle feasibility is |b|≤√65. The fixture uses b=7;
        earlier constants 10 and 14 are infeasible. Both exact intersections,
        (1,2) and (29/13,2/13), remain valid. At the base, target gradient is
        (6,4); η=0.05 proposes (−0.3,−0.2), yielding (1.7,0.8),
        Lx=0.09 and Ly=2.1609. The target-only limiting point is
        (23/13,11/13), where anchor loss is exactly 225/169, about 1.33136.
      </p>
      <div className="mt-4 border border-morgan-yellow bg-morgan-panel p-3">
        <label className="flex min-h-12 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={approvedRun}
            onChange={(event) => setApprovedRun(event.currentTarget.checked)}
            data-testid="checkbox-run-coupled-lab"
          />
          I approve running these fixed, local software-only fixtures now.
        </label>
        <button
          type="button"
          className="mt-2 min-h-11 border border-morgan-cyan px-3 py-2 font-semibold disabled:opacity-50"
          onClick={() => void run()}
          disabled={!approvedRun || busy}
          data-testid="button-run-backprop-research"
        >
          {busy ? "Running deterministic fixtures…" : "Run Stages 02–07"}
        </button>
      </div>
      <p className="mt-3 text-sm" role="status" aria-live="polite" data-testid="backprop-research-status">{status}</p>
      {error && <p className="mt-2 text-sm text-morgan-coral" role="alert" data-testid="backprop-research-error">{error}</p>}

      {runs && (
        <div className="mt-5 space-y-5" data-testid="backprop-research-results">
          <section id="backprop-stage-02-lab" aria-labelledby="coupled-results-title">
            <h4 id="coupled-results-title" className="text-lg font-bold">Stage 02 · matched methods and masks</h4>
            <p className="mt-2 text-sm leading-6">
              Partial mask [1,0] freezes w₂=1. The approximate target interval
              requires w₁∈[1.6333,1.7], while the anchor interval requires
              w₁∈[1.9433,2.0551]; they do not overlap. This is checked against
              the stated thresholds, not inferred from the exact solution alone.
            </p>
            <RunTable runs={runs.coupled} />
            <details className="mt-3 border-t border-morgan-line pt-2">
              <summary className="min-h-11 cursor-pointer font-semibold">Read the tangent-projection trace</summary>
              <div className="mt-2 overflow-x-auto" tabIndex={0} aria-label="Scrollable tangent projection trace">
                <table className="min-w-[48rem] w-full border-collapse text-left text-sm">
                  <caption className="mb-2 text-left">Full-mask tangent projection; every accepted and rejected proposal is listed.</caption>
                  <thead><tr className="border-b border-morgan-line"><th scope="col" className="p-2">Step</th><th scope="col" className="p-2">Old weights</th><th scope="col" className="p-2">Gradient</th><th scope="col" className="p-2">Proposal / verdict</th><th scope="col" className="p-2">Loss x / y</th><th scope="col" className="p-2">Costs</th></tr></thead>
                  <tbody>
                    {runs.coupled.find((item) => item.regime === "tangent-projected" && item.mask[1] === 1)?.trace.map((step) => (
                      <tr key={step.attempt} className="border-b border-morgan-line align-top">
                        <th scope="row" className="p-2">{step.attempt}</th>
                        <td className="p-2">{vector(step.before)}</td>
                        <td className="p-2">{vector(step.methodGradient)}</td>
                        <td className="p-2">{vector(step.proposed)} · {step.accepted ? "accepted" : "rejected"}</td>
                        <td className="p-2">{format(step.targetLossCandidate)} / {format(step.anchorLossCandidate)}</td>
                        <td className="p-2">{step.evaluationUnitsCharged} EU · {step.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            <p className="mt-2 text-xs leading-5 text-morgan-muted">
              The four methods are not equivalent algorithms: unconstrained SGD
              and regularized SGD are controls; reject-only and tangent-projected
              enforce the declared candidate checks. “Feasible” means only these
              finite toy criteria, not prevention of catastrophic forgetting in
              a language model.
            </p>
          </section>

          <section aria-labelledby="backprop-stage-04-lab">
            <h4 id="backprop-stage-03-lab" className="text-lg font-bold">Stage 03 · six-coordinate governance mapping</h4>
            <p className="mt-2 text-sm leading-6">The proposed six-gate mapping is exercised by the one-weight approval/clipping toy above and the coupled methods. It does not define canonical G4LO coordinate semantics.</p>
            <h4 id="backprop-stage-04-lab" className="mt-4 text-lg font-bold">Stage 04 · modular F32 patch composition</h4>
            <h4 id="backprop-stage-05-lab" className="mt-2 text-lg font-bold">Stage 05 · toy proof, approval, activation and rollback</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {[runs.antagonisticProof, runs.disjointProof, runs.compatibleProof].map((proof) => (
                <article key={proof.fixture} className="border border-morgan-line p-3" data-testid={`patch-proof-${proof.fixture}`}>
                  <h5 className="font-semibold">{proof.fixture} · {proof.status}</h5>
                  <p className="mt-2 text-sm">Evaluation bundles: {proof.evaluationUnits}/{proof.evaluationBudget}; max F32 rounding difference {format(proof.maxAbsF32Error, 4)}.</p>
                  <p className="mt-2 text-sm">Solo: {proof.soloRows.map((row) => `${row.patchIds.join("+")} → (${format(row.metrics.taskLossA)}, ${format(row.metrics.taskLossB)})`).join("; ")}</p>
                  <p className="mt-2 text-sm">Composed: {proof.composedRow ? `${vector(proof.composedRow.metrics.weight)} → (${format(proof.composedRow.metrics.taskLossA)}, ${format(proof.composedRow.metrics.taskLossB)})` : "not evaluated"}</p>
                  <p className="mt-2 text-sm">Overlap cosine: {proof.overlapCosines[0]?.label === "DEFINED" ? format(proof.overlapCosines[0].value) : proof.overlapCosines[0]?.label ?? "not computed"}.</p>
                  <p className="mt-2 text-xs leading-5">{proof.reason}</p>
                </article>
              ))}
            </div>
            <p className="mt-2 text-sm leading-6">
              The antagonistic A/B pair has two solo solutions but a failed
              composition. Disjoint scopes and a compatible overlapping pair
              pass their own task fixtures. Cosine and disjoint masks are
              diagnostics, not proof. All patch provenance here is analytical;
              no independent model was trained.
            </p>
            <div className="mt-3 border border-morgan-line p-3">
              <p className="font-semibold">Toy activation requires a separate approval</p>
              <p className="mt-1 text-xs leading-5">This only changes an in-memory demonstration list; it cannot alter inference weights, ProofGate, Anchor, or G4LO.</p>
              <label className="mt-2 flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={activationApproved}
                  onChange={(event) => setActivationApproved(event.currentTarget.checked)}
                  disabled={!runs.disjointProof.passed || busy}
                  data-testid="checkbox-patch-activation"
                />
                I explicitly approve the disjoint analytical toy pair for this demo.
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="min-h-11 border border-morgan-yellow px-3 py-2 text-sm disabled:opacity-50" onClick={() => void activate()} disabled={!runs.disjointProof.passed || !activationApproved || busy} data-testid="button-activate-toy-patches">Approve and activate toy patches</button>
                <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm disabled:opacity-50" onClick={() => void simulateInterrupted()} disabled={!runs.disjointProof.passed || busy} data-testid="button-recover-interrupted-promotion">Simulate interrupted activation and recover</button>
                <button type="button" className="min-h-11 border border-morgan-coral px-3 py-2 text-sm disabled:opacity-50" onClick={() => void rollback()} disabled={!ledger || busy} data-testid="button-rollback-toy-patches">Rollback and verify immutable base</button>
              </div>
              {ledger && (
                <div className="mt-3 text-sm" data-testid="patch-ledger-state">
                  <p>Base SHA-256: <code className="break-all">{ledger.baseSha256}</code></p>
                  <p>Active demo IDs: {ledger.activePatchIds.length ? ledger.activePatchIds.join(", ") : "none"}; pending: {ledger.pendingActivation?.patchIds.join(", ") ?? "none"}.</p>
                  <ol className="mt-2 grid gap-1 text-xs">
                    {ledger.events.map((event) => <li key={event.sequence}>{event.sequence}. {event.kind}: {event.detail}</li>)}
                  </ol>
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="backprop-stage-06-lab">
            <h4 id="backprop-stage-06-lab" className="text-lg font-bold">Stage 06 · quantization-aware patches</h4>
            <p className="mt-2 text-xs font-bold text-morgan-coral">
              Runtime: dequantized F32 arithmetic · not native INT8. These are
              two-weight toy tensors, not an Archon checkpoint.
            </p>
            <div className="mt-3 overflow-x-auto" tabIndex={0} aria-label="Scrollable quantization case results">
              <table className="min-w-[68rem] w-full border-collapse text-left text-sm" data-testid="stage06-cases">
                <caption className="mb-2 text-left">Measured by deterministic operation counts; physical resource metrics are unknown.</caption>
                <thead><tr className="border-b border-morgan-line"><th scope="col" className="p-2">Case</th><th scope="col" className="p-2">Status / calibration</th><th scope="col" className="p-2">Scale / codes</th><th scope="col" className="p-2">F32 target / anchor</th><th scope="col" className="p-2">Dequantized target / anchor</th><th scope="col" className="p-2">Code changes / saturation</th><th scope="col" className="p-2">Residual / survival ratio</th><th scope="col" className="p-2">Eval units</th></tr></thead>
                <tbody>
                  {runs.stage06.cases.map((item) => (
                    <tr key={item.caseId} className="border-b border-morgan-line align-top" data-testid={`stage06-row-${item.caseId}`}>
                      <th scope="row" className="p-2">{item.caseId}</th>
                      <td className="p-2">{item.status}<br />{item.calibration}</td>
                      <td className="p-2">{format(item.quantized?.scale)} / {item.quantized?.codes.join(", ") ?? "—"}</td>
                      <td className="p-2">{format(item.f32TargetLoss)} / {format(item.f32AnchorLoss)}</td>
                      <td className="p-2">{format(item.quantizedTargetLoss)} / {format(item.quantizedAnchorLoss)}</td>
                      <td className="p-2">{item.quantized?.changedCodeCount ?? "—"} / {item.quantized?.saturationCount ?? "—"}</td>
                      <td className="p-2">{format(item.quantized?.residualNorm)} / {format(item.survivalDisplacementRatio)}</td>
                      <td className="p-2">{item.evaluationUnits}/{item.evaluationAttempts} attempts</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-sm leading-6">Baseline quantization error norm: {format(runs.stage06.baselineQuantizationError)}. The nine-neighbor Q6.4 search uses fixed scale 0.02, candidate order, and target-loss/anchor-loss/code tie-breaking. It found {runs.stage06.cases.find((item) => item.caseId === "Q6.4")?.feasibleCandidates ?? 0} feasible neighbors in this fixture. That does not guarantee a feasible point for another fixture.</p>
            <p className="mt-2 text-sm leading-6">Toy fused-versus-separate buffer difference: {format(runs.stage06.fusedSeparateComparison.maxAbsDifference)} max absolute weight difference. No pilot model block was changed.</p>
          </section>

          <section aria-labelledby="stage07-results-title">
            <h4 id="backprop-stage-07-lab" className="text-lg font-bold">Stage 07 · resource-constrained comparison</h4>
            <p className="mt-2 text-sm leading-6">Target gain is old target loss minus new target loss. Pareto results below maximize gain while minimizing frozen-anchor regression, evaluation units, and toy storage; only feasible rows are eligible. Elapsed seconds, energy joules, battery change, and heat remain unknown.</p>
            <p className="mt-2 border-l-2 border-morgan-yellow pl-3 text-sm leading-6">
              <strong>Battery is Truth — Resource Budget:</strong> B=(E,M,T,S,H).
              Energy, peak memory, elapsed time, storage and heat are separate
              quantities, not a scalar sum. Units are joules, peak bytes, seconds,
              storage bytes and measured dissipated-heat joules. Temperature change
              is a separate proxy; missing phone readings stay unknown.
            </p>
            <div className="mt-3 overflow-x-auto" tabIndex={0} aria-label="Scrollable Stage 07 Pareto comparison">
              <table className="min-w-[60rem] w-full border-collapse text-left text-sm" data-testid="stage07-candidates">
                <caption className="mb-2 text-left">Matched two-weight toy; maximum 50 evaluation units per run</caption>
                <thead><tr className="border-b border-morgan-line"><th scope="col" className="p-2">Candidate</th><th scope="col" className="p-2">Feasible</th><th scope="col" className="p-2">Target gain</th><th scope="col" className="p-2">Anchor regression</th><th scope="col" className="p-2">Inference / train / validate ops</th><th scope="col" className="p-2">Eval units</th><th scope="col" className="p-2">Toy storage bytes</th><th scope="col" className="p-2">Pareto</th></tr></thead>
                <tbody>
                  {runs.stage07.candidates.map((candidate) => (
                    <tr key={candidate.id} className="border-b border-morgan-line">
                      <th scope="row" className="p-2">{candidate.id}</th>
                      <td className="p-2">{candidate.feasible ? "yes" : "no"}</td>
                      <td className="p-2">{format(candidate.targetGain)}</td>
                      <td className="p-2">{format(candidate.anchorRegression)}</td>
                      <td className="p-2">{candidate.inferenceOps} / {candidate.trainingOps} / {candidate.validationEvals}</td>
                      <td className="p-2">{candidate.evaluationUnits}</td>
                      <td className="p-2">{candidate.storageBytes}</td>
                      <td className="p-2">{runs.stage07.nondominatedFeasibleIds.includes(candidate.id) ? "nondominated" : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-sm">Pareto-feasible set for these exact limits: {runs.stage07.nondominatedFeasibleIds.join(", ") || "none"}.</p>
            <p className="mt-1 text-xs leading-5 text-morgan-muted">{runs.stage07.note} Peak memory, measured heat energy, and temperature change are also unknown.</p>
          </section>
        </div>
      )}
    </section>
  );
}
