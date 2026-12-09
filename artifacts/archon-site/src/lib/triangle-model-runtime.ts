export type TriangleRuntimeModelOutput = {
  text: string | null;
  finishReason: string;
  tokenCount: number;
  durationMs: number;
  firstTokenMs: number | null;
};

export type TriangleRuntimeComparison = {
  requestId: string;
  reference: TriangleRuntimeModelOutput;
  quantized: TriangleRuntimeModelOutput;
  referenceDigest: string;
  quantizedDigest: string;
  runtimeBackend: string;
  build: { version: string | null; commit: string | null };
  modelManifest: {
    seed: number | null;
    parameterCount: number | null;
    sourceCheckpointSha256: string | null;
    tokenizerSha256: string | null;
  };
  promptTokenCounts: { reference: number; quantized: number };
  contextTokenLimits: { reference: number; quantized: number };
};

export type TriangleRuntimeIdentity = {
  build: { version: string | null; commit: string | null };
  runtimeBackend: string;
  modelManifest: TriangleRuntimeComparison["modelManifest"];
  modelDigests: { reference: string; quantized: string };
  contextTokenLimits: { reference: number; quantized: number };
};

export type TriangleModelRuntime = {
  getIdentity(): TriangleRuntimeIdentity | null;
  run(
    prompt: string,
    maxGeneratedTokens: number,
    timeoutMs: number,
  ): Promise<TriangleRuntimeComparison>;
  cancel(): void;
};
