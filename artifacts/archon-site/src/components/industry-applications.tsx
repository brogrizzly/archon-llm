const applications = [
  {
    title: "AI coprocessor for local routine tasks",
    detail: "Test whether a small local model can handle selected, bounded requests without calling a larger model for every step.",
  },
  {
    title: "Independent verification",
    detail: "Explore deterministic checks for structured outputs and mathematical claims; a check does not establish general truth.",
  },
  {
    title: "Edge computing",
    detail: "Measure processing near a sensor or data source against its timing, memory, energy, and reliability limits.",
  },
  {
    title: "Private local assistants",
    detail: "Investigate tasks that can run on an installed device, and measure data flows instead of assuming local means private.",
  },
  {
    title: "Agent supervision",
    detail: "Study permissions, bounded work, interruption, and human approval before consequential actions.",
  },
  {
    title: "Robotics language interpretation",
    detail: "Test bounded language proposals alongside separate deterministic controllers, never as a replacement for real-time control.",
  },
  {
    title: "Safety research",
    detail: "Measure responses to false premises, missing information, uncertainty, and unsupported claims.",
  },
  {
    title: "Education",
    detail: "Teach the difference between a model proposal, a deterministic calculation, evidence, and a human decision.",
  },
  {
    title: "Distributed AI networks",
    detail: "Explore local peers and optional cloud models with explicit provenance, resource limits, and trust boundaries.",
  },
  {
    title: "Game intelligence",
    detail: "Study bounded, inspectable game-character or strategy behavior; no game agent is currently available.",
  },
] as const;

const possibleMeasures = [
  {
    label: "Operating cost",
    detail: "Cost per successful task, including device, energy, hosting, and model serving.",
  },
  {
    label: "Latency",
    detail: "Time to a usable result, under a named workload with p50 and p95 results.",
  },
  {
    label: "Privacy",
    detail: "Prompt/context bytes sent off-device, recipients, and retention.",
  },
  {
    label: "Auditability",
    detail: "Share of proposals with inspectable model, check, evidence, and authorization records.",
  },
  {
    label: "Interoperability",
    detail: "Pass rate for documented schemas and checks across models and providers.",
  },
  {
    label: "Offline resilience",
    detail: "Task completion and error rates when connectivity is unavailable.",
  },
] as const;

const productConcepts = [
  {
    title: "Archon LLM",
    detail: "An experimental language and reasoning engine; BPE, BLT, direct bytes, and hybrids remain research choices.",
  },
  {
    title: "Anchor",
    detail: "A deterministic validation and constraint layer that could work with Archon or other models; broad integration is unproven.",
  },
  {
    title: "Archon Research Lab",
    detail: "A possible space for benchmarking, education, and inspection; current experiments are prototypes, not a finished product.",
  },
] as const;

const resourceBudgetGuideHref = `${import.meta.env.BASE_URL}math/#resource-budget`;
const g4loExerciseHref = `${import.meta.env.BASE_URL}#g4lo-math`;
const g4loTrustHref =
  "https://github.com/brogrizzly/archon-llm/blob/main/docs/g4lo-trust-boundary.md";
const morganResearchHref =
  "https://github.com/brogrizzly/archon-llm/blob/main/docs/archon-industry-applications-2026-12-06.md#morgan-and-g4lo-future-demonstrations";

