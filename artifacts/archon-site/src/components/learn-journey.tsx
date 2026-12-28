import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import "./learn-journey.css";

export type JourneyStageId = "discover" | "understand" | "experiment" | "inspect" | "launch";
export type ReadingLevel = "beginner" | "intermediate" | "technical";

export type JourneyStage = {
  id: JourneyStageId;
  label: string;
  title: string;
  summary: string;
};

export type JourneyLesson = {
  heading: string;
  explanations: Record<ReadingLevel, string>;
  example: string;
  exercise: string;
  archonConnection: string;
  takeaway: string;
  glossaryTerms: string[];
};

export type NextWordChoice = {
  text: string;
  probability: 55 | 25 | 15 | 5;
};

export type NextWordInteractiveData = {
  prompt: string;
  choices: [NextWordChoice, NextWordChoice, NextWordChoice, NextWordChoice];
};

export type WeightFormat =
  | { id: "FP32"; bitsPerWeight: 32 }
  | { id: "FP16"; bitsPerWeight: 16 }
  | { id: "INT8"; bitsPerWeight: 8 }
  | { id: "INT4"; bitsPerWeight: 4 };

export type WeightCalculatorData = {
  parameterCount: number;
  formats: [WeightFormat, WeightFormat, WeightFormat, WeightFormat];
};

export type DoctrineRole = {
  id: "probability" | "mathcore" | "ledger" | "human";
};

export type TriangleDoctrineData = {
  roles: [DoctrineRole, DoctrineRole, DoctrineRole, DoctrineRole];
};

export type LearnJourneyCopy = {
  tagline: string;
  researchQuestion: string;
  researchHypothesisLabel: string;
  researchHypothesis: string;
  journeyHeading: string;
  journeyDescription: string;
  progressLabel: string;
  stagePosition: (current: number, total: number) => string;
  previous: string;
  next: string;
  readingLevelLabel: string;
  readingLevels: Record<ReadingLevel, string>;
  glossaryButton: string;
  glossaryHeading: string;
  glossaryClose: string;
  glossaryEntries: { id: string; term: string; definition: string }[];
  readAloud: string;
  stopReading: string;
  speechUnsupported: string;
  lessonLabel: string;
  exampleLabel: string;
  exerciseLabel: string;
  connectionLabel: string;
  glossaryLinksLabel: string;
  speechPrivacyNote: string;
  takeawayLabel: string;
  nextWordHeading: string;
  nextWordPromptLabel: string;
  nextWordDisclaimer: string;
  selectedChoice: string;
  weightHeading: string;
  parameterCountLabel: string;
  weightFormula: string;
  weightOverheadNote: string;
  doctrineHeading: string;
  doctrineSubtitle: string;
  doctrineRoles: Record<DoctrineRole["id"], { name: string; description: string }>;
  doctrineDisclaimer: string;
  launchDemoLabel: string;
  launchLabLabel: string;
  launchMathLabel: string;
  evidenceLinkLabel: string;
  launchDemoDescription: string;
  simulationLabel: string;
  resetSimulation: string;
  simulationState: (count: number, total: number) => string;
  completedLabel: string;
  stageNamesLabel: string;
  interactiveIndexes: {
    nextWord: string;
    weight: string;
    doctrine: string;
  };
};

export type LearnJourneyProps = {
  copy: LearnJourneyCopy;
  language: "en-US" | "en-GB" | "es" | "fr" | "ja" | "ko" | "uk";
  stages: [JourneyStage, JourneyStage, JourneyStage, JourneyStage, JourneyStage];
  lessons: Record<JourneyStageId, JourneyLesson>;
  nextWord: NextWordInteractiveData;
  weightCalculator: WeightCalculatorData;
  triangleDoctrine: TriangleDoctrineData;
  links: { lab: string; math: string; evidence: string; demo: string };
  onLaunchDemo?: () => void;
};

const stageOrder: JourneyStageId[] = ["discover", "understand", "experiment", "inspect", "launch"];
const gigabyte = 1_000_000_000;
const journeyStorageKey = "archon-learn-journey-v1";
const journeyHashPrefix = "#journey-";
const triangleJsonExample = JSON.stringify({
  schema: "archon.triangle.v1",
  operation: "triangle.measure",
  unit: "unitless",
  points: {
    A: { x: 0, y: 0 },
    B: { x: 4, y: 0 },
    C: { x: 0, y: 3 },
  },
}, null, 2);

