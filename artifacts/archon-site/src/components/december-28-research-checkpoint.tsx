import checkpoint from "../content/december-28-research-assimilation.json";

const baseUrl = import.meta.env.BASE_URL;

function resolveHref(href: string) {
  return href.startsWith("https://") ? href : `${baseUrl}${href}`;
}

function LinkedList({
  links,
  label,
}: {
  links: { label: string; href: string }[];
  label: string;
}) {
  return (
    <nav aria-label={label} className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {links.map((link) => (
        <a
          className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
          href={resolveHref(link.href)}
          key={`${link.href}:${link.label}`}
        >
          {link.label}
        </a>
      ))}
    </nav>
  );
}

export function LatestResearchCheckpoint() {
  return (
    <section
      className="portal-home-status"
      aria-label="Latest research checkpoint"
      data-testid="home-latest-status"
    >
      <p className="font-code text-[13px] uppercase tracking-[.14em]">
        {checkpoint.home.eyebrow}
      </p>
      <p className="mt-1 text-sm leading-5">
        <strong>{checkpoint.home.lead}</strong> {checkpoint.home.summary}
      </p>
      <LinkedList links={checkpoint.home.links} label="Latest checkpoint links" />
    </section>
  );
}

export function DecemberResearchStatus() {
  return (
    <section
      id="december-28-research-status"
      className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      aria-labelledby="december-28-research-status-title"
      data-testid="december-28-research-status"
    >
      <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          28 December 2026 · status as of the pinned reports
        </p>
        <h2 id="december-28-research-status-title" className="mt-2 text-xl font-bold sm:text-2xl">
          {checkpoint.research.heading}
        </h2>
        <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
          {checkpoint.research.intro}
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {checkpoint.research.statuses.map((item) => (
            <article className="border border-morgan-line bg-morgan-page p-4" key={item.name}>
              <h3 className="font-semibold">{item.name}</h3>
              <p className="mt-1 font-semibold text-morgan-yellow">{item.status}</p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">{item.detail}</p>
            </article>
          ))}
        </div>
        <h3 className="mt-5 text-lg font-semibold">{checkpoint.research.gateHeading}</h3>
        <ul className="mt-2 grid gap-3 md:grid-cols-3">
          {checkpoint.research.gates.map((gate) => (
            <li className="border-l-2 border-morgan-yellow pl-3 text-sm leading-6 text-morgan-muted" key={gate.title}>
              <strong className="text-morgan-ink">{gate.title}.</strong> {gate.detail}
            </li>
          ))}
        </ul>
        <LinkedList
          links={checkpoint.research.links}
          label="Pinned December research reports, proposals, manifests, and pull request"
        />
        <p className="mt-3 text-sm leading-6 text-morgan-muted">
          See the <a className="text-morgan-cyan underline underline-offset-4" href={`${baseUrl}evidence/#december-28-evidence`}>dated evidence table</a> and the
          {" "}<a className="text-morgan-cyan underline underline-offset-4" href={`${baseUrl}math/#stage05-cumulative-uncertainty`}>static synthetic Stage 05 example</a>.
        </p>
      </div>
    </section>
  );
}

export function DecemberEvidenceRecord() {
  return (
    <section
      id="december-28-evidence"
      className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      aria-labelledby="december-28-evidence-title"
      data-testid="december-28-evidence"
    >
      <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          28 December 2026 · dated evidence
        </p>
        <h2 id="december-28-evidence-title" className="mt-2 text-xl font-bold sm:text-2xl">
          {checkpoint.evidence.heading}
        </h2>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-morgan-muted">
          This record keeps the merged engineering baseline separate from the
          hardening draft. It does not validate the draft with the earlier
          website/PWA checks.
        </p>
        <div
          className="december-evidence-table-region mt-4"
          role="region"
          tabIndex={0}
          aria-label="December 27 and 28 evidence table"
        >
          <p className="december-evidence-table-hint">On narrow screens, scroll horizontally to compare all three columns.</p>
          <table className="december-evidence-table text-left text-sm leading-6">
            <caption className="mb-2 text-left text-sm text-morgan-muted">
              {checkpoint.evidence.caption}
            </caption>
            <thead>
              <tr className="border-b border-morgan-line">
                <th className="w-[20%] p-2 align-top font-semibold" scope="col">Date and source</th>
                <th className="w-[42%] p-2 align-top font-semibold" scope="col">Recorded result</th>
                <th className="w-[38%] p-2 align-top font-semibold" scope="col">Limit</th>
              </tr>
            </thead>
            <tbody>
              {checkpoint.evidence.rows.map((row) => (
                <tr className="border-b border-morgan-line" id={row.id} key={row.date}>
                  <th className="break-words p-2 align-top font-semibold" scope="row">
                    <span className="block">{row.date}</span>
                    <span className="mt-1 block break-all font-mono text-xs font-normal text-morgan-muted">
                      {row.checkpoint}
                    </span>
                    <a
                      className="mt-1 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
                      href={row.source}
                    >
                      Open source
                    </a>
                  </th>
                  <td className="break-words p-2 align-top text-morgan-muted">{row.result}</td>
                  <td className="break-words p-2 align-top text-morgan-muted">{row.limit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm leading-6 text-morgan-muted">
          {checkpoint.evidence.unknowns}
        </p>
        <LinkedList
          links={[
            { label: "Open the Research status", href: "research/#december-28-research-status" },
            { label: "Open the static Math example", href: "math/#stage05-cumulative-uncertainty" },
          ]}
          label="Related research and Math pages"
        />
      </div>
    </section>
  );
}
