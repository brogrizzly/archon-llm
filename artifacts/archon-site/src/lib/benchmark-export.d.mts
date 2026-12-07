export type ImportedBenchmarkExport = {
  readonly exportedAt: string;
  readonly format:
    | "archon-local-benchmark-export-v1"
    | "archon-local-benchmark-export-v2";
  readonly records: Record<string, unknown>[];
};

export function parseBenchmarkExportText(text: string): ImportedBenchmarkExport;
export function normalizeBenchmarkHistoryRecord(value: unknown): unknown;
