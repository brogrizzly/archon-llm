import type { EfficiencyCaseId, EfficiencyFamily } from "../lib/efficiency-lab-contract";

export interface EfficiencyFixtureCase {
  readonly id: EfficiencyCaseId;
  readonly family: EfficiencyFamily;
  readonly prompt: string;
  readonly expectedAnswer: string;
}

// Public, fixed subset of the 16 December diagnostic fixture. This module is
// imported only by the model worker; the UI request never carries answers.
export const EFFICIENCY_LAB_CASES: readonly EfficiencyFixtureCase[] = [
  {
    id: "g4lo-01",
    family: "g4lo-displacement",
    prompt: "G4LO x=3,y=4,t=0,d=0,a=0,e=0. denominator:",
    expectedAnswer: "5",
  },
  {
    id: "short-count-02",
    family: "short-count",
    prompt: "Count the objects. There are 7.",
    expectedAnswer: "7",
  },
  {
    id: "multilingual-01",
    family: "multilingual",
    prompt: "箱8のりんごは3個。数は？",
    expectedAnswer: "3",
  },
  {
    id: "utf8-and-punctuation-01",
    family: "utf8-and-punctuation",
    prompt: "3 apples in box 8 — how many?",
    expectedAnswer: "3",
  },
  {
    id: "variable-length-01",
    family: "variable-length",
    prompt: "3 count?",
    expectedAnswer: "3",
  },
];
