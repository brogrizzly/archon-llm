import { createElement } from "react";

const governanceContent = String.raw`
<p class="new-years-validation-kicker">January 1, 2027 · Boundaries &amp; Governance checkpoint</p>
<h2 id="january-01-governance-title">Boundaries &amp; Governance</h2>
<p class="new-years-validation-summary"><strong>The January 1 research work strengthened the mathematical, computational and governance boundaries required for trustworthy model experimentation.</strong></p>
<p class="new-years-validation-language-note">This dated research record is in English. The interactive page translates navigation and accessibility labels; the static fallback stays in English.</p>
<figure class="new-years-validation-figure">
  <a class="new-years-validation-image-link" href="/images/archon-2027-01-01-boundaries-governance.png" aria-label="Open the full-size January 1, 2027 Boundaries and Governance infographic" data-testid="link-january-01-open-image">
    <img
      src="/images/archon-2027-01-01-boundaries-governance.png"
      width="1536"
      height="1024"
      loading="lazy"
      decoding="async"
      alt="C64 pixel-art infographic recording January 1 governance and containment checks, with the execution gate closed."
      data-testid="img-january-01-governance"
    >
  </a>
  <figcaption>The approved January 1, 2027 C64 research artifact. Open or download the exact full-size PNG.</figcaption>
</figure>
<nav class="new-years-validation-links" aria-label="January 1 governance artifact links">
  <a href="/images/archon-2027-01-01-boundaries-governance.png" data-testid="link-january-01-full-size">Open full-size infographic (PNG)</a>
  <a href="/images/archon-2027-01-01-boundaries-governance.png" download="archon-2027-01-01-boundaries-governance.png" data-testid="link-january-01-download">Download infographic</a>
  <a href="/research/#january-01-governance-record" data-testid="link-january-01-research">Research summary</a>
  <a href="/evidence/#january-01-governance-record" data-testid="link-january-01-evidence">Evidence record</a>
  <a href="/research/#amu-001-euclidean-unlearning" data-testid="link-amu-001-research">AMU-001 proposal</a>
</nav>
<details class="new-years-validation-details">
  <summary data-testid="summary-january-01-transcript">Read the full text equivalent and research limits</summary>
  <div class="new-years-validation-copy">
    <h3>Checkpoint record · English</h3>
    <p><strong>Artifacts:</strong> 24/24 pinned artifacts verified.</p>
    <p><strong>Model-free checks:</strong> AMCA 29/29; governance 30/30; R4 governance/containment 26/26; adapter controls 10/10. Together these suites total 95/95. The separate transport reference is 18/18 and is not part of 95/95.</p>
    <p><strong>Fresh Replit reproduction:</strong> Run <code>20270101T185039Z-3711</code> passed all 95/95 model-free checks and the separate transport reference 18/18. The latter is not included in 95/95. No model was imported and actual R4 model calls remained 0/32.</p>
    <p><strong>Synthetic containment canary:</strong> 2 GiB limit configuration verified; 64 MiB synthetic kernel cap enforced; zero swap; worker-tree accounting and wait4 observed; disposable cgroup cleaned up. This synthetic canary is not production readiness.</p>
    <p><strong>Execution gate:</strong> Stays closed pending owner approval, independent replay-resistant accounting and exact registration, and supervisor-controlled worker isolation.</p>
    <p><strong>R4 and frozen record:</strong> The R4 adapter was implemented and model-free tested. Frozen R3 checkpoint integrity was verified. There were 0/32 actual model calls.</p>
    <p><strong>Historical R3:</strong> 0/16 strict; 16/16 on the separator-inclusive diagnostic only. No accuracy improvement is claimed.</p>
    <p><strong>Masked supervision:</strong> R3 already used <code>ignore_index=-100</code> with 48 labels per batch, including separator, answer and EOS. The proposed boundary-aligned answer-plus-EOS objective predicts 32 labels under direct UTF-8; it is not measured and no training is authorized.</p>
    <h3>Interpretation and limits</h3>
    <p>Software verification is not model accuracy. No model loading, training, held-out access, or inference occurred in this research activity. It did not initiate a site publication; the existing public portal build is tracked separately.</p>
    <p><strong>Battery is truth.</strong> No physical-phone, battery, energy, or thermal result is claimed.</p>
    <p>Assimilate before you accumulate.</p>
  </div>
</details>
<nav class="new-years-validation-links" aria-label="January 1 research sources">
  <a href="https://github.com/brogrizzly/archon-llm/blob/ef986ba93cf7e97b4e79ec3c160eca4613b414e6/docs/research/2027-01-01-boundaries-and-governance-index.md" data-testid="link-jan01-github-checkpoint">Pinned GitHub research index</a>
  <a href="/research/#january-01-masked-supervision" data-testid="link-january-01-masked-supervision">Masked-supervision research</a>
</nav>
`;

export function January01Governance() {
  return createElement("section", {
    id: "january-01-governance",
    className: "portal-home-status new-years-validation",
    lang: "en",
    "aria-labelledby": "january-01-governance-title",
    "data-testid": "january-01-governance",
    dangerouslySetInnerHTML: { __html: governanceContent },
  });
}
