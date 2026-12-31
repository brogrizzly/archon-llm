import { useEffect, useRef, useState } from "react";
import copy from "@/content/int4-research-copy.json";

function formatRawBytes(parameterCount: number, bitsPerParameter: number) {
  const byteCount = Math.ceil((parameterCount * bitsPerParameter) / 8);
  return `${new Intl.NumberFormat("en-US").format(byteCount)} B`;
}

function toHexNibble(value: number) {
  return value.toString(16).toUpperCase();
}

export function Int4ResearchExplainer() {
  const sectionRef = useRef<HTMLElement>(null);
  const [high, setHigh] = useState(copy.packingDefaultHigh);
  const [low, setLow] = useState(copy.packingDefaultLow);
  const packedByte = (high << 4) | low;
  const byteHex = packedByte.toString(16).toUpperCase().padStart(2, "0");
  const byteBits = packedByte.toString(2).padStart(8, "0");

  useEffect(() => {
    if (!window.location.hash) return;
    let targetId: string;
    try {
      targetId = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(targetId);
    if (!target || !sectionRef.current?.contains(target)) return;

    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    window.requestAnimationFrame(() => {
      target.scrollIntoView({ block: "start", behavior: "auto" });
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  }, []);

  return (
    <section
      ref={sectionRef}
      id="int4-research-checkpoint"
      tabIndex={-1}
      className="mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-8 md:px-12"
      aria-labelledby="int4-research-title"
      data-testid="int4-research-explainer"
    >
      <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          {copy.eyebrow}
        </p>
        <h2 id="int4-research-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          {copy.heading}
        </h2>
        <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">{copy.intro}</p>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <blockquote className="border-l-2 border-morgan-coral bg-morgan-page p-4">
            <p className="font-code text-xs uppercase tracking-wide text-morgan-coral">
              Central research question
            </p>
            <p className="mt-2 text-base font-semibold leading-7">{copy.centralQuestion}</p>
          </blockquote>
          <blockquote className="border-l-2 border-morgan-cyan bg-morgan-page p-4">
            <p className="font-code text-xs uppercase tracking-wide text-morgan-cyan">
              Secondary question
            </p>
            <p className="mt-2 text-base font-semibold leading-7">{copy.secondaryQuestion}</p>
          </blockquote>
        </div>

        <p className="mt-4 border-l-2 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
          {copy.status}
        </p>

        <details className="mt-5 border-y border-morgan-line py-2">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
            {copy.controlTrack.heading}
          </summary>
          <p className="pb-3 text-sm leading-6 text-morgan-muted">{copy.controlTrack.summary}</p>
          <ul className="grid gap-3 pb-3 md:grid-cols-2">
            {copy.controlTrack.candidates.map((candidate) => (
              <li className="border border-morgan-line p-4" key={candidate.name}>
                <h3 className="font-semibold">{candidate.name}</h3>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">{candidate.details}</p>
              </li>
            ))}
          </ul>
        </details>

        <section className="mt-5 border border-morgan-line bg-morgan-page p-4 sm:p-5" aria-labelledby="int4-archon-track-title">
          <h3 id="int4-archon-track-title" className="text-lg font-bold">
            {copy.archonTrack.heading}
          </h3>
          <p className="mt-2 text-sm leading-6 text-morgan-muted">{copy.archonTrack.summary}</p>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">{copy.archonTrack.variants}</p>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">{copy.archonTrack.fairness}</p>
        </section>

        <details className="mt-5 border-y border-morgan-line py-2">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
            {copy.pipelineHeading}
          </summary>
          <ol className="list-decimal space-y-2 py-3 pl-6 text-sm leading-6 text-morgan-muted">
            {copy.pipeline.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </details>

        <details className="mt-4 border-y border-morgan-line py-2">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
            {copy.examplesHeading}
          </summary>
          <ul className="list-disc space-y-2 py-3 pl-6 text-sm leading-6 text-morgan-muted">
            {copy.examples.map((example) => <li key={example}>{example}</li>)}
          </ul>
          <p className="pb-3 text-sm leading-6 text-morgan-muted">{copy.referenceCaveat}</p>
        </details>

        <section
          id="int4-packing"
          tabIndex={-1}
          className="mt-6 border border-morgan-cyan/60 bg-morgan-page p-4 sm:p-5"
          aria-labelledby="int4-packing-title"
          data-testid="int4-packing-explainer"
        >
          <h3 id="int4-packing-title" className="text-lg font-bold">{copy.packingHeading}</h3>
          <p className="mt-2 text-sm leading-6 text-morgan-muted">{copy.packingIntro}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold" htmlFor="int4-high-nibble">
              {copy.packingHighLabel}: <output>{high} (0x{toHexNibble(high)})</output>
              <input
                id="int4-high-nibble"
                type="number"
                min="0"
                max="15"
                step="1"
                value={high}
                onChange={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  if (Number.isInteger(value) && value >= 0 && value <= 15) setHigh(value);
                }}
                aria-describedby="int4-packing-help"
                className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-panel px-3 text-base"
                data-testid="int4-high-nibble"
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold" htmlFor="int4-low-nibble">
              {copy.packingLowLabel}: <output>{low} (0x{toHexNibble(low)})</output>
              <input
                id="int4-low-nibble"
                type="number"
                min="0"
                max="15"
                step="1"
                value={low}
                onChange={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  if (Number.isInteger(value) && value >= 0 && value <= 15) setLow(value);
                }}
                aria-describedby="int4-packing-help"
                className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-panel px-3 text-base"
                data-testid="int4-low-nibble"
              />
            </label>
          </div>
          <p id="int4-packing-help" className="mt-3 font-code text-sm text-morgan-cyan">
            {copy.packingFormula}
          </p>
          <output
            className="mt-3 block rounded-sm border border-morgan-line p-4 font-code text-lg font-bold"
            aria-live="polite"
            data-testid="int4-packed-byte"
          >
            Packed byte: 0x{byteHex} · binary {byteBits}
          </output>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">{copy.packingExampleNote}</p>
          <p className="mt-2 font-code text-sm text-morgan-cyan">{copy.affineFormula}</p>
        </section>

        <section className="mt-6" aria-labelledby="int4-storage-title">
          <h3 id="int4-storage-title" className="text-lg font-bold">{copy.storageHeading}</h3>
          <p className="mt-2 text-sm leading-6 text-morgan-muted">{copy.storageIntro}</p>
          <div
            className="mt-3 max-w-full overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            role="region"
            aria-label="Theoretical raw weight bytes by parameter count and format"
            tabIndex={0}
          >
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <caption className="sr-only">Theoretical raw weight bytes, excluding quantization and runtime overhead</caption>
              <thead>
                <tr className="border-b border-morgan-line">
                  <th scope="col" className="p-3">Parameter count</th>
                  {copy.storageFormats.map((format) => (
                    <th scope="col" className="p-3" key={format.label}>{format.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {copy.storageCounts.map((row) => (
                  <tr className="border-b border-morgan-line" key={row.parameters}>
                    <th scope="row" className="p-3 font-semibold">{row.label}</th>
                    {copy.storageFormats.map((format) => (
                      <td className="p-3 font-code" key={format.label}>
                        {formatRawBytes(row.parameters, format.bits)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">{copy.storageExclusions}</p>
        </section>

        <details className="mt-5 border-y border-morgan-line py-2">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
            {copy.measurementHeading}
          </summary>
          <ul className="list-disc space-y-2 py-3 pl-6 text-sm leading-6 text-morgan-muted">
            {copy.measurements.map((measurement) => <li key={measurement}>{measurement}</li>)}
          </ul>
          <p className="pb-3 text-sm leading-6 text-morgan-muted">{copy.governanceNote}</p>
          <p className="pb-3 text-sm leading-6 text-morgan-coral">{copy.limitsNote}</p>
        </details>

        <p className="mt-4 text-sm leading-6 text-morgan-muted">
          <a
            className="underline underline-offset-4"
            href="https://github.com/brogrizzly/archon-llm/blob/main/docs/research/archon-int4-research-directions-2026-12-08.md"
            target="_blank"
            rel="noreferrer"
          >
            Read the dated INT4 research checkpoint
          </a>
        </p>
      </div>
    </section>
  );
}
