import { createElement } from "react";
import registration from "../content/amu-001-registration.json" with { type: "json" };

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const registrationJson = escapeHtml(JSON.stringify(registration, null, 2));
const researchCheckpointCommit = "ef986ba93cf7e97b4e79ec3c160eca4613b414e6";
const researchSourceUrl = (path: string) =>
  `https://github.com/brogrizzly/archon-llm/blob/${researchCheckpointCommit}/${path}`;

const governanceRecord = String.raw`
<section id="january-01-governance-record" class="mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-5 md:px-12" lang="en" aria-labelledby="january-01-governance-record-title" data-testid="january-01-governance-record">
  <div class="border border-morgan-line bg-morgan-panel p-4 text-morgan-ink sm:p-6">
    <p class="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">January 1, 2027 · Boundaries &amp; Governance</p>
    <h2 id="january-01-governance-record-title" class="mt-2 text-xl font-bold sm:text-2xl">Today we strengthened the mathematical, computational and governance boundaries required for trustworthy model experimentation.</h2>
    <p class="mt-2 max-w-3xl leading-7 text-morgan-muted">The model-free checks passed. The execution gate remains closed until trusted owner approval, independent replay-resistant accounting with exact registration, and supervisor-controlled worker isolation are available.</p>
    <p class="mt-2 max-w-3xl leading-7 text-morgan-muted"><strong>Software verification is not model accuracy.</strong> This is an engineering and governance checkpoint, not evidence of improved model answers.</p>
    <details class="mt-3 border-t border-morgan-line pt-3">
      <summary class="min-h-11 cursor-pointer font-semibold text-morgan-cyan" data-testid="summary-january-01-evidence">Read the counts, containment evidence, and research status</summary>
      <div class="mt-2 grid gap-3 text-sm leading-6 text-morgan-muted">
        <p><strong>Pinned artifact integrity:</strong> 24/24 verified in the January 1 checkpoint.</p>
        <p><strong>Model-free suites:</strong> AMCA 29/29; governance reference 30/30; R4 governance and containment 26/26; adapter controls 10/10. These four suites total 95/95. The separate transport reference is 18/18 and is not included in 95/95.</p>
         <p><strong>Fresh Replit reproduction:</strong> Run <code>20270101T185039Z-3711</code> passed all 95/95 checks and the separate transport reference 18/18. The R4 canary assertions passed at the 64 MiB synthetic limit; the fresh test log does not serialize its exact observed memory peak. No model was imported and actual R4 model calls remained 0/32.</p>
        <p><strong>Synthetic containment:</strong> 2 GiB memory-limit configuration verified; a disposable 64 MiB synthetic worker-tree cap was enforced by the kernel; zero swap; worker-tree accounting and wait4 exit observation; the disposable cgroup was removed. This proves the canary only, not an escape-resistant production boundary or R4 readiness.</p>
        <p><strong>AMC-001 R4:</strong> the prompt-only adapter was implemented and model-free tested; frozen R3 checkpoint integrity was verified. The registered 32-call schedule has 0/32 actual model calls.</p>
        <p><strong>Historical AMC-001 R3:</strong> 0/16 strict exact answers; 16/16 only on the separator-inclusive training-format diagnostic. This is not a model-accuracy improvement.</p>
         <p><strong>R3 supervision, source-verified:</strong> R3 already used masked next-token loss with <code>ignore_index=-100</code>. Its 48 supervised labels per batch included the separator, answer, and EOS; masked loss itself is not new.</p>
         <p><strong>Proposed boundary-aligned supervision:</strong> include the separator in the inference prefix and supervise answer plus EOS only. Direct UTF-8 predicts 32 labels for the frozen 16-row batch; this is derived, not measured, and no training is authorized.</p>
        <p><strong>Stage 05:</strong> AMU-001 proposes Euclidean selective unlearning. It is a mathematical proposal, not demonstrated machine unlearning, and is separate from deterministic snapshot rollback.</p>
         <p><strong>Independent reproduction:</strong> a separate environment reported 59/59 model-free checks (the 29-test AMCA and 30-test governance suites). These overlap with the 95/95 checkpoint total and are not additive.</p>
        <p><strong>Battery is truth:</strong> physical iPhone, battery, energy, and thermal measurements remain unreported. Assimilate before you accumulate.</p>
         <p>No model load, training, inference, or held-out access occurred in this January 1 research activity. The activity did not initiate a site publication; the existing public portal build is tracked separately. The full R4 gate remains closed by design.</p>
         <h3 class="mt-2 font-semibold text-morgan-ink">Research order</h3>
         <ol class="list-decimal space-y-1 pl-5">
           <li>Run AMC-001 R4 paired inference only after every gate clears and exact-scope authorization is verified.</li>
           <li>Review the actual R4 outcomes before choosing a next experiment.</li>
           <li>Verify AMCA V1–V6 separately.</li>
           <li>Consider masked-supervision experiments only with separate authorization.</li>
           <li>Continue AMU-001 selective-unlearning research as a separate proposal.</li>
           <li>Continue Stage 05 deterministic-rollback research.</li>
         </ol>
      </div>
    </details>
    <nav class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="January 1 research record links">
      <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="/evidence/data/2027-01-01-amca-r4-verification.json" data-testid="link-january-01-evidence-json">Open the dated evidence record</a>
      <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="/research/#amu-001-euclidean-unlearning" data-testid="link-amu-001-research">Read AMU-001 Research</a>
      <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="/math/#amu-001-euclidean-unlearning" data-testid="link-amu-001-math">Read AMU-001 Math</a>
      <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-boundaries-and-governance-index.md")}" data-testid="link-jan01-github-index">Open the pinned GitHub research index</a>
    </nav>
    <details class="mt-3 border-t border-morgan-line pt-3">
      <summary class="min-h-11 cursor-pointer font-semibold text-morgan-cyan" data-testid="summary-january-01-source-records">Open the January 1 source records</summary>
      <ul class="grid list-disc gap-2 pl-5 text-sm leading-6 text-morgan-muted">
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-r4-execution-readiness.md")}">R4 execution-readiness record</a></li>
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-replit-infrastructure-probe.md")}">Historical infrastructure probe</a></li>
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-amca-independent-reproduction.md")}">Independent AMCA reproduction report</a></li>
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-amc-001-r3-supervision-verified-addendum.md")}">R3 supervision verification</a></li>
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-amc-001-post-r4-masked-supervision-v0.1.md")}">Post-R4 masked-supervision proposal</a></li>
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/artifacts/2027-01-01-amca-r4/reference-transport-v1/README.md")}">Synthetic transport reference and test scope</a></li>
        <li><a class="text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/artifacts/2027-01-01-research-assimilation/sha256-manifest.json")}">January 1 source hash manifest</a></li>
      </ul>
       <p class="mt-2 text-sm text-morgan-muted">These records are pinned to GitHub commit <code style="overflow-wrap:anywhere;word-break:break-word">${researchCheckpointCommit}</code>. The transport reference is synthetic and its 18 tests are separate from the 95/95 total.</p>
    </details>
  </div>
</section>
`;

