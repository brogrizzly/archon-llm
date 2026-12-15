import { useState, type FormEvent, type ReactElement } from "react";
import {
  createDeviceStudyRecord,
  type DeviceStudyRecordInput,
} from "@/lib/device-study-record.mjs";

const fieldClass =
  "min-h-11 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 py-2 text-sm text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow";
const labelClass = "grid min-w-0 gap-1.5 text-sm font-semibold";

function NumberField({
  id,
  label,
  name,
  max,
  min = "0",
  step = "any",
  hint,
}: {
  id: string;
  label: string;
  name: string;
  max?: string;
  min?: string;
  step?: string;
  hint?: string;
}): ReactElement {
  return (
    <label className={labelClass} htmlFor={id}>
      {label}
      <input
        className={fieldClass}
        id={id}
        name={name}
        type="number"
        min={min}
        max={max}
        step={step}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? <span className="text-xs font-normal leading-5 text-morgan-muted" id={`${id}-hint`}>{hint}</span> : null}
    </label>
  );
}

function TextField({
  id,
  label,
  name,
  placeholder,
  pattern,
  hint,
}: {
  id: string;
  label: string;
  name: string;
  placeholder?: string;
  pattern?: string;
  hint?: string;
}): ReactElement {
  return (
    <label className={labelClass} htmlFor={id}>
      {label}
      <input
        className={fieldClass}
        id={id}
        name={name}
        type="text"
        placeholder={placeholder}
        pattern={pattern}
        maxLength={pattern ? 64 : 240}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? <span className="text-xs font-normal leading-5 text-morgan-muted" id={`${id}-hint`}>{hint}</span> : null}
    </label>
  );
}

