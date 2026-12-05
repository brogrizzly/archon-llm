import type { ReactNode } from "react";
import { useAccessibilityPreferences } from "./accessibility-settings";
import { getProjectExplainerCopy } from "./project-explainer-copy";

const seeds = [
  {
    seed: "11",
    step: "600",
    loss: "0.0485",
    answers: "15 / 20",
    pairs: "5 / 10",
  },
  {
    seed: "22",
    step: "500",
    loss: "0.2062",
    answers: "12 / 20",
    pairs: "2 / 10",
  },
  {
    seed: "33",
    step: "350",
    loss: "0.2829",
    answers: "13 / 20",
    pairs: "3 / 10",
  },
];

const freshChecks = [
  {
    prompt: "tray demo: 12 eggs; how many eggs?",
    expected: "12",
    actual: "unknown",
    result: "Incorrect",
  },
  {
    prompt: "box zero holds 0 pins. pin count?",
    expected: "0",
    actual: "unknown",
    result: "Incorrect",
  },
  {
    prompt: "record sample | tiles unlisted. tile count?",
    expected: "unknown",
    actual: "unknown",
    result: "Correct",
  },
];

function Definition({
  term,
  children,
}: {
  term: string;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-morgan-line py-4 sm:grid sm:grid-cols-[150px_1fr] sm:gap-5">
      <dt className="font-semibold text-morgan-ink">{term}</dt>
      <dd className="mt-1 text-sm leading-6 text-morgan-muted sm:mt-0">
        {children}
      </dd>
    </div>
  );
}

