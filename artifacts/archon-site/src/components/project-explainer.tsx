import type { ReactNode } from "react";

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
  const focusEvidencePilot = () => {
    requestAnimationFrame(() => {
      const heading = document.getElementById("evidence-pilot");
      if (heading instanceof HTMLElement) heading.focus({ preventScroll: true });
    });
  };

  return (
    <section
      id="plain-language"
      className="scroll-mt-8 border-y border-morgan-line bg-morgan-panel"
      aria-labelledby="beginner-title"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]">
        <div className="max-w-3xl">
          <p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
            Start here · beginner guide
          </p>
          <h2
            id="beginner-title"
            className="font-editorial text-5xl tracking-[-.04em] md:text-6xl"
          >
            How does Archon learn from text?
          </h2>
          <p className="mt-6 text-lg leading-8 text-morgan-muted">
            Imagine a note that says, “There are 3 apples in box 8.” If you ask
            how many apples, the answer we expect is “3.” If the note leaves the
            apple count out, the expected answer is “unknown.” Archon practices
            reading notes like this, but it can still get either answer wrong.
          </p>
        </div>

        <div
          className="mt-7 grid gap-3 md:grid-cols-2"
          aria-label="Where Archon runs today and its design goal"
          data-testid="beginner-runtime-status"
        >
          <p className="border-l-2 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
            <strong className="text-morgan-ink">Today’s preview:</strong> It
            sends the example to Replit, where the model generates a reply.
            You need an internet connection to try it.
          </p>
          <p className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
            <strong className="text-morgan-ink">Design goal:</strong> After
            installation, your device should generate replies offline. We still
            need to measure how much memory and battery a run uses and how
            warm the device gets.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.8fr)]">
          <div className="border border-morgan-line bg-morgan-page p-5">
            <p className="font-code text-sm uppercase tracking-[.12em] text-morgan-yellow">
              Try it yourself
            </p>
            <p className="mt-2 text-base leading-7 text-morgan-muted">
              Use the small working count demo and compare what it should say
              with what the model actually says.
            </p>
            <a
              href="#evidence-pilot"
              onClick={focusEvidencePilot}
              className="button-primary mt-4 inline-flex min-h-12 items-center justify-center gap-3 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink"
              data-testid="link-beginner-evidence-pilot"
            >
              Try it yourself
            </a>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <li className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
              <strong className="text-morgan-ink">1. Choose an example.</strong>{" "}
              Pick “Known count,” “Zero count,” or “Missing count.”
            </li>
            <li className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
              <strong className="text-morgan-ink">2. Run it.</strong>{" "}
              Press “Run evidence pilot.”
            </li>
            <li className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
              <strong className="text-morgan-ink">3. Compare and try a change.</strong>{" "}
              Compare “Expected answer” with “Actual model output,” change one
              detail, then press “Run evidence pilot” again.
            </li>
          </ol>
        </div>

        <div className="mt-8 max-w-4xl border-t border-morgan-line pt-5">
          <a
            href="#ai-glossary"
            className="inline-flex min-h-12 items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            data-testid="link-ai-glossary"
          >
            Jump to the AI glossary
          </a>
          <details className="mt-3 border-y border-morgan-line py-3">
            <summary
              id="ai-glossary"
              className="flex min-h-12 cursor-pointer items-center font-editorial text-2xl text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
              data-testid="summary-ai-glossary"
            >
              Compact AI glossary
            </summary>
            <dl className="mt-3">
              <Definition term="AI and LLM">
                Artificial intelligence (AI) includes software that learns patterns
                from examples. A large language model (LLM) uses those patterns
                to predict the next piece of text. Archon’s pilots test this
                idea on a small scale.
              </Definition>
              <Definition term="Model">
                A program trained to recognize patterns and produce a response
                from text.
              </Definition>
              <Definition term="Training">
                The process of adjusting a model using examples.
              </Definition>
              <Definition term="Prompt">
                The text and question given to a model for one response.
              </Definition>
              <Definition term="Inference">
                Using a trained model to produce a response to a prompt.
              </Definition>
              <Definition term="Checkpoint">
                A saved copy of a model from one point in training.
              </Definition>
              <Definition term="Parameters and weights">
                Parameters are numbers the model can adjust during training.
                A weights file stores their learned values. “2B” describes
                roughly two billion parameters in Archon’s proposed larger model.
              </Definition>
              <Definition term="Quantization">
                Storing model numbers with fewer bits can shrink the weights
                file. To see whether that helps on a phone, we would compare
                answers, memory use, and run time before and after conversion.
              </Definition>
              <Definition term="Corpus">
                A collection of examples. In the manual-text pilot, each of
                the 49 entries is one example, even if it contains many words.
              </Definition>
              <Definition term="Seed">
                A setting that makes a training run’s random choices repeatable.
              </Definition>
              <Definition term="Held-out test pair">
                Two related test questions kept out of training to check how well
                the model handles unseen examples.
              </Definition>
              <Definition term="Token">
                One piece of text or data that a model processes at a time.
              </Definition>
              <Definition term="Tokenizer and BPE">
                A tokenizer turns text into numbered pieces the model can use.
                Byte-pair encoding (BPE) builds pieces by repeatedly joining
                common neighboring pairs. The counting pilot reads individual
                bytes instead.
              </Definition>
              <Definition term="Context window">
                The number of pieces a model can use at once. The counting
                preview has room for 96 tokens, including space for its reply.
              </Definition>
              <Definition term="UTF-8 byte">
                A small unit used to encode text, with some characters needing
                several bytes.
              </Definition>
              <Definition term="EOS">
                “End of sequence” tells the model to stop generating, not that
                its answer is correct.
              </Definition>
              <Definition term="Archon and Anchor">
                Archon is the language-model project, while Anchor is its
                separate mathematical foundation.
              </Definition>
            </dl>
          </details>
        </div>

        <details className="mt-10 border-y border-morgan-line py-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-editorial text-2xl text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            More about the pilots, measurements, and limits
          </summary>
          <div className="pt-6">
        <div className="grid gap-4 md:grid-cols-3">
          <article className="border border-morgan-line bg-morgan-page p-5">
            <p className="font-code text-sm text-morgan-yellow">01 / ARCHON</p>
            <h3 className="mt-3 font-editorial text-2xl">The text model</h3>
            <p className="mt-3 text-base leading-7 text-morgan-muted">
              Archon reads text and predicts what text should come next. A
              prediction is not a verified fact or an approved action.
            </p>
          </article>
          <article className="border border-morgan-line bg-morgan-page p-5">
            <p className="font-code text-sm text-morgan-yellow">02 / ANCHOR</p>
            <h3 className="mt-3 font-editorial text-2xl">The math foundation</h3>
            <p className="mt-3 text-base leading-7 text-morgan-muted">
              Anchor is separate from the text model. Its original formula is
              recorded, but some meanings needed to run it as software are still
              unresolved. We should not fill those gaps by guessing.
            </p>
          </article>
          <article className="border border-morgan-line bg-morgan-page p-5">
            <p className="font-code text-sm text-morgan-yellow">03 / STATUS</p>
            <h3 className="mt-3 font-editorial text-2xl">Not the 2B model</h3>
            <p className="mt-3 text-base leading-7 text-morgan-muted">
              The proposed 2-billion-parameter architecture has not been
              approved or trained at full scale. These small pilots are
              experiments, not its weights.
            </p>
          </article>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <h3 className="font-editorial text-3xl">Why run this experiment?</h3>
            <p className="mt-4 text-base leading-7 text-morgan-muted">
              Before investing in a larger model, we need evidence that a small
              version can learn a simple task and handle examples it did not see
              during training.
            </p>
            <ul className="mt-5 space-y-3 text-base leading-7 text-morgan-muted">
              <li>
                <strong className="text-morgan-ink">Three runs:</strong> training
                has randomness, so repeated runs show whether the result depends
                on one lucky start.
              </li>
              <li>
                <strong className="text-morgan-ink">Separate test examples:</strong>{" "}
                validation examples help choose a saved model; held-out test
                examples provide a fairer check afterward.
              </li>
              <li>
                <strong className="text-morgan-ink">Synthetic data:</strong>{" "}
                project-made examples let us test the method without using
                private training material.
              </li>
            </ul>
          </div>

          <div className="min-w-0">
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              <div className="border border-morgan-line bg-morgan-page p-4">
                <p className="font-code text-sm text-morgan-yellow">EXISTING PILOT</p>
                <p className="mt-2 font-semibold">94,528-parameter BPE</p>
                <p className="mt-1 text-sm leading-6 text-morgan-muted">
                  A separate pipeline smoke test; not a general-purpose model.
                </p>
              </div>
              <div className="border border-morgan-line bg-morgan-page p-4">
                <p className="font-code text-sm text-morgan-yellow">NEW EXPERIMENT</p>
                <p className="mt-2 font-semibold">54,096-parameter direct-byte</p>
                <p className="mt-1 text-sm leading-6 text-morgan-muted">
                  The small supervised model measured in the three runs below.
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-2 border-b border-morgan-line pb-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-code text-sm uppercase tracking-[.12em] text-morgan-yellow">
                  Measured result
                </p>
                <h3 className="mt-2 font-editorial text-3xl">
                  Three training runs
                </h3>
              </div>
              <p className="max-w-sm text-sm leading-6 text-morgan-muted">
                Read the last two columns together. Seed 11 got 15 individual answers right.
                Only five pairs had two correct answers.
              </p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Results for three direct-byte model training runs
                </caption>
                <thead>
                  <tr className="border-b border-morgan-line text-morgan-muted">
                    <th scope="col" className="px-3 py-3 font-medium">Run</th>
                    <th scope="col" className="px-3 py-3 font-medium">Saved at step</th>
                    <th scope="col" className="px-3 py-3 font-medium">Validation loss</th>
                    <th scope="col" className="px-3 py-3 font-medium">Individual answers</th>
                    <th scope="col" className="px-3 py-3 font-medium">Complete pairs</th>
                  </tr>
                </thead>
                <tbody>
                  {seeds.map((row) => (
                    <tr key={row.seed} className="border-b border-morgan-line">
                      <th scope="row" className="px-3 py-3 font-semibold">Seed {row.seed}</th>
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
              Each run trained for 600 update steps. The saved step was chosen
              using validation loss—the model’s prediction error on the
              validation examples. Lower loss is better on that set, but it is
              not a general intelligence score. Seed 11 was selected for the
              workspace preview; it got 5 of 10 complete held-out pairs right.
            </p>
          </div>
        </div>

        <div className="mt-12 border-t border-morgan-line pt-8">
          <div className="max-w-3xl">
            <p className="font-code text-sm uppercase tracking-[.12em] text-morgan-yellow">
              Fresh preview checks
            </p>
            <h3 className="mt-2 font-editorial text-3xl">
              It still makes simple mistakes.
            </h3>
            <p className="mt-3 text-base leading-7 text-morgan-muted">
              We sent three new prompts through the real preview after loading
              its saved weights. The model stopped by emitting its end marker
              (EOS); that tells us it finished, not why it chose each answer.
            </p>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {freshChecks.map((check) => (
              <article
                key={check.prompt}
                className="border border-morgan-line bg-morgan-page p-4"
              >
                <p className="text-sm leading-6 text-morgan-muted">{check.prompt}</p>
                <p className="mt-3 text-sm">
                  Expected: <strong>{check.expected}</strong>
                </p>
                <p className="mt-1 text-sm">
                  Model said: <strong>{check.actual}</strong>
                </p>
                <p className={`mt-3 font-code text-sm ${check.result === "Correct" ? "text-morgan-cyan" : "text-morgan-yellow"}`}>
                  {check.result}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-12 max-w-3xl border-t border-morgan-line pt-8">
          <h3 className="font-editorial text-3xl">Why are the answers limited?</h3>
          <p className="mt-4 text-base leading-7 text-morgan-muted">
            This pilot is small, trained briefly, and sees a narrow set of
            synthetic patterns. It generates one byte at a time and is capped
            at eight output bytes. It can learn some examples without learning
            a rule that works reliably on new wording.
          </p>
          <p className="mt-4 text-base leading-7 text-morgan-ink">
            The exact cause of each wrong answer has not been established.
            The measured conclusion is simpler: it is not reliable enough yet.
          </p>
        </div>

        <p className="mt-8 border-l-2 border-morgan-yellow pl-4 text-sm leading-6 text-morgan-muted">
          The saved evidence pilot is available only in this unpublished
          workspace preview. Its synthetic run files are kept out of public
          assets and Git; the existing public deployment was not changed.
        </p>
          </div>
        </details>
      </div>
    </section>
  );
}
