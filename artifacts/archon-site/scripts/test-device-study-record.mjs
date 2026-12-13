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

console.log("PASS device-study-record: N/A denominators, separate quality counts, and export schema");