export function ProjectExplainer() {
  const { language } = useAccessibilityPreferences();
  const copy = getProjectExplainerCopy(language);
  const focusEvidencePilot = () => {
    requestAnimationFrame(() => {
      const heading = document.getElementById("evidence-pilot");
      if (heading instanceof HTMLElement) heading.focus({ preventScroll: true });
    });
  };

  return (
    <section
      id="plain-language"
      lang={language}
      className="project-explainer scroll-mt-8 border-y border-morgan-line bg-morgan-panel"
      aria-labelledby="beginner-title"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]">
        <div className="max-w-3xl">
          <p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
            {copy.eyebrow}
          </p>
          <h2
            id="beginner-title"
            className="font-editorial text-5xl tracking-[-.04em] md:text-6xl"
          >
            {copy.title}
          </h2>
          <p className="mt-6 text-lg leading-8 text-morgan-muted">
            {copy.example}
          </p>
        </div>

        <div
          className="mt-7 grid gap-3 md:grid-cols-2"
          aria-label={copy.runtimeLabel}
          data-testid="beginner-runtime-status"
        >
          <p className="border-l-2 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
            <strong className="text-morgan-ink">{copy.previewLabel}</strong>{" "}
            {copy.previewText}
          </p>
          <p className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
            <strong className="text-morgan-ink">{copy.goalLabel}</strong>{" "}
            {copy.goalText}
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.8fr)]">
          <div className="border border-morgan-line bg-morgan-page p-5">
            <p className="font-code text-sm uppercase tracking-[.12em] text-morgan-yellow">
              {copy.tryTitle}
            </p>
            <p className="mt-2 text-base leading-7 text-morgan-muted">
              {copy.tryText}
            </p>
            <a
              href="#evidence-pilot"
              onClick={focusEvidencePilot}
              className="button-primary mt-4 inline-flex min-h-12 items-center justify-center gap-3 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink"
              data-testid="link-beginner-evidence-pilot"
            >
              {copy.tryButton}
            </a>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <li className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
              <strong className="text-morgan-ink">{copy.steps[0].title}</strong>{" "}
              {copy.steps[0].before}
              <span lang="en">“Known count,” “Zero count,” or “Missing count”</span>
              {copy.steps[0].after}
            </li>
            <li className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
              <strong className="text-morgan-ink">{copy.steps[1].title}</strong>{" "}
              {copy.steps[1].before}
              <span lang="en">Run evidence pilot</span>
              {copy.steps[1].after}
            </li>
            <li className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
              <strong className="text-morgan-ink">{copy.steps[2].title}</strong>{" "}
              {copy.steps[2].before}
              <span lang="en">Expected answer</span>
              {copy.steps[2].between}
              <span lang="en">Actual model output</span>
              {copy.steps[2].change}
              <span lang="en">Run evidence pilot</span>
              {copy.steps[2].after}
            </li>
          </ol>
          {language !== "en-US" && language !== "en-GB" && (
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              {copy.demoLanguageNote}
            </p>
          )}
        </div>

        <div className="mt-8 max-w-4xl border-t border-morgan-line pt-5">
          <a
            href="#ai-glossary"
            className="inline-flex min-h-12 items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            data-testid="link-ai-glossary"
          >
            {copy.glossaryJump}
          </a>
          <details className="mt-3 border-y border-morgan-line py-3">
            <summary
              id="ai-glossary"
              className="flex min-h-12 cursor-pointer items-center font-editorial text-2xl text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
              data-testid="summary-ai-glossary"
            >
              {copy.glossaryTitle}
            </summary>
            <dl className="mt-3">
              {copy.glossary.map((entry) => (
                <Definition key={entry.term} term={entry.term}>
                  {entry.definition}
                </Definition>
              ))}
            </dl>
          </details>
        </div>

        <details className="mt-10 border-y border-morgan-line py-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-editorial text-2xl text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            {copy.detailsTitle}
          </summary>
          <div className="pt-6">
        <div className="grid gap-4 md:grid-cols-3">
            {copy.cards.map((card) => (
              <article
                key={card.eyebrow}
                className="border border-morgan-line bg-morgan-page p-5"
              >
                <p className="font-code text-sm text-morgan-yellow">
                  {card.eyebrow}
                </p>
                <h3 className="mt-3 font-editorial text-2xl">{card.title}</h3>
                <p className="mt-3 text-base leading-7 text-morgan-muted">
                  {card.body}
                </p>
              </article>
            ))}
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <h3 className="font-editorial text-3xl">{copy.whyTitle}</h3>
            <p className="mt-4 text-base leading-7 text-morgan-muted">
              {copy.whyText}
            </p>
            <ul className="mt-5 space-y-3 text-base leading-7 text-morgan-muted">
              {copy.bullets.map((bullet) => (
                <li key={bullet.title}>
                  <strong className="text-morgan-ink">{bullet.title}</strong>{" "}
                  {bullet.body}
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0">
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              <div className="border border-morgan-line bg-morgan-page p-4">
                <p className="font-code text-sm text-morgan-yellow">{copy.textDemo}</p>
                <p className="mt-2 font-semibold">{copy.textModel}</p>
                <p className="mt-1 text-sm leading-6 text-morgan-muted">
                  {copy.textModelNote}
                </p>
              </div>
              <div className="border border-morgan-line bg-morgan-page p-4">
                <p className="font-code text-sm text-morgan-yellow">{copy.countDemo}</p>
                <p className="mt-2 font-semibold">{copy.countModel}</p>
                <p className="mt-1 text-sm leading-6 text-morgan-muted">
                  {copy.countModelNote}
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-2 border-b border-morgan-line pb-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-code text-sm uppercase tracking-[.12em] text-morgan-yellow">
                  {copy.resultLabel}
                </p>
                <h3 className="mt-2 font-editorial text-3xl">
                  {copy.runsTitle}
                </h3>
              </div>
              <p className="max-w-sm text-sm leading-6 text-morgan-muted">
                {copy.pairRule}
              </p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  {copy.tableCaption}
                </caption>
                <thead>
                  <tr className="border-b border-morgan-line text-morgan-muted">
                    {copy.columns.map((column) => (
                      <th key={column} scope="col" className="px-3 py-3 font-medium">{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {seeds.map((row) => (
                    <tr key={row.seed} className="border-b border-morgan-line">
                      <th scope="row" className="px-3 py-3 font-semibold">{copy.runPrefix} {row.seed}</th>
                      <td className="px-3 py-3">{row.step}</td>
                      <td className="px-3 py-3">{row.loss}</td>
                      <td className="px-3 py-3">{row.answers}</td>
                      <td className="px-3 py-3 font-code text-morgan-yellow">{row.pairs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-sm leading-6 text-morgan-muted">
              {copy.runsSummary}
            </p>
          </div>
        </div>

        <div className="mt-12 border-t border-morgan-line pt-8">
          <div className="max-w-3xl">
            <p className="font-code text-sm uppercase tracking-[.12em] text-morgan-yellow">
              {copy.freshLabel}
            </p>
            <h3 className="mt-2 font-editorial text-3xl">
              {copy.freshTitle}
            </h3>
            <p className="mt-3 text-base leading-7 text-morgan-muted">
              {copy.freshIntro}
            </p>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {freshChecks.map((check) => (
              <article
                key={check.prompt}
                className="border border-morgan-line bg-morgan-page p-4"
              >
                <p lang="en" className="text-sm leading-6 text-morgan-muted">{check.prompt}</p>
                <p className="mt-3 text-sm">
                  {copy.expected} <strong lang="en">{check.expected}</strong>
                </p>
                <p className="mt-1 text-sm">
                  {copy.actual} <strong lang="en">{check.actual}</strong>
                </p>
                <p className={`mt-3 font-code text-sm ${check.result === "Correct" ? "text-morgan-cyan" : "text-morgan-yellow"}`} aria-label={`${check.result === "Correct" ? copy.correct : copy.incorrect}. ${copy.expected} ${check.expected}. ${copy.actual} ${check.actual}.`}>
                  {check.result === "Correct" ? copy.correct : copy.incorrect}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-12 max-w-3xl border-t border-morgan-line pt-8">
          <h3 className="font-editorial text-3xl">{copy.limitsTitle}</h3>
          <p className="mt-4 text-base leading-7 text-morgan-muted">
            {copy.limitsText}
          </p>
          <p className="mt-4 text-base leading-7 text-morgan-ink">
            {copy.conclusion}
          </p>
        </div>

        <p className="mt-8 border-l-2 border-morgan-yellow pl-4 text-sm leading-6 text-morgan-muted">
          {copy.privacyNote}
        </p>
          </div>
        </details>
      </div>
    </section>
  );
}
