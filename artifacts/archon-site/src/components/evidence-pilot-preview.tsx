import {
  useGenerateEvidencePilotOutput,
  useGetEvidencePilotResults,
  type EvidencePilotOutput,
  type EvidencePilotResults,
} from "@workspace/api-client-react";
import { useState, type FormEvent } from "react";
import { Textarea } from "@/components/ui/textarea";

const EXAMPLES = [
  {
    id: "known",
    label: "Known count",
    note: "Expected answer: 12",
    prompt: "record sample | tiles 12 | bin 7. tile count?",
  },
  {
    id: "zero",
    label: "Zero count",
    note: "Expected answer: 0",
    prompt: "record sample | tiles 0 | bin 7. tile count?",
  },
  {
    id: "missing",
    label: "Missing count",
    note: "Expected answer: unknown",
    prompt: "record sample | tiles unlisted | bin 7. tile count?",
  },
] as const;

function apiErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const apiError = error as {
      data?: unknown;
      message?: string;
      status?: number;
    };
    if (
      apiError.data &&
      typeof apiError.data === "object" &&
      "message" in apiError.data &&
      typeof apiError.data.message === "string"
    ) {
      return apiError.data.message;
    }
    if (apiError.status === 429) {
      return "Another request is using this demo. Try again shortly.";
    }
    if (typeof apiError.message === "string") {
      return apiError.message;
    }
  }
  return "The count-reading experiment could not finish. Please try again.";
}

function isEvidencePilotResults(value: unknown): value is EvidencePilotResults {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const results = value as Record<string, unknown>;
  const topLevelNumbers = [
    "test_pair_count",
    "test_answer_count",
    "complete_pair_mean",
    "complete_pair_min",
    "complete_pair_max",
    "seeds_meeting_first_pass",
  ];
  return (
    Array.isArray(results.seeds) &&
    results.seeds.length === 3 &&
    topLevelNumbers.every(
      (field) =>
        typeof results[field] === "number" &&
        Number.isFinite(results[field]),
    ) &&
    results.seeds.every((seed) => {
      if (!seed || typeof seed !== "object" || Array.isArray(seed)) return false;
      const numericFields = [
        "seed",
        "selection_step",
        "validation_answer_token_loss",
        "start_correct_answers",
        "start_complete_pairs",
        "start_empty_outputs",
        "start_invented_counts",
        "selected_correct_answers",
        "selected_complete_pairs",
        "selected_empty_outputs",
        "selected_invented_counts",
      ];
      const row = seed as Record<string, unknown>;
      return numericFields.every(
        (field) => typeof row[field] === "number" && Number.isFinite(row[field]),
      );
    })
  );
}

function finishLabel(result: EvidencePilotOutput): string {
  switch (result.finish_status) {
    case "eos":
      return "The model stopped at its end marker.";
    case "cap":
      return "The model used its full 8-byte reply limit.";
    case "invalid_output":
      return "The model produced text that could not be read.";
  }
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="min-w-0 rounded-sm border border-morgan-line bg-morgan-page p-4">
      <dt className="text-sm leading-5 text-morgan-muted">{label}</dt>
      <dd className="mt-2 font-code text-lg text-morgan-ink">{value}</dd>
    </div>
  );
}