function stageFromHash(hash: string): JourneyStageId | null {
  if (!hash.startsWith(journeyHashPrefix)) return null;
  const stage = hash.slice(journeyHashPrefix.length);
  return stageOrder.includes(stage as JourneyStageId) ? (stage as JourneyStageId) : null;
}

function readSavedJourneyPreferences() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(journeyStorageKey) ?? "{}") as {
      stage?: JourneyStageId;
      readingLevel?: ReadingLevel;
      glossaryOpen?: boolean;
    };
  } catch {
    return {};
  }
}

export function LearnJourney({
  copy,
  language,
  stages,
  lessons,
  nextWord,
  weightCalculator,
  triangleDoctrine,
  links,
  onLaunchDemo,
}: LearnJourneyProps) {
  const [activeStage, setActiveStage] = useState<JourneyStageId>(() => {
    if (typeof window !== "undefined") {
      const linkedStage = stageFromHash(window.location.hash);
      if (linkedStage) return linkedStage;
    }
    const saved = readSavedJourneyPreferences();
    return saved.stage && stageOrder.includes(saved.stage) ? saved.stage : "discover";
  });
  const [readingLevel, setReadingLevel] = useState<ReadingLevel>(() => {
    const saved = readSavedJourneyPreferences();
    return saved.readingLevel && ["beginner", "intermediate", "technical"].includes(saved.readingLevel)
      ? saved.readingLevel
      : "beginner";
  });
  const [glossaryOpen, setGlossaryOpen] = useState(() =>
    readSavedJourneyPreferences().glossaryOpen === true,
  );
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [parameterCount, setParameterCount] = useState<number>(weightCalculator.parameterCount);
  const [simulationSteps, setSimulationSteps] = useState<string[]>([]);
  const [requestedGlossaryTerm, setRequestedGlossaryTerm] = useState<string | null>(null);
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const lastHandledJourneyHash = useRef(
    typeof window === "undefined" ? "" : window.location.hash,
  );

  useEffect(() => {
    const currentState =
      window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {};
    window.history.replaceState({ ...currentState, journeyStage: activeStage }, "", window.location.href);
  }, []);

  const currentIndex = stageOrder.indexOf(activeStage);
  const currentStage = stages.find((stage) => stage.id === activeStage) ?? stages[0];
  const currentLesson = lessons[activeStage];
  const currentExplanation = currentLesson.explanations[readingLevel];
  const progress = ((currentIndex + 1) / stageOrder.length) * 100;
  const isSpeechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  useEffect(() => {
    setSpeechAvailable(isSpeechSupported);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeechSupported]);

  useEffect(() => {
    const syncStageFromHistory = () => {
      const hash = window.location.hash;
      if (hash === lastHandledJourneyHash.current) return;
      lastHandledJourneyHash.current = hash;
      if (hash && !stageFromHash(hash)) return;
      const historyStage = window.history.state?.journeyStage;
      const stage =
        stageFromHash(hash) ??
        (stageOrder.includes(historyStage as JourneyStageId) ? (historyStage as JourneyStageId) : null);
      if (!stage) return;
      if (speechAvailable) window.speechSynthesis.cancel();
      setSpeaking(false);
      setActiveStage(stage);
      setSelectedChoice(null);
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => {
        const journey = document.getElementById("plain-language");
        if (!journey) return;
        window.scrollTo({
          top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - 12),
          behavior: reducedMotion ? "auto" : "smooth",
        });
        document
          .querySelector<HTMLButtonElement>(`[data-testid="journey-stage-${stage}"]`)
          ?.focus({ preventScroll: true });
      });
    };
    window.addEventListener("hashchange", syncStageFromHistory);
    window.addEventListener("popstate", syncStageFromHistory);
    return () => {
      window.removeEventListener("hashchange", syncStageFromHistory);
      window.removeEventListener("popstate", syncStageFromHistory);
    };
  }, [speechAvailable]);

  useEffect(() => {
    try {
      window.localStorage.setItem(journeyStorageKey, JSON.stringify({
        stage: activeStage,
        readingLevel,
        glossaryOpen,
      }));
    } catch {
      // The journey remains usable in this tab when browser storage is unavailable.
    }
  }, [activeStage, readingLevel, glossaryOpen]);

  useEffect(() => {
    if (!glossaryOpen || !requestedGlossaryTerm) return;
    const focusBeforeGlossaryTarget = document.activeElement;
    const frame = requestAnimationFrame(() => {
      const focusHasNotMoved =
        document.activeElement === focusBeforeGlossaryTarget &&
        (focusBeforeGlossaryTarget === document.body ||
          focusBeforeGlossaryTarget === document.documentElement);
      if (!focusHasNotMoved) return;
      const target = document.getElementById(`lj-term-${requestedGlossaryTerm}`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [glossaryOpen, requestedGlossaryTerm]);

  const stopSpeech = () => {
    if (speechAvailable) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const startSpeech = () => {
    if (!speechAvailable) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${currentStage.title}. ${currentLesson.heading}. ${currentExplanation} ${currentLesson.example} ${currentLesson.exercise} ${currentLesson.archonConnection} ${currentLesson.takeaway}`,
    );
    utterance.lang = language;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const selectStage = (stage: JourneyStageId, focusHeading = false) => {
    const stageChanged = stage !== activeStage;
    if (stageChanged) {
      stopSpeech();
      setActiveStage(stage);
      setSelectedChoice(null);
    }
    const nextHash = `${journeyHashPrefix}${stage}`;
    if (window.location.hash !== nextHash) {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      window.history.pushState(
        { ...currentState, journeyStage: stage },
        "",
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    }
    lastHandledJourneyHash.current = nextHash;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      const journey = document.getElementById("plain-language");
      if (journey) {
        window.scrollTo({
          top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - 12),
          behavior: reducedMotion ? "auto" : "smooth",
        });
      }
      if (focusHeading && stageChanged) {
        document.getElementById("lj-stage-title")?.focus({ preventScroll: true });
      }
    });
  };

  const changeStage = (direction: -1 | 1) => {
    const nextIndex = Math.min(stageOrder.length - 1, Math.max(0, currentIndex + direction));
    selectStage(stageOrder[nextIndex], true);
  };

  const onParameterChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextCount = Number(event.currentTarget.value);
    if (Number.isFinite(nextCount)) {
      setParameterCount(Math.floor(Math.max(0, nextCount)));
    }
  };

  const pushSimulationStep = (id: string) => {
    setSimulationSteps((existing) =>
      existing.includes(id) ? existing : [...existing, id],
    );
  };

  return (
    <section id="plain-language" className="learn-journey" lang={language} aria-labelledby="beginner-title" data-reading-level={readingLevel}>
      <div className="lj-shell">
        <div className="lj-utility">
          <button
            type="button"
            className="lj-utility-button"
            aria-expanded={glossaryOpen}
            aria-controls="lj-glossary"
            onClick={() => setGlossaryOpen((open) => !open)}
            data-testid="button-journey-glossary"
          >
            {glossaryOpen ? copy.glossaryClose : copy.glossaryButton}
          </button>
          <label className="lj-level-select">
            <span>{copy.readingLevelLabel}</span>
            <select
              value={readingLevel}
              onChange={(event) => setReadingLevel(event.currentTarget.value as ReadingLevel)}
              aria-label={copy.readingLevelLabel}
              data-testid="select-journey-reading-level"
            >
              {(["beginner", "intermediate", "technical"] as const).map((level) => (
                <option value={level} key={level}>{copy.readingLevels[level]}</option>
              ))}
            </select>
          </label>
        </div>

        <aside
          className="lj-glossary"
          id="lj-glossary"
          aria-labelledby="lj-glossary-title"
          hidden={!glossaryOpen}
        >
            <div className="lj-glossary-head">
              <h2 id="lj-glossary-title">{copy.glossaryHeading}</h2>
            </div>
            <dl>
              {copy.glossaryEntries.map((entry) => (
                <div className="lj-glossary-entry" key={entry.term}>
                  <dt id={`lj-term-${entry.id}`} tabIndex={-1}>{entry.term}</dt>
                  <dd>{entry.definition}</dd>
                </div>
              ))}
            </dl>
        </aside>

        <div className="lj-intro">
          <p className="lj-eyebrow">{copy.journeyDescription}</p>
          <h2 id="beginner-title">{copy.journeyHeading}</h2>
          <p className="lj-research-question">{copy.researchQuestion}</p>
          <p className="lj-research-hypothesis">
            <strong>{copy.researchHypothesisLabel}:</strong> {copy.researchHypothesis}
          </p>
        </div>

        <nav className="lj-steps" aria-label={copy.stageNamesLabel} data-testid="journey-stage-navigation">
          <div className="lj-step-track" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress / 100})` }} />
          </div>
          <ol>
            {stageOrder.map((id, index) => {
              const stage = stages.find((item) => item.id === id) ?? stages[index];
              return (
              <li key={stage.id}>
                <button
                  type="button"
                  className={`lj-step ${stage.id === activeStage ? "is-current" : ""} ${index < currentIndex ? "is-complete" : ""}`}
                  aria-current={stage.id === activeStage ? "step" : undefined}
                  aria-label={`${index + 1}. ${stage.label}`}
                  onClick={() => selectStage(stage.id)}
                  data-testid={`journey-stage-${stage.id}`}
                >
                  <span className="lj-step-number">{String(index + 1).padStart(2, "0")}</span>
                  <span className="lj-step-label">{stage.label}</span>
                </button>
              </li>
              );
            })}
          </ol>
          <div className="lj-progress-meta">
            <span>{copy.progressLabel}</span>
            <span aria-live="polite">{copy.stagePosition(currentIndex + 1, stageOrder.length)}</span>
          </div>
          <div
            className="lj-progress-bar"
            role="progressbar"
            aria-label={copy.progressLabel}
            aria-valuemin={0}
            aria-valuemax={stageOrder.length}
            aria-valuenow={currentIndex + 1}
          >
            <span style={{ transform: `scaleX(${progress / 100})` }} />
          </div>
        </nav>

        <div className="lj-main" key={`${activeStage}-${readingLevel}`}>
          <div className="lj-stage-index" aria-hidden="true">
            <span>0{currentIndex + 1}</span>
            <span className="lj-index-rule" />
            <span>0{stageOrder.length}</span>
          </div>
          <article id={`journey-${activeStage}`} className="lj-lesson" aria-labelledby="lj-stage-title">
            <p className="lj-stage-label">{currentStage.label}</p>
            <h3 id="lj-stage-title" tabIndex={-1}>{currentStage.title}</h3>
            <p className="lj-stage-summary">{currentStage.summary}</p>
            <div className="lj-lesson-copy">
              <p className="lj-lesson-label">{copy.lessonLabel}</p>
                <h4>{currentLesson.heading}</h4>
                <p className="lj-body">{currentExplanation}</p>
                <div className="lj-teaching-parts">
                  <section>
                    <h4>{copy.exampleLabel}</h4>
                    <p>{currentLesson.example}</p>
                  </section>
                  <section>
                    <h4>{copy.exerciseLabel}</h4>
                    <p>{currentLesson.exercise}</p>
                  </section>
                  <section>
                    <h4>{copy.connectionLabel}</h4>
                    <p>{currentLesson.archonConnection}</p>
                  </section>
                </div>
              <p className="lj-takeaway">
                <span>{copy.takeawayLabel}</span>
                {currentLesson.takeaway}
              </p>
                {currentLesson.glossaryTerms.length > 0 && (
                  <nav className="lj-glossary-links" aria-label={copy.glossaryLinksLabel}>
                    <span>{copy.glossaryLinksLabel}</span>
                    {currentLesson.glossaryTerms.map((id) => {
                      const entry = copy.glossaryEntries.find((item) => item.id === id);
                      return entry ? (
                        <a
                          key={id}
                          href={`#lj-term-${id}`}
                          onClick={(event) => {
                            event.preventDefault();
                            setRequestedGlossaryTerm(id);
                            setGlossaryOpen(true);
                          }}
                        >
                          {entry.term}
                        </a>
                      ) : null;
                    })}
                  </nav>
                )}
            </div>
            <div className="lj-lesson-actions">
              <div className="lj-speech-controls">
                <button
                  type="button"
                  className="lj-secondary-button"
                  onClick={startSpeech}
                  disabled={!speechAvailable || speaking}
                  data-testid="button-read-aloud"
                >
                  {copy.readAloud}
                </button>
                <button
                  type="button"
                  className="lj-stop-button"
                  onClick={stopSpeech}
                  disabled={!speaking}
                  data-testid="button-stop-reading"
                >
                  {copy.stopReading}
                </button>
                {!speechAvailable && <p className="lj-support-note" role="status">{copy.speechUnsupported}</p>}
              </div>
              <div className="lj-pagination">
                <button
                  type="button"
                  className="lj-secondary-button"
                  onClick={() => changeStage(-1)}
                  disabled={currentIndex === 0}
                  data-testid="button-journey-previous"
                >
                  <span aria-hidden="true">←</span>{copy.previous}
                </button>
                <button
                  type="button"
                  className="lj-primary-button"
                  onClick={() => changeStage(1)}
                  disabled={currentIndex === stageOrder.length - 1}
                  data-testid="button-journey-next"
                >
                  {currentIndex === stageOrder.length - 1 ? copy.completedLabel : copy.next}
                  {currentIndex < stageOrder.length - 1 && <span aria-hidden="true">→</span>}
                </button>
              </div>
              <p className="lj-speech-privacy">{copy.speechPrivacyNote}</p>
            </div>
          </article>

          {activeStage === "experiment" && readingLevel === "beginner" && (
            <aside className="lj-level-activity" data-testid="journey-beginner-activity">
              <h4>{currentLesson.heading}</h4>
              <p>{currentLesson.example}</p>
              <button
                type="button"
                className="lj-secondary-button"
                onClick={() => {
                  const firstTerm = currentLesson.glossaryTerms[0];
                  setRequestedGlossaryTerm(firstTerm ?? null);
                  setGlossaryOpen(true);
                }}
              >
                {copy.glossaryButton}
              </button>
            </aside>
          )}
          {activeStage === "experiment" && readingLevel === "intermediate" && (
            <details className="lj-level-activity" open data-testid="journey-intermediate-activity">
              <summary>{copy.exerciseLabel}</summary>
              <p>{currentLesson.explanations.intermediate}</p>
              <ol>
                <li><code>A=(0,0), B=(4,0), C=(0,3)</code></li>
                <li><code>|det(B−A,C−A)| / 2 = 6</code></li>
                <li><code>|AB| + |BC| + |CA| = 4 + 5 + 3 = 12</code></li>
              </ol>
            </details>
          )}
          {activeStage === "experiment" && readingLevel === "technical" && (
            <details className="lj-level-activity" data-testid="journey-technical-activity">
              <summary>Inspect the fixed input and parser limits</summary>
              <p>The lab uses this explicit JSON fixture. It is a bounded software exercise, not a universal mathematical verifier.</p>
              <pre>{triangleJsonExample}</pre>
              <p><code>UTF-8 input limit: 2,048 bytes · duplicate keys and unknown fields rejected</code></p>
              <details>
                <summary>Optional everyday example</summary>
                <p>{currentLesson.example}</p>
              </details>
              <nav aria-label="One Triangle resources">
                <a href={`${links.lab}#offline-phone-slice-01`}>{copy.launchLabLabel}</a>
                <a href={`${links.evidence}#offline-phone-slice-evidence`}>{copy.evidenceLinkLabel}</a>
              </nav>
            </details>
          )}

          {activeStage === "experiment" && (
            <div className="lj-experiment-stack">
              <section className="lj-interactive-card" aria-labelledby="lj-triangle-fixture-heading">
                <h3 id="lj-triangle-fixture-heading">
                  {readingLevel === "technical" ? "One Triangle fixture" : currentLesson.heading}
                </h3>
                <p className="lj-prompt"><code>A=(0,0); B=(4,0); C=(0,3)</code></p>
                <p className="lj-body">
                  {readingLevel === "technical"
                    ? "The deterministic software path checks the fixture; actual model execution is separate and opt-in."
                    : currentLesson.explanations.technical}
                </p>
                <nav className="lj-lesson-links" aria-label="One Triangle resources">
                  <a href={`${links.lab}#offline-phone-slice-01`}>{copy.launchLabLabel}</a>
                  <a href={`${links.evidence}#offline-phone-slice-evidence`}>{copy.evidenceLinkLabel}</a>
                </nav>
              </section>
            </div>
          )}

          {activeStage === "launch" && (
            <div className="lj-experiment-stack">
              <section className="lj-interactive-card lj-word-demo" aria-labelledby="lj-word-heading">
              <p className="lj-card-index">{copy.interactiveIndexes.nextWord}</p>
              <h3 id="lj-word-heading">{copy.nextWordHeading}</h3>
              <p className="lj-prompt-label">{copy.nextWordPromptLabel}</p>
              <p className="lj-prompt">“{nextWord.prompt}”</p>
              <div className="lj-choice-list" role="group" aria-label={copy.nextWordHeading}>
                {nextWord.choices.map((choice) => (
                  <button
                    type="button"
                    key={choice.text}
                    className={`lj-choice ${selectedChoice === choice.text ? "is-selected" : ""}`}
                    aria-pressed={selectedChoice === choice.text}
                    onClick={() => setSelectedChoice(choice.text)}
                  >
                    <span>{choice.text}</span>
                    <span className="lj-choice-probability">{choice.probability}%</span>
                  </button>
                ))}
              </div>
              {selectedChoice && <p className="lj-selection-note" role="status">{copy.selectedChoice} <strong>{selectedChoice}</strong></p>}
              <p className="lj-disclaimer">{copy.nextWordDisclaimer}</p>
              </section>
              <section className="lj-interactive-card lj-weight-demo" aria-labelledby="lj-weight-heading">
              <p className="lj-card-index">{copy.interactiveIndexes.weight}</p>
              <h3 id="lj-weight-heading">{copy.weightHeading}</h3>
              <label className="lj-number-field">
                <span>{copy.parameterCountLabel}</span>
                <input
                  type="number"
                  min={0}
                  step={100_000_000}
                  value={parameterCount}
                  onChange={onParameterChange}
                  inputMode="numeric"
                />
              </label>
              <p className="lj-formula">{copy.weightFormula}</p>
              <div className="lj-weight-results">
                {weightCalculator.formats.map((format) => (
                  <div key={format.id} className="lj-weight-result">
                    <span>{format.id}</span>
                    <strong>{((parameterCount * format.bitsPerWeight) / 8 / gigabyte).toLocaleString(undefined, { maximumFractionDigits: 2 })} GB</strong>
                  </div>
                ))}
              </div>
              <p className="lj-footnote">{copy.weightOverheadNote}</p>
              </section>
            </div>
          )}

          {activeStage === "inspect" && (
            <div className="lj-inspection-stack">
              <section className="lj-interactive-card lj-doctrine-demo" aria-labelledby="lj-doctrine-heading">
                <p className="lj-card-index">{copy.interactiveIndexes.doctrine}</p>
                <h3 id="lj-doctrine-heading">{copy.doctrineHeading}</h3>
                <p className="lj-doctrine-subtitle">{copy.doctrineSubtitle}</p>
                <div className="lj-doctrine">
                  {triangleDoctrine.roles.map((role, index) => {
                    const roleCopy = copy.doctrineRoles[role.id];
                    const done = simulationSteps.includes(role.id);
                    return (
                      <button
                        key={role.id}
                        type="button"
                        className={`lj-doctrine-node lj-doctrine-${role.id} ${done ? "is-done" : ""}`}
                        aria-pressed={done}
                        onClick={() => pushSimulationStep(role.id)}
                      >
                        <span className="lj-node-number">0{index + 1}</span>
                        <strong>{roleCopy.name}</strong>
                        <span>{roleCopy.description}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="lj-simulation-footer">
                  <span>{copy.simulationLabel}</span>
                  <span role="status">{copy.simulationState(simulationSteps.length, triangleDoctrine.roles.length)}</span>
                  <button type="button" className="lj-reset-button" onClick={() => setSimulationSteps([])}>
                    {copy.resetSimulation}
                  </button>
                </div>
                <p className="lj-disclaimer">{copy.doctrineDisclaimer}</p>
              </section>
              <nav className="lj-lesson-links" aria-label={copy.evidenceLinkLabel}>
                <a href={`${links.evidence}#offline-phone-slice-evidence`}>{copy.evidenceLinkLabel}</a>
              </nav>
            </div>
          )}
          {activeStage === "launch" && (
            <section className="lj-launch-actions" aria-label={copy.launchDemoDescription}>
              <p>{copy.launchDemoDescription}</p>
              <a
                href={links.demo}
                className="lj-primary-button"
                onClick={onLaunchDemo}
                data-testid="button-journey-launch-demo"
              >
                {copy.launchDemoLabel}
              </a>
              <nav aria-label={copy.launchDemoDescription}>
                <a href={links.lab}>{copy.launchLabLabel}</a>
                <a href={links.math}>{copy.launchMathLabel}</a>
              </nav>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
