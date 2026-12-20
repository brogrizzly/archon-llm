import { useState } from "react";

type CalculatorValues = {
  completeAnswers: string;
  elapsedSeconds: string;
  peakMemoryMiB: string;
  measuredJoules: string;
};

function parseNonnegativeNumber(value: string, integer = false): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || (integer && !Number.isInteger(parsed))) {
    return null;
  }
  return parsed;
}

function formatRate(
  completeAnswers: number | null,
  denominator: number | null,
  unit: string,
): string {
  if (
    completeAnswers === null ||
    denominator === null ||
    denominator <= 0
  ) {
    return "N/A";
  }
  return `${(completeAnswers / denominator).toFixed(3)} answers/${unit}`;
}

export function EfficiencyCalculator() {
  const [values, setValues] = useState<CalculatorValues>({
    completeAnswers: "",
    elapsedSeconds: "",
    peakMemoryMiB: "",
    measuredJoules: "",
  });

  const completeAnswers = parseNonnegativeNumber(values.completeAnswers, true);
  const elapsedSeconds = parseNonnegativeNumber(values.elapsedSeconds);
  const peakMemoryMiB = parseNonnegativeNumber(values.peakMemoryMiB);
  const measuredJoules = parseNonnegativeNumber(values.measuredJoules);

  const update = (key: keyof CalculatorValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const fields: Array<{
    key: keyof CalculatorValues;
    label: string;
    testId: string;
    step: "1" | "any";
  }> = [
    {
      key: "completeAnswers",
      label: "Correct complete answers",
      testId: "input-efficiency-correct-answers",
      step: "1",
    },
    {
      key: "elapsedSeconds",
      label: "Measured elapsed seconds",
      testId: "input-efficiency-elapsed-seconds",
      step: "any",
    },
    {
      key: "peakMemoryMiB",
      label: "Measured peak memory in MiB",
      testId: "input-efficiency-peak-memory",
      step: "any",
    },
    {
      key: "measuredJoules",
      label: "Measured energy in joules",
      testId: "input-efficiency-measured-joules",
      step: "any",
    },
  ];

  return (
    <section
      id="efficiency-calculator"
      className="rounded-lg border border-morgan-line bg-[#0b0e11] p-5 text-[#f4f4f4] sm:p-6"
      aria-labelledby="efficiency-calculator-title"
      data-testid="efficiency-calculator"
    >
      <h3
        id="efficiency-calculator-title"
        className="font-editorial text-xl text-[#fff28a]"
      >
        Illustrative efficiency calculator
      </h3>
      <p id="efficiency-input-note" className="mt-2 max-w-3xl text-sm leading-6">
        Enter values from one measured workload. Leave unknown values blank.
        Nothing is prefilled, saved, estimated, or converted into joules.
      </p>

      <fieldset className="mt-5 grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Measured workload inputs</legend>
        {fields.map(({ key, label, testId, step }) => (
          <label key={key} className="grid gap-1.5 text-sm font-semibold">
            <span>{label}</span>
            <input
              type="number"
              min="0"
              step={step}
              inputMode={step === "1" ? "numeric" : "decimal"}
              value={values[key]}
              onChange={(event) => update(key, event.currentTarget.value)}
              aria-describedby="efficiency-input-note"
              className="min-h-11 rounded border border-[#aebac2] bg-[#111a20] px-3 py-2 text-base font-normal text-white focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#fff28a]"
              data-testid={testId}
            />
          </label>
        ))}
      </fieldset>

      <dl
        className="mt-6 grid gap-3 sm:grid-cols-3"
        aria-live="polite"
        aria-atomic="true"
        data-testid="efficiency-calculator-results"
      >
        <div className="rounded border border-[#546a76] bg-[#10212b] p-3">
          <dt className="text-sm font-semibold">Correct answers per second</dt>
          <dd className="mt-1 font-mono text-lg text-[#fff28a]">
            <output data-testid="metric-time-efficiency">
              {formatRate(completeAnswers, elapsedSeconds, "s")}
            </output>
          </dd>
        </div>
        <div className="rounded border border-[#546a76] bg-[#10212b] p-3">
          <dt className="text-sm font-semibold">Correct answers per MiB</dt>
          <dd className="mt-1 font-mono text-lg text-[#fff28a]">
            <output data-testid="metric-memory-efficiency">
              {formatRate(completeAnswers, peakMemoryMiB, "MiB")}
            </output>
          </dd>
        </div>
        <div className="rounded border border-[#546a76] bg-[#10212b] p-3">
          <dt className="text-sm font-semibold">Correct answers per measured joule</dt>
          <dd className="mt-1 font-mono text-lg text-[#fff28a]">
            <output data-testid="metric-energy-efficiency">
              {formatRate(completeAnswers, measuredJoules, "J")}
            </output>
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-sm leading-6">
        A missing or zero denominator is shown as <strong>N/A</strong>. Memory
        efficiency is specific to the entered workload, not a general
        performance score. Battery percentage and elapsed time do not establish
        joules.
      </p>
    </section>
  );
}
