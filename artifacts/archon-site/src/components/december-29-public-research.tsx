import research from "@/content/december-29-public-research.json";
import { useAccessibilityPreferences } from "./accessibility-settings";
import { december29HomeCopy } from "./december-29-home-copy";

const baseUrl = import.meta.env.BASE_URL;

function resolveHref(href: string) {
  return href.startsWith("https://") ? href : `${baseUrl}${href}`;
}

function SourceLinks({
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
  const { language } = useAccessibilityPreferences();
  const copy = december29HomeCopy[language];
  return (
    <section
      className="portal-home-status"
      lang={language}
      aria-labelledby="home-december-29-title"
      data-testid="home-latest-status"
    >
      <p className="font-code text-[13px] uppercase tracking-[.14em]">{copy.eyebrow}</p>
      <h2 id="home-december-29-title" className="portal-research-card-title mt-1 font-bold">
        {copy.title}
      </h2>
      {copy.summary.map((sentence) => (
        <p className="mt-1 text-sm leading-5" key={sentence}>
          {sentence}
        </p>
      ))}
      <figure className="home-research-graphic">
        <a
          href={resolveHref(research.home.graphic.src)}
          aria-label={copy.imageOpenLabel}
        >
          <img
            src={resolveHref(research.home.graphic.src)}
            width={research.home.graphic.width}
            height={research.home.graphic.height}
            alt={copy.imageAlt}
            loading="lazy"
            decoding="async"
          />
        </a>
      </figure>
      <p className="mt-2 text-xs leading-5 text-morgan-muted">{copy.imageLanguageNote}</p>
      <details>
        <summary>{copy.readAsTextLabel}</summary>
        <ul>
          {research.research.arms.map((arm) => (
            <li key={arm.id}>
              {arm.id} · <span lang="en">{arm.name}</span>: {copy.priorLoss} {arm.priorLoss.toFixed(4)}, {copy.newLoss}{" "}
              {arm.newLoss.toFixed(4)}, {copy.retained} {arm.accepted}/
              {arm.attempted}
            </li>
          ))}
        </ul>
        {copy.notes.map((note) => (
          <p className="text-sm leading-5" key={note}>
            {note}
          </p>
        ))}
      </details>
      <nav aria-label={copy.linksLabel}>
        {[
          { ...research.home.researchLink, label: copy.researchLink },
          { ...research.home.evidenceLink, label: copy.evidenceLink },
        ].map((link) => (
          <a
            className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
            href={resolveHref(link.href)}
            key={link.href}
          >
            {link.label}
          </a>
        ))}
      </nav>
    </section>
  );
}
function ParetoScatter() {
  const width = 360;
  const height = 310;
  const left = 54;
  const right = 18;
  const top = 28;
  const bottom = 252;
  const xMin = 0.1;
  const xMax = 0.4;
  const yMin = 0.1;
  const yMax = 0.35;
  const x = (value: number) => left + ((value - xMin) / (xMax - xMin)) * (width - left - right);
  const y = (value: number) => top + ((yMax - value) / (yMax - yMin)) * (bottom - top);
  const retentionX = x(research.research.priorLossLimit);
  const xTicks = [0.1, 0.16, 0.25, 0.4];
  const yTicks = [0.1, 0.2, 0.3, 0.35];

  return (
    <figure className="mt-4 border border-morgan-line bg-morgan-page p-3 sm:p-4">
      <svg
        className="mx-auto h-auto w-full max-w-[36rem] text-morgan-ink"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby="stage05-pareto-plot-title stage05-pareto-plot-description"
        data-testid="stage05-pareto-scatter"
      >
        <title id="stage05-pareto-plot-title">
          Provisional two-loss view of the four one-seed synthetic arms
        </title>
        <desc id="stage05-pareto-plot-description">
          Lower prior-task loss is farther left and lower new-task loss is lower on the chart.
          The dashed vertical line marks the prior-loss limit of 0.16. Square points A and B
          accepted 12 of 12 updates and fail that limit. Circle points C and D accepted 7 of 12
          and satisfy the loss limit, but both lack the per-update risk measurement required by
          the full gate.
        </desc>
        {yTicks.map((tick) => (
          <g key={`y-${tick}`}>
            <line
              x1={left}
              x2={width - right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--portal-line)"
              strokeOpacity="0.5"
            />
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="currentColor">
              {tick.toFixed(2)}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <g key={`x-${tick}`}>
            <line
              x1={x(tick)}
              x2={x(tick)}
              y1={top}
              y2={bottom}
              stroke="var(--portal-line)"
              strokeOpacity="0.35"
            />
            <text x={x(tick)} y={bottom + 17} textAnchor="middle" fontSize="11" fill="currentColor">
              {tick.toFixed(2)}
            </text>
          </g>
        ))}
        <line x1={left} x2={width - right} y1={bottom} y2={bottom} stroke="currentColor" />
        <line x1={left} x2={left} y1={top} y2={bottom} stroke="currentColor" />
        <line
          x1={retentionX}
          x2={retentionX}
          y1={top}
          y2={bottom}
          stroke="var(--portal-accent)"
          strokeWidth="2"
          strokeDasharray="7 5"
        />
        <text
          x={retentionX + 4}
          y={top + 10}
          fontSize="10"
          fill="var(--portal-accent)"
        >
          prior limit .16
        </text>
        <text
          x={(left + width - right) / 2}
          y={height - 9}
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
        >
          Prior-task squared loss · lower is better
        </text>
        <text
          x="15"
          y={(top + bottom) / 2}
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
          transform={`rotate(-90 15 ${(top + bottom) / 2})`}
        >
          New-task loss · lower is better
        </text>
        {research.research.arms.map((arm) => {
          const cx = x(arm.priorLoss);
          const cy = y(arm.newLoss);
          const labelOffsets: Record<string, [number, number]> = {
            A: [-14, -8],
            B: [8, 13],
            C: [-15, -8],
            D: [8, 15],
          };
          const [labelX, labelY] = labelOffsets[arm.id] ?? [8, -8];
          return (
            <g key={arm.id}>
              <title>
                {`Arm ${arm.id}, ${arm.name}: prior loss ${arm.priorLoss}, new loss ${arm.newLoss}, ${arm.accepted} of ${arm.attempted} accepted`}
              </title>
              {arm.accepted === 12 ? (
                <rect
                  x={cx - 6}
                  y={cy - 6}
                  width="12"
                  height="12"
                  fill="var(--portal-page)"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              ) : (
                <circle
                  cx={cx}
                  cy={cy}
                  r="6"
                  fill="var(--portal-page)"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              )}
              <text x={cx + labelX} y={cy + labelY} fontSize="12" fontWeight="700" fill="currentColor">
                {arm.id}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-morgan-muted" aria-hidden="true">
        <span>□ A/B · 12 accepted</span>
        <span>○ C/D · 7 accepted</span>
      </div>
      <figcaption className="mt-2 text-sm leading-6 text-morgan-muted">
        Provisional loss-only view from the existing synthetic results. C and D are nondominated
        within the matched seven-accepted group; the complete gate selects none because per-update
        risk is missing. The table below provides the exact rounded values.
      </figcaption>
    </figure>
  );
}

function ArmResultsTable() {
  return (
    <div className="mt-3">
      <table className="w-full table-fixed border-collapse text-left text-xs leading-5 sm:text-sm">
        <caption className="mb-2 text-left text-sm text-morgan-muted">
          One seed; synthetic squared-loss values rounded to four decimals. A/B and C/D are
          separate accepted-count cohorts.
        </caption>
        <thead>
          <tr className="border-b border-morgan-line">
            <th className="w-[12%] p-2" scope="col">Arm</th>
            <th className="w-[28%] p-2" scope="col">Prior loss</th>
            <th className="w-[28%] p-2" scope="col">New loss</th>
            <th className="w-[32%] p-2" scope="col">Accepted</th>
          </tr>
        </thead>
        <tbody>
          {research.research.arms.map((arm) => (
            <tr className="border-b border-morgan-line" key={arm.id}>
              <th className="p-2 font-semibold" scope="row">
                <span className="block">{arm.id}</span>
                <span className="block font-normal text-morgan-muted">{arm.name}</span>
              </th>
              <td className="break-all p-2 tabular-nums">{arm.priorLoss.toFixed(4)}</td>
              <td className="break-all p-2 tabular-nums">{arm.newLoss.toFixed(4)}</td>
              <td className="p-2 tabular-nums">{arm.accepted}/{arm.attempted}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function December29ResearchStatus() {
  return (
    <section
      id="december-29-research-status"
      className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      aria-labelledby="december-29-research-status-title"
      data-testid="december-29-research-status"
    >
      <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          {research.research.eyebrow}
        </p>
        <h2 id="december-29-research-status-title" className="mt-2 text-xl font-bold sm:text-2xl">
          {research.research.heading}
        </h2>
        <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">{research.research.intro}</p>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-morgan-muted">{research.research.scope}</p>
        <p className="mt-3 text-sm leading-6">
          Fixed prior-loss limit: <strong>{research.research.priorLossLimit.toFixed(2)}</strong>,
          based on anchor loss {research.research.anchorPriorLoss.toFixed(4)} plus registered
          slack {research.research.registeredSlack.toFixed(4)}.
        </p>
        <ParetoScatter />
        <ArmResultsTable />
        <p className="mt-4 border-t border-morgan-line pt-3 text-sm leading-6">
          {research.research.provisionalResult}
        </p>
        <p className="mt-2 text-sm leading-6 text-morgan-muted">
          {research.research.fullGateResult}
        </p>
        <details className="mt-4 border-t border-morgan-line pt-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            Open the post hoc grid and remaining unknowns
          </summary>
          <div className="space-y-2 pt-2 text-sm leading-6 text-morgan-muted">
            <p>{research.research.gridResult}</p>
            <p>{research.research.unknowns}</p>
          </div>
        </details>
        <SourceLinks links={research.research.sourceLinks} label="Pinned December 29 research reports and evidence" />
        <p className="mt-3 text-sm leading-6 text-morgan-muted">
          Continue to the{" "}
          <a
            className="text-morgan-cyan underline underline-offset-4"
            href={`${baseUrl}evidence/#december-29-evidence`}
          >
            dated Evidence record
          </a>
          {" "}or the{" "}
          <a
            className="text-morgan-cyan underline underline-offset-4"
            href={`${baseUrl}math/#stage05-pareto-math`}
          >
            Math formulas and citations
          </a>
          .
        </p>
      </div>
    </section>
  );
}

export function December29EvidenceRecord() {
  return (
    <section
      id="december-29-evidence"
      className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      aria-labelledby="december-29-evidence-title"
      data-testid="december-29-evidence"
    >
      <div className="december-29-evidence-card border border-morgan-line bg-morgan-panel p-2 sm:p-3">
        <details>
          <summary className="december-29-evidence-summary flex min-h-11 cursor-pointer items-center">
            <h2 id="december-29-evidence-title">{research.evidence.heading}</h2>
          </summary>
          <div className="space-y-2 border-t border-morgan-line pt-3 text-sm leading-6 text-morgan-muted">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">{research.evidence.eyebrow}</p>
            <p>{research.evidence.summary}</p>
            <p>{research.evidence.result}</p>
            <p>{research.evidence.limits}</p>
            <SourceLinks links={research.evidence.sourceLinks} label="Pinned December 29 evidence files and pull requests" />
            <SourceLinks links={research.evidence.crossLinks} label="December 29 research page cross-links" />
          </div>
        </details>
      </div>
    </section>
  );
}