export function DeviceStudyRecorder(): ReactElement {
  const [status, setStatus] = useState("No observations are saved or exported yet.");

  function exportRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    try {
      const form = event.currentTarget;
      const values = Object.fromEntries(new FormData(form).entries()) as DeviceStudyRecordInput;
      const record = createDeviceStudyRecord(values);
      const json = `${JSON.stringify(record, null, 2)}\n`;
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `archon-D001-device-evidence-${new Date().toISOString().replaceAll(":", "-")}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("JSON evidence exported. The form remains only in this page until you leave or clear it.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The evidence record could not be exported.");
    }
  }

  return (
    <div className="space-y-5">
      <p className="max-w-3xl text-sm leading-6 text-morgan-muted">
        D001 is a device record identifier, not proof that a phone run happened.
        Enter only observations you actually measured. Nothing is prefilled,
        stored automatically, or uploaded; JSON is created only when you export.
      </p>

      <section
        className="border border-morgan-line bg-morgan-page p-4"
        aria-labelledby="device-baseline-protocol-title"
        data-testid="device-baseline-protocol"
      >
        <h3 id="device-baseline-protocol-title" className="font-semibold">
          Proposed physical iPhone baseline · user-run only
        </h3>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-6 text-morgan-muted">
          <li>
            While online, verify and save the exact model files and hashes.
            Disconnect from the network, reopen the site, and mark offline
            verification only if the fixed local workload actually completes.
          </li>
          <li>
            Compare F32 and INT8-stored with the same prompts, decoding settings,
            workload, and verified hashes. Record at least three cold relaunches
            and three warm runs per format. Export each trial separately, retain
            failures, and summarize medians with ranges; this is descriptive, not
            a performance pass threshold.
          </li>
          <li>
            Record exact raw output agreement separately from expected-answer
            accuracy. Enter peak memory only when the browser exposes it. Record
            actual device/runtime/backend details and the observed offline state.
          </li>
          <li>
            Elapsed time and battery percentage are coarse observations, not
            joules. Never convert them to energy. A USB meter is not a direct
            measure of internal battery use.
          </li>
        </ol>
      </section>

      <div className="grid gap-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 md:grid-cols-2">
        <p><strong>Battery:</strong> record percentages as observations only; do not convert them to joules.</p>
        <p><strong>USB meter:</strong> external input energy is not the phone’s internal battery consumption.</p>
        <p><strong>Temperature:</strong> a case/surface reading is not processor temperature.</p>
        <p><strong>Unknowns:</strong> leave unavailable readings blank. Missing or zero denominators export as N/A.</p>
      </div>

      <form className="space-y-5" onSubmit={exportRecord}>
        <fieldset className="grid gap-3 border border-morgan-line p-4 sm:grid-cols-2">
          <legend className="px-2 font-semibold">Device and verified model files</legend>
          <p className="text-sm text-morgan-muted sm:col-span-2">Record F32 and INT8-stored hashes from a verified source. Stored INT8 weights may still use floating-point arithmetic.</p>
          <TextField id="device-model" label="Device model" name="deviceModel" />
          <TextField id="device-os" label="Operating system version" name="operatingSystem" />
          <TextField id="device-browser" label="Browser and version" name="browser" />
          <label className={labelClass} htmlFor="device-model-variant">
            Model variant for this run
            <select className={fieldClass} id="device-model-variant" name="modelVariant" defaultValue="">
              <option value="">Not recorded</option>
              <option value="f32">F32 reference</option>
              <option value="int8-stored">INT8-stored, compute method recorded separately</option>
              <option value="comparison">F32 / INT8 comparison</option>
            </select>
          </label>
          <TextField
            id="device-backend"
            label="Backend actually observed"
            name="backend"
            placeholder="Leave blank if not confirmed"
          />
          <label className={labelClass} htmlFor="device-offline-verification">
            Offline workload result
            <select className={fieldClass} id="device-offline-verification" name="offlineVerification" defaultValue="">
              <option value="">Not recorded</option>
              <option value="not-tested">Not tested</option>
              <option value="verified">Completed offline</option>
              <option value="failed">Failed offline</option>
            </select>
            <span className="text-xs font-normal leading-5 text-morgan-muted">
              Manual observation only; this form does not test network access.
            </span>
          </label>
          <TextField
            id="device-f32-hash"
            label="F32 model SHA-256"
            name="f32ModelSha256"
            placeholder="64 hexadecimal characters"
            pattern="[A-Fa-f0-9]{64}"
          />
          <TextField
            id="device-int8-hash"
            label="INT8-stored model SHA-256"
            name="int8StoredModelSha256"
            placeholder="64 hexadecimal characters"
            pattern="[A-Fa-f0-9]{64}"
          />
          <TextField id="device-workload" label="Workload or fixture identifier" name="workload" />
        </fieldset>

        <fieldset className="grid gap-3 border border-morgan-line p-4 sm:grid-cols-2">
          <legend className="px-2 font-semibold">Performance observations · one exported record per trial</legend>
          <label className={labelClass} htmlFor="device-trial-phase">
            Trial phase
            <select className={fieldClass} id="device-trial-phase" name="trialPhase" defaultValue="">
              <option value="">Not recorded</option>
              <option value="cold">Cold relaunch</option>
              <option value="warm">Warm run</option>
            </select>
          </label>
          <NumberField
            id="device-trial-index"
            label="Trial number"
            name="trialIndex"
            min="1"
            step="1"
            hint="Enter this with a cold or warm trial phase."
          />
          <NumberField
            id="device-elapsed"
            label="Measured elapsed seconds for this trial"
            name="elapsedSeconds"
            hint="Keep each sample; summarize median and range across exported records."
          />
          <NumberField id="device-bytes" label="Measured bytes processed" name="bytesProcessed" step="1" />
          <NumberField id="device-memory" label="Peak memory in MiB" name="peakMemoryMiB" />
          <NumberField id="device-correct-complete" label="Raw-correct complete answers" name="completeAnswersCorrect" step="1" />
          <NumberField id="device-total-complete" label="Complete answers attempted" name="completeAnswersTotal" step="1" />
          <div className="rounded-sm border border-morgan-line bg-morgan-page p-3 text-sm leading-6 text-morgan-muted sm:col-span-2" aria-live="polite">
            Ratios are computed only from entered observations: correct complete answers/second, bytes/second, correct complete answers/MiB, and correct complete answers/measured joule. A missing or zero denominator is N/A.
          </div>
        </fieldset>

        <details className="border border-morgan-line p-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Separate raw, MathCore, rejection, abstention, and correction counts
          </summary>
          <p className="my-3 text-sm leading-6 text-morgan-muted">
            These fields are manual evidence, not connected gates. Leave a category blank unless the corresponding result was actually recorded. A corrected answer is not counted as a raw model-correct answer.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberField id="device-raw-correct" label="Raw model answers correct" name="rawAnswersCorrect" step="1" />
            <NumberField id="device-raw-total" label="Raw model answers scored" name="rawAnswersTotal" step="1" />
            <NumberField id="device-output-matches" label="Exact raw outputs matched across formats" name="outputAgreementMatches" step="1" />
            <NumberField id="device-output-compared" label="Paired raw outputs compared" name="outputAgreementCompared" step="1" />
            <NumberField id="device-mathcore-passed" label="MathCore checks passed" name="mathCorePassed" step="1" />
            <NumberField id="device-mathcore-total" label="MathCore checks performed" name="mathCoreChecks" step="1" />
            <NumberField id="device-proofgate-rejected" label="ProofGate rejections" name="proofGateRejections" step="1" />
            <NumberField id="device-abstentions" label="Model abstentions" name="modelAbstentions" step="1" />
            <NumberField id="device-corrections" label="Corrected outputs" name="correctedOutputs" step="1" />
          </div>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            Output agreement is a text-match measure, not accuracy. Enter these
            two counts only for a matched F32 / INT8-stored comparison.
          </p>
        </details>

        <fieldset className="grid gap-3 border border-morgan-line p-4 sm:grid-cols-2">
          <legend className="px-2 font-semibold">Manual environment observations</legend>
          <NumberField id="device-battery-start" label="Starting battery (%)" name="batteryStartPercent" max="100" />
          <NumberField id="device-battery-end" label="Ending battery (%)" name="batteryEndPercent" max="100" />
          <NumberField id="device-ambient-c" label="Ambient temperature (°C), if measured" name="ambientTemperatureC" />
          <TextField id="device-ambient-notes" label="Ambient conditions" name="ambientNotes" placeholder="Brightness, audio, external power, room conditions" />
          <NumberField id="device-surface-c" label="Device surface temperature (°C), if measured" name="surfaceTemperatureC" />
          <TextField id="device-surface-notes" label="Surface observation method" name="surfaceTemperatureNotes" placeholder="Instrument or manual observation; never processor temperature" />
          <label className={labelClass} htmlFor="device-energy-scope">
            Measured energy scope
            <select className={fieldClass} id="device-energy-scope" name="energyScope" defaultValue="">
              <option value="">Not recorded</option>
              <option value="phone-internal-direct">Phone-internal direct measurement</option>
              <option value="usb-input">External USB input meter</option>
              <option value="other">Other instrumented scope</option>
            </select>
          </label>
          <NumberField id="device-joules" label="Directly measured energy (J), if available" name="measuredJoules" />
          <TextField id="device-energy-method" label="Energy instrument and method" name="energyMethod" />
          <label className={`${labelClass} sm:col-span-2`} htmlFor="device-notes">
            Session notes and failures
            <textarea className={`${fieldClass} min-h-24`} id="device-notes" name="notes" maxLength={2000} />
          </label>
        </fieldset>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            className="inline-flex min-h-12 items-center justify-center border border-morgan-yellow bg-morgan-yellow px-5 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-morgan-yellow"
            type="submit"
            data-testid="device-study-export"
          >
            Export JSON evidence
          </button>
          <button
            className="inline-flex min-h-12 items-center justify-center border border-morgan-line px-5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            type="reset"
            onClick={() => setStatus("Form cleared. No observations are saved.")}
          >
            Clear form
          </button>
          <p className="text-sm text-morgan-muted" role="status" aria-live="polite" data-testid="device-study-status">
            {status}
          </p>
        </div>
      </form>

      <section
        id="training-history"
        className="scroll-mt-32 border-t border-morgan-line pt-5"
        aria-labelledby="device-training-history-title"
        data-testid="device-training-history"
      >
        <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">
          Dated training evidence · direct UTF-8
        </p>
        <h3 id="device-training-history-title" className="mt-2 text-xl font-bold">
          Keep raw model results separate from guarded outcomes
        </h3>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
          Historical held-out complete-pair scores were seed 11: 5/10, seed 22:
          2/10, seed 33: 3/10, seed 44: 4/10, seed 55: 7/10, and seed 66:
          4/10. All six missed the preregistered 9/10 target. Seed 55’s
          December 12 reproduction exactly matched its historical start,
          selected, and selection-record hashes; it did not score the held-out
          set again.
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
          The newer 11-seed report is development-only validation evidence:
          395/528 exact raw answers, 132/264 complete pairs, and 2 numeric
          outputs where the target was unknown. MathCore validation, ProofGate
          rejection, abstention, and corrected-output counts were not part of
          that model evaluation. Do not count the validation split as a fresh
          test.
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a
            className="min-h-11 text-morgan-cyan underline underline-offset-4"
            href={`${import.meta.env.BASE_URL}evidence/#current-research-plan`}
          >
            Open the current plan and per-seed scope
          </a>
          <a
            className="min-h-11 text-morgan-cyan underline underline-offset-4"
            href={`${import.meta.env.BASE_URL}evidence/data/2026-12-13-eleven-seed-validation-results.json`}
          >
            Download validation results and failures
          </a>
        </p>
      </section>
    </div>
  );
}
