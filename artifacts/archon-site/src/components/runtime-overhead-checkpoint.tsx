const freshProcessRows = [
  {
    backend: "Python 3.13.11 · standard library",
    startup: "253.144 / 269.903",
    import: "0 / 0",
    matmul: "0.014 / 0.016",
    rss: "17,321,984",
  },
  {
    backend: "PyTorch 2.15.0+cpu",
    startup: "3,777.458 / 3,994.146",
    import: "3,235.208 / 3,500.067",
    matmul: "0.810 / 1.589",
    rss: "228,761,600",
  },
] as const;

export function RuntimeOverheadCheckpoint() {
  const base = import.meta.env.BASE_URL;
  return (
    <section
      id="december-20-runtime-overhead"
      className="mx-auto max-w-[1120px] px-5 pb-6 md:px-12"
      aria-labelledby="december-20-runtime-overhead-title"
      data-testid="december-20-runtime-overhead"
    >
      <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          20 December 2026 · synthetic runtime overhead · workspace evidence
        </p>
        <h2
          id="december-20-runtime-overhead-title"
          className="mt-2 text-2xl font-bold sm:text-3xl"
        >
          Framework overhead measured on a synthetic fixture
        </h2>
        <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
          The supplied synthetic-reference report records 16/16 local tests
          using <code>python -m unittest discover -s tests -v</code>. It
          reports zero optimizer updates and inference calls; it does not
          establish aggregate memory containment. This is a separate result
          from the environment-specific 9/16 run below.
        </p>
        <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
          A prior resource-supervisor reference suite passed 9/16 tests. Seven
          child-process cases failed before the fixture started because this
          environment’s Python launcher could not reserve page-summary memory
          under a per-process 512 MiB address-space limit. That was a startup
          failure, not evidence of OOM or memory enforcement. The reference
          result remains historical and unchanged.
        </p>
        <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
          This bounded follow-up uses five fresh processes per available
          backend on the same fixed CPU matrix fixture:
          <code className="mx-1">[2,3] × [3,2] → [2,2]</code>.
          Expected output is{" "}
          <code>[[58,64],[139,154]]</code>, computed from the explicit matrices
          in the downloadable raw record. Percentiles use nearest rank; system
          filesystem caches were not flushed.
        </p>

        <div
          className="mt-4 max-w-full overflow-x-auto overscroll-x-contain"
          role="region"
          tabIndex={0}
          aria-label="Synthetic CPU framework startup and matrix timing table"
          data-testid="runtime-overhead-table-region"
        >
          <table className="w-full min-w-[760px] border-collapse text-left text-sm leading-6">
            <caption className="px-2 py-2 text-left font-semibold text-morgan-muted">
              Fresh-process observations; milliseconds except resident memory
              (bytes). Each pair is median / p95 from five runs.
            </caption>
            <thead>
              <tr className="bg-morgan-page">
                <th scope="col" className="border border-morgan-line p-2 text-morgan-cyan">Backend</th>
                <th scope="col" className="border border-morgan-line p-2 text-morgan-cyan">Process wall</th>
                <th scope="col" className="border border-morgan-line p-2 text-morgan-cyan">Optional framework import</th>
                <th scope="col" className="border border-morgan-line p-2 text-morgan-cyan">2×3 fixture call</th>
                <th scope="col" className="border border-morgan-line p-2 text-morgan-cyan">Median observed peak RSS</th>
              </tr>
            </thead>
            <tbody>
              {freshProcessRows.map((row) => (
                <tr key={row.backend}>
                  <th scope="row" className="border border-morgan-line p-2 align-top">{row.backend}</th>
                  <td className="border border-morgan-line p-2 align-top tabular-nums">{row.startup}</td>
                  <td className="border border-morgan-line p-2 align-top tabular-nums">{row.import}</td>
                  <td className="border border-morgan-line p-2 align-top tabular-nums">{row.matmul}</td>
                  <td className="border border-morgan-line p-2 align-top tabular-nums">{row.rss}</td>
                </tr>
              ))}
              <tr>
                <th scope="row" className="border border-morgan-line p-2 align-top">NumPy</th>
                <td colSpan={4} className="border border-morgan-line p-2 align-top text-morgan-muted">
                  Unavailable: NumPy is not installed. No installation was attempted.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-sm leading-6 text-morgan-muted">
          The PyTorch process had median pre-import RSS 17,395,712 bytes and
          post-import RSS 225,632,256 bytes. These are single-process
          observations, not aggregate worker-tree memory or enforced limits.
          The PyTorch fixture-call timer includes tensor construction and the
          CPU matrix operation; the Python timer evaluates the list reference.
          This 2×3 operation is too small to support a general performance
          conclusion; its purpose is to expose startup and framework overhead.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <article className="border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
            <h3 className="font-semibold text-morgan-ink">Portable worker fixture</h3>
            <p className="mt-2">
              The standard-library child started and exited successfully.
              Observed parent startup was 171.140 ms; child entry was 161.432
              ms. Its baseline RSS was 13,459,456 bytes and observed peak RSS
              was 13,725,696 bytes after touching a 262,144-byte synthetic
              allocation. No memory cap was applied; OOM was not inferred.
              Training steps and model inference calls were both zero.
            </p>
          </article>
          <article className="border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
            <h3 className="font-semibold text-morgan-ink">Narrow arithmetic parity</h3>
            <p className="mt-2">
              For <code>Y = XWᵀ</code>, an input of shape [2,3] and fixed
              weights [2,3] produced [2,2]; a worked element is
              <code>0.5·0.25 − 1·1 + 2·(−2) = −4.875</code>. Manual Python and
              PyTorch CPU float64 outputs had maximum absolute error 0.
              Masked cross-entropy on logits [2,3,4] and labels [2,3] had
              loss 1.1975118239308558 nats per supervised token and maximum
              gradient error 2.78×10⁻¹⁷ (relative and absolute tolerance
              10⁻¹²). No model or optimizer was used.
            </p>
          </article>
        </div>

        <details className="mt-4 border-y border-morgan-line py-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Accounting checks and remaining execution blockers
          </summary>
          <div className="space-y-3 py-3 text-sm leading-6 text-morgan-muted">
            <p>
              The latest focused command passed 37/37 synthetic tests, including
              SQLite transaction crash/replay, concurrent admission, budget
              exhaustion, checkpoint rollback, interruption/resume, worker
              startup classification, arithmetic parity, and the existing
              overfit preregistration guard. Synthetic 10/25/50-step segments
              accounted for a proposed total of 500 steps and 600 seconds; no
              optimizer executed, and those values are bookkeeping fixtures,
              not measured work.
            </p>
            <p>
              <code>PORT=8081 BASE_PATH=/__mockup pnpm run build</code> passed
              the root regression with 201 Python unit tests, then typecheck
              and workspace builds. The existing generic synthetic-pilot test
              made two independent CPU runs capped at two optimizer steps each
              (four generic fixture updates total), called resume once at its
              already-completed step target (zero additional updates), and
              exercised two inference paths capped at three generated tokens.
              This was a test fixture, not AMC-001; it did not evaluate or
              retain an AMC candidate output or score.
            </p>
            <p>
              The focused suite and the root suite also each ran a synthetic
              causal-forward test: a fresh seed-44 BPE test model made two
              forward calls per suite run to compare prefix logits (four calls
              total). These were not UTF-8 overfit-example evaluations. The
              candidate entrypoint denial test refused before candidate model
              setup; candidate generation and scoring remained zero.
            </p>
            <p>
              The local SQLite prototype conservatively holds reservations and
              rejects rollback, but it is not integrated as trusted execution
              authority. Replit’s current process cgroup is not a delegated
              writable 2 GiB aggregate limit. Authenticated owner approval
              bound to the frozen registration is unavailable. Therefore
              AMC-001-OF-001 remains proposed and unapproved; no candidate
              setup, optimizer step, generation, scoring, or holdout access
              occurred. Physical energy and thermal measurements remain null.
            </p>
          </div>
        </details>

        <nav className="mt-4 flex flex-wrap gap-3" aria-label="December 20 runtime evidence downloads">
          <a
            className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
            href={`${base}evidence/data/2026-12-20-framework-overhead.json`}
          >
            Download five-run raw overhead record
          </a>
          <a
            className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
            href={`${base}evidence/data/2026-12-20-synthetic-math-equivalence.json`}
          >
            Download synthetic arithmetic comparison
          </a>
          <a
            className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
            href={`${base}evidence/data/2026-12-20-amc-current-source-manifest.v1.json`}
          >
            Inspect versioned source provenance
          </a>
          <a
            className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
            href={`${base}build-info.json`}
          >
            Inspect workspace build identity
          </a>
        </nav>
      </div>
    </section>
  );
}