function SeedResults({ results }: { results: EvidencePilotResults }) {
  const previewSeed = results.seeds.find(
    (seed) => seed.seed === results.preview_seed,
  );

  return (
    <>
      <p className="mt-7 border-t border-morgan-line pt-5 text-base leading-7 text-morgan-ink">
        In the saved test, the selected model got both answers right in{" "}
        {previewSeed?.selected_complete_pairs ?? 0} of{" "}
        {results.test_pair_count} pairs. Each pair has two related questions;
        in the other pairs, at least one answer was wrong.
      </p>
      <details className="mt-3 border-t border-morgan-line pt-4">
      <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-3 py-2 text-base font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
        <span>Show all three runs and extended scoring details</span>
        <span className="font-code text-sm text-morgan-yellow">
          {results.complete_pair_mean.toFixed(2)} / {results.test_pair_count} mean
        </span>
      </summary>
      <section
        aria-labelledby="evidence-results-title"
        className="pt-5"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-code text-sm uppercase tracking-[.16em] text-morgan-yellow">
              Frozen synthetic test · {results.test_pair_count} pairs
            </p>
            <h4 id="evidence-results-title" className="mt-2 font-editorial text-2xl">
              Three-seed results
            </h4>
          </div>
          <p className="max-w-md text-sm leading-6 text-morgan-muted">
            Each pair contains two related questions; a pair counts only when
            both answers match. This small test is not a general capability benchmark.
          </p>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric
            label="Mean selected complete pairs"
            value={`${results.complete_pair_mean.toFixed(2)} / ${results.test_pair_count}`}
          />
          <Metric
            label="Selected seed range"
            value={`${results.complete_pair_min}–${results.complete_pair_max} / ${results.test_pair_count}`}
          />
          <Metric
            label="Seeds meeting first-pass bar"
            value={`${results.seeds_meeting_first_pass} / ${results.seeds.length}`}
          />
          <Metric
            label="Preview checkpoint"
            value={`Seed ${results.preview_seed}`}
          />
        </dl>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {results.seeds.map((seed) => (
            <article
              key={seed.seed}
              className={`min-w-0 rounded-sm border p-4 ${
                seed.seed === results.preview_seed
                  ? "border-morgan-yellow bg-morgan-page"
                  : "border-morgan-line"
              }`}
              aria-label={`Seed ${seed.seed} measured results`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h5 className="font-code text-sm text-morgan-ink">
                  Seed {seed.seed}
                  {seed.seed === results.preview_seed ? " · preview" : ""}
                </h5>
                <span className="text-sm text-morgan-muted">
                  step {seed.selection_step}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                Validation answer loss:{" "}
                <span className="font-code text-morgan-ink">
                  {seed.validation_answer_token_loss.toFixed(6)}
                </span>
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-morgan-muted">Start</dt>
                  <dd className="font-code text-morgan-ink">
                    {seed.start_correct_answers}/{results.test_answer_count} answers
                    <br />
                    {seed.start_complete_pairs}/{results.test_pair_count} pairs
                  </dd>
                </div>
                <div>
                  <dt className="text-morgan-muted">Selected</dt>
                  <dd className="font-code text-morgan-ink">
                    {seed.selected_correct_answers}/{results.test_answer_count} answers
                    <br />
                    {seed.selected_complete_pairs}/{results.test_pair_count} pairs
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                Empty outputs: {seed.start_empty_outputs} at start ·{" "}
                {seed.selected_empty_outputs} selected
                <br />
                Invented missing counts: {seed.start_invented_counts} at start ·{" "}
                {seed.selected_invented_counts} selected
              </p>
            </article>
          ))}
        </div>

        <p
          className="mt-4 border-l-4 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-ink"
          role="note"
        >
          The original goal was at least 9 of 10 complete pairs with no
          invented count when the number was missing. These runs reached{" "}
          {results.complete_pair_min}–{results.complete_pair_max} of{" "}
          {results.test_pair_count}; {results.seeds_meeting_first_pass} of{" "}
          {results.seeds.length} seeds met that target.
        </p>
      </section>
      </details>
    </>
  );
}

export function EvidencePilotPreview() {
  const resultsQuery = useGetEvidencePilotResults();
  const generation = useGenerateEvidencePilotOutput();
  const [prompt, setPrompt] = useState<string>(EXAMPLES[0].prompt);
  const [activeExample, setActiveExample] = useState<string>(EXAMPLES[0].id);
  const [result, setResult] = useState<EvidencePilotOutput | null>(null);
  const [error, setError] = useState("");
  const promptBytes = new TextEncoder().encode(prompt).byteLength;
  const promptTooLong = promptBytes > 84;
  const selectedExample = EXAMPLES.find(
    (example) => example.id === activeExample,
  );
  const expectedAnswer = selectedExample?.note.replace("Expected answer: ", "");

  function selectExample(example: (typeof EXAMPLES)[number]) {
    setPrompt(example.prompt);
    setActiveExample(example.id);
    setResult(null);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(null);
    if (!prompt.trim()) {
      setError("Enter a prompt before running the count experiment.");
      return;
    }
    if (promptTooLong) {
      setError("This prompt is too long. The limit is 84 UTF-8 bytes.");
      return;
    }
    try {
      const response = await generation.mutateAsync({
        data: { prompt },
      });
      setResult(response);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    }
  }

  return (
    <section
      aria-labelledby="evidence-pilot"
      className="border-t border-morgan-line px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11"
      data-testid="evidence-pilot-preview"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-cyan">
            Workspace-only count-reading experiment
          </p>
          <h3
            id="evidence-pilot"
            tabIndex={-1}
            className="scroll-mt-24 mt-2 font-editorial text-3xl tracking-[-.035em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:text-4xl"
          >
            Try the count-reading experiment
          </h3>
        </div>
        <span className="w-fit rounded-sm border border-morgan-line px-3 py-2 font-code text-xs text-morgan-muted">
          Small model · up to 8 bytes of output
        </span>
      </div>

      <p className="mt-4 max-w-3xl text-sm leading-6 text-morgan-muted">
        This is a different small model from the text demo above. It tries to
        find one count in a short note. It learned from made-up examples and is
        not a general assistant. It is only available in this workspace
        preview. Prompts and responses are not saved or logged.
      </p>
      <p className="mt-2 text-sm leading-6 text-morgan-muted">
        The sample buttons are just examples. Changing them does not change the
        saved test score.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="border-l-2 border-morgan-cyan bg-morgan-page p-4">
            <h4 className="font-semibold text-morgan-ink">How to try it</h4>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-morgan-muted">
            <li>Write one short note and ask for one number.</li>
            <li>Try a note with a number, such as 12.</li>
            <li>Change only that number to 0.</li>
            <li>Remove the number, but leave an unrelated value such as bin 7.</li>
          </ol>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap gap-2" aria-label="Editable example prompts">
            {EXAMPLES.map((example) => (
              <button
                key={example.id}
                type="button"
                aria-pressed={activeExample === example.id}
                onClick={() => selectExample(example)}
                className="min-h-12 rounded-sm border border-morgan-line px-4 py-2 text-left text-sm text-morgan-ink transition-colors hover:border-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                data-testid={`button-evidence-example-${example.id}`}
              >
                <span className="block font-semibold">{example.label}</span>
                <span className="block text-sm text-morgan-muted">
                  {example.note}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-5">
            <label
              htmlFor="evidence-pilot-prompt"
              className="mb-2 block text-sm font-semibold text-morgan-ink"
            >
              Editable prompt
            </label>
            <Textarea
              id="evidence-pilot-prompt"
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                setActiveExample("");
                setResult(null);
                setError("");
              }}
              rows={3}
              maxLength={84}
              aria-describedby="evidence-pilot-prompt-hint evidence-pilot-byte-count"
              aria-invalid={promptTooLong || undefined}
              className="min-h-24 resize-y rounded-sm border-morgan-line bg-morgan-page text-base leading-7 text-morgan-ink"
              data-testid="input-evidence-pilot-prompt"
            />
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-morgan-muted">
              <span id="evidence-pilot-prompt-hint">
                After your note, the demo adds the same final question each time.
              </span>
              <span
                id="evidence-pilot-byte-count"
                className={promptTooLong ? "font-semibold text-morgan-yellow" : ""}
              >
                {promptBytes} / 84 UTF-8 bytes
              </span>
            </div>
            {promptTooLong && (
              <p
                role="alert"
                className="mt-2 text-sm text-morgan-yellow"
                data-testid="status-evidence-prompt-too-long"
              >
                This prompt is over the 84-byte limit.
              </p>
            )}
            <button
              type="submit"
              disabled={generation.isPending || promptTooLong}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-sm border border-morgan-yellow bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-blue transition-colors hover:bg-morgan-cyan disabled:cursor-wait disabled:opacity-60 sm:w-auto"
              data-testid="button-run-evidence-pilot"
            >
              {generation.isPending ? "Running the count experiment…" : "Run evidence pilot"}
            </button>
          </form>
        </div>
      </div>

      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="status-evidence-result-announcement"
      >
        {result
          ? `Generation complete. ${
              expectedAnswer
                ? `Expected answer: ${expectedAnswer}. `
                : "No preset expected answer for this edited prompt. "
            }Model output: ${
              result.raw_answer === null
                ? "no valid UTF-8 answer"
                : result.raw_answer || "empty answer"
            }. ${finishLabel(result)}`
          : ""}
      </p>

      {generation.isPending && (
        <p
          role="status"
          aria-live="polite"
          className="mt-5 border-l-2 border-morgan-cyan pl-4 text-sm text-morgan-muted"
          data-testid="status-evidence-pilot-loading"
        >
          Loading the saved experimental model on Replit for one request.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="mt-5 border-l-4 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-ink"
          data-testid="status-evidence-pilot-error"
        >
          {error}
        </p>
      )}

      {result && (
        <section
          aria-labelledby="evidence-pilot-output-title"
          className="mt-6 border-t border-morgan-line pt-5"
          data-testid="result-evidence-pilot"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4
              id="evidence-pilot-output-title"
              className="text-sm font-semibold text-morgan-ink"
            >
              Compare the answers
            </h4>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div
              className="min-w-0 border border-morgan-line bg-morgan-page p-4"
              data-testid="evidence-expected-answer"
            >
              <p className="text-sm font-semibold text-morgan-muted">Expected answer</p>
              <p className="mt-2 break-words font-code text-lg text-morgan-cyan">
                {expectedAnswer ?? "No preset answer for this edited prompt"}
              </p>
            </div>
            <div
              className="min-w-0 border border-morgan-yellow bg-morgan-page p-4"
              data-testid="evidence-actual-output"
            >
              <p className="text-sm font-semibold text-morgan-muted">Actual model output</p>
              {result.raw_answer === null ? (
                <p className="mt-2 text-base leading-7 text-morgan-ink">
                  The model returned text that could not be read.
                </p>
              ) : result.raw_answer === "" ? (
                <p className="mt-2 text-base leading-7 text-morgan-muted">
                  Empty answer
                </p>
              ) : (
                <pre
                  className="mt-2 max-w-full whitespace-pre-wrap break-words font-sans text-base leading-7 text-morgan-ink"
                  data-testid="text-evidence-pilot-answer"
                >
                  {result.raw_answer}
                </pre>
              )}
            </div>
          </div>
          <p className="mt-4 border-l-2 border-morgan-cyan pl-4 text-sm leading-6 text-morgan-muted">
            “Unknown” can be a mistake when the note includes a number. A stop
            message only means the model finished generating; it does not prove
            the answer is correct.
          </p>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            Stop status: <span className="text-morgan-ink">{finishLabel(result)}</span>
          </p>
          <details className="mt-3 border-t border-morgan-line pt-3">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
              Technical details
            </summary>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Run {result.selected_seed}, saved after update {result.selection_step}.
              Prediction error on the validation set:{" "}
              <span className="font-code text-morgan-ink">
                {result.validation_answer_token_loss.toFixed(6)}
              </span>
            </p>
            <p className="mt-2 break-all font-code text-xs leading-5 text-morgan-muted">
              Checkpoint SHA-256: {result.checkpoint_digest}
            </p>
          </details>
        </section>
      )}

      {resultsQuery.isPending && (
        <p role="status" className="mt-7 text-sm text-morgan-muted">
          Loading the saved results from all three runs…
        </p>
      )}
      {resultsQuery.isError && (
        <p role="alert" className="mt-7 text-sm leading-6 text-morgan-muted">
          The saved results are not available in this workspace. The experiment
          files are needed to show them.
        </p>
      )}
      {resultsQuery.data && isEvidencePilotResults(resultsQuery.data) && (
        <SeedResults results={resultsQuery.data} />
      )}
      {resultsQuery.data && !isEvidencePilotResults(resultsQuery.data) && (
        <p role="alert" className="mt-7 text-sm leading-6 text-morgan-muted">
          The saved three-run results could not be read in this preview. No
          scores are shown.
        </p>
      )}
    </section>
  );
}
