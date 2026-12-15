import assert from "node:assert/strict";
import {
  createDeviceStudyRecord,
  deriveDeviceStudyMetrics,
} from "../src/lib/device-study-record.mjs";

const unavailable = deriveDeviceStudyMetrics({});
assert.deepEqual(unavailable, {
  correctCompleteAnswersPerSecond: null,
  bytesPerSecond: null,
  correctCompleteAnswersPerMiB: null,
  correctCompleteAnswersPerMeasuredJoule: null,
});

assert.deepEqual(
  deriveDeviceStudyMetrics({
    completeAnswersCorrect: "4",
    elapsedSeconds: "2",
    bytesProcessed: "800",
    peakMemoryMiB: "4",
    measuredJoules: "10",
  }),
  {
    correctCompleteAnswersPerSecond: 2,
    bytesPerSecond: 400,
    correctCompleteAnswersPerMiB: 1,
    correctCompleteAnswersPerMeasuredJoule: 0.4,
  },
);

assert.deepEqual(
  deriveDeviceStudyMetrics({
    completeAnswersCorrect: "4",
    elapsedSeconds: "0",
    bytesProcessed: "800",
    peakMemoryMiB: "0",
    measuredJoules: "",
  }),
  {
    correctCompleteAnswersPerSecond: null,
    bytesPerSecond: null,
    correctCompleteAnswersPerMiB: null,
    correctCompleteAnswersPerMeasuredJoule: null,
  },
);

const record = createDeviceStudyRecord(
  {
    modelVariant: "int8-stored",
    elapsedSeconds: "5",
    bytesProcessed: "1000",
    completeAnswersCorrect: "3",
    completeAnswersTotal: "4",
    rawAnswersCorrect: "7",
    rawAnswersTotal: "10",
    mathCorePassed: "",
    mathCoreChecks: "",
    measuredJoules: "",
    energyScope: "",
    energyMethod: "",
    batteryStartPercent: "80",
    batteryEndPercent: "79",
    surfaceTemperatureC: "31",
    ambientTemperatureC: "",
  },
  "2026-12-13T12:00:00.000Z",
);
assert.equal(record.device.id, "D001");
assert.equal(record.run.bytesPerSecond, 200);
assert.equal(record.quality.rawModelAnswers.accuracy, 0.7);
assert.equal(record.quality.completeAnswers.correctPerSecond, 0.6);
assert.equal(record.quality.mathCoreChecks.passRate, null);
assert.deepEqual(record.quality.outputAgreement, {
  matched: null,
  compared: null,
  rate: null,
});
assert.equal(record.observations.energy.measuredJoules, null);
assert.equal(record.observations.batteryStartPercent, 80);
assert.equal(record.provenance.batteryPercentConvertedToEnergy, false);
assert.equal(record.provenance.surfaceTemperatureTreatedAsProcessorTemperature, false);

assert.throws(
  () => createDeviceStudyRecord({ completeAnswersCorrect: "2" }),
  /Enter both complete answer counts/,
);
assert.throws(
  () => createDeviceStudyRecord({ f32ModelSha256: "not-a-hash" }),
  /64-character SHA-256/,
);
assert.throws(
  () => createDeviceStudyRecord({
    measuredJoules: "4",
    energyScope: "usb-input",
  }),
  /instrument\/method and measurement scope/,
);

const pairedComparison = createDeviceStudyRecord({
  modelVariant: "comparison",
  trialPhase: "warm",
  trialIndex: "2",
  offlineVerification: "verified",
  rawAnswersCorrect: "7",
  rawAnswersTotal: "10",
  outputAgreementMatches: "8",
  outputAgreementCompared: "10",
});
assert.equal(pairedComparison.run.trialPhase, "warm");
assert.equal(pairedComparison.run.trialIndex, 2);
assert.equal(pairedComparison.run.offlineVerification, "verified");
assert.equal(pairedComparison.quality.rawModelAnswers.accuracy, 0.7);
assert.equal(pairedComparison.quality.outputAgreement.rate, 0.8);
const emptyComparison = createDeviceStudyRecord({
  modelVariant: "comparison",
  outputAgreementMatches: "0",
  outputAgreementCompared: "0",
});
assert.deepEqual(emptyComparison.quality.outputAgreement, {
  matched: 0,
  compared: 0,
  rate: null,
});
assert.throws(
  () => createDeviceStudyRecord({ trialPhase: "cold" }),
  /Enter both a cold\/warm trial phase and its trial number/,
);
assert.throws(
  () => createDeviceStudyRecord({
    modelVariant: "f32",
    outputAgreementMatches: "1",
    outputAgreementCompared: "1",
  }),
  /Output-agreement counts require the comparison model variant/,
);
assert.throws(
  () => createDeviceStudyRecord({ offlineVerification: "assumed" }),
  /Offline verification must be one of/,
);

console.log("PASS device-study-record: N/A denominators, separate quality counts, and export schema");
