import {
  useGenerateArchonDemo,
  type PublicDemoOutput,
} from "@workspace/api-client-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";

const EXAMPLE_PROMPT = "A small language model";
const MAX_PROMPT_BYTES = 8_192;
const promptSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "Enter a short prompt.")
    .refine(
      (value) => new TextEncoder().encode(value).byteLength <= MAX_PROMPT_BYTES,
      "Keep the prompt under 8 KB.",
    ),
});

type PromptValues = z.infer<typeof promptSchema>;

function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const apiError = error as {
      data?: unknown;
      status?: number;
      message?: string;
    };
    if (
      apiError.data &&
      typeof apiError.data === "object" &&
      "message" in apiError.data &&
      typeof apiError.data.message === "string"
    ) {
      const code =
        "code" in apiError.data && typeof apiError.data.code === "string"
          ? apiError.data.code
          : "";
      if (code === "PROMPT_TOO_LARGE") {
        return "That prompt exceeds the 8 KB request limit. Shorten it and try again.";
      }
      if (code === "PROMPT_TOO_LONG" || code === "NO_GENERATION_CAPACITY") {
        return "That prompt is too long for the model’s short reading limit. It was not cut short; try fewer words.";
      }
      if (code === "INFERENCE_BUSY") {
        return "Another request is using the demo. Wait a moment and try again.";
      }
      return apiError.data.message;
    }
    if (apiError.status === 429) {
      return "Another request is using the demo. Wait a moment and try again.";
    }
    if (typeof apiError.message === "string") {
      return apiError.message;
    }
  }
  return "The demo could not complete this request. Please try again.";
}

function finishReasonLabel(reason: PublicDemoOutput["finish_reason"]): string {
  switch (reason) {
    case "eos":
      return "The model chose to stop.";
    case "context_limit":
      return "The model reached its reading limit.";
    case "max_new_tokens":
      return "The model used its 16-piece reply limit.";
  }
}

