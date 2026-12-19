const emphasisRows = [
  ["Parameter count", "Increase model size", "Study the minimum practical parameter budget"],
  ["Capability", "Broad knowledge", "Defined task competence and honest abstention"],
  ["Execution", "Cloud-first access", "Local-first consumer-device research"],
  ["Compute", "More computation", "Correct answers per measured resource"],
  ["Validation", "Probabilistic answers alone", "Independent deterministic checks within a specified scope"],
  ["Resources", "Secondary constraint", "Battery, memory, and thermal limits as design constraints"],
];

const measurementRows = [
  ["Raw exact accuracy", "Exact unassisted completions / eligible prompts; show count and denominator"],
  ["Accuracy per million parameters", "Raw accuracy in percentage points / measured parameter count in millions"],
  ["Accuracy per MB", "Raw accuracy in percentage points / actual model-file MB; report runtime memory separately"],
  ["Correct answers per joule", "Exact raw correct answers / directly measured workload joules"],
  ["Time per correct answer", "Total workload seconds / raw correct answers; also report the latency distribution"],
  ["Memory and thermal", "Observed peak bytes and method; physical temperature only when actually measured"],
];

export function QuantumNeedleCheckpoint() {
  return (
    <section
      id="december-19-research-and-testing"
      lang="en"
      className="mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-6 md:px-12"
      aria-labelledby="quantum-needle-title"
      data-testid="quantum-needle-checkpoint"
    >
      <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          19 December 2026 · active research and testing checkpoint
        </p>
        <h2 id="quantum-needle-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          Quantum Needle of Edge AI
        </h2>
        <p className="mt-3 max-w-3xl text-lg font-semibold leading-7 text-morgan-cyan">
          “How much verified intelligence can fit in a tiny edge model?”
        </p>
        <p className="mt-2 max-w-3xl leading-7 text-morgan-muted">
          “Quantum Needle” is a research metaphor for precision and useful capability
          within tight resource limits. It does not refer to quantum hardware,
          quantum algorithms, or quantum advantage. The aim is narrow, dependable
          competence on ordinary consumer hardware—not general-purpose scale.
        </p>

        <figure className="mt-5">
          <a
            className="block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-morgan-yellow"
            href={`${import.meta.env.BASE_URL}assets/archon-quantum-needle-dec19.webp`}
          >
            <img
              className="h-auto w-full rounded-sm border border-morgan-line"
              src={`${import.meta.env.BASE_URL}assets/archon-quantum-needle-dec19.webp`}
              width="2560"
              height="1712"
              alt="Archon’s December 19 Quantum Needle research infographic. It summarizes the historical 94,528-parameter model’s 0 of 100 exact answers and 77 of 100 matching outputs, proposed full-loss and answer-only comparisons, direct UTF-8 and BLT-inspired patch research, six proposed Micro seeds, 63 focused mechanics checks, and unrun correctness milestones."
              loading="lazy"
              decoding="async"
            />
          </a>
          <figcaption className="mt-2 text-sm leading-6 text-morgan-muted">
            Owner-selected December 19 research infographic. The original image is
            linked above; the tables and text below provide a text equivalent.
            Image SHA-256: <code>a6d29db71693cc7ae2dc905ab6e3d16ea31914d23218554e908352903c8cc6e1</code>.
          </figcaption>
        </figure>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <article className="border border-morgan-line p-4">
            <h3 className="font-semibold">Why correctness comes first</h3>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              The historical Seed 7331 BPE pilot has 94,528 parameters, 2 layers,
              width 64, 4 heads, vocabulary 320, and 80 prose next-token steps. It
              was not instruction-tuned. The December 16 diagnostic measured
              0/100 exact numeric answers for both F32 and INT8-stored weights;
              77/100 raw completions agreed. Agreement is not accuracy.
            </p>
          </article>
          <article className="border border-morgan-line p-4">
            <h3 className="font-semibold">How the tiny-model study is staged</h3>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              The frozen synthetic set contains 16 overfit examples, 85 training
              examples, and three development splits for unseen operand pairs,
              templates, and operand lengths. Full next-token loss and answer-only
              loss use identical input tokens; the answer-only labels include EOS.
              The AMC-001 candidate was not trained or evaluated. Required root
              regression tests ran 14 existing optimizer steps in temporary pilot
              fixtures, and the browser suite exercised existing smoke-test
              inference; neither touched AMC-001 or changed public weights.
            </p>
          </article>
        </div>
        <p className="mt-4 border-l-2 border-morgan-yellow bg-morgan-page p-3 text-sm leading-6 text-morgan-muted">
          Proposed work only: no AMC-001 optimizer steps or inference ran. The
          root regression suite used 14 optimizer steps in temporary pilot
          fixtures and the browser suite exercised smoke-test inference; neither
          used the AMC candidate or changed public weights. Battery, energy,
          thermal behavior, and physical iPhone readings remain unknown. Elapsed
          time, file size, and battery percentage are not joules.
        </p>

        <details className="mt-5 border-y border-morgan-line py-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Open the research tables, controls, and status
          </summary>
          <div className="grid gap-5 py-4">
            <div className="overflow-x-auto rounded-sm border border-morgan-line" role="region" tabIndex={0} aria-label="Quantum Needle research emphasis comparison">
              <table className="w-full border-collapse text-left text-sm leading-6">
                <caption className="px-3 py-2 text-left font-semibold text-morgan-muted">Research emphasis · hypotheses, not comparative findings</caption>
                <thead><tr className="bg-morgan-page"><th scope="col" className="border border-morgan-line p-3 text-morgan-cyan">Conventional emphasis</th><th scope="col" className="border border-morgan-line p-3 text-morgan-cyan">Quantum Needle research question</th></tr></thead>
                <tbody>{emphasisRows.map(([conventional, research]) => <tr key={conventional}><th scope="row" className="border border-morgan-line p-3 align-top">{conventional}</th><td className="border border-morgan-line p-3 align-top text-morgan-muted">{research}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-sm border border-morgan-line" role="region" tabIndex={0} aria-label="Research metrics and units">
              <table className="w-full border-collapse text-left text-sm leading-6">
                <caption className="px-3 py-2 text-left font-semibold text-morgan-muted">Measurement contract · required denominators and units</caption>
                <thead><tr className="bg-morgan-page"><th scope="col" className="border border-morgan-line p-3 text-morgan-cyan">Measure</th><th scope="col" className="border border-morgan-line p-3 text-morgan-cyan">Definition and reporting rule</th></tr></thead>
                <tbody>{measurementRows.map(([name, definition]) => <tr key={name}><th scope="row" className="border border-morgan-line p-3 align-top">{name}</th><td className="border border-morgan-line p-3 align-top text-morgan-muted">{definition}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="border border-morgan-line p-4 text-sm leading-6 text-morgan-muted">
              <h3 className="font-semibold text-morgan-ink">December 19 scope and controls</h3>
              <ul className="mt-2 list-disc space-y-2 pl-5">
                <li>AMC-001 proposes two codecs × two loss objectives × six seeds: 24 candidate runs, each capped at 500 proposed optimizer steps. Development seeds are 44, 55, 66; replication seeds are 77, 88, 99. Replication needs separate human review.</li>
                <li>The hybrid study proposes five seed pairs: 77, 88, 99, 101, 111. Its 20 conditions are 10 model candidates and 10 review-only conditions—not 20 separately trained models. The entropy patch boundary is a causal reference, not a trained BLT result.</li>
                <li>Direct UTF-8 and BLT-inspired patches are research alternatives. The diagram linking a learned proposal to G4LO MathCore, ProofGate, Ledger, and human authority is conceptual; it does not claim a connected hybrid, redefine Anchor mathematics, or alter the separate G4LO product.</li>
                <li>Keep the public 100-prompt diagnostic and final holdout out of training and tuning. Raw exact answers, JSON syntax validity, arithmetic accuracy, abstention, and any assisted disposition remain separate metrics.</li>
                <li>The historical 395/528 direct UTF-8 validation score is a different task and split. It is not a hybrid result or a Micro score.</li>
                <li>Correctness comes first, parameter scaling second, and quantization/device measurements later. Battery, energy, thermal behavior, and physical iPhone D001 readings remain unknown. Time, file size, and battery percentage are not joules.</li>
              </ul>
            </div>
            <p className="text-sm leading-6 text-morgan-muted">
              These are proposals and mechanics checks, not model outcomes. No
              AMC-001 optimizer steps or inference, queue unlock, final-holdout
              access, weight changes, or deployment occurred. Existing regression
              fixtures and browser smoke tests are not candidate results. Read the{" "}
              <a className="text-morgan-cyan underline underline-offset-4" href="#december-16-correctness-audit">December 16 correctness checkpoint</a>,{" "}
              <a className="text-morgan-cyan underline underline-offset-4" href="https://github.com/brogrizzly/archon-llm/pull/8" target="_blank" rel="noreferrer">review PR #8</a>, and{" "}
              <a className="text-morgan-cyan underline underline-offset-4" href="https://github.com/brogrizzly/archon-llm/blob/research/dec-19-research-and-testing/docs/engineering/2026-12-19-research-and-testing-implementation.md" target="_blank" rel="noreferrer">show-your-work implementation record</a> with its{" "}
              <a className="text-morgan-cyan underline underline-offset-4" href="https://github.com/brogrizzly/archon-llm/blob/research/dec-19-research-and-testing/docs/research/artifacts/2026-12-19-research-and-testing/replit-validation.json" target="_blank" rel="noreferrer">validation record</a> and{" "}
              <a className="text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}legal/`}>research, privacy, and license disclosure</a>.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
