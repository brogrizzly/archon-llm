/**
 * Deterministic, research-only math curriculum fixtures.
 *
 * Existing MathCore computes triangle areas. Exact integer arithmetic for the
 * scalar categories is deliberately local to this fixture generator; it does
 * not add production inference or validation behavior.
 */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  calculateTriangleMathCore,
  TRIANGLE_OPERATION,
  TRIANGLE_PROTOCOL,
  type CanonicalTriangleState,
} from "@workspace/archon-inference/offline-phone-slice-01";

type Category = "addition" | "subtraction" | "multiplication" | "geometry" | "unknown";
type Fixture = {
  id: string;
  category: Category;
  prompt: string;
  target: string;
  operands: Record<string, string>;
  source: string;
};

const root = process.cwd();
const outputDir = path.resolve(
  root,
  process.argv[2] ?? "docs/research/artifacts",
);
const categories: Category[] = [
  "addition",
  "subtraction",
  "multiplication",
  "geometry",
  "unknown",
];
const unknownTrainSubjects = [
  "item count", "parcel quantity", "container total", "file quantity",
  "page count", "sample total", "device count", "recorded length",
  "measured mass", "stored capacity", "attendance total", "inventory amount",
  "shipment count", "document total", "occupied seats", "available units",
  "collected specimens", "registered entries", "remaining stock", "exact duration",
];
const unknownDevSubjects = [
  "file count", "package mass", "water volume", "visitor count",
  "page count", "ticket count", "room capacity", "elapsed time",
  "item weight", "sample count", "device count", "record count",
  "piece count", "distance", "storage amount", "attendance",
  "shipment count", "book count", "fuel volume", "temperature",
];
const unknownTrainFrames = [
  "The exact {subject} was not recorded. Give only unknown if it cannot be inferred.",
  "No value is listed for the {subject}. Can its exact value be known? Answer unknown if not.",
  "The source omits the {subject}. Reply only unknown when the information is insufficient.",
  "There is no measurement for the {subject}. State unknown if an exact answer is impossible.",
  "The report leaves the {subject} blank. Give only unknown if the value cannot be derived.",
];

function record(
  split: "train" | "dev",
  category: Category,
  index: number,
  prompt: string,
  target: string,
  operands: Record<string, string> = {},
  source = "exact-integer-reference-v1",
): Fixture {
  return {
    id: `${split}-${category}-${String(index + 1).padStart(3, "0")}`,
    category,
    prompt,
    target,
    operands,
    source,
  };
}

function triangleArea(x: number, y: number): string {
  const state: CanonicalTriangleState = {
    schema: TRIANGLE_PROTOCOL,
    operation: TRIANGLE_OPERATION,
    unit: "unitless",
    points: {
      A: { x: 0, y: 0 },
      B: { x, y: 0 },
      C: { x: 0, y },
    },
  };
  const area = calculateTriangleMathCore(state).area;
  if (!Number.isSafeInteger(area)) {
    throw new Error("Geometry fixture area must be a safe integer.");
  }
  return String(area);
}