export function PublicDemo() {
  const form = useForm<PromptValues>({
    resolver: zodResolver(promptSchema),
    defaultValues: { prompt: EXAMPLE_PROMPT },
  });
  const generation = useGenerateArchonDemo();
  const [result, setResult] = useState<PublicDemoOutput | null>(null);
  const [requestError, setRequestError] = useState("");

  async function submitPrompt(values: PromptValues) {
    setResult(null);
    setRequestError("");
    try {
      const response = await generation.mutateAsync({
        data: { prompt: values.prompt.trim() },
      });
      setResult(response);
    } catch (error) {
      setRequestError(getErrorMessage(error));
    }
  }

  function loadExample() {
    form.setValue("prompt", EXAMPLE_PROMPT, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setResult(null);
    setRequestError("");
  }

  return (
    <div className="grid min-w-0 md:grid-cols-[minmax(0,1fr)_320px]">
      <section
        id="public-demo"
        tabIndex={-1}
        className="scroll-mt-8 min-w-0 px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11"
        aria-labelledby="public-demo-prompt-title"
      >
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-2 font-code text-[12px] uppercase tracking-[.16em] text-morgan-yellow">
              Public model · runs on Replit
            </p>
            <h3
              id="public-demo-prompt-title"
              className="font-editorial text-3xl tracking-[-.035em] sm:text-4xl"
            >
              Generate text with Archon
            </h3>
          </div>
          <span className="rounded-sm border border-morgan-line px-3 py-2 font-code text-xs text-morgan-muted">
            Up to 16 text pieces
          </span>
        </div>

        <p className="mb-6 max-w-2xl text-sm leading-6 text-morgan-muted">
          Enter a short opening and the model will continue it. This is real
          generation from the public 94,528-parameter pilot. It runs on Replit,
          not on your phone, and needs the internet. It is not an assistant: it
          may repeat itself, stop early, or produce text that makes no sense.
        </p>

        <Form {...form}>
          <form
            className="space-y-5"
            onSubmit={form.handleSubmit(submitPrompt)}
            aria-busy={generation.isPending}
          >
            <FormField
              control={form.control}
              name="prompt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-semibold text-morgan-ink">
                    Your prompt
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      maxLength={MAX_PROMPT_BYTES}
                      placeholder="Example: A small language model"
                      data-testid="input-public-demo-prompt"
                      className="min-h-28 resize-y rounded-sm border-morgan-line bg-morgan-page px-4 py-3 text-base leading-6 text-morgan-ink placeholder:text-morgan-muted focus-visible:ring-morgan-cyan"
                    />
                  </FormControl>
                  <FormDescription className="text-morgan-muted">
                    The model can only read a very short input (64 tokens, or
                    small pieces of text). Longer prompts are rejected, not
                    cut short. Prompts and responses are not saved or logged.
                  </FormDescription>
                  <FormMessage data-testid="status-public-demo-validation" />
                </FormItem>
              )}
            />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="submit"
                disabled={generation.isPending}
                data-testid="button-run-public-demo"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-sm border border-morgan-yellow bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-blue transition-colors hover:bg-morgan-cyan disabled:cursor-wait disabled:opacity-60 sm:w-auto"
              >
                {generation.isPending ? "Generating text…" : "Generate text"}
              </button>
              <button
                type="button"
                onClick={loadExample}
                disabled={generation.isPending}
                data-testid="button-load-demo-example"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-sm border border-morgan-line px-5 py-3 text-sm font-semibold text-morgan-ink transition-colors hover:border-morgan-cyan disabled:opacity-60 sm:w-auto"
              >
                Load a sample prompt
              </button>
            </div>
          </form>
        </Form>

        {generation.isPending && (
          <p
            role="status"
            aria-live="polite"
            data-testid="status-public-demo-loading"
            className="mt-6 border-l-2 border-morgan-cyan pl-4 text-sm text-morgan-muted"
          >
            Running one bounded request on Replit. This can take a few seconds.
          </p>
        )}

        {requestError && (
          <div
            role="alert"
            data-testid="status-public-demo-error"
            className="mt-6 border-l-4 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-ink"
          >
            {requestError}
          </div>
        )}

        {result && (
          <section
            aria-labelledby="public-demo-result-title"
            aria-live="polite"
            data-testid="result-public-demo"
            className="mt-7 min-w-0 border-t border-morgan-line pt-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4
                id="public-demo-result-title"
                className="text-sm font-semibold text-morgan-ink"
              >
                Generated text
              </h4>
              <span className="font-code text-xs text-morgan-muted">
                model ID {result.model_digest.slice(0, 12)}
              </span>
            </div>
            {result.text.trim() ? (
              <pre
                data-testid="text-public-demo-response"
                className="mt-3 max-w-full whitespace-pre-wrap break-words rounded-sm border border-morgan-line bg-morgan-page p-4 font-sans text-base leading-7 text-morgan-ink"
              >
                {result.text}
              </pre>
            ) : (
              <p
                data-testid="text-public-demo-empty-response"
                className="mt-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              >
                The model stopped before writing a reply. Try another short
                prompt.
              </p>
            )}
            <p className="mt-3 text-xs leading-5 text-morgan-muted">
              {finishReasonLabel(result.finish_reason)}
            </p>
          </section>
        )}
      </section>

      <aside className="border-t border-morgan-line bg-morgan-blue px-5 py-7 text-morgan-ink sm:px-8 sm:py-9 md:border-l md:border-t-0 md:px-7 md:py-9">
        <p className="font-code text-[12px] uppercase tracking-[.16em] text-morgan-yellow">
          About this model
        </p>
        <h3 className="mt-4 font-editorial text-3xl">A small text predictor</h3>
        <dl className="mt-6 divide-y divide-morgan-line border-y border-morgan-line">
          <div className="py-4">
            <dt className="text-xs text-morgan-muted">Training run</dt>
            <dd className="mt-1 text-sm font-semibold">80 steps on a CPU</dd>
          </div>
          <div className="py-4">
            <dt className="text-xs text-morgan-muted">Learned values</dt>
            <dd className="mt-1 text-sm font-semibold">94,528 adjustable values</dd>
          </div>
          <div className="py-4">
            <dt className="text-xs text-morgan-muted">Input limit</dt>
            <dd className="mt-1 text-sm font-semibold">64 tokens (text pieces)</dd>
          </div>
          <div className="py-4">
            <dt className="text-xs text-morgan-muted">Reply limit</dt>
            <dd className="mt-1 text-sm font-semibold">Up to 16 tokens (text pieces)</dd>
          </div>
        </dl>
        <p className="mt-5 text-sm leading-6 text-morgan-muted">
          The model files are shared under CC0 so people can repeat the experiment.
          Its small, synthetic training set does not show that it can answer
          questions reliably.
        </p>
        <p
          className="mt-5 border-l-2 border-morgan-cyan pl-3 text-sm leading-6"
          data-testid="status-public-demo-scope"
        >
          This demo uses the shared public model checkpoint. It does not use
          private training runs.
        </p>
      </aside>
    </div>
  );
}
