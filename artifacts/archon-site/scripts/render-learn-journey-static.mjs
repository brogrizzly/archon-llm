function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderGlossaryLinks(ids, entries) {
  return ids
    .map((id) => {
      const entry = entries.find((item) => item.id === id);
      return entry
        ? `<a href="#static-term-${escapeHtml(id)}">${escapeHtml(entry.term)}</a>`
        : "";
    })
    .filter(Boolean)
    .join(" · ");
}

function renderLesson(stage, stageIndex, data, glossaryEntries) {
  const { copy } = data;
  const lesson = data.lessons[stage.id];
  const levels = copy.readingLevels;
  const stageNumber = String(stageIndex + 1).padStart(2, "0");
  const extraLevels = ["intermediate", "technical"]
    .map((level) => `<details class="static-level">
      <summary>${escapeHtml(levels[level])}</summary>
      <p>${escapeHtml(lesson.explanations[level])}</p>
    </details>`)
    .join("");
  const glossaryLinks = renderGlossaryLinks(lesson.glossaryTerms, glossaryEntries);
  const experiment = stage.id === "experiment"
    ? `<section class="static-example-grid" aria-label="${escapeHtml(stage.title)}">
        <article class="static-panel">
          <h4>One fixed unitless triangle</h4>
          <p><code>A=(0,0); B=(4,0); C=(0,3)</code></p>
          <p><code>area = |det(B−A,C−A)| / 2 = 6</code></p>
          <p><code>perimeter = |AB| + |BC| + |CA| = 4 + 5 + 3 = 12</code></p>
          <p>The Device Lab is in English. This fixture does not claim universal truth verification or physical-device results.</p>
          <p><a href="../math/#g4lo-math">Try the 3–4–5 example on the Math guide</a></p>
          <p><a href="../labs/#offline-phone-slice-01">${escapeHtml(copy.launchLabLabel)}</a> · <a href="../evidence/#offline-phone-slice-evidence">${escapeHtml(copy.evidenceLinkLabel)}</a></p>
        </article>
      </section>`
    : "";
  const launchExamples = stage.id === "launch"
    ? `<section class="static-example-grid" aria-label="Illustrative educational examples">
        <article class="static-panel">
          <h4>${escapeHtml(copy.nextWordHeading)}</h4>
          <p><strong>${escapeHtml(copy.nextWordPromptLabel)}:</strong> ${escapeHtml(data.nextWord.prompt)} …</p>
          <dl class="static-results">
            ${data.nextWord.choices.map((choice) => `<div><dt>${escapeHtml(choice.text)}</dt><dd>${choice.probability}%</dd></div>`).join("")}
          </dl>
          <p>${escapeHtml(copy.nextWordDisclaimer)}</p>
        </article>
        <article class="static-panel">
          <h4>${escapeHtml(copy.weightHeading)}</h4>
          <p>${escapeHtml(copy.weightFormula)}</p>
          <dl class="static-results">
            ${data.weightCalculator.formats.map((format) => {
              const bytes = data.weightCalculator.parameterCount * format.bitsPerWeight / 8;
              const gigabytes = bytes / 1_000_000_000;
              return `<div><dt>${format.id}</dt><dd>${gigabytes.toFixed(0)} GB</dd></div>`;
            }).join("")}
          </dl>
          <p>${escapeHtml(copy.weightOverheadNote)}</p>
        </article>
      </section>`
    : "";
  const doctrine = stage.id === "inspect"
    ? `<section class="static-panel" aria-labelledby="static-doctrine-title">
        <h4 id="static-doctrine-title">${escapeHtml(copy.doctrineHeading)}</h4>
        <ol class="static-doctrine">
          ${data.triangleDoctrine.roles.map((role) => {
            const item = copy.doctrineRoles[role.id];
            return `<li><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.description)}</span></li>`;
          }).join("")}
        </ol>
        <p id="g4lo-math"><strong>Bounded G4LO geometry fixture:</strong> <code>√(3² + 4²) = 5 mm</code>. This checks one defined calculation, not every G4LO claim or state meaning.</p>
        <p>${escapeHtml(copy.doctrineDisclaimer)}</p>
        <p><a href="../evidence/#offline-phone-slice-evidence">${escapeHtml(copy.evidenceLinkLabel)}</a></p>
      </section>`
    : "";
  const launch = stage.id === "launch"
    ? `<p class="static-destinations">
        <a href="../#use-archon">${escapeHtml(copy.launchDemoLabel)}</a>
        <a href="../labs/">${escapeHtml(copy.launchLabLabel)}</a>
        <a href="../math/">${escapeHtml(copy.launchMathLabel)}</a>
      </p>
      <p>${escapeHtml(copy.launchDemoDescription)}</p>`
    : "";

  return `<section id="journey-${escapeHtml(stage.id)}" class="static-panel static-lesson" aria-labelledby="static-learn-${escapeHtml(stage.id)}">
      <span id="learn-${escapeHtml(stage.id)}" class="portal-anchor-alias" aria-hidden="true"></span>
      <p class="static-kicker">${stageNumber} / ${escapeHtml(stage.label)}</p>
      <h3 id="static-learn-${escapeHtml(stage.id)}">${escapeHtml(stage.title)}</h3>
      <p>${escapeHtml(stage.summary)}</p>
      <article class="static-panel static-idea">
        <h4>${escapeHtml(lesson.heading)}</h4>
        <p>${escapeHtml(lesson.explanations.beginner)}</p>
        ${extraLevels}
        <p><strong>${escapeHtml(copy.exampleLabel)}:</strong> ${escapeHtml(lesson.example)}</p>
        <p><strong>${escapeHtml(copy.exerciseLabel)}:</strong> ${escapeHtml(lesson.exercise)}</p>
        <p><strong>${escapeHtml(copy.connectionLabel)}:</strong> ${escapeHtml(lesson.archonConnection)}</p>
        <p><strong>${escapeHtml(copy.takeawayLabel)}:</strong> ${escapeHtml(lesson.takeaway)}</p>
        ${glossaryLinks ? `<p class="static-terms"><strong>${escapeHtml(copy.glossaryLinksLabel)}:</strong> ${glossaryLinks}</p>` : ""}
      </article>
      ${experiment}
      ${launchExamples}
      ${doctrine}
      ${launch}
    </section>`;
}

