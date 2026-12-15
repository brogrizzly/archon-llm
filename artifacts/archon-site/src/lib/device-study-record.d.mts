export const DEVICE_STUDY_SCHEMA_VERSION: string;

export interface DeviceStudyRecordInput {
  deviceModel?: string;
  operatingSystem?: string;
  browser?: string;
  workload?: string;
  modelVariant?: string;
  backend?: string;
  trialPhase?: string;
  trialIndex?: string | number;
  offlineVerification?: string;
  f32ModelSha256?: string;
  int8StoredModelSha256?: string;
  bytesProcessed?: string | number;
  elapsedSeconds?: string | number;
  peakMemoryMiB?: string | number;
  rawAnswersCorrect?: string | number;
  rawAnswersTotal?: string | number;
  outputAgreementMatches?: string | number;
  outputAgreementCompared?: string | number;
  completeAnswersCorrect?: string | number;
  completeAnswersTotal?: string | number;
  mathCorePassed?: string | number;
  mathCoreChecks?: string | number;
  proofGateRejections?: string | number;
  modelAbstentions?: string | number;
  correctedOutputs?: string | number;
  batteryStartPercent?: string | number;
  batteryEndPercent?: string | number;
  ambientTemperatureC?: string | number;
  ambientNotes?: string;
  surfaceTemperatureC?: string | number;
  surfaceTemperatureNotes?: string;
  measuredJoules?: string | number;
  energyScope?: string;
  energyMethod?: string;
  notes?: string;
}

export function deriveDeviceStudyMetrics(input: DeviceStudyRecordInput): {
  correctCompleteAnswersPerSecond: number | null;
  bytesPerSecond: number | null;
  correctCompleteAnswersPerMiB: number | null;
  correctCompleteAnswersPerMeasuredJoule: number | null;
};

export function createDeviceStudyRecord(
  input: DeviceStudyRecordInput,
  observedAt?: string,
): Record<string, unknown>;
