# Archon Learn Journey — 8 December 2026

## Status

The guided learning journey is implemented in the current workspace preview.
The production site has not been published or audited for this change. Browser
automation can check rendered structure and controls, but cannot establish
physical iPhone Safari, VoiceOver, battery, heat, or offline-device behaviour.

## Visitor path

The homepage starts with **“A language model you can inspect.”** Dated evidence
appears before the five-stage learning journey:

1. **Discover** — conventional software, learned prediction, and probability.
2. **Understand** — parameters, tokens versus UTF-8 bytes, training, and
   inference.
3. **One Triangle** — the fixed 3–4–5 example, with links to the bounded
   deterministic and adversarial software experiment in the Device Lab.
4. **Inspect** — hallucinations, the proposed Triangle Doctrine, and human
   authorization.
5. **Experiment** — the illustrative next-word example and hypothetical
   raw-weight size calculator, plus links to the hosted text demo, Device Lab,
   and static mathematics guide.

The homepage and guided explanation also carry Archon's central research
question, exactly:

> Can a bunch of little AIs working together do the job of one big AI without
> burning as much electricity?

The plain-language hypothesis is that small models running on personal devices
could share intelligence to complete a task with less total electricity. This
is not a proven result; coordination could instead increase energy use. Archon
has no current evidence that distributed small models save electricity.

Every lesson has a plain-language explanation, everyday example, exercise, and
an explanation of how the idea relates to Archon. The three reading levels
change both the explanation and the page interaction: **Beginner** adds a
guided glossary activity that opens and focuses a relevant term; **Intermediate**
shows the step-by-step area and perimeter calculation; **Technical** exposes the
strict `archon.triangle.v1` JSON example, UTF-8 byte limit, and direct Device Lab
link. Readers can move forward and back, use glossary links, and request
browser/device read-aloud. The current stage,
reading level, and glossary-open preference are stored locally in browser
`localStorage`; if storage is unavailable, the journey remains usable in that
tab.

The separate site accessibility controls continue to manage the supported
languages, large text, math display, and high contrast. The entry page, guided
journey, glossary, and G4LO exercise are translated into English (US), English
(UK), Spanish, French, Japanese, Korean, and Ukrainian. Research & testing,
Device Lab, and the hosted text demo remain in English.
The research question and its hypothesis appear in the homepage and guided
explainer in those supported languages.
The English research explainer also links to the dated
[browser CPU/WASM/WebGPU research direction](archon-webgpu-wasm-research-direction-2026-12-08.md).

## Static and interactive boundary

`src/content/learn-journey-copy.json` supplies the five lesson stages, examples,
exercises, reading levels, and interactive-example copy for both the React
journey and the generated no-JavaScript homepage reader. The existing translated
glossary in `src/components/project-explainer-copy.ts` remains the source for
the 21 established terms; seven additional terms are in the journey JSON.
`scripts/render-learn-journey-static.mjs` renders semantic HTML during the
production build. The result includes heading structure, five stage links,
readable examples, level disclosures, a complete glossary, accessible lists,
and the G4LO 3–4–5 fixture. Reading it does not require JavaScript or model
weights.

Interactive controls are teaching examples, not Archon inference:

- “The cat sat on the …” uses supplied values of 55% mat, 25% floor, 15% chair,
  and 5% moon. The interface identifies these as illustrative, not live model
  probabilities.
- The editable 2,000,000,000-parameter calculator estimates raw decimal storage
  of FP32 8 GB, FP16 4 GB, INT8 2 GB, and INT4 1 GB. It excludes metadata,
  runtime, training, and other overhead.
- The Triangle Doctrine interaction is a simulation. Probability proposes;
  MathCore validates only claims with an independent, defined test; Ledger
  represents proposed inspectable history; a human authorizes consequential
  actions. The simulation stores nothing, connects to no authorization system,
  and does not claim universal truth verification.
- The existing hosted text demo remains a 94,528-parameter online pilot. The
  hypothetical 2B model has not been trained. Existing local model experiments
  remain explicit user actions; no model download was added to the journey.

## Dated evidence shown on the homepage

The homepage labels these as historical results from **4 December 2026**:

- The public F32 pilot file is 384,120 bytes; its experimental row-wise INT8
  file is 108,472 bytes. This is a 71.8% file-size reduction, not a claim of
  native INT8 arithmetic or lower device energy.
- The original host PyTorch CPU comparison had 19/20 identical raw
  completions. This is output agreement, not correctness or accuracy.
- The separate 54,096-parameter direct UTF-8 count experiment scored 5/10,
  2/10, and 3/10 for seeds 11, 22, and 33 against a 9/10 target. None passed.
- No full 2B model is trained. Physical iPhone validation remains pending.

The existing evidence and limitations remain linked from the dedicated
Research & testing, Device Lab, and static math pages; this addition does not
change the inference runner, weights, Anchor semantics, or release status.

## Verification record

The website package's existing math, explainer, mobile-bridge, benchmark, and
static-release suites are retained. A new content/rendering test checks the
seven locales, all five stages, three reading levels, glossary references,
illustrative values, calculator arithmetic, doctrine roles, and generated
no-JavaScript HTML.

The workspace production build completed. A headless Chrome 155 browser audit
passed all four routes (`/`, `/evidence/`, `/labs/`, `/math/`) at 390 × 844 and
1440 × 1000, both with JavaScript and with JavaScript disabled. It verified the
static homepage landmarks, glossary, lessons, navigation and evidence; keyboard
journey navigation; the exact central research question and its labelled,
unproven small-model energy hypothesis in both interactive and static HTML;
the Spanish language selection across a reload; the
illustrative probability and storage controls; and the hosted demo without
loading the local benchmark or model weights on the first view. The measured
first view transferred 708,386 bytes, including 513,695 JavaScript bytes;
first contentful paint was 300 ms and the app-ready marker was 629 ms in this
browser run. The main JavaScript bundle remains above 500 kB. These are one-run
local browser measurements, not a device or production benchmark.

`pnpm run typecheck` passed. `pnpm run test` passed: Anchor core 21/21,
inference 120/120, and Python 82/82; all website static/content suites passed,
including seven-locale/147-glossary-entry coverage and the new five-stage
no-JavaScript render check. The PWA suite passed all 16 combinations of four
routes, two viewport sizes, and JavaScript on/off; it also passed direct no-JS
One Triangle navigation and interactive run, approval, replay, and rollback.
Language persistence, keyboard navigation, offline shell behavior, model-file
integrity/recovery, and a simulated background-stop test passed. Browser-generated
model text remains raw pilot output, not a quality result.

The screenshots were reviewed at 390 × 844 and 1440 × 1000. The purple A and
`archon.` wordmark, Bigfoot header decal, compact evidence grid, and C64 palette
remain. No clipping was found in the tested viewports. Physical iPhone Safari
installation, offline cold relaunch, VoiceOver, battery, heat, and other
real-device measurements remain unverified. Production was not changed; this
workspace preview is awaiting human review.