const amuProposal = String.raw`
<section id="amu-001-euclidean-unlearning" class="math-card mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-5 md:px-12" lang="en" aria-labelledby="amu-001-title" data-testid="amu-001-proposal">
  <p class="eyebrow">January 1, 2027 · Stage 05 · AMU-001 · Proposed</p>
  <h2 id="amu-001-title">Euclidean selective unlearning</h2>
  <p>Research question: how little computational work can remove an unwanted learned behavior while preserving useful capabilities? A corrected response or abstention does not prove that the unwanted information’s influence was removed.</p>
  <p><strong>Euclidean distance:</strong> <code>d(theta,theta') = ||delta||_2 = sqrt(sum_i delta_i^2)</code>, where <code>theta' = theta + delta</code>.</p>
  <p><strong>Proposed constrained objective:</strong> minimize <code>||delta||_2^2</code> subject to <code>L_F(theta+delta) &lt;= eta</code>, <code>L_R(theta+delta)-L_R(theta) &lt;= epsilon</code>, and <code>||delta||_2 &lt;= tau</code>. Register the failure-to-correct loss, per-capability retention checks, thresholds, and allowed data scope before any separately authorized experiment. Infeasible constraints deny activation.</p>
  <p><strong>Retention projection:</strong> <code>P_R = I - J_R^dagger J_R</code> and <code>delta = P_R delta_0</code>. With an exact pseudoinverse, <code>J_R P_R = 0</code> and therefore <code>J_R delta = 0</code>, a local first-order condition only; it does not guarantee nonlinear or global retention. Solve the correction within the retained subspace rather than assuming that projecting an unconstrained correction completes it.</p>
  <p><strong>Optional weighted preservation:</strong> <code>L = L_correct + lambda L_retain + mu L_preserve</code>, with <code>L_preserve = 1/2 sum_i F_i (theta_i' - theta_ref,i)^2</code> when an estimated nonnegative importance <code>F_i</code> is registered and measured. This does not guarantee erasure or retention.</p>
  <p><strong>Local approximation:</strong> for a smooth retained output, <code>f_R(theta+delta) = f_R(theta)+J_R delta+O(||delta||_2^2)</code> under local second-order regularity. The Jacobian condition is not a nonlinear or global retention guarantee; verify retention after any separately authorized correction.</p>
  <p><strong>Cumulative displacement and uncertainty:</strong> <code>theta_K=theta_0+sum_{k=1}^K delta_k</code> and <code>||theta_K-theta_0||_2 &lt;= sum_{k=1}^K ||delta_k||_2</code>. Keep the separate uncertainty recurrence <code>U_k &lt;= L_k U_{k-1}+u_k</code> with justified amplification and compatible units; displacement does not replace uncertainty.</p>
  <p><strong>Efficiency accounting:</strong> <code>E_U = C_verified/J</code> is defined only when <code>J</code> is positive and actually measured. Missing joules or incomplete results remain null. Battery is truth: battery percentage is not joules.</p>
  <details>
    <summary data-testid="summary-amu-001-registration">Open the illustrative registration JSON and worked example</summary>
    <p>The JSON below is the exact committed proposal schema. All unmeasured thresholds and results remain null; execution is unauthorized and blocked pending research.</p>
    <pre style="max-width:100%;overflow-x:auto;white-space:pre-wrap;overflow-wrap:anywhere"><code>${registrationJson}</code></pre>
    <p>Illustrative linear toy only: with <code>r(theta)=theta_1</code>, <code>f(theta)=theta_1+theta_2</code>, and <code>theta=(2,3)</code>, correcting <code>f=5</code> to <code>f*=2</code> by the minimum-norm unconstrained step changes the retained value from 2 to 0.5. Preserving <code>r=2</code> instead requires <code>delta=(0,-3)</code>, giving <code>theta'=(2,0)</code>, <code>f'=2</code>, <code>r'=2</code> and displacement 3. Projecting the unconstrained step alone does not fully correct <code>f</code>. This example is not model evidence.</p>
  </details>
  <p><strong>Separate operation:</strong> Stage 05 deterministic rollback restores a verified snapshot or replays a recorded causal branch. It is not selective unlearning and does not prove that a datum’s influence was removed.</p>
  <p><strong>Status:</strong> PROPOSED / NOT EXECUTED / NO AUTHORIZATION. No implementation, model activity, privacy-erasure result, or mathematical novelty claim is asserted.</p>
  <nav class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="AMU-001 source links">
    <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="/evidence/data/2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md" data-testid="link-amu-001-source">Open the exact proposal document</a>
    <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="/evidence/#january-01-governance-record" data-testid="link-january-01-evidence-from-amu">Return to January 1 Evidence</a>
  </nav>
</section>
`;

