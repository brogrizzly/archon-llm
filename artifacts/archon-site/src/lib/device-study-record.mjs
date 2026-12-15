export const DEVICE_STUDY_SCHEMA_VERSION = "archon-device-study-v2";

function optionalNumber(value, label) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`${label} must be a non-negative number or left blank.`);
  }
  return number;
}

function optionalCount(value, label) {
  const number = optionalNumber(value, label);
  if (number === null) return null;
  if (!Number.isInteger(number)) {
    throw new Error(`${label} must be a whole number.`);
  }
  return number;
}

function ratio(numerator, denominator) {
  if (
    numerator === null ||
    denominator === null ||
    denominator === 0
  ) {
    return null;
  }
  return numerator / denominator;
}

function pairedCounts(correctValue, totalValue, label) {
  const correct = optionalCount(correctValue, `${label} correct`);
  const total = optionalCount(totalValue, `${label} total`);
  if ((correct === null) !== (total === null)) {
    throw new Error(`Enter both ${label} counts or leave both blank.`);
  }
  if (correct !== null && total !== null && correct > total) {
    throw new Error(`${label} correct cannot exceed its total.`);
  }
  return { correct, total };
}

function optionalSha256(value, label) {
  const normalized = String(value ?? "").trim();
  if (normalized === "") return null;
  if (!/^[a-f0-9]{64}$/i.test(normalized)) {
    throw new Error(`${label} must be a 64-character SHA-256 digest.`);
  }
  return normalized.toLowerCase();
}

function optionalChoice(value, label, choices) {
  const normalized = String(value ?? "").trim();
  if (normalized === "") return null;
  if (!choices.includes(normalized)) {
    throw new Error(`${label} must be one of: ${choices.join(", ")}.`);
  }
  return normalized;
}

export function deriveDeviceStudyMetrics(input) {
  const completeAnswers = optionalCount(
    input.completeAnswersCorrect,
    "Correct complete answers",
  );
  const elapsedSeconds = optionalNumber(input.elapsedSeconds, "Elapsed seconds");
  const bytesProcessed = optionalNumber(input.bytesProcessed, "Bytes processed");
  const peakMemoryMiB = optionalNumber(input.peakMemoryMiB, "Peak memory MiB");
  const measuredJoules = optionalNumber(input.measuredJoules, "Measured joules");

  return {
    correctCompleteAnswersPerSecond: ratio(completeAnswers, elapsedSeconds),
    bytesPerSecond: ratio(bytesProcessed, elapsedSeconds),
    correctCompleteAnswersPerMiB: ratio(completeAnswers, peakMemoryMiB),
    correctCompleteAnswersPerMeasuredJoule: ratio(
      completeAnswers,
      measuredJoules,
    ),
  };
}