export function IndustryApplications() {
  return (
    <section
      id="industry-applications"
      lang="en"
      className="scroll-mt-8 border-y border-morgan-line bg-morgan-panel"
      aria-labelledby="industry-applications-title"
      data-testid="industry-applications"
      tabIndex={-1}
    >
      <div className="mx-auto max-w-[1440px] px-5 py-12 md:px-12 md:py-16 lg:px-[7.4%]">
        <div className="grid gap-6 md:grid-cols-[0.8fr_1.2fr] md:gap-10">
          <div>
            <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-cyan">
              Research strategy · 6 December 2026
            </p>
            <h2
              id="industry-applications-title"
              className="mt-3 text-3xl font-bold leading-tight tracking-tight text-morgan-ink sm:text-4xl"
            >
              Industry applications to test
            </h2>
          </div>
          <div className="max-w-3xl text-base leading-7 text-morgan-muted">
            <p>
              Archon may complement large cloud models rather than compete with
              them. The open question is which work belongs on a constrained
              device, which benefits from the cloud, and how each result is
              checked and governed.
            </p>
            <p className="mt-3 text-morgan-ink">
              “The goal isn’t to make money though, the goal is to do something
              cool.” This is curiosity-driven open-source research, not a
              commercial venture. We prioritize original mathematics,
              experimentation, learning, accessibility, ordinary hardware,
              transparent evidence, and enjoyment.
            </p>
            <p className="mt-3 border-l-2 border-morgan-coral pl-4 font-semibold text-morgan-ink">
              These are hypotheses, not established capabilities, measured
              benefits, sales targets, product commitments, customer results,
              or instructions to build ten features.
            </p>
            <p className="mt-3 text-morgan-ink">
              The research question is where, when, and under what constraints
              Archon becomes useful—not whether it is superior. Treat each
              possible use as something to test, with the{" "}
              <a className="underline underline-offset-4" href={g4loTrustHref} target="_blank" rel="noreferrer">
                G4LO trust boundary
              </a>{" "}
              keeping proposals, checks, records, and human authority distinct.
            </p>
            <details className="mt-4 border-y border-morgan-line py-2">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                Optional public description
              </summary>
              <blockquote className="max-w-3xl pb-3 text-sm leading-6 text-morgan-muted">
                Archon is an open research initiative exploring how artificial
                intelligence can become smaller, more inspectable,
                mathematically accountable and capable of operating within
                explicit physical and human constraints.
              </blockquote>
            </details>
          </div>
        </div>

        <aside
          className="mt-8 grid gap-5 border border-morgan-line border-l-2 border-l-morgan-coral bg-morgan-blue p-4 sm:p-6 lg:grid-cols-[0.7fr_1.3fr]"
          aria-labelledby="resource-budget-home-title"
          data-testid="resource-budget-homepage"
        >
          <div>
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-coral">
              Proposed doctrine · not a validated metric
            </p>
            <h3
              id="resource-budget-home-title"
              className="mt-2 text-xl font-bold leading-snug text-morgan-ink"
            >
              Battery is Truth — Resource Budget
            </h3>
            <p
              className="mt-3 font-code text-lg text-morgan-yellow"
              aria-label="Resource budget vector B equals the ordered components E, M, T, S, and H."
            >
              B = (E, M, T, S, H)
            </p>
            <p className="mt-2 text-sm leading-6 text-morgan-ink">
              Proposed alongside the Triangle Doctrine, not a validated or
              implemented metric.
            </p>
          </div>
          <div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-5">
              <div><dt className="font-code font-bold text-morgan-yellow">E</dt><dd className="text-morgan-ink">Energy consumed · joules</dd></div>
              <div><dt className="font-code font-bold text-morgan-yellow">M</dt><dd className="text-morgan-ink">Peak memory · bytes</dd></div>
              <div><dt className="font-code font-bold text-morgan-yellow">T</dt><dd className="text-morgan-ink">Elapsed time · seconds</dd></div>
              <div><dt className="font-code font-bold text-morgan-yellow">S</dt><dd className="text-morgan-ink">Storage · bytes</dd></div>
              <div><dt className="font-code font-bold text-morgan-yellow">H</dt><dd className="text-morgan-ink">Dissipated heat · joules if measurable</dd></div>
            </dl>
            <p className="mt-4 text-sm leading-6 text-morgan-ink">
              These are separate quantities, not a scalar sum. Record unavailable
              measurements as unknown, never zero. Temperature rise is a separate
              thermal proxy, not heat energy.
            </p>
            <p className="mt-2 text-sm leading-6 text-morgan-ink">
              Evaluate resources alongside correctness and useful output quality:
              a smaller model may use more energy if repeated failures require
              repeated attempts.
            </p>
            <p className="mt-3 font-semibold leading-6 text-morgan-ink">
              How much useful intelligence can we deliver within the computational
              resources people already possess?
            </p>
            <p className="mt-2 text-sm leading-6 text-morgan-ink">
              Ordinary-hardware efficiency is an accessibility research objective,
              not a proven environmental or privacy benefit.
            </p>
            <a
              className="footer-link mt-3 inline-flex min-h-11 items-center font-semibold text-morgan-yellow"
              href={resourceBudgetGuideHref}
              data-testid="link-resource-budget-math"
            >
              Read the full five-part math card
            </a>
          </div>
        </aside>

        <ol
          className="mt-8 grid list-decimal gap-3 pl-6 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Ten prospective industry applications"
        >
          {applications.map((application, index) => (
            <li
              key={application.title}
              className="min-w-0 border-t border-morgan-line py-3 pr-2 text-morgan-yellow marker:font-code"
              data-testid={`industry-application-${index + 1}`}
            >
              <h3 className="text-base font-semibold leading-6 text-morgan-ink">
                {application.title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-morgan-muted">
                {application.detail}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-10 grid gap-8 border-t border-morgan-line pt-6 lg:grid-cols-2">
          <section aria-labelledby="industry-measures-title">
            <h3
              id="industry-measures-title"
              className="text-xl font-bold text-morgan-ink"
            >
              Possible outcomes to measure
            </h3>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Research questions, not a business case or promised benefits.
            </p>
            <dl className="mt-4 grid gap-x-5 gap-y-3 sm:grid-cols-2">
              {possibleMeasures.map((measure) => (
                <div key={measure.label}>
                  <dt className="font-semibold text-morgan-yellow">{measure.label}</dt>
                  <dd className="mt-1 text-sm leading-6 text-morgan-muted">
                    {measure.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="industry-products-title">
            <h3
              id="industry-products-title"
              className="text-xl font-bold text-morgan-ink"
            >
              Three optional future directions
            </h3>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Possible project components or opportunities—not the mission or
              product launch commitments.
            </p>
            <ul className="mt-4 grid gap-3">
              {productConcepts.map((product) => (
                <li
                  key={product.title}
                  className="border-l-2 border-morgan-cyan pl-3"
                >
                  <h4 className="font-semibold text-morgan-ink">{product.title}</h4>
                  <p className="mt-1 text-sm leading-6 text-morgan-muted">
                    {product.detail}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section
          id="future-demonstrations"
          className="mt-8 grid gap-4 border-t border-morgan-line pt-6 sm:grid-cols-2"
          aria-labelledby="future-demonstrations-title"
        >
          <h3 id="future-demonstrations-title" className="sr-only">
            Future demonstration goals
          </h3>
          <a
            href={g4loExerciseHref}
            className="block min-h-20 border border-morgan-line p-4 text-morgan-ink hover:border-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
          >
            <span className="block font-semibold text-morgan-yellow">G4LO · current bounded math exercise</span>
            <span className="mt-1 block text-sm leading-6 text-morgan-muted">
              The broader human-authorized workflow remains a future goal; open
              the small 3–4–5 fixture.
            </span>
          </a>
          <a
            href={morganResearchHref}
            target="_blank"
            rel="noreferrer"
            className="block min-h-20 border border-morgan-line p-4 text-morgan-ink hover:border-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
          >
            <span className="block font-semibold text-morgan-yellow">Morgan · future bounded creativity goal</span>
            <span className="mt-1 block text-sm leading-6 text-morgan-muted">
              Read the research framing; this is not a claim of a general
              creative agent.
            </span>
          </a>
        </section>

        <details className="mt-8 border-y border-morgan-line py-2">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            How the proposed roles could fit together
          </summary>
          <div className="max-w-4xl space-y-3 pb-4 text-sm leading-6 text-morgan-muted">
            <p>
              In a future design, local or cloud models could propose. MathCore
              would check specified mathematics; ProofGate would check
              permissions and required authorization; Watch would observe
              declared runtime or resource conditions; Ledger would retain
              inspectable evidence; and a human would authorize consequential
              actions. These are intended roles, not proof of an integrated or
              tamper-proof system. There is no silent cloud fallback for an
              offline run.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Morgan is a prospective bounded creativity demonstration, not
                proof of a general creative agent.
              </li>
              <li>
                G4LO is a prospective human-authorized workflow demonstration;
                the current bounded calculation does not resolve the full
                formula or demonstrate an integrated workflow.
              </li>
              <li>
                iPhone is the first constrained hardware reference. Physical
                installation, inference, accessibility, battery, memory, and
                thermal acceptance remain pending.
              </li>
            </ul>
            <p>
              Architecture remains open: BPE is the baseline; BLT dynamic byte
              patches, direct bytes, and possible hybrids are research
              candidates. Compare their training cost, memory, timing,
              multilingual performance, and quantization compatibility before
              preferring one.
            </p>
            <p>
              <a
                className="footer-link font-semibold text-morgan-yellow"
                href={`${import.meta.env.BASE_URL}evidence/#research-testing`}
              >
                Return to the seven-round evidence roadmap
              </a>
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
