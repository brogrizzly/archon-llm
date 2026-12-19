import type { ReactNode } from "react";

type ProposalRow = {
  label: string;
  detail: ReactNode;
};

const curriculumRows: ProposalRow[] = [
  { label: "1", detail: "Number recognition" },
  { label: "2", detail: "Addition and subtraction" },
  { label: "3", detail: "Multiplication and division" },
  { label: "4", detail: "Comparisons and missing values" },
  { label: "5", detail: "Structured JSON responses" },
  { label: "6", detail: "G4LO mathematical formulas" },
  { label: "7", detail: "Recognizing insufficient information" },
];

const parameterRows: ProposalRow[] = [
  { label: "Archon Micro", detail: "94,528 · existing historical baseline" },
  { label: "Archon Seed", detail: "~250,000 · proposed first successor" },
  { label: "Archon Sprout", detail: "~1,000,000 · proposed" },
  { label: "Archon Mini", detail: "~4,000,000 · proposed" },
  { label: "Archon Mobile", detail: "~16,000,000 · proposed" },
];

const pilotRows: ProposalRow[] = [
  {
    label: "Historical baseline",
    detail: "80 steps · existing prose next-token pilot; historical reference, not a matched control",
  },
  { label: "A", detail: "500 proposed steps · curriculum versus matched prose-only control" },
  { label: "B", detail: "2,000 proposed steps · curriculum versus matched prose-only control" },
  { label: "C", detail: "10,000 proposed steps · curriculum versus matched prose-only control" },
  {
    label: "D",
    detail: "10,000 proposed steps at ~250,000 parameters · proposed successor versus matched prose-only control",
  },
];

const milestoneRows: ProposalRow[] = [
  { label: "Observed historical baseline", detail: "0/100 · measured 16 December diagnostic" },
  { label: "First learning milestone", detail: "10/100 · proposed target, not a promise" },
  { label: "Meaningful improvement", detail: "50/100 · proposed target, not a promise" },
  { label: "Narrow competence target", detail: "90/100 · proposed target, not a promise" },
  { label: "Reliability research target", detail: "99/100 · proposed target, not a promise" },
];

function ProposalTable({
  caption,
  firstColumn,
  secondColumn,
  rows,
}: {
  caption: string;
  firstColumn: string;
  secondColumn: string;
  rows: ProposalRow[];
}) {
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-sm border border-morgan-line">
      <table className="w-full table-fixed border-collapse text-left text-sm leading-6">
        <caption className="px-3 py-2 text-left font-semibold text-morgan-muted">{caption}</caption>
        <thead>
          <tr className="bg-morgan-page">
            <th scope="col" className="w-[29%] border border-morgan-line px-3 py-2 text-morgan-cyan">{firstColumn}</th>
            <th scope="col" className="border border-morgan-line px-3 py-2 text-morgan-cyan">{secondColumn}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="break-words border border-morgan-line px-3 py-2 align-top text-morgan-ink">{row.label}</th>
              <td className="break-words border border-morgan-line px-3 py-2 align-top text-morgan-muted">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MicroCorrectnessProposal() {
  return (
    <section
      id="archon-micro-correctness-tuning-2026-12-19"
      lang="en"
      className="mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-6 md:px-12"
      aria-labelledby="archon-micro-correctness-title"
    >
      <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          19 December 2026 · proposed research · not preregistered or run
        </p>
        <h2 id="archon-micro-correctness-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          Archon Micro — Correctness Tuning v0.1
        </h2>
        <p className="mt-3 leading-7 text-morgan-muted">
          This proposal preserves the public 94,528-parameter BPE Seed 7331 pilot:
          2 layers, width 64, 4 heads, vocabulary 320, and 80 next-token steps on
          prose. It was not instruction-tuned. The 16 December diagnostic measured
          0/100 exact numeric answers for both F32 and INT8-stored weights, with
          77/100 raw output agreement. Agreement is not accuracy.{" "}
          <a className="text-morgan-cyan underline underline-offset-4" href="#december-16-correctness-audit">
            Read the source correctness checkpoint.
          </a>
        </p>
        <p className="mt-2 leading-7 text-morgan-muted">
          <strong className="text-morgan-ink">Proposal status:</strong> no training,
          weight change, held-out access, quantization experiment, device test, queue
          unlock, or result claim. The 100 public diagnostic prompts stay out of
          training; a separate untouched final holdout is reserved.
        </p>
        <details className="mt-4 border-y border-morgan-line py-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Open the four proposed tables and controls
          </summary>
          <div className="grid gap-4 py-4">
            <ProposalTable caption="Table 1 · Proposed curriculum levels" firstColumn="Level" secondColumn="Proposed content" rows={curriculumRows} />
            <ProposalTable caption="Table 2 · Proposed parameter ladder" firstColumn="Proposed model" secondColumn="Approximate parameter count and status" rows={parameterRows} />
            <ProposalTable caption="Table 3 · Proposed controlled pilot candidates" firstColumn="Candidate" secondColumn="Budget and comparison" rows={pilotRows} />
            <ProposalTable caption="Table 4 · Proposed model-only correctness milestones" firstColumn="Milestone" secondColumn="Exact answers and status" rows={milestoneRows} />
          </div>
          <h3 className="mt-3 font-semibold">Controls before any authorized run</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 leading-6 text-morgan-muted">
            <li>
              Use the same synthetic curriculum and match data, batch size, number
              of seen examples, and step budgets as relevant. Add a tiny-batch
              overfit check; its size must be preregistered, not guessed here.
            </li>
            <li>
              Use three seeds selected and preregistered before training. Record
              exact parameter counts, data and weight hashes, exact
              tokenizer/framing, and split manifests. Split by template and operand
              families to prevent paraphrase or operand leakage.
            </li>
            <li>
              Keep the public 100 diagnostic prompts out of training and reserve a
              distinct untouched final holdout. No holdout has been accessed for
              this proposal.
            </li>
            <li>
              MathCore may generate and independently score synthetic cases, but
              may not answer model-only inference or reveal the scoring key. Report
              raw model-only accuracy, model rejection/abstention, MathCore
              rejection, and assisted results separately.
            </li>
            <li>
              Proceed in order: correctness first, parameter scaling second, then
              quantization and device measurements. Energy, thermal behavior, and
              physical iPhone results remain unknown.
            </li>
          </ul>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            <strong className="text-morgan-ink">Rationale, not a guarantee:</strong>{" "}
            <a className="text-morgan-cyan underline underline-offset-4" href="https://arxiv.org/abs/2307.03381" rel="noreferrer">
              Teaching Arithmetic to Small Transformers (ICLR 2024)
            </a>{" "}
            and{" "}
            <a className="text-morgan-cyan underline underline-offset-4" href="https://arxiv.org/abs/2203.15556" rel="noreferrer">
              the Chinchilla compute-optimal study
            </a>{" "}
            motivate controlled questions; neither predicts Archon results.
          </p>
          <p className="mt-2 text-sm text-morgan-muted">
            Developer record: <code>docs/research/2026-12-19-archon-micro-correctness-tuning-v0.1.md</code>.
            All proposed step counts, successor sizes, and milestone values are unrun targets.
            {" "}
            <a className="text-morgan-cyan underline underline-offset-4" href="data/2026-12-19-theme-disclosure-manifest.json">
              Open the dated implementation and hash manifest.
            </a>
            {" · "}
            <a className="text-morgan-cyan underline underline-offset-4" href="data/2026-12-19-theme-disclosure-manifest.sha256">
              Verify its SHA-256.
            </a>
          </p>
        </details>
      </div>
    </section>
  );
}
