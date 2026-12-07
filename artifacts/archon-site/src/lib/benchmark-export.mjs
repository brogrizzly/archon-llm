const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_RECORDS = 200;
const acceptedFormats = new Set([
  "archon-local-benchmark-export-v1",
  "archon-local-benchmark-export-v2",
]);
const modes = new Set([
  "manual-control",
  "quick",
  "comparison",
  "validation",
  "endurance",
  "recovery",
  "device-stress",
]);
const profiles = new Set([
  "idle-control",
  "controlled-inference",
  "maximum-concurrent",
  "offline-stress",
]);
const textObservationFields = [
  "startBatteryPercent",
  "endBatteryPercent",
  "screenBrightnessPercent",
  "concurrentApplications",
  "musicPlayback",
  "temperatureObservations",
  "responsiveness",
  "elapsedMinutes",
  "deviceDescription",
];
const addedTextObservationFields = [
  "airplaneModeObservation",
  "browserDescription",
  "accessibilityChecks",
  "failureNotes",
];

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isIsoDate(value) {
  if (typeof value !== "string") return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

function isNullableNumber(value) {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function normalizeManualObservations(value) {
  if (!isObject(value)) return null;
  const normalized = { ...value };
  for (const field of addedTextObservationFields) {
    normalized[field] ??= field === "airplaneModeObservation" ? "unknown" : "";
  }
  if (
    ![...textObservationFields, ...addedTextObservationFields].every(
      (field) => typeof normalized[field] === "string",
    ) ||
    !["unknown", "yes", "no"].includes(normalized.airplaneModeObservation) ||
    ![normalized.windowStartedAfterPairs, normalized.windowFinishedAfterPairs].every(
      (item) => item === null || (Number.isInteger(item) && item >= 0 && item <= 100_000),
    )
  ) {
    return null;
  }
  return normalized;
}

function normalizeRecord(value) {
  if (!isObject(value)) return null;
  const observations = normalizeManualObservations(value.manualObservations);
  if (
    !observations ||
    typeof value.id !== "string" ||
    value.id.length < 1 ||
    value.id.length > 128 ||
    !isIsoDate(value.timestamp) ||
    !modes.has(value.mode) ||
    !profiles.has(value.profile) ||
    !["complete", "failed", "stopped"].includes(value.status) ||
    ![1, 5, 10, 15, 30].includes(value.durationTargetMinutes) ||
    !Number.isInteger(value.completedRuns) ||
    value.completedRuns < 0 ||
    value.completedRuns > 100 ||
    !Number.isInteger(value.requestedRuns) ||
    value.requestedRuns < 0 ||
    value.requestedRuns > 100 ||
    !Number.isFinite(value.durationMs) ||
    value.durationMs < 0 ||
    !Array.isArray(value.cases) ||
    value.cases.length > 500 ||
    (value.error !== undefined && typeof value.error !== "string")
  ) {
    return null;
  }
  const nullableMetricFields = [
    "referenceTokensPerSecond",
    "quantizedTokensPerSecond",
    "changedOutputs",
    "referenceMeanMs",
    "referenceMedianMs",
    "referenceMaximumMs",
    "quantizedMeanMs",
    "quantizedMedianMs",
    "quantizedMaximumMs",
    "referenceMeanFirstTokenMs",
    "referenceMedianFirstTokenMs",
    "quantizedMeanFirstTokenMs",
    "quantizedMedianFirstTokenMs",
    "workerInitializationMs",
    "modelLoadDurationMs",
    "referenceFileBytes",
    "quantizedFileBytes",
    "runtimeHeapBeforeBytes",
    "runtimeHeapAfterBytes",
    "pageResourceEntriesAdded",
  ];
  if (
    !["referenceTokenCount", "quantizedTokenCount"].every(
      (field) => Number.isInteger(value[field]) && value[field] >= 0,
    ) ||
    !nullableMetricFields.every((field) => isNullableNumber(value[field])) ||
    !value.cases.every((item) =>
      isObject(item) &&
      typeof item.id === "string" &&
      item.id.length <= 128 &&
      typeof item.prompt === "string" &&
      item.prompt.length <= 8192 &&
      isObject(item.reference) &&
      (typeof item.reference.text === "string" || item.reference.text === null) &&
      typeof item.reference.finishReason === "string" &&
      Number.isInteger(item.reference.tokenCount) &&
      isObject(item.quantized) &&
      (typeof item.quantized.text === "string" || item.quantized.text === null) &&
      typeof item.quantized.finishReason === "string" &&
      Number.isInteger(item.quantized.tokenCount) &&
      Number.isFinite(item.referenceGenerationDurationMs) &&
      Number.isFinite(item.quantizedGenerationDurationMs) &&
      isNullableNumber(item.referenceFirstTokenMs) &&
      isNullableNumber(item.quantizedFirstTokenMs),
    )
  ) {
    return null;
  }
  return { ...value, manualObservations: observations };
}

export function normalizeBenchmarkHistoryRecord(value) {
  if (!isObject(value)) return value;
  return {
    ...value,
    manualObservations:
      normalizeManualObservations(value.manualObservations) ??
      value.manualObservations,
  };
}

export function parseBenchmarkExportText(text) {
  if (typeof text !== "string") {
    throw new Error("Choose a JSON file containing an Archon benchmark export.");
  }
  if (new TextEncoder().encode(text).byteLength > MAX_IMPORT_BYTES) {
    throw new Error("The benchmark JSON exceeds the two-MiB import limit.");
  }

  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }
  if (
    !isObject(value) ||
    !acceptedFormats.has(value.format) ||
    !isIsoDate(value.exportedAt) ||
    !isObject(value.build) ||
    typeof value.build.version !== "string" ||
    typeof value.build.commit !== "string" ||
    !isObject(value.model) ||
    typeof value.model.name !== "string" ||
    !/^[a-f0-9]{64}$/.test(value.model.referenceSha256) ||
    !/^[a-f0-9]{64}$/.test(value.model.experimentalInt8Sha256) ||
    !Array.isArray(value.records) ||
    value.records.length > MAX_IMPORT_RECORDS
  ) {
    throw new Error("The selected JSON is not a supported dated Archon benchmark export.");
  }
  const records = value.records.map(normalizeRecord);
  if (records.some((record) => record === null)) {
    throw new Error("The export contains a malformed or unsupported benchmark record.");
  }

  return {
    exportedAt: value.exportedAt,
    format: value.format,
    records,
  };
}