export function renderLearnJourneyStatic(data, glossaryEntries, language = "en-GB") {
  const { copy, stages } = data;
  const renderedLessons = stages
    .map((stage, index) => renderLesson(stage, index, data, glossaryEntries))
    .join("\n");
  const glossary = glossaryEntries.map((entry) => `<div>
      <dt id="static-term-${escapeHtml(entry.id)}">${escapeHtml(entry.term)}</dt>
      <dd>${escapeHtml(entry.definition)}</dd>
    </div>`).join("\n");

  return `<section id="learn-journey" class="static-panel" aria-labelledby="static-learn-title" lang="${escapeHtml(language)}">
    <span id="plain-language" class="portal-anchor-alias" aria-hidden="true"></span>
    <p class="static-kicker">${escapeHtml(copy.journeyDescription)}</p>
    <h2 id="static-learn-title">${escapeHtml(copy.journeyHeading)}</h2>
    <p class="static-lead">${escapeHtml(copy.tagline)}</p>
    <p class="static-lead">${escapeHtml(copy.researchQuestion)}</p>
    <p class="static-hypothesis"><strong>${escapeHtml(copy.researchHypothesisLabel)}:</strong> ${escapeHtml(copy.researchHypothesis)}</p>
    <nav class="static-journey-nav" aria-label="${escapeHtml(copy.stageNamesLabel)}">
      <ol>${stages.map((stage) => `<li><a href="#journey-${escapeHtml(stage.id)}">${escapeHtml(stage.label)}</a></li>`).join("")}</ol>
    </nav>
    ${renderedLessons}
    <details id="learn-glossary" class="static-panel">
      <summary id="static-glossary-title">${escapeHtml(copy.glossaryHeading)}</summary>
      <span id="static-glossary" class="portal-anchor-alias" aria-hidden="true"></span>
      <dl class="static-glossary">${glossary}</dl>
    </details>
  </section>`;
}
