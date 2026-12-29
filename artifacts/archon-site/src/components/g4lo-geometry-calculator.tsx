import {
  calculateG4loDisplacementFixture,
  G4LO_DISPLACEMENT_FIXTURE,
} from "@workspace/archon-inference/browser";
import { useState } from "react";
import { useAccessibilityPreferences } from "./accessibility-settings";
import { getG4loCopy } from "./g4lo-copy";

function parseCoordinate(value: string, limit: number, copy: ReturnType<typeof getG4loCopy>) {
  if (!value.trim()) return { error: copy.emptyError };
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return { error: copy.finiteError };
  if (Math.abs(parsed) > limit) return { error: copy.rangeError };
  if (Math.abs(parsed * 1_000_000 - Math.round(parsed * 1_000_000)) > 1e-7) {
    return { error: copy.precisionError };
  }
  return { value: parsed };
}

export function HomeG4loGeometryCalculator() {
  const { language, mathDisplay } = useAccessibilityPreferences();
  const copy = getG4loCopy(language);
  const [horizontal, setHorizontal] = useState("3");
  const [vertical, setVertical] = useState("4");
  const parsedHorizontal = parseCoordinate(
    horizontal,
    G4LO_DISPLACEMENT_FIXTURE.maximumAbsoluteInput,
    copy,
  );
  const parsedVertical = parseCoordinate(
    vertical,
    G4LO_DISPLACEMENT_FIXTURE.maximumAbsoluteInput,
    copy,
  );
  const error = parsedHorizontal.error ?? parsedVertical.error;
  const fixture =
    parsedHorizontal.value !== undefined && parsedVertical.value !== undefined
      ? calculateG4loDisplacementFixture(parsedHorizontal.value, parsedVertical.value)
      : null;

  return (
    <section
      id="g4lo-math"
      className="mx-auto my-10 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      lang={language}
      aria-labelledby="home-g4lo-title"
      data-testid="home-g4lo-calculator"
    >
      <div className="rounded-sm border border-morgan-coral/60 bg-morgan-page p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-coral">
          G4LO · independent geometry check
        </p>
        <h2 id="home-g4lo-title" className="mt-2 font-editorial text-3xl leading-tight sm:text-4xl">
          {copy.title}
        </h2>
        <p className="mt-3 max-w-3xl text-base leading-7 text-morgan-muted">{copy.intro}</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-semibold" htmlFor="home-g4lo-x">
            {copy.xLabel}
            <input
              id="home-g4lo-x"
              className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 font-code text-base"
              type="number"
              inputMode="decimal"
              step="any"
              value={horizontal}
              onChange={(event) => setHorizontal(event.currentTarget.value)}
              aria-describedby="home-g4lo-help"
              data-testid="home-g4lo-x"
            />
          </label>
          <label className="grid gap-2 text-sm font-semibold" htmlFor="home-g4lo-y">
            {copy.yLabel}
            <input
              id="home-g4lo-y"
              className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 font-code text-base"
              type="number"
              inputMode="decimal"
              step="any"
              value={vertical}
              onChange={(event) => setVertical(event.currentTarget.value)}
              aria-describedby="home-g4lo-help"
              data-testid="home-g4lo-y"
            />
          </label>
        </div>
        <p id="home-g4lo-help" className="mt-3 text-sm leading-6 text-morgan-muted">
          {copy.coordinateHelp} {copy.scalesDetails}
        </p>
        <h3 className="mt-5 font-code text-xs uppercase tracking-[.12em]">{copy.equationTitle}</h3>
        {mathDisplay === "equation" ? (
          <div
            className="mt-2 max-w-full overflow-x-auto rounded-sm border border-morgan-line p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            tabIndex={0}
            role="region"
            aria-label={copy.equationAria}
            data-testid="home-g4lo-equation"
          >
            <p className="min-w-max whitespace-nowrap font-code text-base">
              D = √[(Δx / 1 m)² + (Δy / 1 m)² + (Δt / 1 t-unit)² + (Δd / 1 d-unit)² + (Δa / 1 a-unit)² + (Δe / 1 e-unit)²]
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm leading-6 text-morgan-muted">{copy.equationWords}</p>
        )}
        {error ? (
          <p className="mt-4 text-sm font-semibold text-morgan-coral" role="alert" data-testid="home-g4lo-error">
            {error}
          </p>
        ) : null}
        <div
          className="mt-5 rounded-sm border border-morgan-line bg-morgan-ink/5 p-4"
          aria-live="polite"
          aria-atomic="true"
          data-testid="home-g4lo-result"
        >
          <p className="font-code text-xs uppercase tracking-[.12em]">{copy.calculation}</p>
          <p className="mt-2 text-base font-semibold">
            {copy.denominator}:{" "}
            <output className="font-code text-2xl" data-testid="home-g4lo-denominator">
              {fixture ? fixture.denominator : "—"}
            </output>
          </p>
          {fixture?.isNoOp ? <p className="mt-2 text-sm">{copy.zeroDetails}</p> : null}
          <p className="mt-2 text-sm leading-6 text-morgan-muted">{copy.workedExample}</p>
        </div>
        <details className="mt-4 text-sm leading-6">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.unresolvedDetailsTitle}</summary>
          <p className="mt-2 text-morgan-muted">{copy.unresolved}</p>
          <p className="mt-2 text-morgan-muted">{copy.fixtureEvidence}</p>
        </details>
        <p lang="en" className="mt-4 text-sm leading-6 text-morgan-muted">
          The geometry result is calculated independently of the model. A local model comparison is available in the{" "}
          <a className="font-semibold underline underline-offset-4" href={`${import.meta.env.BASE_URL}labs/#benchmark-lab`}>
            Device Lab
          </a>
          ; it does not change this result.
        </p>
      </div>
    </section>
  );
}
