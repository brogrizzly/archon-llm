import assert from "node:assert/strict";
import {
  normalizeBenchmarkHistoryRecord,
  parseBenchmarkExportText,
} from "../src/lib/benchmark-export.mjs";

const timestamp = "2026-12-07T12:00:00.000Z";
const record = {
  id: "profile-b-1",
  mode: "manual-control",
  status: "complete",
  timestamp,
  profile: "controlled-inference",
  durationTargetMinutes: 5,
  manualObservations: {
    startBatteryPercent: "82",
    endBatteryPercent: "80",
    screenBrightnessPercent: "35",
    concurrentApplications: "none",
    musicPlayback: "off",
    temperatureObservations: "warm, no device reading available",
    responsiveness: "responsive",
    elapsedMinutes: "5",
    deviceDescription: "iPhone model entered by owner",
    airplaneModeObservation: "yes",
    browserDescription: "Safari version entered by owner",
    accessibilityChecks: "VoiceOver check not recorded",
    failureNotes: "",
    windowStartedAfterPairs: 0,
    windowFinishedAfterPairs: 0,
  },
  completedRuns: 0,
  requestedRuns: 0,
  durationMs: 300000,
  referenceTokenCount: 0,
  quantizedTokenCount: 0,
  referenceTokensPerSecond: null,
  quantizedTokensPerSecond: null,
  changedOutputs: null,
  referenceMeanMs: null,
  referenceMedianMs: null,
  referenceMaximumMs: null,
  quantizedMeanMs: null,
  quantizedMedianMs: null,
  quantizedMaximumMs: null,
  referenceMeanFirstTokenMs: null,
  referenceMedianFirstTokenMs: null,
  quantizedMeanFirstTokenMs: null,
  quantizedMedianFirstTokenMs: null,
  workerInitializationMs: null,
  modelLoadDurationMs: null,
  referenceFileBytes: null,
  quantizedFileBytes: null,
  runtimeHeapBeforeBytes: null,
  runtimeHeapAfterBytes: null,
  pageResourceEntriesAdded: null,
  timingProfile: {
    loadSource: "file-selected",
    loadProfiles: null,
    firstPostLoadInferenceMs: { reference: 4, quantized: 5 },
    warmupInferenceMs: { reference: 3, quantized: 4 },
    warmSampleCount: 20,
    percentileConvention: "nearest-rank",
    generationProfiles: { reference: [], quantized: [] },
    compute: {
      backend: "javascript-cpu",
      referenceDtype: "fp32",
      quantizedStorage: "int8-rowwise",
      quantizedComputeDtype: "fp32-dequantized",
      raggedReducerCalled: false,
      inferenceNetworkRequests: 0,
      separateInt8DecodeTiming: null,
    },
    environment: {
      userAgent: "test",
      platform: "test",
      hardwareConcurrency: null,
      deviceMemoryGb: null,
      scope: "browser_session_unverified",
      desktopBrowserVerified: false,
      jsHeapDeltaBytes: null,
      jsHeapDeltaAvailable: false,
      jsHeapIsTotalProcessMemory: false,
    },
  },
  cases: [],
};
const validExport = {
  format: "archon-local-benchmark-export-v2",
  exportedAt: timestamp,
  build: { version: "0.0.0", commit: "0123456789ab" },
  model: {
    name: "Public CC0 BPE smoke-test pilot",
    referenceSha256: "a".repeat(64),
    experimentalInt8Sha256: "b".repeat(64),
  },
  releaseConsent: { forPublicRelease: false, acknowledgedAt: null },
  records: [record],
};

const parsed = parseBenchmarkExportText(JSON.stringify(validExport));
assert.equal(parsed.records.length, 1);
assert.equal(parsed.records[0].manualObservations.airplaneModeObservation, "yes");
assert.equal(parsed.records[0].manualObservations.browserDescription, "Safari version entered by owner");
assert.equal(parsed.records[0].timingProfile.loadSource, "file-selected");
assert.equal(parsed.records[0].timingProfile.compute.raggedReducerCalled, false);
assert.equal(parsed.records[0].timingProfile.environment.jsHeapDeltaBytes, null);

const legacy = structuredClone(validExport);
legacy.format = "archon-local-benchmark-export-v1";
delete legacy.records[0].manualObservations.airplaneModeObservation;
delete legacy.records[0].manualObservations.browserDescription;
delete legacy.records[0].manualObservations.accessibilityChecks;
delete legacy.records[0].manualObservations.failureNotes;
const legacyParsed = parseBenchmarkExportText(JSON.stringify(legacy));
assert.equal(legacyParsed.records[0].manualObservations.airplaneModeObservation, "unknown");
assert.equal(legacyParsed.records[0].manualObservations.failureNotes, "");
assert.equal("releaseConsent" in legacyParsed, false);

const legacyHistoryRecord = structuredClone(record);
delete legacyHistoryRecord.manualObservations.airplaneModeObservation;
delete legacyHistoryRecord.manualObservations.browserDescription;
delete legacyHistoryRecord.manualObservations.accessibilityChecks;
delete legacyHistoryRecord.manualObservations.failureNotes;
const normalizedHistoryRecord = normalizeBenchmarkHistoryRecord(legacyHistoryRecord);
assert.equal(normalizedHistoryRecord.manualObservations.airplaneModeObservation, "unknown");
assert.equal(normalizedHistoryRecord.manualObservations.browserDescription, "");

for (const invalid of [
  "{",
  JSON.stringify({ ...validExport, exportedAt: "not-a-date" }),
  JSON.stringify({ ...validExport, model: { ...validExport.model, referenceSha256: "bad" } }),
  JSON.stringify({ ...validExport, records: [{ ...record, completedRuns: 101 }] }),
  JSON.stringify({ ...validExport, records: [record, ...Array(200).fill(record)] }),
  "x".repeat(2 * 1024 * 1024 + 1),
]) {
  assert.throws(() => parseBenchmarkExportText(invalid));
}

console.log("Benchmark JSON import: 17 checks passed (dated envelope, model pins, stage profile preservation, legacy import/history normalization, consent reset, size/count caps, malformed rejection).");
