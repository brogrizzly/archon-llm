import { createElement } from "react";

const validationContent = String.raw`
<p class="new-years-validation-kicker">December 31, 2026 · New Year’s checkpoint window through January 1, 2027</p>
<h2 id="new-years-validation-title">New Year’s Testing &amp; Validation</h2>
<p class="new-years-validation-summary"><strong>Clean checkpoint reproduced; software acceptance passed, research limitations remain.</strong></p>
<p class="new-years-validation-language-note">This dated evidence summary is in English. The interactive page translates navigation and accessibility labels; the static fallback stays in English.</p>
<figure class="new-years-validation-figure">
  <a class="new-years-validation-image-link" href="/images/archon-new-years-validation-2026.webp" aria-label="Open the full-size New Year’s validation infographic">
    <img
      src="/images/archon-new-years-validation-2026.webp"
      width="1536"
      height="1024"
      loading="lazy"
      decoding="async"
      alt="C64 pixel-art New Year’s validation infographic showing Bigfoot and Archon’s software checkpoint results."
      data-testid="img-new-years-validation"
    >
  </a>
  <figcaption>The approved C64 edition. Open or download the exact full-size WebP.</figcaption>
</figure>
<nav class="new-years-validation-links" aria-label="New Year’s validation links">
  <a href="/images/archon-new-years-validation-2026.webp">Open full-size infographic (WebP)</a>
  <a href="/images/archon-new-years-validation-2026.webp" download="archon-new-years-validation-2026.webp">Download infographic</a>
  <a href="/evidence/#research-testing">Research &amp; testing</a>
  <a href="/evidence/#research-questions">Open the research questions</a>
  <a href="/evidence/#december-30-evidence">December 30 R3 evidence</a>
</nav>
<details class="new-years-validation-details">
  <summary>Read the test results, text equivalent, and remaining limits</summary>
  <div class="new-years-validation-copy">
    <h3>Software acceptance is not model accuracy</h3>
    <p>The tested source was checkpoint <a href="https://github.com/brogrizzly/archon-llm/tree/730f1381e194be7a1f6a5df79e327a80e5d055ee"><code>730f1381e194be7a1f6a5df79e327a80e5d055ee</code></a>, reproduced in a clean, stable tree. Its 35 unique website test scripts all passed, and all 10 release gates passed. The release-gate count includes the website acceptance run; these are not 45 independent suites.</p>
    <p>Mutation testing detected 361 of 432 changes (83.6%); 71 survived. A survivor is not evidence of equivalence. Results were unchanged between the initial checkpoint run and the corrected isolated retry.</p>
    <ul>
      <li>Micro correctness: 90/119 detected; 29 survived.</li>
      <li>Tokenizer: 119/144 detected; 25 survived.</li>
      <li>Hybrid patching: 56/65 detected; 9 survived.</li>
      <li>Dynamic patching: 54/60 detected; 6 survived.</li>
      <li>Resource gate: 42/44 detected; 2 survived.</li>
    </ul>
    <p>The first isolated attempt had a setup failure: 8/10 gates passed, 23/35 scripts passed, and 12 were blocked. The retry fixed generated API-client declarations, reused the existing Python runtime, and moved the build lock outside the worktree; it made no tracked-source edits.</p>
    <h3>Browser and offline checks</h3>
    <ul>
      <li>Eight offline routes rendered after relaunch; 24 shell assets were checked. No weights were automatically requested or cached, and the offline run had zero network failures.</li>
      <li>Link checks covered nine pages, 586 internal links, and 307 fragments. The public-demo browser check made zero off-origin requests.</li>
      <li>PWA checks covered cancellation, rollback, corrupt saved-model rejection and recovery. Static no-JavaScript localization covered 20 route/viewport states; Research covered six deep links.</li>
      <li>Public F32 and INT8-stored bundle hashes matched their manifest; this verifies file identity, not model quality.</li>
    </ul>
    <h3>Model results are separate</h3>
    <p>In the earlier PWA comparison, F32 and INT8-stored each produced 0/15 exact complete answers. They agreed on raw text in 15/15 pairs; agreement is not correctness.</p>
    <p>The December 30 Micro R3 run scored 16/16 only on the separator-plus-EOS training-format diagnostic and 0/16 on the strict gate. That strict gate failed. R4 remains proposed and was not run; see the linked December 30 Evidence record.</p>
    <h3>Still pending</h3>
    <ul>
      <li>Independently enforced 2 GiB aggregate worker-tree memory limit.</li>
      <li>Physical iPhone, Safari, VoiceOver, battery, energy, and thermal validation.</li>
      <li>Actual WebGPU dispatch; headless Chromium had no adapter.</li>
      <li>PyTorch-dependent R2 readiness and the separate AMCA harness.</li>
      <li>Model generalization and abstention.</li>
    </ul>
    <p>No new training or held-out evaluation occurred. The checkpoint was not deployed. This dated validation does not guarantee future behavior.</p>
    <p>Infographic source commit: <a href="https://github.com/brogrizzly/archon-llm/commit/7abefe270da32cadf551f5bb01c0958436d92338"><code>7abefe270da32cadf551f5bb01c0958436d92338</code></a>. Asset SHA-256: <code>56a4ee305ebc3fc49433df787d52015c3a6f170816dde1b57e239310720e3c19</code>.</p>
  </div>
</details>
`;

export function NewYearsValidation() {
  return createElement("section", {
    id: "december-31-portal-validation",
    className: "portal-home-status new-years-validation",
    lang: "en",
    "aria-labelledby": "new-years-validation-title",
    "data-testid": "new-years-validation",
    dangerouslySetInnerHTML: { __html: validationContent },
  });
}