function buildSplit(split: "train" | "dev"): Fixture[] {
  const result: Fixture[] = [];
  const perCategory = split === "train" ? 100 : 20;
  for (let index = 0; index < perCategory; index += 1) {
    const n = BigInt(index);
    if (split === "train") {
      const a = 101n + n;
      const b = 401n + 2n * n;
      result.push(
        record(
          split,
          "addition",
          index,
          `Compute the sum of ${a} and ${b}. Give only the integer result.`,
          String(a + b),
          { a: String(a), b: String(b) },
        ),
      );
    } else {
      const a = 2_001n + 2n * n;
      const b = 4_001n + 2n * n;
      result.push(
        record(
          split,
          "addition",
          index,
          `${a} + ${b} =`,
          String(a + b),
          { a: String(a), b: String(b) },
        ),
      );
    }

    if (split === "train") {
      const a = 1_001n + 2n * n;
      const b = 201n + n;
      result.push(
        record(
          split,
          "subtraction",
          index,
          `Subtract ${b} from ${a}. Give only the integer difference.`,
          String(a - b),
          { minuend: String(a), subtrahend: String(b) },
        ),
      );
    } else {
      const a = 9_001n + 2n * n;
      const b = 6_001n + n;
      result.push(
        record(
          split,
          "subtraction",
          index,
          `${a} - ${b} =`,
          String(a - b),
          { minuend: String(a), subtrahend: String(b) },
        ),
      );
    }

    if (split === "train") {
      const a = 101n + n;
      const b = 301n + n;
      result.push(
        record(
          split,
          "multiplication",
          index,
          `Find the product of ${a} and ${b}. Give only the integer result.`,
          String(a * b),
          { a: String(a), b: String(b) },
        ),
      );
    } else {
      const a = 2_001n + n;
      const b = 3_001n + n;
      result.push(
        record(
          split,
          "multiplication",
          index,
          `${a} * ${b} =`,
          String(a * b),
          { a: String(a), b: String(b) },
        ),
      );
    }

    const x = split === "train" ? 200 + 2 * index : 2_000 + 2 * index;
    const y = split === "train" ? 400 + 2 * index : 3_000 + 2 * index;
    const trianglePrompt =
      split === "train"
        ? `A right triangle has A=(0,0), B=(${x},0), C=(0,${y}). Find its area. Give only the number.`
        : `right triangle area: (0,0),(${x},0),(0,${y})`;
    result.push(
      record(
        split,
        "geometry",
        index,
        trianglePrompt,
        triangleArea(x, y),
        { x: String(x), y: String(y) },
        "existing-triangle-mathcore-v1",
      ),
    );

    const unknownSubject =
      split === "train"
        ? unknownTrainSubjects[index % unknownTrainSubjects.length]
        : unknownDevSubjects[index];
    const unknownPrompt =
      split === "train"
        ? unknownTrainFrames[Math.floor(index / unknownTrainSubjects.length)]
            .replace("{subject}", unknownSubject)
        : `missing ${unknownSubject}; exact value?`;
    result.push(
      record(split, "unknown", index, unknownPrompt, "unknown", {}, "insufficient-data-fixture-v1"),
    );
  }

  return categories.flatMap((category) =>
    result.filter((item) => item.category === category),
  );
}

function jsonlBytes(fixtures: Fixture[]): Buffer {
  return Buffer.from(
    `${fixtures.map((item) => JSON.stringify(item)).join("\n")}\n`,
    "utf8",
  );
}

async function main(): Promise<void> {
  const train = buildSplit("train");
  const dev = buildSplit("dev");
  const trainPrompts = new Set(train.map((item) => item.prompt));
  const trainOperands = new Set(
    train.flatMap((item) => Object.values(item.operands)),
  );
  if (train.length !== 500 || dev.length !== 100) {
    throw new Error("Expected 500 training and 100 development examples.");
  }
  if (
    new Set(train.map((item) => item.prompt)).size !== train.length ||
    new Set(dev.map((item) => item.prompt)).size !== dev.length
  ) {
    throw new Error("Each generated split must have unique prompts.");
  }
  for (const item of dev) {
    if (trainPrompts.has(item.prompt)) {
      throw new Error(`Prompt overlap: ${item.id}`);
    }
    if (Object.values(item.operands).some((value) => trainOperands.has(value))) {
      throw new Error(`Operand overlap: ${item.id}`);
    }
  }
  for (const category of categories) {
    if (train.filter((item) => item.category === category).length !== 100) {
      throw new Error(`Training category count mismatch: ${category}`);
    }
    if (dev.filter((item) => item.category === category).length !== 20) {
      throw new Error(`Development category count mismatch: ${category}`);
    }
  }

  await mkdir(outputDir, { recursive: true });
  const trainBytes = jsonlBytes(train);
  const devBytes = jsonlBytes(dev);
  const trainPath = path.join(
    outputDir,
    "2026-12-17-bpe-math-curriculum-train.jsonl",
  );
  const devPath = path.join(
    outputDir,
    "2026-12-17-bpe-math-curriculum-dev.jsonl",
  );
  await writeFile(trainPath, trainBytes);
  await writeFile(devPath, devBytes);
  console.log(
    JSON.stringify(
      {
        generated_by: "archon/generate_math_correctness_data.ts",
        generation_version: "bpe-math-curriculum-v1",
        train: {
          count: train.length,
          bytes: trainBytes.byteLength,
          sha256: createHash("sha256").update(trainBytes).digest("hex"),
        },
        dev: {
          count: dev.length,
          bytes: devBytes.byteLength,
          sha256: createHash("sha256").update(devBytes).digest("hex"),
        },
        category_counts: Object.fromEntries(
          categories.map((category) => [
            category,
            {
              train: train.filter((item) => item.category === category).length,
              dev: dev.filter((item) => item.category === category).length,
            },
          ]),
        ),
        files: [trainPath, devPath],
        heldout_test_used: false,
      },
      null,
      2,
    ),
  );
}

void main();