export function createDeviceStudyRecord(input, observedAt = new Date().toISOString()) {
  const trialPhase = optionalChoice(
    input.trialPhase,
    "Trial phase",
    ["cold", "warm"],
  );
  const trialIndex = optionalCount(input.trialIndex, "Trial number");
  if ((trialPhase === null) !== (trialIndex === null)) {
    throw new Error("Enter both a cold/warm trial phase and its trial number.");
  }
  if (trialIndex !== null && trialIndex < 1) {
    throw new Error("Trial number must be at least 1.");
  }

  const rawAnswers = pairedCounts(
    input.rawAnswersCorrect,
    input.rawAnswersTotal,
    "raw model answer",
  );
  const outputAgreement = pairedCounts(
    input.outputAgreementMatches,
    input.outputAgreementCompared,
    "output agreement",
  );
  if (
    outputAgreement.total !== null &&
    String(input.modelVariant ?? "").trim() !== "comparison"
  ) {
    throw new Error("Output-agreement counts require the comparison model variant.");
  }
  const completeAnswers = pairedCounts(
    input.completeAnswersCorrect,
    input.completeAnswersTotal,
    "complete answer",
  );
  const mathCoreChecks = pairedCounts(
    input.mathCorePassed,
    input.mathCoreChecks,
    "MathCore check",
  );
  const measuredJoules = optionalNumber(input.measuredJoules, "Measured joules");
  const energyMethod = String(input.energyMethod ?? "").trim();
  const energyScope = String(input.energyScope ?? "").trim();
  const offlineVerification = optionalChoice(
    input.offlineVerification,
    "Offline verification",
    ["not-tested", "verified", "failed"],
  );
  if (measuredJoules !== null && measuredJoules > 0 && (!energyMethod || !energyScope)) {
    throw new Error("Measured joules require an instrument/method and measurement scope.");
  }

  const metrics = deriveDeviceStudyMetrics(input);
  return {
    schemaVersion: DEVICE_STUDY_SCHEMA_VERSION,
    recordType: "manual-device-observation",
    observedAt,
    device: {
      id: "D001",
      model: String(input.deviceModel ?? "").trim() || null,
      operatingSystem: String(input.operatingSystem ?? "").trim() || null,
      browser: String(input.browser ?? "").trim() || null,
    },
    run: {
      workload: String(input.workload ?? "").trim() || null,
      modelVariant: String(input.modelVariant ?? "").trim() || null,
      backend: String(input.backend ?? "").trim() || null,
      trialPhase,
      trialIndex,
      offlineVerification,
      f32ModelSha256: optionalSha256(input.f32ModelSha256, "F32 model hash"),
      int8StoredModelSha256: optionalSha256(
        input.int8StoredModelSha256,
        "INT8-stored model hash",
      ),
      bytesProcessed: optionalNumber(input.bytesProcessed, "Bytes processed"),
      elapsedSeconds: optionalNumber(input.elapsedSeconds, "Elapsed seconds"),
      peakMemoryMiB: optionalNumber(input.peakMemoryMiB, "Peak memory MiB"),
      bytesPerSecond: metrics.bytesPerSecond,
    },
    quality: {
      rawModelAnswers: {
        ...rawAnswers,
        accuracy: ratio(rawAnswers.correct, rawAnswers.total),
      },
      outputAgreement: {
        matched: outputAgreement.correct,
        compared: outputAgreement.total,
        rate: ratio(outputAgreement.correct, outputAgreement.total),
      },
      completeAnswers: {
        ...completeAnswers,
        correctPerSecond: metrics.correctCompleteAnswersPerSecond,
        correctPerMiB: metrics.correctCompleteAnswersPerMiB,
        correctPerMeasuredJoule:
          metrics.correctCompleteAnswersPerMeasuredJoule,
      },
      mathCoreChecks: {
        ...mathCoreChecks,
        passRate: ratio(mathCoreChecks.correct, mathCoreChecks.total),
      },
      proofGateRejections: optionalCount(
        input.proofGateRejections,
        "ProofGate rejections",
      ),
      modelAbstentions: optionalCount(input.modelAbstentions, "Model abstentions"),
      correctedOutputs: optionalCount(input.correctedOutputs, "Corrected outputs"),
    },
    observations: {
      batteryStartPercent: optionalNumber(
        input.batteryStartPercent,
        "Starting battery percentage",
      ),
      batteryEndPercent: optionalNumber(
        input.batteryEndPercent,
        "Ending battery percentage",
      ),
      ambientTemperatureC: optionalNumber(
        input.ambientTemperatureC,
        "Ambient temperature",
      ),
      ambientNotes: String(input.ambientNotes ?? "").trim() || null,
      surfaceTemperatureC: optionalNumber(
        input.surfaceTemperatureC,
        "Device surface temperature",
      ),
      surfaceTemperatureNotes:
        String(input.surfaceTemperatureNotes ?? "").trim() || null,
      energy: {
        measuredJoules,
        scope: energyScope || null,
        method: energyMethod || null,
      },
      notes: String(input.notes ?? "").trim() || null,
    },
    provenance: {
      source: "User-entered observations; not independently verified.",
      storedAutomatically: false,
      uploadedAutomatically: false,
      batteryPercentConvertedToEnergy: false,
      usbInputTreatedAsInternalBatteryEnergy: false,
      surfaceTemperatureTreatedAsProcessorTemperature: false,
      missingOrZeroDenominators: "N/A",
    },
  };
}
