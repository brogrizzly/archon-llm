import type { SiteLanguage } from "./accessibility-settings";
import {
  type LearnJourneyCopy,
  type JourneyLesson,
  type JourneyStage,
  type NextWordInteractiveData,
  type TriangleDoctrineData,
  type WeightCalculatorData,
} from "./learn-journey";
import { getProjectExplainerCopy } from "./project-explainer-copy";
import sourceCopy from "../content/learn-journey-copy.json";

const baseGlossaryIds = [
  "model",
  "training",
  "prompt",
  "inference",
  "checkpoint",
  "seed",
  "held-out-test-pair",
  "validation-set",
  "token",
  "utf-8-byte",
  "eos",
  "archon",
  "archon-llm",
  "anchor",
  "mathcore",
  "proofgate",
  "ledger",
  "g4lo",
  "morgan",
  "independent-quantized-model",
  "blt",
] as const;

type SourceCopy = Omit<
  LearnJourneyCopy,
  "glossaryEntries" | "stagePosition" | "simulationState"
> & {
  stagePosition: string;
  simulationState: string;
};

type LocaleContent = {
  copy: SourceCopy;
  stages: JourneyStage[];
  lessons: Record<JourneyStageId, JourneyLesson>;
  nextWord: NextWordInteractiveData;
  weightCalculator: WeightCalculatorData;
  triangleDoctrine: TriangleDoctrineData;
  extraGlossary: { id: string; term: string; definition: string }[];
};

type JourneyStageId = JourneyStage["id"];

const localized = sourceCopy as unknown as Record<SiteLanguage, LocaleContent>;

export function getLearnJourneyContent(language: SiteLanguage) {
  const source = localized[language];
  const baseGlossary = getProjectExplainerCopy(language).glossary;
  if (baseGlossary.length !== baseGlossaryIds.length) {
    throw new Error(`Expected ${baseGlossaryIds.length} base glossary terms for ${language}.`);
  }

  const glossaryEntries = [
    ...baseGlossary.map((entry, index) => ({
      id: baseGlossaryIds[index],
      ...entry,
    })),
    ...source.extraGlossary,
  ];
  const copy: LearnJourneyCopy = {
    ...source.copy,
    glossaryEntries,
    stagePosition: (current, total) =>
      source.copy.stagePosition
        .replace("{current}", String(current))
        .replace("{total}", String(total)),
    simulationState: (count, total) =>
      source.copy.simulationState
        .replace("{count}", String(count))
        .replace("{total}", String(total)),
  };

  return {
    copy,
    stages: source.stages as [
      JourneyStage,
      JourneyStage,
      JourneyStage,
      JourneyStage,
      JourneyStage,
    ],
    lessons: source.lessons,
    nextWord: source.nextWord,
    weightCalculator: source.weightCalculator,
    triangleDoctrine: source.triangleDoctrine,
  };
}