export function January01GovernanceRecord() {
  return createElement("div", {
    dangerouslySetInnerHTML: { __html: governanceRecord },
  });
}

export function January01AmuProposal() {
  return createElement("div", {
    dangerouslySetInnerHTML: { __html: amuProposal },
  });
}

const maskedSupervision = String.raw`
<section id="january-01-masked-supervision" class="math-card mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-5 md:px-12" lang="en" aria-labelledby="january-01-masked-supervision-title" data-testid="january-01-masked-supervision">
  <p class="eyebrow">January 1, 2027 · AMC-001 post-R4 · Proposed</p>
  <h2 id="january-01-masked-supervision-title">Masked supervision and boundary alignment</h2>
  <p><strong>Verified correction:</strong> R3 already used masked next-token supervision with <code>ignore_index=-100</code>. Its suffix included separator, answer, and EOS: 48 supervised labels per 16-row batch. The proposal changes the target boundary; it does not introduce masked loss.</p>
  <p><strong>Causal alignment:</strong> for sequence <code style="overflow-wrap:anywhere">s=[BOS,prompt,separator,answer,EOS,PAD…]</code>, use input <code>x_i=s_i</code> and next-token target <code>y_i=s_(i+1)</code>. Define <code>m_i∈{0,1}</code> and masked target <code>y'_i=y_i</code> when <code>m_i=1</code>, otherwise <code>-100</code>.</p>
  <p><strong>Masked cross-entropy:</strong> <code>L(theta) = -Σ_i m_i log p_theta(y_i | x_≤i) / Σ_i m_i</code>. Reject an empty supervised set. Ignore right-padding targets in both full and masked objectives; loss masking is not attention masking.</p>
  <p><strong>Boundary distinction:</strong> the R3 prompt omitted the separator while training supervised separator + answer + EOS. The proposed answer-only boundary places the separator in the inference prefix and supervises answer + EOS, ignoring prompt and separator targets. Do not normalize generated whitespace or change the strict scorer.</p>
  <p><strong>Expected label count:</strong> under direct UTF-8, masking the one separator target on each of 16 rows predicts <code>48 - 16 = 32</code> answer-plus-EOS labels. This is a derived prediction, not a measured batch or model result.</p>
  <p><strong>Research plan:</strong> after R4 review and separate authorization, compare the registered full-sequence and aligned masked objectives within each pinned codec, with identical within-codec inputs, matched initializations, explicit denominators, padding checks, and fixed budgets. Replication and held-out splits remain closed until separately approved.</p>
  <p><strong>Scope:</strong> proposed only; no new training, model load, inference, or held-out access. R4 remains 0/32 actual model calls until its independent gates and exact authorization pass.</p>
  <nav class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Masked-supervision source links">
    <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-amc-001-post-r4-masked-supervision-v0.1.md")}" data-testid="link-masked-supervision-source">Open the exact masked-supervision proposal</a>
    <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-amc-001-r3-supervision-verified-addendum.md")}" data-testid="link-r3-supervision-addendum">Open the R3 supervision addendum</a>
    <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="${researchSourceUrl("docs/research/2027-01-01-boundaries-and-governance-index.md")}" data-testid="link-jan01-github-index">Open the pinned GitHub research index</a>
    <a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="/math/#efficiency-standard" data-testid="link-masked-efficiency-standard">Review the measured-energy standard</a>
  </nav>
</section>
`;

export function January01MaskedSupervision() {
  return createElement("div", {
    dangerouslySetInnerHTML: { __html: maskedSupervision },
  });
}
