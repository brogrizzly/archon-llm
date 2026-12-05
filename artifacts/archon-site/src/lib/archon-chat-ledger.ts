export type ChatInputSource = "unknown" | "native-paste" | "web-speech";
export type ChatConnectivityHint = "online" | "offline" | "unknown";
export type ChatCopyOutcome = "not-attempted" | "copied" | "failed";
export type ChatRunOutcome =
  | "pending"
  | "eos"
  | "max_new_tokens"
  | "invalid_output"
  | "runtime_error"
  | "worker_error"
  | "stopped_user"
  | "stopped_background";

export type ArchonChatLedgerEntry = {
  readonly id: string;
  readonly timestamp: string;
  readonly source: ChatInputSource;
  readonly characterCount: number;
  readonly characterUnit: "unicode-code-points";
  readonly outcome: ChatRunOutcome;
  readonly connectivityHint: ChatConnectivityHint;
  readonly copyOutcome: ChatCopyOutcome;
  readonly inferenceDurationMs: number | null;
  readonly firstTokenMs: number | null;
  readonly generatedTokenCount: number | null;
  readonly modelDigest: string;
};

export const MAX_CHAT_LEDGER_ENTRIES = 200;

export function countUnicodeCodePoints(value: string): number {
  return Array.from(value).length;
}

export function createChatLedgerEntry(input: {
  id: string;
  timestamp: string;
  source: ChatInputSource;
  prompt: string;
  connectivityHint: ChatConnectivityHint;
  modelDigest: string;
}): ArchonChatLedgerEntry {
  return Object.freeze({
    id: input.id,
    timestamp: input.timestamp,
    source: input.source,
    characterCount: countUnicodeCodePoints(input.prompt),
    characterUnit: "unicode-code-points",
    outcome: "pending",
    connectivityHint: input.connectivityHint,
    copyOutcome: "not-attempted",
    inferenceDurationMs: null,
    firstTokenMs: null,
    generatedTokenCount: null,
    modelDigest: input.modelDigest,
  });
}

export function exportChatLedgerJson(input: {
  exportedAt: string;
  buildVersion: string;
  buildCommit: string;
  modelDigest: string;
  records: readonly ArchonChatLedgerEntry[];
}): string {
  return `${JSON.stringify(
    {
      format: "archon-chat-metadata-ledger-v1",
      exportedAt: input.exportedAt,
      privacy: {
        storage: "in-memory-until-export-or-clear",
        contentsIncluded: false,
        note: "No prompts, transcripts, model outputs, or G4LO coordinates are included.",
      },
      build: {
        version: input.buildVersion,
        commit: input.buildCommit,
      },
      model: {
        kind: "experimental-rowwise-int8-weight-storage",
        computation: "dequantized-floating-point-browser-operations",
        sha256: input.modelDigest,
      },
      records: input.records,
    },
    null,
    2,
  )}\n`;
}
